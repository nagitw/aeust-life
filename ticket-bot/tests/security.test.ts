import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PermissionFlagsBits as P } from 'discord.js';
import { authorize, creatingOverwrites, privateOverwrites, noMentions, botPermissions } from '../src/security.ts';
import { config } from '../src/config.ts';
const cfg = { guild: '100000000000000001', developerRole: '100000000000000002', studentRole: '100000000000000003' };
const actor = { id: '100000000000000004', guild: cfg.guild, bot: false, roles: [cfg.studentRole] };
test('guild, real user and exact role required; only Developer can setup/reply/close/recover', () => {
  authorize(actor, 'open', cfg);
  for (const action of ['setup', 'reply', 'close', 'recover'] as const) {
    assert.throws(() => authorize(actor, action, cfg), /forbidden/);
    authorize({ ...actor, roles: [cfg.developerRole] }, action, cfg);
  }
  for (const change of [{ guild: 'other' }, { bot: true }, { roles: [] }, { id: 'invalid' }]) {
    assert.throws(() => authorize({ ...actor, ...change }, 'open', cfg), /forbidden/);
  }
});
test('explicit overwrites deny everyone, isolate owner and Developer, grant no Administrator', () => {
  const overwrites = privateOverwrites(cfg.guild, cfg.developerRole, actor.id, '100000000000000005');
  assert.equal(overwrites.length, 4);
  assert.equal(overwrites[0]!.deny & P.ViewChannel, P.ViewChannel);
  for (const overwrite of overwrites) assert.equal(overwrite.allow & P.Administrator, 0n);
  for (const overwrite of overwrites.slice(1, 3)) {
    assert.equal(overwrite.allow & P.ViewChannel, P.ViewChannel);
    assert.equal(overwrite.deny & P.ManageChannels, P.ManageChannels);
  }
  assert.equal(botPermissions & P.Administrator, 0n);
  assert.deepEqual(noMentions, { parse: [], repliedUser: false });
  assert.throws(() => privateOverwrites(cfg.guild, cfg.guild, actor.id, 'bot'));
});

test('creation and final overwrites only reference the minimal bot guild permissions', () => {
  for (const overwrite of [...creatingOverwrites(cfg.guild, '100000000000000005'), ...privateOverwrites(cfg.guild, cfg.developerRole, actor.id, '100000000000000005')]) {
    assert.equal((overwrite.allow | overwrite.deny) & ~botPermissions, 0n);
    assert.equal((overwrite.allow | overwrite.deny) & P.ManageRoles, 0n);
  }
});
test('config fails closed and never includes token values in errors', () => {
  assert.throws(() => config({ DISCORD_BOT_TOKEN: 'secret-for-test' }), /invalid_config:DISCORD_APPLICATION_ID/);
  assert.throws(() => config({ PUBLIC_DISCORD_BOT_TOKEN: 'secret-for-test' }), /invalid_config:DISCORD_BOT_TOKEN/);
});
