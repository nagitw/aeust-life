import assert from 'node:assert/strict';
import { test } from 'node:test';
import { discordEntryUrl } from '../frontend/src/config.ts';

test('Discord entry is hidden for missing, invalid or unsafe configuration', () => {
  for (const value of [undefined, '', ' ', 'not a URL', 'javascript:alert(1)', 'http://discord.gg/test-only', 'https://discord.gg.evil.example/test', 'https://user:pass@discord.com/invite/test', 'https://discord.com/']) {
    assert.equal(discordEntryUrl(value), undefined);
  }
});
test('Discord entry accepts configured HTTPS invite and channel URLs', () => {
  for (const value of ['https://discord.gg/test-only', 'https://discord.com/invite/test-only', 'https://discord.com/channels/123/456']) {
    assert.equal(discordEntryUrl(` ${value} `), value);
  }
});
