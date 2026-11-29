import { IntegrationGateway } from './integration-gateway.ts';
import { hiddenConfirmations, type HiddenInputOptions } from './integration-input.ts';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ChannelType, Events, PermissionFlagsBits as P, type Client, type GuildMember, type TextChannel } from 'discord.js';
import { createClient, DiscordGateway } from '../src/discord.ts';
import { diagnostic } from '../src/diagnostics.ts';
import { basic, creatingOverwrites, privateOverwrites } from '../src/security.ts';
import { TicketService, type Gateway } from '../src/service.ts';
import { Store, type Ticket } from '../src/store.ts';
import { SafetyError, createRun, finishRun, lockRunner, parseIntegrationConfig, parseMode, readRun, recordTicket, requireSafe, type IntegrationConfig, type RunFiles } from './integration-support.ts';

const root = fileURLToPath(new URL('../.integration-tests/', import.meta.url));
const denied = async (): Promise<never> => { throw new SafetyError('operation_not_allowed'); };
type Members = { bot: GuildMember; owner: GuildMember; developer?: GuildMember; other?: GuildMember };

export function verifyAccess(channel: TextChannel, config: IntegrationConfig, members: Members, initial: boolean): void {
  const expected = initial
    ? creatingOverwrites(config.cfg.guild, members.bot.id)
    : privateOverwrites(config.cfg.guild, config.cfg.developerRole, config.owner, members.bot.id);
  requireSafe(channel.permissionOverwrites.cache.size === expected.length, 'unexpected_overwrites');
  for (const overwrite of expected) {
    const actual = channel.permissionOverwrites.cache.get(overwrite.id);
    requireSafe(actual && actual.type === overwrite.type && actual.allow.bitfield === overwrite.allow && actual.deny.bitfield === overwrite.deny, 'unexpected_overwrites');
  }
  for (const [name, member] of Object.entries(members)) {
    if (!member) continue;
    if (config.singleUser && name === 'owner' && (member.permissions.has(P.Administrator) || member.id === channel.guild?.ownerId)) continue;
    requireSafe(!member.permissions.has(P.Administrator), 'administrator_forbidden');
    const permissions = channel.permissionsFor(member);
    const visible = name === 'bot' || (!initial && (name === 'owner' || name === 'developer'));
    requireSafe(permissions.has(P.ViewChannel) === visible, 'effective_visibility_failed');
    if (visible) requireSafe(permissions.has(basic), 'effective_basic_permissions_failed');
    if (!initial && (name === 'owner' || name === 'developer')) requireSafe(!permissions.has(P.ManageRoles) && !permissions.has(P.ManageChannels), 'participant_management_not_denied');
  }
}

export async function confirm(action: 'CREATE' | 'RESUME' | 'DELETE', id: string, io: HiddenInputOptions = {}): Promise<void> {
  const tty = (io.input ?? process.stdin).isTTY === true && (io.output ?? process.stdout).isTTY === true;
  requireSafe(tty, 'interactive_terminal_required');
  await hiddenConfirmations([{
    prompt: `Type ${action} TEST TICKET ${id} (hidden):\n> `,
    expected: `${action} TEST TICKET ${id}`, mismatch: 'confirmation_declined',
  }], io);
}

async function connect(client: Client, token: string): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ready = new Promise<void>((resolve, reject) => {
    client.once(Events.ClientReady, () => resolve());
    timer = setTimeout(() => reject(new SafetyError('login_timeout')), 30_000);
  });
  try { await Promise.all([ready, client.login(token)]); }
  finally { if (timer) clearTimeout(timer); }
}

export function existingConfirmationMatches(expectedName: string, name: string, action: string, answer: string, tty: boolean): boolean {
  return tty && name === expectedName && answer === action;
}

export async function confirmExistingGuild(client: Client, config: IntegrationConfig, action: 'CREATE' | 'RESUME' | 'DELETE', io: HiddenInputOptions = {}): Promise<void> {
  requireSafe((io.input ?? process.stdin).isTTY === true && (io.output ?? process.stdout).isTTY === true, 'interactive_terminal_required');
  const guild = await client.guilds.fetch(config.cfg.guild);
  await hiddenConfirmations([
    { prompt: 'Type the exact existing Guild name (hidden):\n> ', expected: guild.name, mismatch: 'guild_name_mismatch' },
    { prompt: `Type ${action} to confirm this existing Guild operation (hidden):\n> `, expected: action, mismatch: 'action_confirmation_mismatch' },
  ], io);
}

async function preflight(client: Client, base: DiscordGateway, config: IntegrationConfig): Promise<Members> {
  requireSafe(client.application?.id === config.cfg.application && (config.existingGuild || client.application.id !== config.productionApplication), 'test_application_mismatch');
  const guilds = await client.guilds.fetch();
  requireSafe(guilds.has(config.cfg.guild) && (config.existingGuild || (guilds.size === 1 && !guilds.has(config.productionGuild))), 'dedicated_test_bot_required');
  await base.validate();
  const guild = await base.guild();
  const bot = await guild.members.fetchMe({ force: true });
  const owner = await guild.members.fetch({ user: config.owner, force: true });
  if (config.singleUser) {
    requireSafe(owner.id !== bot.id && owner.guild.id === config.cfg.guild && !owner.user.bot, 'human_test_account_required');
    requireSafe(owner.roles.cache.has(config.cfg.studentRole) || owner.roles.cache.has(config.cfg.developerRole) || owner.permissions.has(P.Administrator) || owner.id === guild.ownerId, 'single_user_role_required');
    return { bot, owner };
  }
  const developer = await guild.members.fetch({ user: config.developer, force: true });
  const other = await guild.members.fetch({ user: config.other, force: true });
  requireSafe(new Set([bot.id, owner.id, developer.id, other.id]).size === 4, 'distinct_test_members_required');
  for (const member of [bot, owner, developer, other]) requireSafe(member.guild.id === config.cfg.guild && member.id !== guild.ownerId && !member.permissions.has(P.Administrator), 'administrator_or_owner_forbidden');
  for (const member of [owner, developer, other]) requireSafe(!member.user.bot, 'human_test_accounts_required');
  requireSafe(owner.roles.cache.has(config.cfg.studentRole) && other.roles.cache.has(config.cfg.studentRole), 'test_student_role_required');
  requireSafe(developer.roles.cache.has(config.cfg.developerRole) && !owner.roles.cache.has(config.cfg.developerRole) && !other.roles.cache.has(config.cfg.developerRole), 'test_developer_role_separation');
  return { bot, owner, developer, other };
}

function ownedTicket(store: Store, run: RunFiles, config: IntegrationConfig, allowClosed = false): Ticket {
  const rows = store.db.prepare('SELECT * FROM tickets').all() as unknown as Ticket[];
  requireSafe(rows.length === 1, 'test_ticket_count_mismatch');
  const ticket = rows[0]!;
  requireSafe(ticket.id === run.manifest.ticket && ticket.guild === config.cfg.guild && ticket.user === config.owner && (allowClosed || ticket.state !== 'closed'), 'test_ticket_binding_mismatch');
  return ticket;
}

async function inspect(base: DiscordGateway, config: IntegrationConfig, ticket: Ticket, initial: boolean): Promise<void> {
  const members = await preflight(base.client, base, config);
  requireSafe(ticket.channel, 'known_channel_required');
  const channel = await (await base.guild()).channels.fetch(ticket.channel, { force: true });
  requireSafe(channel?.type === ChannelType.GuildText && channel.guildId === config.cfg.guild && channel.parentId === config.cfg.category && channel.topic === (base instanceof IntegrationGateway ? base.marker(ticket) : `aeust-ticket:v1:${ticket.id}`), 'test_channel_binding_mismatch');
  if (base instanceof IntegrationGateway) base.check(channel, ticket);
  verifyAccess(channel, config, members, initial);
  if (config.singleUser && !initial) {
    const roles = await (await base.guild()).roles.fetch();
    const developer = roles.get(config.cfg.developerRole);
    const student = roles.get(config.cfg.studentRole);
    requireSafe(developer && student, 'test_roles_missing');
    const developerPermissions = channel.permissionsFor(developer);
    const studentPermissions = channel.permissionsFor(student);
    requireSafe(developerPermissions.has(basic) && !developerPermissions.has(P.ManageRoles) && !developerPermissions.has(P.ManageChannels), 'developer_role_permissions_failed');
    requireSafe(!studentPermissions.has(P.ViewChannel), 'student_role_visibility_failed');
  }
}

// Real, read-only API rejection scoped to the TEST guild. This is deliberately
// not described as a failed channel POST or as proof of a production 50013.
async function failureProbe(base: DiscordGateway, config: IntegrationConfig, run: RunFiles): Promise<void> {
  const store = new Store(run.failureDatabase, config.cfg.cooldown);
  let calls = 0;
  try {
    const gateway: Gateway = {
      actor: id => base.actor(id), create: async () => {
        calls++;
        await base.client.rest.get(`/guilds/${config.cfg.guild}/members/not-a-snowflake`);
        throw new SafetyError('negative_probe_unexpected_success');
      },
      find: denied, secure: denied, remove: denied, panel: denied, reply: denied,
    };
    const service = new TicketService(store, config.cfg, gateway);
    const request = { id: randomUUID(), guild: config.cfg.guild, user: config.owner, channel: config.cfg.panel, action: 'open' as const };
    let observed = false;
    try { await service.run(request); }
    catch (error) {
      const result = diagnostic(error, 'service');
      requireSafe(result.type === 'discord_api' && (result.code === 50035 || result.code === 10007), 'negative_probe_unexpected_failure');
      observed = true;
    }
    requireSafe(observed, 'negative_probe_no_rejection');
    await service.run({ ...request, id: randomUUID() });
    requireSafe(calls === 1 && store.active(config.cfg.guild, config.owner)?.state === 'creating', 'negative_probe_lock_failed');
  } finally { store.close(); }
  const reopened = new Store(run.failureDatabase, config.cfg.cooldown);
  try { requireSafe(reopened.active(config.cfg.guild, config.owner)?.state === 'creating', 'negative_probe_persistence_failed'); }
  finally { reopened.close(); }
  console.log('PASS live_read_only_api_rejection_and_persistent_lock (not a channel POST failure)');
}

async function runSingleUser(base: IntegrationGateway, config: IntegrationConfig, run: RunFiles, mode: 'execute' | 'resume' | 'cleanup'): Promise<void> {
  const members = await preflight(base.client, base, config);
  const guild = await base.guild();
  const administrator = members.owner.permissions.has(P.Administrator);
  const guildOwner = members.owner.id === guild.ownerId;
  console.log(`CHECK single_user_roles student=${members.owner.roles.cache.has(config.cfg.studentRole)} developer=${members.owner.roles.cache.has(config.cfg.developerRole)} administrator=${administrator} guild_owner=${guildOwner}`);
  console.log('NOT_TESTED second_student_actual_visibility; NOT_TESTED independent_developer_account_visibility');
  if (administrator || guildOwner) console.log('NOT_TESTED single_user_privacy_isolation (administrator_or_guild_owner_bypass)');
  console.log('NOT_TESTED production_student_interaction_authorization (single-user uses isolated test reservation)');
  const store = new Store(run.database, config.cfg.cooldown);
  try {
    requireSafe(!run.manifest.deleted, 'run_already_completed');
    if (mode === 'cleanup') {
      if (run.manifest.ticket === null) {
        requireSafe(store.db.prepare('SELECT count(*) AS n FROM tickets').get()?.n === 0, 'unbound_ticket_preserved');
      } else {
        const ticket = ownedTicket(store, run, config, true);
        if (ticket.state !== 'closed') {
          requireSafe(ticket.channel && await base.find(ticket) === ticket.channel, 'cleanup_known_matching_channel_required');
          await preflight(base.client, base, config);
          store.closing(ticket.id);
          await base.remove(ticket);
          store.closed(ticket.id);
        }
      }
      finishRun(run);
      console.log('PASS explicitly_confirmed_cleanup; test DBs retained');
      return;
    }
    if (mode === 'execute') {
      requireSafe(run.manifest.ticket === null && store.db.prepare('SELECT count(*) AS n FROM tickets').get()?.n === 0, 'execute_requires_fresh_run');
      // Test harness reservation, never impersonate a Student or invoke production interactions.
      const ticket = store.reserve(config.cfg.guild, config.owner);
      requireSafe(ticket.fresh, 'fresh_reservation_required');
      recordTicket(run, ticket.id);
      await preflight(base.client, base, config);
      const channel = await base.create(ticket);
      store.open(ticket.id, channel);
      await inspect(base, config, ownedTicket(store, run, config), true);
      console.log('PASS live_channel_create_and_persisted_ID_and_bot_only_overwrites');
    }
    let ticket = ownedTicket(store, run, config);
    requireSafe(ticket.state === 'creating' || ticket.state === 'open', 'resume_state_not_allowed');
    const found = await base.find(ticket);
    requireSafe(found && (!ticket.channel || ticket.channel === found), 'resume_channel_unresolved_lock_preserved');
    if (!ticket.channel) store.open(ticket.id, found);
    ticket = ownedTicket(store, run, config);
    const channel = await base.testChannel(ticket);
    await inspect(base, config, ticket, channel.permissionOverwrites.cache.size === 2);
    await base.secure(ticket);
    await inspect(base, config, ticket, false);
    console.log('PASS live_private_overwrites_developer_owner_bot; Student_has_no_explicit_allow_and_everyone_denied');
    const duplicate = store.reserve(config.cfg.guild, config.owner);
    requireSafe(!duplicate.fresh && duplicate.id === ticket.id && duplicate.channel === found, 'duplicate_reservation_failed');
    requireSafe(await base.find(ticket) === found, 'duplicate_channel_detected');
    console.log('PASS duplicate_test_reservation_same_channel_no_second_POST');
    console.log('Test channel and DB retained. Cleanup requires separate DELETE confirmation.');
  } finally { store.close(); }
}

export async function runLive(client: Client, config: IntegrationConfig, run: RunFiles, mode: 'execute' | 'resume' | 'cleanup'): Promise<void> {
  const base = config.existingGuild ? new IntegrationGateway(client, config.cfg) : new DiscordGateway(client, config.cfg);
  if (base instanceof IntegrationGateway) base.run = run;
  readRun(run.root, run.id, config);
  let store: Store | undefined;
  let createCalls = 0;
  let checkpointReached = false;
  try {
    await preflight(client, base, config);
    if (config.singleUser) {
      await runSingleUser(base as IntegrationGateway, config, run, mode);
      return;
    }
    if (mode === 'execute') await failureProbe(base, config, run);
    store = new Store(run.database, config.cfg.cooldown);
    requireSafe(mode === 'cleanup' || !run.manifest.deleted, 'run_already_completed');
    const guarded: Gateway = {
      actor: id => { requireSafe([config.owner, config.developer, config.other].includes(id), 'unexpected_actor'); return base.actor(id); },
      create: async ticket => {
        requireSafe(mode === 'execute' && createCalls === 0 && ticket.guild === config.cfg.guild && ticket.user === config.owner, 'creation_not_allowed');
        recordTicket(run, ticket.id); ownedTicket(store!, run, config);
        await preflight(client, base, config);
        createCalls++;
        return base.create(ticket); // TicketService persists the ID immediately.
      },
      secure: async ticket => {
        requireSafe(ticket.id === ownedTicket(store!, run, config).id, 'unexpected_ticket');
        if (mode === 'execute' && !checkpointReached) {
          requireSafe(store!.active(config.cfg.guild, config.owner)?.channel === ticket.channel, 'channel_id_not_persisted');
          await inspect(base, config, ticket, true);
          console.log('PASS live_bot_only_channel_before_final_overwrites');
          checkpointReached = true;
          throw new SafetyError('injected_restart_checkpoint');
        }
        await preflight(client, base, config);
        if (config.existingGuild) {
          const channel = await (base as IntegrationGateway).testChannel(ticket);
          const initial = channel.permissionOverwrites.cache.size === creatingOverwrites(config.cfg.guild, client.user!.id).length;
          await inspect(base, config, ticket, initial);
        }
        await base.secure(ticket);
        await inspect(base, config, ticket, false);
      },
      find: async ticket => {
        requireSafe(ticket.id === ownedTicket(store!, run, config).id, 'unexpected_ticket');
        const found = await base.find(ticket);
        requireSafe(found, 'resume_channel_unresolved_lock_preserved');
        return found;
      },
      remove: denied, panel: denied, reply: denied,
    };
    if (mode === 'cleanup') {
      if (run.manifest.ticket === null) {
        requireSafe(store.db.prepare('SELECT count(*) AS n FROM tickets').get()?.n === 0, 'unbound_ticket_preserved');
        finishRun(run);
        console.log('PASS confirmed_empty_run_finished; no channel deletion or ticket release');
        return;
      }
      const ticket = ownedTicket(store, run, config, true);
      if (ticket.state === 'closed') {
        // Only this tool's confirmed successful DELETE writes closed in this DB.
        finishRun(run);
        console.log('PASS confirmed_cleanup_bookkeeping_finished; no further API deletion');
        return;
      }
      requireSafe(ticket.channel && await base.find(ticket) === ticket.channel, 'cleanup_known_matching_channel_required');
      // Confirmation was separate from creation. Never enumerate/delete other tickets.
      await preflight(client, base, config);
      store.closing(ticket.id);
      await base.remove(ticket);
      store.closed(ticket.id);
      finishRun(run);
      console.log('PASS explicitly_confirmed_test_channel_deletion; test DBs retained');
      return;
    }
    const open = () => ({ id: randomUUID(), guild: config.cfg.guild, user: config.owner, channel: config.cfg.panel, action: 'open' as const });
    if (mode === 'execute') {
      const service = new TicketService(store, config.cfg, guarded);
      try { await service.run(open()); }
      catch (error) { if (!checkpointReached) throw error; }
      requireSafe(checkpointReached, 'restart_checkpoint_not_reached');
      const before = ownedTicket(store, run, config);
      requireSafe(before.channel && before.state === 'open', 'channel_id_not_persisted');
      await service.run(open());
      requireSafe(createCalls === 1, 'duplicate_creation_detected');
      console.log('PASS duplicate_open_and_channel_id_persistence');
      console.log('PASS injected_local_restart_checkpoint (not a Discord API failure)');
      store.close(); store = undefined;
      readRun(run.root, run.id, config);
      store = new Store(run.database, config.cfg.cooldown);
      requireSafe(ownedTicket(store, run, config).channel === before.channel, 'restart_channel_id_changed');
    }
    const ticket = ownedTicket(store, run, config);
    requireSafe(ticket.state === 'creating' || ticket.state === 'open', 'resume_state_not_allowed');
    // Do not let reconciliation close missing known channels or release unknown locks.
    const found = await base.find(ticket);
    requireSafe(found && (!ticket.channel || ticket.channel === found), 'resume_channel_unresolved_lock_preserved');
    // An ambiguous POST may have succeeded without returning its ID. Bind the
    // uniquely verified test channel durably before granting human visibility.
    if (config.existingGuild && !ticket.channel) store.open(ticket.id, found);
    const service = new TicketService(store, config.cfg, guarded);
    await service.reconcile();
    const restored = ownedTicket(store, run, config);
    requireSafe(restored.state === 'open' && restored.channel === found, 'recovery_failed');
    await inspect(base, config, restored, false);
    await service.run(open());
    requireSafe(await base.find(restored) === found, 'duplicate_channel_detected');
    console.log('PASS live_private_permissions_owner_developer_bot_allowed_other_student_denied');
    console.log('PASS restart_recovery_same_channel_no_release');
    console.log('Test channel retained. Deletion requires a separate --cleanup invocation and DELETE confirmation.');
  } finally { store?.close(); }
}

export async function main(args = process.argv.slice(2), env = process.env): Promise<void> {
  const mode = parseMode(args);
  if (mode.kind === 'help') {
    console.log('test:integration [--dry-run | --execute | --resume RUN_UUID | --cleanup RUN_UUID] [--allow-existing-guild] [--single-user]\nOnly TICKET_TEST_* settings are accepted. See README. No --yes or token CLI options.');
    return;
  }
  requireSafe(!env.NODE_OPTIONS && !process.execArgv.some(arg => arg.startsWith('--env-file') || arg === '--import' || arg === '--require'), 'node_preload_forbidden');
  const config = parseIntegrationConfig(env, mode.existingGuild, mode.singleUser);
  if (mode.kind === 'dry-run') {
    console.log('DRY-RUN: configuration shape and selected identity policy passed. No login, API, files or SQLite writes performed. Live permissions are NOT verified.');
    if (config.singleUser) {
      console.log('Plan: one uniquely marked bot-only channel; persist ID; private overwrites; duplicate reservation; retain for manual cleanup.');
      console.log('NOT_TESTED second_student_actual_visibility; NOT_TESTED live_API_and_permissions (offline dry-run)');
      return;
    }
    console.log('Plan: real read-only API failure probe; one bot-only channel; injected local restart; recover same channel; effective permission checks. No automatic deletion.');
    return;
  }
  const id = mode.kind === 'execute' ? randomUUID() : mode.id;
  console.log(`Local test run: ${id}`); // Local UUID, never a Discord ID.
  await confirm(mode.kind === 'execute' ? 'CREATE' : mode.kind === 'resume' ? 'RESUME' : 'DELETE', id);
  const unlock = lockRunner(root);
  const client = createClient();
  client.on(Events.Error, () => { /* Never dump raw gateway errors. */ });
  try {
    let run = mode.kind === 'execute' ? undefined : readRun(root, id, config);
    await connect(client, config.cfg.token);
    await preflight(client, new DiscordGateway(client, config.cfg), config);
    if (config.existingGuild) await confirmExistingGuild(client, config, mode.kind === 'execute' ? 'CREATE' : mode.kind === 'resume' ? 'RESUME' : 'DELETE');
    run ??= createRun(root, config, id);
    config.cfg.database = run.database;
    await runLive(client, config, run, mode.kind);
  } finally { client.destroy(); unlock(); }
}

if (import.meta.main) {
  main().catch(error => {
    // SafetyError text is generated only from fixed labels/settings names above.
    console.error(error instanceof SafetyError ? error.message : JSON.stringify(diagnostic(error, 'service')));
    console.error('STOPPED. No automatic channel cleanup or reservation release.');
    process.exitCode = 1;
  });
}
