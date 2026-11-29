import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough, Writable } from 'node:stream';
import { hiddenInput } from '../scripts/integration-input.ts';
import { setImmediate } from 'node:timers/promises';
import { confirm, confirmExistingGuild } from '../scripts/integration-test.ts';
import type { Client } from 'discord.js';
import type { IntegrationConfig } from '../scripts/integration-support.ts';

const guildName = ' AEUST Life 測試 ';
const client = { guilds: { fetch: async () => ({ name: guildName }) } } as unknown as Client;
const config = { cfg: { guild: 'offline-guild' } } as IntegrationConfig;

function terminal() {
  const input = Object.assign(new PassThrough(), {
    isTTY: true, isRaw: false,
    setRawMode(value: boolean) { this.isRaw = value; return this; },
  });
  let output = '';
  const sink = Object.assign(new Writable({ write(chunk, _encoding, done) {
    output += String(chunk); done();
  } }), { isTTY: true });
  return { input, output: sink, text: () => output };
}

test('Windows hidden input retries empty CRLF and accepts fragmented paste without echo', async () => {
  const io = terminal();
  const answer = hiddenInput('ID> ', { ...io, required: true });
  io.input.write('\r');
  io.input.write('\n');
  io.input.write('   \r\n');
  io.input.write('100000000');
  io.input.write('000000007\r\n');
  assert.equal(await answer, '100000000000000007');
  assert.ok(!io.text().includes('100000000'));
  assert.equal(io.input.isRaw, false);
  assert.equal(io.input.isPaused(), true);
  assert.equal(io.input.listenerCount('keypress'), 0);
});

test('hidden reader is ready and raw before displaying the prompt', async () => {
  const io = terminal();
  const write = io.output.write.bind(io.output);
  io.output.write = ((chunk: string) => {
    if (chunk === 'ID> ') {
      assert.equal(io.input.isRaw, true);
      io.input.emit('data', Buffer.from('100000000000000007\r'));
    }
    return write(chunk);
  }) as typeof io.output.write;
  assert.equal(await hiddenInput('ID> ', { ...io, required: true }), '100000000000000007');
});

test('hidden confirmation preserves exact text and does not retry empty answers', async () => {
  for (const value of ['', ' Guild name ']) {
    const io = terminal();
    const answer = hiddenInput('Guild> ', io);
    io.input.write(`${value}\r\n`);
    assert.equal(await answer, value);
  }
});

test('hidden input cancels safely on Ctrl-C, EOF and stream error', async () => {
  for (const event of ['interrupt', 'end', 'error']) {
    const io = terminal();
    const answer = hiddenInput('ID> ', { ...io, required: true });
    const rejected = assert.rejects(answer, /hidden_input_(cancelled|closed|failed)/);
    io.input.write('100000000000000007');
    if (event === 'interrupt') io.input.write('\x03');
    else if (event === 'end') io.input.end();
    else io.input.emit('error', new Error('private input must not escape'));
    await rejected;
    assert.equal(io.input.isRaw, false);
    assert.ok(!io.text().includes('100000000'));
  }
});

test('hidden input rejects non-TTY without displaying a prompt', async () => {
  const io = terminal(); io.input.isTTY = false;
  await assert.rejects(hiddenInput('ID> ', io), /interactive_terminal_required/);
  assert.equal(io.text(), '');
});

test('Windows bracketed paste, backspace and asynchronous Enter work across repeated readers', { timeout: 2000 }, async () => {
  const io = terminal();
  io.input.isRaw = true;
  for (let attempt = 0; attempt < 2; attempt++) {
    const answer = hiddenInput('ID> ', { ...io, required: true });
    io.input.write('\x1b[200~100000000');
    await setImmediate();
    io.input.write('000000008\x1b[201~');
    io.input.write('\x7f7');
    await setImmediate();
    io.input.write('\r\n');
    assert.equal(await answer, '100000000000000007');
    assert.equal(io.input.isRaw, true);
    assert.ok(!io.text().includes('100000000'));
  }
});

test('existing Guild confirmation consumes Windows pasted CRLF lines in one reader', { timeout: 1000 }, async () => {
  const io = terminal();
  const result = confirmExistingGuild(client, config, 'DELETE', io);
  await setImmediate();
  io.input.write(`${guildName}\r\nDELETE\r\n`);
  await result;
  assert.ok(!io.text().includes(guildName));
  assert.equal(io.input.isRaw, false);
  assert.equal(io.input.isPaused(), true);
});

test('Guild name mismatch uses fixed diagnostics and preserves exact case and spaces', async () => {
  for (const name of ['', ' ', guildName.trim(), guildName.toLowerCase(), `${guildName} `, 'wrong']) {
    const io = terminal();
    const result = confirmExistingGuild(client, config, 'DELETE', io);
    const rejected = assert.rejects(result, error => {
      assert.equal((error as Error).message, 'guild_name_mismatch');
      return true;
    });
    await setImmediate();
    io.input.write(`${name}\r\n`);
    await setImmediate();
    io.input.write('DELETE\r\n');
    await rejected;
    assert.ok(!io.text().includes(guildName));
  }
});

test('action confirmation rejects blank, whitespace, wrong case and wrong action', async () => {
  for (const action of ['', ' ', 'delete', 'DELETE ', 'CREATE']) {
    const io = terminal();
    const result = confirmExistingGuild(client, config, 'DELETE', io);
    const rejected = assert.rejects(result, { message: 'action_confirmation_mismatch' });
    await setImmediate();
    io.input.write(`${guildName}\r\n`);
    await setImmediate();
    io.input.write(`${action}\r\n`);
    await rejected;
  }
});

test('all manual confirmations remain required across consecutive Windows prompts', { timeout: 1500 }, async () => {
  const io = terminal();
  for (const action of ['CREATE', 'RESUME', 'DELETE'] as const) {
    const first = confirm(action, 'offline-run', io);
    io.input.write(`${action} TEST TICKET offline-run\r\n`);
    await first;
    const second = confirmExistingGuild(client, config, action, io);
    await setImmediate();
    io.input.write('\x1b[200~ AEUST');
    await setImmediate();
    io.input.write(' Life 測試 \x1b[201~\r');
    await setImmediate();
    io.input.write('\n');
    await setImmediate();
    io.input.write(`${action}\r\n`);
    await second;
  }
  const refused = confirm('DELETE', 'offline-run', io);
  io.input.write('DELETE TEST TICKET wrong-run\r\n');
  await assert.rejects(refused, /confirmation_declined/);
  assert.ok(!io.text().includes(guildName));
});

test('matching Guild name never substitutes for the final manual action', async () => {
  const io = terminal();
  let completed = false;
  const result = confirmExistingGuild(client, config, 'DELETE', io).then(() => { completed = true; });
  await setImmediate();
  io.input.write(`${guildName}\r\n`);
  await setImmediate();
  assert.equal(completed, false);
  assert.equal(io.input.isRaw, true);
  io.input.write('DELETE\r\n');
  await result;
  assert.equal(completed, true);
});

test('existing Guild confirmation refuses non-TTY before fetching Guild data', async () => {
  const io = terminal(); io.input.isTTY = false;
  let fetched = false;
  const offline = { guilds: { fetch: async () => { fetched = true; return { name: guildName }; } } } as unknown as Client;
  await assert.rejects(confirmExistingGuild(offline, config, 'DELETE', io), /interactive_terminal_required/);
  assert.equal(fetched, false);
  assert.equal(io.text(), '');
});
