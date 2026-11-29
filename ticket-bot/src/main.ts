import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Events, MessageFlags } from 'discord.js';
import { config } from './config.ts';
import { Store } from './store.ts';
import { createClient, DiscordGateway, openButtonId } from './discord.ts';
import { TicketService, type Request } from './service.ts';
import { noMentions } from './security.ts';
import { operation, report } from './diagnostics.ts';

const client = createClient();
let store: Store | undefined;
let heartbeat: ReturnType<typeof setInterval> | undefined;
let ready = false;
const fatal = (error?: unknown) => {
  ready = false;
  report(error, 'startup');
  console.error('Ticket Bot stopped safely. Check configuration, permissions, database and audit metadata.');
  if (heartbeat) clearInterval(heartbeat);
  client.destroy();
  // Exit closes SQLite handles; do not dump raw errors containing request data/tokens.
  process.exitCode = 1;
  setTimeout(() => process.exit(1), 100).unref();
};
try {
  const cfg = config(process.env);
  const path = resolve(cfg.database);
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  store = new Store(path, cfg.cooldown);
  const db = store;
  const owner = randomUUID();
  if (!db.lease(owner)) throw new Error('another_instance_running');
  let lastPrune = 0;
  heartbeat = setInterval(() => {
    try {
      if (!db.lease(owner)) { fatal(); return; }
      if (Date.now() - lastPrune >= 3_600_000) { db.prune(cfg.retention); lastPrune = Date.now(); }
    } catch (error) { fatal(error); }
  }, 10_000);
  const gateway = new DiscordGateway(client, cfg);
  const service = new TicketService(db, cfg, gateway);
  client.on(Events.Error, error => { report(error, 'client'); });
  client.once(Events.ClientReady, () => {
    void (async () => {
      await gateway.validate();
      await service.reconcile();
      db.prune(cfg.retention);
      ready = true;
      console.log('Ticket Bot ready (Guilds intent only).');
    })().catch(fatal);
  });
  client.on(Events.InteractionCreate, interaction => {
    void (async () => {
      if (!interaction.isButton() && !interaction.isChatInputCommand()) return;
      if (interaction.isButton() && interaction.customId !== openButtonId) return;
      if (interaction.isChatInputCommand() && !['setup', 'reply', 'close', 'recover'].includes(interaction.commandName)) return;
      // Defer before REST lookups to meet Discord's acknowledgement deadline.
      await operation('acknowledge', () => interaction.deferReply({ flags: MessageFlags.Ephemeral }));
      try {
        if (!ready || interaction.guildId !== cfg.guild || interaction.user.bot || !interaction.channelId) throw new Error('unavailable');
        if (interaction.isButton() && (interaction.message.author.id !== client.user?.id || interaction.channelId !== cfg.panel)) throw new Error('forbidden');
        const request: Request = {
          id: interaction.id, guild: interaction.guildId, user: interaction.user.id, channel: interaction.channelId,
          action: interaction.isButton() ? 'open' : interaction.commandName as Request['action'],
        };
        if (interaction.isChatInputCommand()) {
          if (request.action === 'close' && interaction.options.getBoolean('confirm', true) !== true) throw new Error('confirmation_required');
          if (request.action === 'reply') request.content = interaction.options.getString('content', true);
          if (request.action === 'recover') {
            request.target = interaction.options.getUser('student', true).id;
            request.release = interaction.options.getBoolean('release') ?? false;
          }
        }
        const result = await service.run(request);
        await operation('response', () => interaction.editReply({ content: result, allowedMentions: noMentions }));
      } catch (error) {
        report(error, 'interaction');
        await operation('response', () => interaction.editReply({ content: '目前無法完成。請確認角色、指定頻道與指令內容，稍後再試。若開票或關票結果不明，請 Developer 使用 /recover 檢查；不要重複送出回覆。', allowedMentions: noMentions }));
      }
    })().catch(error => { report(error, 'interaction'); });
  });
  const stop = () => {
    ready = false;
    if (heartbeat) clearInterval(heartbeat);
    client.destroy();
    // Leave lease to expire after 30s: queued/in-flight operations must not overlap a restart.
    process.exit(0);
  };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
  await client.login(cfg.token);
} catch (error) { fatal(error); }
