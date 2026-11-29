import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { hiddenInput } from './integration-input.ts';
import { parseMode, parseIntegrationConfig, requireSafe, SafetyError } from './integration-support.ts';

// Explicit allowlist: no inherited NODE_OPTIONS, DISCORD_*, DB paths, npm
// settings, loader options, or unrelated secrets can enter the child.
export function childEnvironment(parent: NodeJS.ProcessEnv, source: NodeJS.ProcessEnv, owner: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const key of ['SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'TERM']) {
    if (parent[key]) env[key] = parent[key];
  }
  const mapping: Record<string, string> = {
    BOT_TOKEN: 'DISCORD_BOT_TOKEN', APPLICATION_ID: 'DISCORD_APPLICATION_ID',
    GUILD_ID: 'DISCORD_GUILD_ID', CATEGORY_ID: 'DISCORD_TICKET_CATEGORY_ID',
    PANEL_ID: 'DISCORD_PANEL_CHANNEL_ID', DEVELOPER_ROLE_ID: 'DISCORD_DEVELOPER_ROLE_ID',
    STUDENT_ROLE_ID: 'DISCORD_STUDENT_ROLE_ID',
    PRODUCTION_APPLICATION_ID: 'DISCORD_APPLICATION_ID', PRODUCTION_GUILD_ID: 'DISCORD_GUILD_ID',
  };
  for (const [target, key] of Object.entries(mapping)) env[`TICKET_TEST_${target}`] = source[key];
  env.TICKET_TEST_OWNER_ID = owner;
  parseIntegrationConfig(env, true, true);
  return env;
}

export async function launch(args = process.argv.slice(2)): Promise<void> {
  const mode = parseMode(args);
  requireSafe(!process.env.NODE_OPTIONS && !process.execArgv.some(arg => arg.startsWith('--env-file') || arg === '--import' || arg === '--require'), 'node_preload_forbidden');
  let env: NodeJS.ProcessEnv;
  if (mode.singleUser && mode.kind !== 'help') {
    // Parse as data only: does not populate process.env, expand variables, or
    // import production config/main. Ignore every non-allowlisted .env key.
    let source: NodeJS.ProcessEnv;
    try { source = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8')); }
    catch { throw new SafetyError('integration_env_file_unreadable'); }
    const owner = process.env.TICKET_TEST_OWNER_ID?.trim() || source.TICKET_TEST_OWNER_ID?.trim() ||
      (await hiddenInput('Enter your Discord user ID (hidden; not stored in shell history):\n> ', { required: true })).trim();
    env = childEnvironment(process.env, source, owner);
  } else {
    // Preserve the original explicit test-settings workflow; never forward
    // production variables even in this path.
    requireSafe(!Object.keys(process.env).some(key => key.startsWith('DISCORD_') || key === 'TICKET_DB_PATH' || key === 'TICKET_TEST_DB_PATH'), 'production_environment_forbidden');
    env = {};
    for (const [key, value] of Object.entries(process.env)) {
      if (['SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'TERM'].includes(key) || key.startsWith('TICKET_TEST_')) env[key] = value;
    }
  }
  const child = spawn(process.execPath, [fileURLToPath(new URL('./integration-test.ts', import.meta.url)), ...args], {
    env, stdio: 'inherit', shell: false, windowsHide: true,
  });
  const code = await new Promise<number>((resolve, reject) => {
    child.once('error', () => reject(new SafetyError('integration_child_failed')));
    child.once('exit', code => resolve(code ?? 1));
  });
  process.exitCode = code;
}

if (import.meta.main) launch().catch(error => {
  console.error(error instanceof SafetyError ? error.message : 'integration_launcher_failed');
  process.exitCode = 1;
});
