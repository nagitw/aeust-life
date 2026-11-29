import { childEnvironment } from '../scripts/integration-launcher.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, linkSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseIntegrationConfig, parseMode, confirmationMatches, createRun, readRun, assertRegularFile, lockRunner } from '../scripts/integration-support.ts';
import { main, runLive, existingConfirmationMatches } from '../scripts/integration-test.ts';
import { Collection, DiscordAPIError, ChannelType, PermissionsBitField, PermissionFlagsBits as P, type Client } from 'discord.js';
import { basic, botPermissions } from '../src/security.ts';
import { Store } from '../src/store.ts';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { diagnostic } from '../src/diagnostics.ts';

const settings = () => ({
  TICKET_TEST_BOT_TOKEN: 'test-only-secret',
  TICKET_TEST_APPLICATION_ID: '100000000000000001',
  TICKET_TEST_GUILD_ID: '100000000000000002',
  TICKET_TEST_PRODUCTION_APPLICATION_ID: '200000000000000001',
  TICKET_TEST_PRODUCTION_GUILD_ID: '200000000000000002',
  TICKET_TEST_CATEGORY_ID: '100000000000000003', TICKET_TEST_PANEL_ID: '100000000000000004',
  TICKET_TEST_DEVELOPER_ROLE_ID: '100000000000000005', TICKET_TEST_STUDENT_ROLE_ID: '100000000000000006',
  TICKET_TEST_OWNER_ID: '100000000000000007', TICKET_TEST_DEVELOPER_ID: '100000000000000008',
  TICKET_TEST_OTHER_STUDENT_ID: '100000000000000009',
});

test('integration config requires explicit independent settings and never displays values', () => {
  assert.throws(() => parseIntegrationConfig({}), /TICKET_TEST_BOT_TOKEN/);
  const good = settings();
  assert.equal(parseIntegrationConfig(good).cfg.guild, good.TICKET_TEST_GUILD_ID);
  for (const change of [
    { TICKET_TEST_GUILD_ID: good.TICKET_TEST_PRODUCTION_GUILD_ID },
    { TICKET_TEST_APPLICATION_ID: good.TICKET_TEST_PRODUCTION_APPLICATION_ID },
    { DISCORD_BOT_TOKEN: 'production-secret' }, { TICKET_DB_PATH: 'production.sqlite' },
    { TICKET_TEST_DB_PATH: 'production.sqlite' },
    { TICKET_TEST_OTHER_STUDENT_ID: good.TICKET_TEST_OWNER_ID },
  ]) {
    assert.throws(() => parseIntegrationConfig({ ...good, ...change }), error => {
      const message = String(error);
      assert.ok(!message.includes('production-secret') && !message.includes('production.sqlite') && !message.includes(good.TICKET_TEST_GUILD_ID));
      return true;
    });
  }
});

test('integration CLI defaults to offline dry-run and rejects ambiguous modes', () => {
  assert.deepEqual(parseMode([]), { kind: 'dry-run' });
  assert.deepEqual(parseMode(['--execute']), { kind: 'execute' });
  for (const args of [['--yes'], ['--execute', '--cleanup'], ['--resume', '../data'], ['--cleanup'], ['--token', 'SECRET']]) assert.throws(() => parseMode(args));
  assert.equal(confirmationMatches('CREATE', 'run', 'CREATE TEST TICKET run', true), true);
  assert.equal(confirmationMatches('DELETE', 'run', 'CREATE TEST TICKET run', true), false);
  assert.equal(confirmationMatches('CREATE', 'run', 'CREATE TEST TICKET run', false), false);
});

test('existing guild requires explicit CLI opt-in and exact production identities', () => {
  const env = settings();
  env.TICKET_TEST_GUILD_ID = env.TICKET_TEST_PRODUCTION_GUILD_ID;
  env.TICKET_TEST_APPLICATION_ID = env.TICKET_TEST_PRODUCTION_APPLICATION_ID;
  assert.throws(() => parseIntegrationConfig(env), /production_identity/);
  assert.equal(parseIntegrationConfig(env, true).existingGuild, true);
  assert.deepEqual(parseMode(['--execute', '--allow-existing-guild']), { kind: 'execute', existingGuild: true });
  assert.throws(() => parseMode(['--allow-existing-guild', '--allow-existing-guild']));
  assert.throws(() => parseIntegrationConfig(settings(), true), /existing_identity/);
  assert.equal(existingConfirmationMatches('AEUST Life', 'AEUST Life', 'CREATE', 'CREATE', true), true);
  for (const [name, answer, tty] of [['wrong', 'CREATE', true], ['AEUST Life', 'DELETE', true], ['AEUST Life', 'CREATE', false]] as const) {
    assert.equal(existingConfirmationMatches('AEUST Life', name, 'CREATE', answer, tty), false);
  }
});

test('single user requires existing guild and needs only owner identity', () => {
  assert.throws(() => parseMode(['--single-user']), /existing_guild_required/);
  assert.deepEqual(parseMode(['--dry-run', '--allow-existing-guild', '--single-user']), { kind: 'dry-run', existingGuild: true, singleUser: true });
  const env: NodeJS.ProcessEnv = settings();
  env.TICKET_TEST_PRODUCTION_GUILD_ID = env.TICKET_TEST_GUILD_ID;
  env.TICKET_TEST_PRODUCTION_APPLICATION_ID = env.TICKET_TEST_APPLICATION_ID;
  delete env.TICKET_TEST_DEVELOPER_ID; delete env.TICKET_TEST_OTHER_STUDENT_ID;
  const config = parseIntegrationConfig(env, true, true);
  assert.equal(config.singleUser, true);
  assert.equal(config.other, '');
});

test('single-user launcher allowlist discards production DB, inherited secrets and loaders', () => {
  const s = settings();
  const source = {
    DISCORD_BOT_TOKEN: s.TICKET_TEST_BOT_TOKEN, DISCORD_APPLICATION_ID: s.TICKET_TEST_APPLICATION_ID,
    DISCORD_GUILD_ID: s.TICKET_TEST_GUILD_ID, DISCORD_TICKET_CATEGORY_ID: s.TICKET_TEST_CATEGORY_ID,
    DISCORD_PANEL_CHANNEL_ID: s.TICKET_TEST_PANEL_ID, DISCORD_DEVELOPER_ROLE_ID: s.TICKET_TEST_DEVELOPER_ROLE_ID,
    DISCORD_STUDENT_ROLE_ID: s.TICKET_TEST_STUDENT_ROLE_ID, TICKET_DB_PATH: 'DO-NOT-OPEN.sqlite',
    NODE_OPTIONS: '--import malicious.js', UNRELATED_SECRET: 'DO-NOT-FORWARD',
  };
  const parent = { ...source, TICKET_TEST_BOT_TOKEN: 'WRONG', TICKET_TEST_DB_PATH: 'WRONG', SystemRoot: 'C:\\Windows' };
  const env = childEnvironment(parent, source, s.TICKET_TEST_OWNER_ID);
  assert.equal(env.TICKET_TEST_BOT_TOKEN, s.TICKET_TEST_BOT_TOKEN);
  assert.equal(env.SystemRoot, parent.SystemRoot);
  assert.ok(Object.keys(env).every(key => key.startsWith('TICKET_TEST_') || key === 'SystemRoot'));
  assert.equal(env.TICKET_TEST_DB_PATH, undefined);
  assert.ok(!JSON.stringify(env).includes('DO-NOT-'));
  assert.throws(() => childEnvironment(parent, { ...source, DISCORD_BOT_TOKEN: '' }, s.TICKET_TEST_OWNER_ID), /required_settings/);
});

test('single-user sanitized child dry-run is offline and leaves production-shaped reservations unchanged', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const path = join(root, 'production.sqlite');
    const production = new Store(path, 60_000);
    production.reserve(settings().TICKET_TEST_GUILD_ID, settings().TICKET_TEST_OWNER_ID);
    production.reserve(settings().TICKET_TEST_GUILD_ID, settings().TICKET_TEST_OTHER_STUDENT_ID);
    production.close();
    const before = readFileSync(path);
    const s = settings();
    const env = childEnvironment(process.env, {
      DISCORD_BOT_TOKEN: s.TICKET_TEST_BOT_TOKEN, DISCORD_APPLICATION_ID: s.TICKET_TEST_APPLICATION_ID,
      DISCORD_GUILD_ID: s.TICKET_TEST_GUILD_ID, DISCORD_TICKET_CATEGORY_ID: s.TICKET_TEST_CATEGORY_ID,
      DISCORD_PANEL_CHANNEL_ID: s.TICKET_TEST_PANEL_ID, DISCORD_DEVELOPER_ROLE_ID: s.TICKET_TEST_DEVELOPER_ROLE_ID,
      DISCORD_STUDENT_ROLE_ID: s.TICKET_TEST_STUDENT_ROLE_ID, TICKET_DB_PATH: path,
    }, s.TICKET_TEST_OWNER_ID);
    const child = spawn(process.execPath, ['scripts/integration-test.ts', '--dry-run', '--allow-existing-guild', '--single-user'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', chunk => { output += String(chunk); });
    child.stderr.on('data', chunk => { output += String(chunk); });
    const [code] = await once(child, 'exit');
    assert.equal(code, 0);
    assert.match(output, /DRY-RUN/);
    assert.match(output, /NOT_TESTED second_student_actual_visibility/);
    for (const value of [s.TICKET_TEST_BOT_TOKEN, s.TICKET_TEST_OWNER_ID, path]) assert.ok(!output.includes(value));
    assert.deepEqual(readFileSync(path), before);
  } finally { rmSync(root, { recursive: true }); }
});

test('OFFLINE single-user accepts actual Student, Developer and administrator without inventing other accounts', async t => {
  const lines: string[] = [];
  t.mock.method(console, 'log', (line: string) => lines.push(line));
  for (const role of ['student', 'developer', 'administrator'] as const) {
    const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
    try {
      const f = fakeDiscord(true, true); const run = createRun(root, f.config);
      if (role !== 'student') f.owner.roles.cache.clear();
      if (role === 'developer') f.owner.roles.cache.set(f.config.cfg.developerRole, {});
      if (role === 'administrator') f.owner.permissions.add(P.Administrator);
      const set = f.channel.permissionOverwrites.set;
      t.mock.method(f.channel.permissionOverwrites, 'set', async (...args: Parameters<typeof set>) => {
        const db = new Store(run.database, 60_000);
        try { assert.equal(db.active(f.config.cfg.guild, f.config.owner)?.channel, f.channel.id); }
        finally { db.close(); }
        return set(...args);
      });
      await runLive(f.client, f.config, run, 'execute');
      assert.deepEqual(f.stats(), { creates: 1, patches: 1, deletes: 0 });
      await assert.rejects(runLive(f.client, f.config, run, 'execute'), /fresh_run/);
      assert.equal(f.stats().creates, 1);
      await runLive(f.client, f.config, run, 'cleanup');
      assert.equal(f.stats().deletes, 1);
    } finally { rmSync(root, { recursive: true }); }
  }
  assert.ok(lines.some(line => line.includes('NOT_TESTED second_student_actual_visibility')));
  assert.ok(lines.some(line => line.includes('NOT_TESTED single_user_privacy_isolation')));
  assert.ok(!lines.join('').includes('other_student_denied'));
  assert.ok(!lines.join('').includes(settings().TICKET_TEST_OWNER_ID));
  assert.ok(!lines.join('').includes(settings().TICKET_TEST_BOT_TOKEN));
});

test('OFFLINE single-user rejects unqualified human and retains failed creation or finalization', async t => {
  t.mock.method(console, 'log', () => {});
  for (const defect of ['role', 'create', 'patch'] as const) {
    const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
    try {
      const f = fakeDiscord(true, true); const run = createRun(root, f.config);
      if (defect === 'role') f.owner.roles.cache.clear();
      if (defect === 'create') f.ambiguousCreate();
      if (defect === 'patch') f.failPatch();
      await assert.rejects(runLive(f.client, f.config, run, 'execute'));
      assert.equal(f.stats().creates, defect === 'role' ? 0 : 1);
      assert.equal(f.stats().deletes, 0);
      assert.equal(readRun(root, run.id, f.config).manifest.deleted, false);
      assert.throws(() => createRun(root, f.config), /pending_run/);
      if (defect === 'create') {
        await runLive(f.client, f.config, run, 'resume');
        assert.deepEqual(f.stats(), { creates: 1, patches: 1, deletes: 0 });
      }
    } finally { rmSync(root, { recursive: true }); }
  }
});

test('OFFLINE existing guild: isolated marker, tampering blocks writes, separate cleanup', async t => {
  t.mock.method(console, 'log', () => {});
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const f = fakeDiscord(true); const run = createRun(root, f.config);
    await runLive(f.client, f.config, run, 'execute');
    assert.equal(f.channel.name, `test-ticket-${run.id}`);
    assert.equal(f.channel.topic, `aeust-integration:v1:${run.id}:${run.manifest.ticket}`);
    assert.deepEqual(f.stats(), { creates: 1, patches: 1, deletes: 0 });
    const topic = f.channel.topic;
    f.channel.topic = `aeust-ticket:v1:${run.manifest.ticket}`;
    await assert.rejects(runLive(f.client, f.config, run, 'resume'));
    await assert.rejects(runLive(f.client, f.config, run, 'cleanup'));
    assert.deepEqual(f.stats(), { creates: 1, patches: 1, deletes: 0 });
    f.channel.topic = topic;
    await runLive(f.client, f.config, run, 'cleanup');
    assert.equal(f.stats().deletes, 1);
    assert.equal(readFileSync(run.database).length > 0, true);
  } finally { rmSync(root, { recursive: true }); }
});

test('OFFLINE existing guild: ambiguous create is retained and never retried', async t => {
  t.mock.method(console, 'log', () => {});
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const f = fakeDiscord(true); const run = createRun(root, f.config); f.ambiguousCreate();
    await assert.rejects(runLive(f.client, f.config, run, 'execute'));
    await assert.rejects(runLive(f.client, f.config, run, 'execute'));
    assert.deepEqual(f.stats(), { creates: 1, patches: 0, deletes: 0 });
    assert.throws(() => createRun(root, f.config), /pending_run/);
    const set = f.channel.permissionOverwrites.set;
    t.mock.method(f.channel.permissionOverwrites, 'set', async (...args: Parameters<typeof set>) => {
      const db = new Store(run.database, 60_000);
      try { assert.equal(db.active(f.config.cfg.guild, f.config.owner)?.channel, f.channel.id); }
      finally { db.close(); }
      return set(...args);
    });
    await runLive(f.client, f.config, readRun(root, run.id, f.config), 'resume');
    assert.deepEqual(f.stats(), { creates: 1, patches: 1, deletes: 0 });
  } finally { rmSync(root, { recursive: true }); }
});

test('OFFLINE existing guild: unsafe role hierarchy and guild permissions prevent creation', async t => {
  t.mock.method(console, 'log', () => {});
  for (const defect of ['hierarchy', 'permissions', 'role'] as const) {
    const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
    try {
      const f = fakeDiscord(true); const run = createRun(root, f.config);
      if (defect === 'hierarchy') f.bot.roles.highest.comparePositionTo = () => 0;
      if (defect === 'permissions') f.bot.permissions.remove(P.ManageRoles);
      if (defect === 'role') f.roles.get(f.config.cfg.developerRole)!.permissions.add(P.Administrator);
      await assert.rejects(runLive(f.client, f.config, run, 'execute'));
      assert.deepEqual(f.stats(), { creates: 0, patches: 0, deletes: 0 });
    } finally { rmSync(root, { recursive: true }); }
  }
});

test('OFFLINE existing guild: unexpected overwrites block resume without repair or deletion', async t => {
  t.mock.method(console, 'log', () => {});
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const f = fakeDiscord(true); const run = createRun(root, f.config);
    await runLive(f.client, f.config, run, 'execute');
    f.channel.permissionOverwrites.cache.set(f.config.other, {
      id: f.config.other, type: 1, allow: new PermissionsBitField(P.ViewChannel), deny: new PermissionsBitField(),
    });
    await assert.rejects(runLive(f.client, f.config, run, 'resume'));
    assert.deepEqual(f.stats(), { creates: 1, patches: 1, deletes: 0 });
    assert.equal(readRun(root, run.id, f.config).manifest.deleted, false);
  } finally { rmSync(root, { recursive: true }); }
});

test('test databases use generated paths, reject existing pending run and bind configuration', () => {
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const config = parseIntegrationConfig(settings());
    const run = createRun(root, config);
    assert.ok(run.database.startsWith(root));
    assert.equal(readRun(root, run.id, config).database, run.database);
    assert.throws(() => createRun(root, config), /pending_run/);
    const changed = parseIntegrationConfig({ ...settings(), TICKET_TEST_GUILD_ID: '300000000000000002' });
    assert.throws(() => readRun(root, run.id, changed), /run_binding/);
    assert.throws(() => readRun(root, '../production', config));
  } finally { rmSync(root, { recursive: true }); }
});

test('database path guards reject hard links to other files', () => {
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const original = join(root, 'original');
    writeFileSync(original, 'do not touch');
    const linked = join(root, 'linked'); linkSync(original, linked);
    assert.throws(() => assertRegularFile(linked), /unsafe_file/);
  } finally { rmSync(root, { recursive: true }); }
});

test('exclusive runner lock blocks concurrent runs and releases cleanly', () => {
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const unlock = lockRunner(root);
    try { assert.throws(() => lockRunner(root), /runner_locked/); }
    finally { unlock(); }
    lockRunner(root)();
  } finally { rmSync(root, { recursive: true }); }
});

test('runner lock releases after a real child-process termination', { timeout: 15_000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  const module = new URL('../scripts/integration-support.ts', import.meta.url).href;
  const code = `import { lockRunner } from ${JSON.stringify(module)}; lockRunner(${JSON.stringify(root)}); process.stdout.write('locked'); setInterval(() => {}, 1000);`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    await once(child.stdout, 'data');
    assert.throws(() => lockRunner(root), /runner_locked/);
    const exited = once(child, 'exit'); child.kill(); await exited;
    lockRunner(root)();
  } finally {
    if (child.exitCode === null && child.signalCode === null) { const exited = once(child, 'exit'); child.kill(); await exited; }
    rmSync(root, { recursive: true });
  }
});

test('run stamp rejects a substituted database before normal Store initialization', () => {
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const config = parseIntegrationConfig(settings()); const run = createRun(root, config);
    const db = new Store(run.database, 60_000);
    try { db.db.prepare('UPDATE integration_run SET id=?').run('different-run'); }
    finally { db.close(); }
    assert.throws(() => readRun(root, run.id, config), /database_provenance/);
  } finally { rmSync(root, { recursive: true }); }
});

test('offline dry-run and refused confirmation do not expose settings or invoke Discord', async t => {
  const lines: string[] = [];
  t.mock.method(console, 'log', (message: string) => { lines.push(message); });
  await main([], settings());
  assert.ok(lines.some(line => line.startsWith('DRY-RUN')));
  assert.ok(!lines.join('').includes('test-only-secret') && !lines.join('').includes(settings().TICKET_TEST_OWNER_ID));
  // Node test runner has no interactive stdin; explicit execute must still fail closed.
  if (!process.stdin.isTTY || !process.stdout.isTTY) await assert.rejects(main(['--execute'], settings()), /interactive_terminal_required/);
});

// Entire transport below is OFFLINE. These tests verify orchestration, not Discord.
function fakeDiscord(existingGuild = false, singleUser = false) {
  const env = settings();
  if (existingGuild) { env.TICKET_TEST_PRODUCTION_GUILD_ID = env.TICKET_TEST_GUILD_ID; env.TICKET_TEST_PRODUCTION_APPLICATION_ID = env.TICKET_TEST_APPLICATION_ID; }
  const config = parseIntegrationConfig(env, existingGuild, singleUser);
  const c = config.cfg;
  const botId = '100000000000000010';
  const makeMember = (id: string, roles: string[], bot = false) => ({
    id, guild: { id: c.guild }, user: { bot }, permissions: new PermissionsBitField(bot ? botPermissions : basic),
    roles: { cache: new Collection(roles.map(role => [role, {}])), highest: { comparePositionTo: () => 1 } },
  });
  const bot = makeMember(botId, [], true);
  const owner = makeMember(config.owner, [c.studentRole]);
  const developer = makeMember(config.developer, [c.developerRole]);
  const other = makeMember(config.other, [c.studentRole]);
  const members = new Map([bot, owner, developer, other].map(member => [member.id, member]));
  const roles = new Collection([c.guild, c.developerRole, c.studentRole].map(id => [id, { id, managed: false, permissions: new PermissionsBitField() }]));
  type InputOverwrite = { id: string; type: number; allow: bigint; deny: bigint };
  const cache = new Collection<string, { id: string; type: number; allow: PermissionsBitField; deny: PermissionsBitField }>();
  const setOverwrites = (entries: InputOverwrite[]) => { cache.clear(); for (const entry of entries) cache.set(entry.id, { ...entry, allow: new PermissionsBitField(entry.allow), deny: new PermissionsBitField(entry.deny) }); };
  let creates = 0, patches = 0, deletes = 0, exists = false, failPatch = false, ambiguousCreate = false;
  const channel = {
    id: '100000000000000011', guildId: c.guild, type: ChannelType.GuildText, parentId: c.category, topic: '', name: '',
    permissionOverwrites: { cache, set: async (entries: InputOverwrite[]) => {
      patches++;
      if (failPatch || entries.some(o => ((o.allow | o.deny) & P.ManageRoles) !== 0n)) {
        throw new DiscordAPIError({ code: 50013, message: 'PRIVATE' }, 50013, 403, 'PATCH', 'https://SECRET', {});
      }
      setOverwrites(entries);
    } },
    permissionsFor: (member: ReturnType<typeof makeMember>) => {
      let value = member.permissions.bitfield;
      const everyone = cache.get(c.guild); if (everyone) value = (value & ~everyone.deny.bitfield) | everyone.allow.bitfield;
      for (const overwrite of cache.values()) if (overwrite.id !== c.guild && (overwrite.id === member.id || member.roles?.cache.has(overwrite.id))) value = (value & ~overwrite.deny.bitfield) | overwrite.allow.bitfield;
      return new PermissionsBitField(value);
    },
    delete: async () => { deletes++; exists = false; },
  };
  const guild = {
    id: c.guild, ownerId: '100000000000000099', roles: { fetch: async () => roles },
    members: { fetchMe: async () => bot, fetch: async ({ user }: { user: string }) => members.get(user)! },
    channels: {
      create: async (data: { name: string; topic: string; permissionOverwrites: InputOverwrite[] }) => { creates++; exists = true; channel.topic = data.topic; channel.name = data.name; setOverwrites(data.permissionOverwrites); if (ambiguousCreate) throw new Error('SECRET response'); return channel; },
      fetch: async (id?: string) => {
        if (!id) return new Collection(exists ? [[channel.id, channel]] : []);
        if (id === c.category || id === c.panel) return { guildId: c.guild, type: id === c.category ? ChannelType.GuildCategory : ChannelType.GuildText, permissionsFor: () => new PermissionsBitField(botPermissions) };
        if (id === channel.id && exists) return channel;
        throw new DiscordAPIError({ code: 10003, message: 'PRIVATE' }, 10003, 404, 'GET', 'https://SECRET', {});
      },
    },
  };
  const client = {
    user: { id: botId }, application: { id: c.application },
    guilds: { fetch: async (id?: string) => id ? guild : new Collection([[guild.id, guild]]) },
    rest: { get: async () => { throw new DiscordAPIError({ code: 50035, message: 'PRIVATE' }, 50035, 400, 'GET', 'https://SECRET', {}); } },
  } as unknown as Client;
  return { client, config, bot, owner, channel, roles, ambiguousCreate: () => { ambiguousCreate = true; }, stats: () => ({ creates, patches, deletes }), disappear: () => { exists = false; }, failPatch: () => { failPatch = true; }, allowPatch: () => { failPatch = false; } };
}

test('OFFLINE second-stage 50013 preserves SQLite and same channel for single-user resume', async t => {
  t.mock.method(console, 'log', () => {});
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const f = fakeDiscord(true, true); const run = createRun(root, f.config);
    f.failPatch();
    await assert.rejects(runLive(f.client, f.config, run, 'execute'), error => {
      assert.deepEqual(diagnostic(error, 'service'), { stage: 'channel_secure', type: 'discord_api', code: 50013 });
      return true;
    });
    const readTicket = () => {
      const store = new Store(run.database, 60_000);
      try { return store.active(f.config.cfg.guild, f.config.owner); }
      finally { store.close(); }
    };
    const before = readTicket();
    assert.equal(before?.state, 'open');
    assert.equal(before?.channel, f.channel.id);
    assert.equal(f.channel.permissionOverwrites.cache.size, 2);
    assert.deepEqual(f.stats(), { creates: 1, patches: 1, deletes: 0 });
    f.allowPatch();
    await runLive(f.client, f.config, readRun(root, run.id, f.config), 'resume');
    assert.equal(readTicket()?.id, before?.id);
    assert.equal(readTicket()?.channel, before?.channel);
    assert.deepEqual(f.stats(), { creates: 1, patches: 2, deletes: 0 });
    assert.equal(f.channel.permissionsFor(f.owner).has(basic), true);
  } finally { rmSync(root, { recursive: true }); }
});

test('OFFLINE transport: one create, persisted ID, recovery, explicit cleanup of only that ticket', async t => {
  t.mock.method(console, 'log', () => {});
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const f = fakeDiscord(); const run = createRun(root, f.config);
    await runLive(f.client, f.config, run, 'execute');
    assert.deepEqual(f.stats(), { creates: 1, patches: 1, deletes: 0 });
    const db = new Store(run.database, 60_000);
    try { assert.equal(db.active(f.config.cfg.guild, f.config.owner)?.channel, '100000000000000011'); }
    finally { db.close(); }
    await runLive(f.client, f.config, readRun(root, run.id, f.config), 'cleanup');
    assert.equal(f.stats().deletes, 1);
    assert.equal(JSON.parse(readFileSync(join(run.directory, 'manifest.json'), 'utf8')).deleted, true);
    // Failure probe reservations are retained, even after main-channel cleanup.
    const failure = new Store(run.failureDatabase, 60_000);
    try { assert.equal(failure.active(f.config.cfg.guild, f.config.owner)?.state, 'creating'); }
    finally { failure.close(); }
  } finally { rmSync(root, { recursive: true }); }
});

test('OFFLINE transport: failed finalization and missing channel never release or delete ticket', async t => {
  t.mock.method(console, 'log', () => {});
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const f = fakeDiscord(); const run = createRun(root, f.config); f.failPatch();
    await assert.rejects(runLive(f.client, f.config, run, 'execute'));
    f.disappear();
    await assert.rejects(runLive(f.client, f.config, readRun(root, run.id, f.config), 'resume'), /lock_preserved/);
    await assert.rejects(runLive(f.client, f.config, readRun(root, run.id, f.config), 'cleanup'), /known_matching_channel/);
    const db = new Store(run.database, 60_000);
    try { assert.equal(db.active(f.config.cfg.guild, f.config.owner)?.state, 'open'); }
    finally { db.close(); }
    assert.equal(f.stats().creates, 1); assert.equal(f.stats().deletes, 0);
    assert.throws(() => createRun(root, f.config), /pending_run/);
  } finally { rmSync(root, { recursive: true }); }
});

test('OFFLINE transport: Administrator blocks all mutations; empty-run cleanup is bookkeeping only', async t => {
  t.mock.method(console, 'log', () => {});
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const f = fakeDiscord(); const run = createRun(root, f.config);
    f.bot.permissions.add(P.Administrator);
    await assert.rejects(runLive(f.client, f.config, run, 'execute'), /administrator/);
    assert.deepEqual(f.stats(), { creates: 0, patches: 0, deletes: 0 });
    f.bot.permissions.remove(P.Administrator);
    await runLive(f.client, f.config, readRun(root, run.id, f.config), 'cleanup');
    assert.deepEqual(f.stats(), { creates: 0, patches: 0, deletes: 0 });
  } finally { rmSync(root, { recursive: true }); }
});

test('OFFLINE transport: cleanup can finish confirmed closed bookkeeping without another delete', async t => {
  t.mock.method(console, 'log', () => {});
  const root = mkdtempSync(join(tmpdir(), 'ticket-integration-'));
  try {
    const f = fakeDiscord(); const run = createRun(root, f.config);
    await runLive(f.client, f.config, run, 'execute');
    // Arrange the interruption boundary: successful DELETE and closed DB, before finishRun.
    f.disappear();
    const db = new Store(run.database, 60_000);
    try { db.closed(run.manifest.ticket!); } finally { db.close(); }
    await runLive(f.client, f.config, readRun(root, run.id, f.config), 'cleanup');
    assert.equal(f.stats().deletes, 0);
    assert.equal(JSON.parse(readFileSync(join(run.directory, 'manifest.json'), 'utf8')).deleted, true);
  } finally { rmSync(root, { recursive: true }); }
});
