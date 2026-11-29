import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const backend = path.join(root, 'backend');
const wrangler = path.join(backend, 'tooling/node_modules/wrangler/bin/wrangler.js');
mkdirSync(path.join(root, '.local'), { recursive: true });
const state = mkdtempSync(path.join(root, '.local/d1-test-'));
const persist = path.join(state, 'state');
async function run(args) {
  return await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [wrangler, ...args], { cwd: backend, windowsHide: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: 'true' } });
    let output = '';
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { output += data; });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve(output) : reject(new Error(output)));
  });
}
await run(['d1', 'migrations', 'apply', 'aeust-life-local', '--local', '--persist-to', persist]);
await run(['d1', 'migrations', 'apply', 'aeust-life-local', '--local', '--persist-to', persist]);
const sqlFile = path.join(state, 'check.sql');
writeFileSync(sqlFile, "INSERT INTO feedback (id,type,content) VALUES ('d1-verification','idea','本機 D1 migration 整合測試'); INSERT OR IGNORE INTO feedback (id,type,content) VALUES ('d1-verification','idea','此重複寫入不得產生新資料'); INSERT INTO feedback(id,type,content) VALUES ('challenge-v1:local-delete-probe','idea','本機刪除之後防止重放的合成資料'); DELETE FROM feedback WHERE id='challenge-v1:local-delete-probe'; INSERT OR IGNORE INTO feedback(id,type,content) VALUES ('challenge-v1:local-delete-probe','idea','此重放資料不得重新寫入資料庫'); SELECT count(*) AS total FROM feedback;\n", 'utf8');
const output = await run(['d1', 'execute', 'aeust-life-local', '--local', '--persist-to', persist, '--file', sqlFile, '--json']);
const data = JSON.parse(output);
assert.equal(data.at(-1)?.results?.[0]?.total, 1);
const duplicateOutput = await run(['d1', 'execute', 'aeust-life-local', '--local', '--persist-to', persist, '--command', "INSERT OR IGNORE INTO feedback (id,type,content) VALUES ('d1-verification','idea','此重複寫入不得產生新資料')", '--json']);
const duplicate = JSON.parse(duplicateOutput);
assert.equal(duplicate[0]?.success, true);
// CLI JSON omits changes; exercise the actual Worker binding rather than infer its shape.
const { getPlatformProxy } = createRequire(import.meta.url)('../backend/tooling/node_modules/wrangler');
const proxy = await getPlatformProxy({ configPath: path.join(backend, 'wrangler.jsonc'), persist: false, remoteBindings: false, envFiles: [] });
try {
  const binding = proxy.env.DB;
  await binding.prepare('CREATE TABLE replay_probe(id TEXT PRIMARY KEY)').run();
  const first = await binding.prepare('INSERT OR IGNORE INTO replay_probe(id) VALUES (?)').bind('synthetic-claim').run();
  const repeated = await binding.prepare('INSERT OR IGNORE INTO replay_probe(id) VALUES (?)').bind('synthetic-claim').run();
  assert.equal(first.meta.changes, 1);
  assert.equal(repeated.meta.changes, 0);
} finally { await proxy.dispose(); }
// Disposable local schema rollback rehearsal, with no audit/replay metadata retained.
await run(['d1','execute','aeust-life-local','--local','--persist-to',persist,'--command','DELETE FROM challenge_tombstones','--json']);
await run(['d1','execute','aeust-life-local','--local','--persist-to',persist,'--file',path.join(root,'database/rollback/0002_pilot_governance.sql'),'--json']);
const rollbackCheck=JSON.parse(await run(['d1','execute','aeust-life-local','--local','--persist-to',persist,'--command',"SELECT (SELECT count(*) FROM feedback) AS rows_kept, (SELECT count(*) FROM sqlite_master WHERE name='pilot_admin_audit') AS governance_tables",'--json']));
assert.equal(rollbackCheck[0]?.results?.[0]?.rows_kept,1);
assert.equal(rollbackCheck[0]?.results?.[0]?.governance_tables,0);
// Restore raw schema immediately; d1_migrations history is not manually edited.
await run(['d1','execute','aeust-life-local','--local','--persist-to',persist,'--file',path.join(root,'database/migrations/0002_pilot_governance.sql'),'--json']);
const restoredCheck=JSON.parse(await run(['d1','execute','aeust-life-local','--local','--persist-to',persist,'--command',"SELECT (SELECT count(*) FROM feedback) AS rows_kept, (SELECT count(*) FROM sqlite_master WHERE name='pilot_admin_audit') AS governance_tables",'--json']));
assert.equal(restoredCheck[0]?.results?.[0]?.rows_kept,1);
assert.equal(restoredCheck[0]?.results?.[0]?.governance_tables,1);
console.log('D1 local migration/reapplication/persistence, post-deletion replay guard, binding metadata and disposable schema rollback/reapply PASS. Isolated state:',state);
