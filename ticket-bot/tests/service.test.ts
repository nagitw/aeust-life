import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.ts';
import { TicketService, type Gateway } from '../src/service.ts';
import type { Config } from '../src/config.ts';
import { DiscordAPIError } from 'discord.js';
import { diagnostic } from '../src/diagnostics.ts';
const cfg: Config = { token: 'unused', application: '100000000000000009', guild: '100000000000000001', developerRole: '100000000000000002', studentRole: '100000000000000003', category: '100000000000000006', panel: '100000000000000007', database: ':memory:', cooldown: 60_000, retention: 30 };
const student = '100000000000000004', developer = '100000000000000005';
function fixture() {
  const store = new Store(':memory:', 60_000);
  const channels = new Map<string, string>();
  let creates = 0, deletes = 0, failCreate = false, failDelete = false, replies = 0;
  const gateway: Gateway = {
    actor: async id => ({ id, guild: cfg.guild, bot: false, roles: [id === developer ? cfg.developerRole : cfg.studentRole] }),
    create: async ticket => { creates++; channels.set(ticket.id, 'channel'); if (failCreate) throw new Error('network'); return 'channel'; },
    find: async ticket => channels.get(ticket.id),
    secure: async () => {},
    remove: async ticket => { deletes++; if (failDelete) throw new Error('network'); channels.delete(ticket.id); },
    reply: async () => { replies++; },
    panel: async () => {},
  };
  const service = new TicketService(store, cfg, gateway);
  return { store, service, gateway, channels, stats: () => ({ creates, deletes, replies }), failCreate: () => { failCreate = true; }, failDelete: (value: boolean) => { failDelete = value; } };
}
const open = (id: string) => ({ id, guild: cfg.guild, user: student, channel: cfg.panel, action: 'open' as const });
test('simultaneous and repeated open interactions create exactly one channel', async () => {
  const f = fixture();
  try {
    await Promise.all([f.service.run(open('1')), f.service.run(open('2')), f.service.run(open('1'))]);
    assert.equal(f.stats().creates, 1);
    assert.equal(f.store.active(cfg.guild, student)?.state, 'open');
  } finally { f.store.close(); }
});
test('uncertain create remains reserved and restart reconciliation adopts the channel', async () => {
  const f = fixture();
  try {
    f.failCreate();
    await assert.rejects(f.service.run(open('1')));
    assert.equal(f.store.active(cfg.guild, student)?.state, 'creating');
    const restarted = new TicketService(f.store, cfg, f.gateway);
    await restarted.reconcile();
    assert.equal(f.store.active(cfg.guild, student)?.state, 'open');
    await restarted.run(open('2'));
    assert.equal(f.stats().creates, 1);
  } finally { f.store.close(); }
});
test('no channel after unknown create stays locked; release requires Developer and wait', async () => {
  const f = fixture();
  try {
    f.failCreate(); await assert.rejects(f.service.run(open('1')));
    f.channels.clear(); await f.service.reconcile();
    assert.equal(f.store.active(cfg.guild, student)?.state, 'creating');
    await assert.rejects(f.service.run({ id: '2', guild: cfg.guild, user: developer, channel: cfg.panel, action: 'recover', target: student, release: true }), /wait/);
  } finally { f.store.close(); }
});
test('only Developer can reply/close known tickets; failed delete retains active lock and recovers', async () => {
  const f = fixture();
  try {
    await f.service.run(open('1'));
    const request = { id: '2', guild: cfg.guild, user: student, channel: 'channel', action: 'close' as const };
    await assert.rejects(f.service.run(request), /forbidden/);
    await assert.rejects(f.service.run({ ...request, id: '3', user: developer, channel: 'other' }), /ticket_not_found/);
    await f.service.run({ ...request, id: '4', user: developer, action: 'reply', content: '@everyone test' });
    assert.equal(f.stats().replies, 1);
    f.failDelete(true);
    await assert.rejects(f.service.run({ ...request, id: '5', user: developer }));
    assert.equal(f.store.active(cfg.guild, student)?.state, 'closing');
    f.failDelete(false); await f.service.reconcile();
    assert.equal(f.store.active(cfg.guild, student), undefined);
  } finally { f.store.close(); }
});
test('wrong guild or panel rejected before any channel side effect', async () => {
  const f = fixture();
  try {
    await assert.rejects(f.service.run({ ...open('1'), guild: 'other' }), /forbidden/);
    await assert.rejects(f.service.run({ ...open('2'), channel: 'other' }), /wrong_panel/);
    assert.equal(f.stats().creates, 0);
  } finally { f.store.close(); }
});
test('ambiguous replies are not retried for the same interaction and content is not audited', async () => {
  const f = fixture(); let sent = 0;
  try {
    await f.service.run(open('1'));
    f.gateway.reply = async () => { sent++; throw new Error('ambiguous network response'); };
    const request = { id: '2', guild: cfg.guild, user: developer, channel: 'channel', action: 'reply' as const, content: 'PRIVATE CONTENT' };
    await assert.rejects(f.service.run(request));
    await f.service.run(request);
    assert.equal(sent, 1);
    assert.equal(JSON.stringify(f.store.db.prepare('SELECT * FROM audit').all()).includes('PRIVATE CONTENT'), false);
  } finally { f.store.close(); }
});

test('reply failures retain lookup, validation, privacy and send stages without changing the open ticket', async () => {
  for (const failure of ['lookup', 'content', 'state', 'secure', 'send'] as const) {
    const f = fixture();
    try {
      await f.service.run(open('1'));
      const request = { id: '2', guild: cfg.guild, user: developer, channel: 'channel', action: 'reply' as const, content: 'PRIVATE CONTENT' };
      const expected = {
        lookup: { stage: 'ticket_lookup', type: 'ticket_not_found', code: null },
        content: { stage: 'reply_validate', type: 'invalid_content', code: null },
        state: { stage: 'reply_validate', type: 'ticket_not_open', code: null },
        secure: { stage: 'channel_secure', type: 'error', code: null },
        send: { stage: 'channel_reply', type: 'error', code: null },
      }[failure];
      if (failure === 'lookup') request.channel = 'unknown';
      if (failure === 'content') request.content = '   ';
      if (failure === 'state') f.store.closing(f.store.active(cfg.guild, student)!.id);
      if (failure === 'secure') f.gateway.secure = async () => { throw new Error('PRIVATE TOKEN'); };
      let attempts = 0;
      if (failure === 'send') f.gateway.reply = async () => { attempts++; throw new Error('PRIVATE TOKEN'); };
      const before = f.store.active(cfg.guild, student);
      await assert.rejects(f.service.run(request), error => {
        assert.deepEqual(diagnostic(error, 'interaction'), expected);
        return true;
      });
      await f.service.run(request);
      assert.equal(attempts, failure === 'send' ? 1 : 0);
      assert.equal(f.stats().replies, 0);
      assert.equal(f.stats().deletes, 0);
      assert.deepEqual(f.store.active(cfg.guild, student), before);
      const rows = f.store.db.prepare("SELECT actor, ticket, action FROM audit WHERE action LIKE 'failure:%'").all();
      assert.equal(rows.length, 1);
      assert.deepEqual(JSON.parse(String(rows[0]!.action).slice('failure:'.length)), expected);
      assert.equal(rows[0]!.actor, null);
      assert.equal(rows[0]!.ticket, null);
      assert.ok(!JSON.stringify(rows).includes('PRIVATE'));
      assert.ok(!JSON.stringify(rows).includes('TOKEN'));
    } finally { f.store.close(); }
  }
});
test('Developer may release an old missing reservation; student may not', async () => {
  const f = fixture();
  try {
    f.store.reserve(cfg.guild, student, Date.now() - 700_000);
    const request = { id: '1', guild: cfg.guild, user: student, channel: cfg.panel, action: 'recover' as const, target: student, release: true };
    await assert.rejects(f.service.run(request), /forbidden/);
    await f.service.run({ ...request, id: '2', user: developer });
    assert.equal(f.store.active(cfg.guild, student), undefined);
    assert.equal(f.stats().creates, 0);
  } finally { f.store.close(); }
});
test('recovery network failure does not release reservation', async () => {
  const f = fixture();
  try {
    const ticket = f.store.reserve(cfg.guild, student, Date.now() - 700_000);
    f.gateway.find = async () => { throw new Error('network'); };
    await assert.rejects(f.service.reconcile());
    assert.equal(f.store.active(cfg.guild, student)?.id, ticket.id);
  } finally { f.store.close(); }
});

test('API rejection is safely audited and repeated clicks keep the reservation', async () => {
  const f = fixture(); let attempts = 0;
  try {
    f.gateway.create = async () => { attempts++; throw new DiscordAPIError({ code: 50013, message: 'SECRET' }, 50013, 403, 'POST', 'https://SECRET', { body: 'PRIVATE' }); };
    await assert.rejects(f.service.run(open('1')));
    await f.service.run(open('2'));
    assert.equal(attempts, 1);
    assert.equal(f.store.active(cfg.guild, student)?.state, 'creating');
    const audit = JSON.stringify(f.store.db.prepare('SELECT * FROM audit').all());
    assert.ok(audit.includes('channel_create') && audit.includes('discord_api') && audit.includes('50013'));
    assert.ok(!audit.includes('SECRET') && !audit.includes('PRIVATE'));
  } finally { f.store.close(); }
});

test('SQLite failure after successful creation preserves lock and recovery adopts without creating again', async () => {
  const f = fixture();
  const original = f.store.open.bind(f.store);
  try {
    f.store.open = () => { throw new Error('PRIVATE SQL ERROR'); };
    await assert.rejects(f.service.run(open('1')));
    assert.equal(f.store.active(cfg.guild, student)?.state, 'creating');
    await f.service.run(open('2'));
    f.store.open = original;
    await f.service.reconcile();
    assert.equal(f.store.active(cfg.guild, student)?.state, 'open');
    assert.equal(f.stats().creates, 1);
    const audit = JSON.stringify(f.store.db.prepare('SELECT * FROM audit').all());
    assert.ok(audit.includes('store_open') && !audit.includes('PRIVATE SQL ERROR'));
  } finally { f.store.close(); }
});

test('recovery never adopts or releases a found channel until privacy repair succeeds', async () => {
  const f = fixture();
  try {
    const ticket = f.store.reserve(cfg.guild, student, Date.now() - 700_000);
    f.channels.set(ticket.id, 'channel');
    f.gateway.secure = async () => { throw new Error('unsafe'); };
    await assert.rejects(f.service.run({ id: '1', guild: cfg.guild, user: developer, channel: cfg.panel, action: 'recover', target: student, release: true }));
    assert.equal(f.store.active(cfg.guild, student)?.state, 'creating');
    assert.equal(f.stats().deletes, 0);
  } finally { f.store.close(); }
});

test('old missing creation stays reserved by default; failed release lookup also stays reserved', async () => {
  const f = fixture();
  try {
    f.store.reserve(cfg.guild, student, Date.now() - 700_000);
    const request = { id: '1', guild: cfg.guild, user: developer, channel: cfg.panel, action: 'recover' as const, target: student };
    assert.match(await f.service.run(request), /creating/);
    f.gateway.find = async () => { throw new Error('network'); };
    await assert.rejects(f.service.run({ ...request, id: '2', release: true }));
    assert.equal(f.store.active(cfg.guild, student)?.state, 'creating');
    assert.equal(f.stats().creates, 0);
  } finally { f.store.close(); }
});

test('persist new channel before privacy finalization; failed finalization never creates or releases another', async () => {
  const f = fixture();
  let secureCalls = 0;
  try {
    f.gateway.secure = async ticket => {
      secureCalls++;
      assert.equal(ticket.channel, 'channel');
      assert.equal(f.store.active(cfg.guild, student)?.channel, 'channel');
      throw new Error('PRIVATE secure failure');
    };
    await assert.rejects(f.service.run(open('1')));
    assert.equal(secureCalls, 1);
    assert.equal(f.store.active(cfg.guild, student)?.channel, 'channel');
    await f.service.run(open('2'));
    assert.equal(f.stats().creates, 1);
    f.gateway.secure = async () => { secureCalls++; };
    await f.service.reconcile();
    assert.equal(secureCalls, 2);
    assert.equal(f.store.active(cfg.guild, student)?.state, 'open');
    const audit = JSON.stringify(f.store.db.prepare('SELECT * FROM audit').all());
    assert.ok(audit.includes('channel_secure') && !audit.includes('PRIVATE'));
  } finally { f.store.close(); }
});

test('two unresolved creations survive reconciliation and subsequent clicks unchanged', async () => {
  const f = fixture();
  const second = '100000000000000008';
  try {
    f.store.reserve(cfg.guild, student, Date.now() - 700_000);
    f.store.reserve(cfg.guild, second, Date.now() - 700_000);
    const before = f.store.db.prepare('SELECT * FROM tickets ORDER BY id').all();
    await f.service.reconcile();
    await f.service.run(open('1'));
    await f.service.run({ ...open('2'), user: second });
    assert.deepEqual(f.store.db.prepare('SELECT * FROM tickets ORDER BY id').all(), before);
    assert.equal(f.stats().creates, 0);
    assert.equal(f.stats().deletes, 0);
  } finally { f.store.close(); }
});
