import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DiscordAPIError } from 'discord.js';
import { diagnostic, operation } from '../src/diagnostics.ts';

test('diagnostics retain API code and operation stage but discard all request data', async () => {
  const error = new DiscordAPIError({ code: 50013, message: 'SECRET' }, 50013, 403, 'POST', 'https://SECRET', { body: 'PRIVATE', files: [] });
  await assert.rejects(operation('channel_create', async () => { throw error; }), caught => {
    assert.deepEqual(diagnostic(caught, 'interaction'), { stage: 'channel_create', type: 'discord_api', code: 50013 });
    assert.equal(JSON.stringify(caught).includes('SECRET'), false);
    return true;
  });
});

test('untrusted names, messages and codes never enter diagnostics', () => {
  const error = Object.assign(new Error('SECRET'), { name: 'PRIVATE', code: 'TOKEN' });
  assert.deepEqual(diagnostic(error, 'interaction'), { stage: 'interaction', type: 'error', code: null });
  assert.deepEqual(diagnostic('SECRET', 'interaction'), { stage: 'interaction', type: 'unknown', code: null });
});

test('50013 diagnostics distinguish create from finalize without IDs, body or token', async () => {
  const error = new DiscordAPIError({ code: 50013, message: 'TOKEN PRIVATE 100000000000000001' }, 50013, 403, 'POST', 'https://example.invalid/100000000000000001', { body: 'TOKEN PRIVATE 100000000000000001' });
  for (const stage of ['channel_create', 'channel_secure'] as const) {
    await assert.rejects(operation(stage, async () => { throw error; }), caught => {
      assert.deepEqual(diagnostic(caught, 'interaction'), { stage, type: 'discord_api', code: 50013 });
      const serialized = JSON.stringify(caught);
      for (const secret of ['TOKEN', 'PRIVATE', '100000000000000001', 'https://']) assert.equal(serialized.includes(secret), false);
      return true;
    });
  }
});

test('nested reply operations keep the original send stage and never serialize request data', async () => {
  const error = new DiscordAPIError({ code: 50013, message: 'TOKEN PRIVATE' }, 50013, 403, 'POST', 'https://PRIVATE', { body: 'PRIVATE CONTENT' });
  await assert.rejects(operation('channel_reply', () => operation('reply_send', () => { throw error; })), caught => {
    assert.deepEqual(diagnostic(caught, 'service'), { stage: 'reply_send', type: 'discord_api', code: 50013 });
    assert.ok(!JSON.stringify(caught).includes('PRIVATE'));
    assert.ok(!JSON.stringify(caught).includes('TOKEN'));
    return true;
  });
});
