import { randomUUID } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Config } from '../src/config.ts';

export class SafetyError extends Error {}
export function requireSafe(condition: unknown, code: string): asserts condition {
  if (!condition) throw new SafetyError(code);
}
export interface IntegrationConfig {
  existingGuild: boolean; singleUser: boolean;
  cfg: Config; owner: string; developer: string; other: string;
  productionGuild: string; productionApplication: string;
}
const fields = [
  'APPLICATION_ID', 'GUILD_ID', 'PRODUCTION_APPLICATION_ID', 'PRODUCTION_GUILD_ID',
  'CATEGORY_ID', 'PANEL_ID', 'DEVELOPER_ROLE_ID', 'STUDENT_ROLE_ID', 'OWNER_ID', 'DEVELOPER_ID', 'OTHER_STUDENT_ID',
] as const;
export function parseIntegrationConfig(env: NodeJS.ProcessEnv, existingGuild = false, singleUser = false): IntegrationConfig {
  // Refuse contaminated shells. Never load .env or use production defaults.
  requireSafe(!Object.keys(env).some(key => key.startsWith('DISCORD_') || key === 'TICKET_DB_PATH' || key === 'TICKET_TEST_DB_PATH'), 'production_environment_forbidden');
  requireSafe(!singleUser || existingGuild, 'existing_guild_required');
  const requiredFields = fields.filter(field => !singleUser || (field !== 'DEVELOPER_ID' && field !== 'OTHER_STUDENT_ID'));
  const missing: string[] = [];
  if (!env.TICKET_TEST_BOT_TOKEN?.trim()) missing.push('TICKET_TEST_BOT_TOKEN');
  for (const field of requiredFields) if (!/^[1-9]\d{16,19}$/.test(env[`TICKET_TEST_${field}`]?.trim() ?? '')) missing.push(`TICKET_TEST_${field}`);
  requireSafe(missing.length === 0, `required_settings:${missing.join(',')}`);
  const get = (field: typeof fields[number]) => env[`TICKET_TEST_${field}`]?.trim() ?? '';
  if (existingGuild) requireSafe(get('GUILD_ID') === get('PRODUCTION_GUILD_ID') && get('APPLICATION_ID') === get('PRODUCTION_APPLICATION_ID'), 'existing_identity_mismatch');
  else requireSafe(get('GUILD_ID') !== get('PRODUCTION_GUILD_ID') && get('APPLICATION_ID') !== get('PRODUCTION_APPLICATION_ID'), 'production_identity_forbidden');
  const distinct = ['GUILD_ID', 'CATEGORY_ID', 'PANEL_ID', 'DEVELOPER_ROLE_ID', 'STUDENT_ROLE_ID', 'OWNER_ID', 'DEVELOPER_ID', 'OTHER_STUDENT_ID'] as const;
  const identities = distinct.filter(field => requiredFields.includes(field));
  requireSafe(new Set(identities.map(get)).size === identities.length, 'test_identities_must_differ');
  return {
    existingGuild, singleUser,
    cfg: { token: env.TICKET_TEST_BOT_TOKEN!.trim(), application: get('APPLICATION_ID'), guild: get('GUILD_ID'), category: get('CATEGORY_ID'), panel: get('PANEL_ID'), developerRole: get('DEVELOPER_ROLE_ID'), studentRole: get('STUDENT_ROLE_ID'), database: '', cooldown: 60_000, retention: 30 },
    owner: get('OWNER_ID'), developer: singleUser ? '' : get('DEVELOPER_ID'), other: singleUser ? '' : get('OTHER_STUDENT_ID'),
    productionGuild: get('PRODUCTION_GUILD_ID'), productionApplication: get('PRODUCTION_APPLICATION_ID'),
  };
}
export type Mode = ({ kind: 'dry-run' } | { kind: 'execute' } | { kind: 'help' } | { kind: 'resume' | 'cleanup'; id: string }) & { existingGuild?: boolean; singleUser?: boolean };
const runIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export function parseMode(args: string[]): Mode {
  if (args.includes('--single-user')) {
    requireSafe(args.filter(arg => arg === '--single-user').length === 1, 'invalid_arguments');
    requireSafe(args.includes('--allow-existing-guild'), 'existing_guild_required');
    return { ...parseMode(args.filter(arg => arg !== '--single-user')), singleUser: true };
  }
  if (args.includes('--allow-existing-guild')) {
    requireSafe(args.filter(arg => arg === '--allow-existing-guild').length === 1, 'invalid_arguments');
    return { ...parseMode(args.filter(arg => arg !== '--allow-existing-guild')), existingGuild: true };
  }
  if (args.length === 0 || (args.length === 1 && args[0] === '--dry-run')) return { kind: 'dry-run' };
  if (args.length === 1 && args[0] === '--help') return { kind: 'help' };
  if (args.length === 1 && args[0] === '--execute') return { kind: 'execute' };
  if (args.length === 2 && (args[0] === '--resume' || args[0] === '--cleanup') && runIdPattern.test(args[1]!)) return { kind: args[0] === '--resume' ? 'resume' : 'cleanup', id: args[1]! };
  throw new SafetyError('invalid_arguments');
}
export function confirmationMatches(action: 'CREATE' | 'RESUME' | 'DELETE', id: string, answer: string, tty: boolean): boolean {
  return tty && answer === `${action} TEST TICKET ${id}`;
}
const binding = (c: IntegrationConfig) => [c.cfg.application, c.cfg.guild, c.cfg.category, c.cfg.panel, c.cfg.developerRole, c.cfg.studentRole, c.owner, c.developer, c.other, c.productionGuild, c.productionApplication, String(c.existingGuild), ...(c.singleUser ? ['single-user'] : [])];
interface Manifest { version: 1; id: string; binding: string[]; ticket: string | null; deleted: boolean }
export interface RunFiles { id: string; root: string; directory: string; database: string; failureDatabase: string; manifest: Manifest }
export function assertRegularFile(path: string): void {
  const stat = lstatSync(path);
  requireSafe(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1, 'unsafe_file');
}
function directory(path: string): void {
  const stat = lstatSync(path);
  requireSafe(stat.isDirectory() && !stat.isSymbolicLink(), 'unsafe_directory');
}
function exclusive(path: string, content: string): void {
  const fd = openSync(path, 'wx', 0o600);
  try { writeFileSync(fd, content); } finally { closeSync(fd); }
}
function files(root: string, id: string, manifest: Manifest): RunFiles {
  const dir = join(root, id);
  return { root, id, directory: dir, database: join(dir, 'tickets.sqlite'), failureDatabase: join(dir, 'api-failure.sqlite'), manifest };
}
function stamp(path: string, id: string): void {
  exclusive(path, '');
  const db = new DatabaseSync(path);
  try { db.exec('CREATE TABLE integration_run (id TEXT PRIMARY KEY)'); db.prepare('INSERT INTO integration_run VALUES (?)').run(id); }
  finally { db.close(); }
}
export function createRun(root: string, config: IntegrationConfig, id: string = randomUUID()): RunFiles {
  requireSafe(runIdPattern.test(id), 'invalid_run');
  mkdirSync(root, { recursive: true, mode: 0o700 }); directory(root);
  requireSafe(!existsSync(join(root, 'active-run')), 'pending_run_requires_resume');
  const manifest: Manifest = { version: 1, id, binding: binding(config), ticket: null, deleted: false };
  const run = files(root, id, manifest);
  mkdirSync(run.directory, { mode: 0o700 });
  exclusive(join(run.directory, 'manifest.json'), JSON.stringify(manifest));
  stamp(run.database, id); stamp(run.failureDatabase, id);
  exclusive(join(root, 'active-run'), id); // No active run until all local files exist.
  return run;
}
export function readRun(root: string, id: string, config: IntegrationConfig): RunFiles {
  requireSafe(runIdPattern.test(id), 'invalid_run'); directory(root); directory(join(root, id));
  const active = join(root, 'active-run'); assertRegularFile(active);
  requireSafe(readFileSync(active, 'utf8') === id, 'run_not_active');
  const path = join(root, id, 'manifest.json'); assertRegularFile(path);
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as Manifest;
  requireSafe(manifest.version === 1 && manifest.id === id && typeof manifest.deleted === 'boolean' && (manifest.ticket === null || runIdPattern.test(manifest.ticket)), 'invalid_manifest');
  requireSafe(JSON.stringify(manifest.binding) === JSON.stringify(binding(config)), 'run_binding_mismatch');
  const run = files(root, id, manifest);
  for (const database of [run.database, run.failureDatabase]) {
    assertRegularFile(database);
    for (const suffix of ['-wal', '-shm', '-journal']) if (existsSync(database + suffix)) assertRegularFile(database + suffix);
    const db = new DatabaseSync(database, { readOnly: true });
    try {
      const rows = db.prepare('SELECT id FROM integration_run').all();
      requireSafe(rows.length === 1 && rows[0]!.id === id, 'database_provenance_mismatch');
    } finally { db.close(); }
  }
  return run;
}
export function recordTicket(run: RunFiles, ticket: string): void {
  requireSafe(runIdPattern.test(ticket) && (run.manifest.ticket === null || run.manifest.ticket === ticket), 'ticket_binding_mismatch');
  run.manifest.ticket = ticket;
  const path = join(run.directory, 'manifest.json'); assertRegularFile(path);
  writeFileSync(path, JSON.stringify(run.manifest));
}
export function finishRun(run: RunFiles): void {
  const path = join(run.directory, 'manifest.json'); assertRegularFile(path);
  const active = join(run.root, 'active-run'); assertRegularFile(active);
  requireSafe(readFileSync(active, 'utf8') === run.id, 'run_not_active');
  run.manifest.deleted = true; writeFileSync(path, JSON.stringify(run.manifest));
  unlinkSync(active); // Only bookkeeping; retain both DBs and all test evidence.
}
export function lockRunner(root: string): () => void {
  mkdirSync(root, { recursive: true, mode: 0o700 }); directory(root);
  const lock = join(root, 'runner.sqlite');
  if (!existsSync(lock)) {
    try { exclusive(lock, ''); }
    catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error; }
  }
  assertRegularFile(lock);
  for (const suffix of ['-journal', '-wal', '-shm']) if (existsSync(lock + suffix)) assertRegularFile(lock + suffix);
  const db = new DatabaseSync(lock);
  try {
    // OS-backed SQLite lock releases on process death; no stale PID/lock-file bypass.
    db.exec('PRAGMA busy_timeout=0; BEGIN EXCLUSIVE');
    requireSafe(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table'").get()?.n === 0, 'unsafe_runner_database');
    return () => { try { db.exec('ROLLBACK'); } finally { db.close(); } };
  } catch { db.close(); throw new SafetyError('runner_locked_or_unsafe'); }
}
