import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, Client, DiscordAPIError,
  GatewayIntentBits, PermissionFlagsBits as P, SlashCommandBuilder,
  type Guild, type TextChannel,
} from 'discord.js';
import type { Config } from './config.ts';
import { basic, botPermissions, creatingOverwrites, noMentions, privateOverwrites } from './security.ts';
import type { Gateway } from './service.ts';
import type { Ticket } from './store.ts';
import { operation } from './diagnostics.ts';

export const openButtonId = 'aeust:ticket:open:v1';
export const commands = [
  new SlashCommandBuilder().setName('setup').setDescription('Developer：在指定入口頻道發布開票按鈕').setDefaultMemberPermissions(0n),
  new SlashCommandBuilder().setName('reply').setDescription('Developer：回覆目前私人 Ticket').setDefaultMemberPermissions(0n)
    .addStringOption(option => option.setName('content').setDescription('回覆內容（不觸發 mention）').setRequired(true).setMaxLength(1800)),
  new SlashCommandBuilder().setName('close').setDescription('Developer：關票並永久刪除目前 Ticket 頻道').setDefaultMemberPermissions(0n)
    .addBooleanOption(option => option.setName('confirm').setDescription('確認刪除頻道與其中的訊息').setRequired(true)),
  new SlashCommandBuilder().setName('recover').setDescription('Developer：檢查指定學生的未結 Ticket 狀態').setDefaultMemberPermissions(0n)
    .addUserOption(option => option.setName('student').setDescription('待復原工單的學生').setRequired(true))
    .addBooleanOption(option => option.setName('release').setDescription('確認頻道不存在，釋放至少十分鐘前的未完成開票鎖')),
].map(command => command.setDMPermission(false).toJSON());

export function createClient(): Client {
  return new Client({ intents: [GatewayIntentBits.Guilds], allowedMentions: noMentions, rest: { timeout: 15_000, retries: 0 } });
}
const marker = (ticket: Ticket) => `aeust-ticket:v1:${ticket.id}`;
const missing = (error: unknown) => error instanceof DiscordAPIError && error.code === 10003;

export class DiscordGateway implements Gateway {
  readonly client: Client;
  readonly cfg: Config;
  constructor(client: Client, cfg: Config) { this.client = client; this.cfg = cfg; }
  async guild(): Promise<Guild> { return this.client.guilds.fetch(this.cfg.guild); }
  async validate(): Promise<void> {
    const guild = await this.guild();
    if (guild.id !== this.cfg.guild) throw new Error('wrong_guild');
    if (this.client.application?.id !== this.cfg.application) throw new Error('wrong_application');
    const roles = await guild.roles.fetch();
    const developer = roles.get(this.cfg.developerRole), student = roles.get(this.cfg.studentRole);
    if (!developer || !student || developer.managed || student.managed || developer.id === guild.id || student.id === guild.id) throw new Error('invalid_roles');
    if (developer.permissions.has(P.Administrator) || student.permissions.has(P.Administrator)) throw new Error('unsafe_role_permissions');
    const me = await guild.members.fetchMe({ force: true });
    if (me.id !== this.client.user?.id || me.guild.id !== guild.id) throw new Error('invalid_bot_member');
    if (me.permissions.has(P.Administrator)) throw new Error('bot_administrator_forbidden');
    if (!me.permissions.has(botPermissions)) throw new Error('missing_bot_guild_permissions');
    if (me.roles.highest.comparePositionTo(developer) <= 0) throw new Error('bot_below_developer');
    if (me.roles.highest.comparePositionTo(student) <= 0) throw new Error('bot_below_student');
    const category = await guild.channels.fetch(this.cfg.category, { force: true });
    const panel = await guild.channels.fetch(this.cfg.panel, { force: true });
    if (category?.type !== ChannelType.GuildCategory || panel?.type !== ChannelType.GuildText || category.guildId !== guild.id || panel.guildId !== guild.id) throw new Error('invalid_channels');
    const permissions = category.permissionsFor(me);
    if (!permissions.has(P.ViewChannel)) throw new Error('category_missing_view');
    if (!permissions.has(P.ManageChannels)) throw new Error('category_missing_manage_channels');
    if (!permissions.has(P.ManageRoles)) throw new Error('category_missing_manage_roles');
    if (!permissions.has(basic)) throw new Error('category_missing_basic');
    if (!panel.permissionsFor(me).has(basic)) throw new Error('panel_missing_basic');
  }
  async actor(id: string) {
    const guild = await this.guild();
    // REST fetch works without GuildMembers or MessageContent intents.
    const member = await guild.members.fetch({ user: id, force: true });
    return { id: member.id, guild: guild.id, bot: member.user.bot, roles: [...member.roles.cache.keys()] };
  }
  async create(ticket: Ticket): Promise<string> {
    await operation('create_validate', async () => {
      if (ticket.guild !== this.cfg.guild) throw new Error('wrong_guild');
      await this.validate();
    });
    await operation('create_member', async () => {
      const member = await (await this.guild()).members.fetch({ user: ticket.user, force: true });
      if (member.id !== ticket.user || member.guild.id !== this.cfg.guild || member.user.bot || !member.roles.cache.has(this.cfg.studentRole)) throw new Error('invalid_ticket_member');
    });
    return operation('channel_create', async () => {
      const guild = await this.guild();
      const channel = await guild.channels.create({
        name: `ticket-${ticket.id.slice(0, 8)}`, type: ChannelType.GuildText, parent: this.cfg.category,
        topic: marker(ticket), permissionOverwrites: creatingOverwrites(guild.id, this.client.user!.id),
        reason: 'AEUST Ticket opened',
      });
      // No additional send here: persist the channel ID immediately after API success.
      return channel.id;
    });
  }
  private async channel(ticket: Ticket): Promise<TextChannel | undefined> {
    const channel = await operation('channel_fetch', async () => {
      if (!ticket.channel) throw new Error('missing_channel_id');
      try { return await (await this.guild()).channels.fetch(ticket.channel, { force: true }); }
      // Interpret 10003 before sanitizing; other failures must remain failures.
      catch (error) { if (missing(error)) return undefined; throw error; }
    });
    if (!channel) return undefined;
    return operation('channel_validate', () => {
      if (channel.type !== ChannelType.GuildText || channel.topic !== marker(ticket) || channel.parentId !== this.cfg.category) throw new Error('ticket_channel_mismatch');
      return channel;
    });
  }
  async find(ticket: Ticket): Promise<string | undefined> {
    // Full REST list, not a possibly stale cache. Any HTTP failure leaves the lock intact.
    const channels = await (await this.guild()).channels.fetch();
    const matches = channels.filter(channel => channel && 'topic' in channel && channel.topic === marker(ticket));
    if (matches.size > 1) throw new Error('duplicate_ticket_channels');
    const found = matches.first();
    if (found && (found.type !== ChannelType.GuildText || found.parentId !== this.cfg.category || (ticket.channel && found.id !== ticket.channel))) throw new Error('ticket_channel_mismatch');
    if (ticket.channel && channels.has(ticket.channel) && found?.id !== ticket.channel) throw new Error('ticket_channel_mismatch');
    // A direct lookup must agree with the list before treating a known ID as absent.
    if (ticket.channel && !found && await this.channel(ticket)) throw new Error('ticket_channel_mismatch');
    return found?.id;
  }
  async secure(ticket: Ticket): Promise<void> {
    await this.secureChannel(ticket, async () => {
      const channel = await this.channel(ticket);
      if (!channel) throw new Error('ticket_channel_missing');
      return channel;
    });
  }
  protected async secureChannel(ticket: Ticket, read: () => Promise<TextChannel>): Promise<void> {
    await operation('channel_secure', async () => {
      await this.validate();
      const guild = await this.guild();
      const roles = await guild.roles.fetch();
      const developer = roles.get(this.cfg.developerRole), student = roles.get(this.cfg.studentRole), everyone = roles.get(guild.id);
      if (!developer || !student || !everyone) throw new Error('invalid_roles');
      const owner = await guild.members.fetch({ user: ticket.user, force: true }).catch((error: unknown) => {
        // Only a confirmed departed member permits developer-only recovery.
        // Never infer departure from network, permission or other API failures.
        if (error instanceof DiscordAPIError && error.code === 10007) return undefined;
        throw error;
      });
      const bot = await guild.members.fetchMe({ force: true });
      if (owner && (owner.id !== ticket.user || owner.guild.id !== guild.id || owner.user.bot)) throw new Error('invalid_ticket_member');
      // Administrator/guild-owner bypass is intrinsic to Discord (and explicitly
      // reported by single-user integration runs). Never grant it to the bot.
      const ownerBypass = owner && (owner.permissions.has(P.Administrator) || owner.id === guild.ownerId);
      if ([developer, student, everyone].some(role => role.permissions.has(P.ManageRoles)) ||
          (owner && !ownerBypass && owner.permissions.has(P.ManageRoles))) throw new Error('participant_management_not_denied');
      // A Developer may also hold other guild roles. Without a full member
      // roster, only the bot's managed role is provably unavailable to humans.
      // Admin roles already bypass all overwrites; they are not made safer by a deny.
      if (roles.some(role => role.permissions.has(P.ManageRoles) && !role.permissions.has(P.Administrator) &&
          !(role.managed && role.tags?.botId === bot.id))) throw new Error('participant_management_not_denied');
      const channel = await read();
      if (!channel.permissionsFor(bot).has(botPermissions)) throw new Error('missing_bot_channel_permissions');
      const expected = privateOverwrites(this.cfg.guild, this.cfg.developerRole, ticket.user, bot.id)
        .filter(overwrite => owner || overwrite.id !== ticket.user);
      // One atomic replacement removes stale grants; never sync parent overwrites.
      await channel.permissionOverwrites.set(expected, 'AEUST Ticket privacy check');
      const fresh = await read();
      if (fresh.permissionOverwrites.cache.size !== expected.length || expected.some(o => {
        const actual = fresh.permissionOverwrites.cache.get(o.id);
        return !actual || actual.type !== o.type || actual.allow.bitfield !== o.allow || actual.deny.bitfield !== o.deny;
      })) throw new Error('unexpected_overwrites');
      for (const participant of owner ? [developer, owner] : [developer]) {
        const permissions = fresh.permissionsFor(participant);
        if (!permissions?.has(basic)) throw new Error('effective_basic_permissions_failed');
        if (participant === owner && ownerBypass) continue;
        if (permissions.has(P.ManageRoles) || permissions.has(P.ManageChannels)) throw new Error('effective_participant_management_failed');
      }
      if (fresh.permissionsFor(student)?.has(P.ViewChannel) || fresh.permissionsFor(everyone)?.has(P.ViewChannel)) throw new Error('effective_visibility_failed');
      if (!fresh.permissionsFor(bot).has(botPermissions)) throw new Error('missing_bot_channel_permissions');
    });
  }
  async remove(ticket: Ticket): Promise<void> {
    const channel = await this.channel(ticket);
    if (!channel) return;
    try { await channel.delete('AEUST Ticket closed'); }
    catch (error) { if (!missing(error)) throw error; }
  }
  async reply(ticket: Ticket, content: string): Promise<void> {
    const channel = await operation('reply_channel', async () => {
      const found = await this.channel(ticket);
      if (!found) throw new Error('ticket_channel_missing');
      return found;
    });
    await operation('reply_send', () => channel.send({ content: `開發者回覆：\n${content}`, allowedMentions: noMentions }));
  }
  async panel(): Promise<void> {
    await this.validate();
    const channel = await (await this.guild()).channels.fetch(this.cfg.panel, { force: true });
    if (channel?.type !== ChannelType.GuildText) throw new Error('invalid_panel');
    await channel.send({
      content: '有想法想一起討論嗎？按下按鈕建立私人 Ticket。每人最多一張未結工單。請勿提供密碼、學號等個資。\n加入伺服器 → 開啟私人 Ticket → 開發者討論 → 審核 → 排入開發計畫。\n僅本人、Developer、Bot 及伺服器管理員可查看；關票後刪除頻道，不另存對話副本。',
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setCustomId(openButtonId).setLabel('開啟私人 Ticket').setStyle(ButtonStyle.Primary))],
      allowedMentions: noMentions,
    });
  }
}
