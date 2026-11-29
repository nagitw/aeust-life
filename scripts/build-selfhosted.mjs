import { mkdirSync, mkdtempSync, writeFileSync, unlinkSync, lstatSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const frontend = realpathSync(fileURLToPath(new URL('../frontend/', import.meta.url)));
const parent = join(frontend, 'selfhosted-dist');
mkdirSync(parent, { recursive: true });
if (lstatSync(parent).isSymbolicLink() || realpathSync(parent) !== parent) throw new Error('Unsafe output directory');
// Astro clears its output. Only give it a freshly created, empty directory.
const output = mkdtempSync(join(parent, 'build-'));
const child = spawn(process.execPath, [
  fileURLToPath(new URL('../node_modules/astro/bin/astro.mjs', import.meta.url)),
  'build', '--config', 'astro.selfhosted.config.mjs', '--outDir', output,
], { cwd: frontend, stdio: 'inherit' });
const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
if (code !== 0) process.exit(code ?? 1);
// This file was copied from public by this build, not an existing user's file.
unlinkSync(join(output, '_headers'));
writeFileSync(join(parent, 'latest.txt'), output.slice(parent.length + 1) + '\n');
console.log(`Self-hosted release (copy this directory's contents): ${output}`);
