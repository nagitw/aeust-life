import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Collection, DiscordAPIError, GuildChannel, GuildChannelManager, PermissionOverwriteManager, PermissionsBitField, GatewayIntentBits, PermissionFlagsBits as P, ChannelType, type Client, type GuildChannelCreateOptions, type GuildChannelEditOptions, type GuildMember } from 'discord.js';
import { createClient, commands, DiscordGateway } from '../src/discord.ts';
import { botPermissions, privateOverwrites, noMentions } from '../src/security.ts';
import { diagnostic } from '../src/diagnostics.ts';
import type { Config } from '../src/config.ts';
import type { Ticket } from '../src/store.ts';

test('only Guilds intent enabled and commands require explicit integration access', async () => {
  const client = createClient();
  try {
    assert.equal(client.options.intents.bitfield, GatewayIntentBits.Guilds);
    assert.deepEqual(client.options.allowedMentions, noMentions);
    for (const command of commands) {
      assert.equal(command.default_member_permissions, '0');
      assert.equal(command.dm_permission, false);
    }
  } finally { await client.destroy(); }
});

function adapterFixture() {
  const cfg = { guild: 'guild', application: 'app', category: 'category', panel: 'panel', developerRole: 'dev', studentRole: 'student' } as Config;
  const ticket: Ticket = { id: 'ticket-id', guild: 'guild', user: 'owner', channel: null, state: 'creating', created: 0, updated: 0 };
  const me = { id: 'bot', guild: { id: 'guild' }, permissions: new PermissionsBitField(botPermissions), roles: { highest: { comparePositionTo: (_role: { id: string }) => 1 } } };
  const owner = { id: 'owner', guild: { id: 'guild' }, user: { bot: false }, permissions: new PermissionsBitField(P.ViewChannel), roles: { cache: new Collection([['student', {}]]) } };
  const categoryPermissions = new PermissionsBitField(botPermissions);
  const roles = new Collection(['guild', 'dev', 'student', 'extra'].map(id => [id, { id, managed: false, permissions: new PermissionsBitField() }]));
  let payload: { permissionOverwrites: ReturnType<typeof privateOverwrites>; topic: string; parent: string } | undefined;
  let repaired: unknown;
  const cache = new Collection<string, { id: string; type: number; allow: PermissionsBitField; deny: PermissionsBitField }>();
  const channel = { id: 'channel', guildId: 'guild', type: ChannelType.GuildText, topic: 'aeust-ticket:v1:ticket-id', parentId: 'category',
    permissionOverwrites: { cache, set: async (value: ReturnType<typeof privateOverwrites>) => {
      if (value.some(o => ((o.allow | o.deny) & P.ManageRoles) !== 0n)) throw new DiscordAPIError({ code: 50013, message: 'PRIVATE' }, 50013, 403, 'PATCH', 'https://SECRET', {});
      repaired = value; cache.clear();
      for (const o of value) cache.set(o.id, { ...o, allow: new PermissionsBitField(o.allow), deny: new PermissionsBitField(o.deny) });
    } },
    permissionsFor: (target: { id: string; permissions: PermissionsBitField }) => {
      let bits = target.permissions.bitfield;
      for (const id of ['guild', target.id]) { const o = cache.get(id); if (o) bits = (bits & ~o.deny.bitfield) | o.allow.bitfield; }
      return new PermissionsBitField(bits);
    },
  };
  const guild = {
    id: 'guild', roles: { fetch: async () => roles }, members: { fetchMe: async () => me, fetch: async () => owner },
    channels: {
      fetch: async (id: string) => id === 'channel' ? channel : { guildId: 'guild', type: id === 'category' ? ChannelType.GuildCategory : ChannelType.GuildText, permissionsFor: () => categoryPermissions },
      create: async (data: NonNullable<typeof payload>) => {
        payload = data;
        // Discord Create Guild Channel rejects MANAGE_ROLES overwrites for non-admins,
        // including deny bits, even when guild/category permissions include it.
        if (data.permissionOverwrites.some(o => ((o.allow | o.deny) & P.ManageRoles) !== 0n)) {
          throw new DiscordAPIError({ code: 50013, message: 'Missing Permissions' }, 50013, 403, 'POST', 'https://example.invalid', {});
        }
        return channel;
      },
    },
  };
  const client = { user: { id: 'bot' }, application: { id: 'app' }, guilds: { fetch: async () => guild } } as unknown as Client;
  return { gateway: new DiscordGateway(client, cfg), ticket, me, owner, roles, categoryPermissions, guild, channel, payload: () => payload, repaired: () => repaired };
}

test('real discord.js serializer sends explicit numeric target types and bot-only creation without ManageRoles', async () => {
  const f = adapterFixture();
  let posts = 0;
  const manager = {
    guild: { id: 'guild' },
    client: {
      channels: { resolveId: (id: string) => id },
      actions: { ChannelCreate: { handle: () => ({ channel: f.channel }) } },
      rest: { post: async (_route: string, options: { body: { type: number; parent_id: string; permission_overwrites: { id: string; type: number; allow: string; deny: string }[] } }) => {
        posts++;
        assert.doesNotThrow(() => JSON.stringify(options.body));
        assert.equal(options.body.type, ChannelType.GuildText);
        assert.equal(options.body.parent_id, 'category');
        const overwrites = options.body.permission_overwrites;
        if (overwrites.some(o => ((BigInt(o.allow) | BigInt(o.deny)) & P.ManageRoles) !== 0n)) {
          throw new DiscordAPIError({ code: 50013, message: 'PRIVATE' }, 50013, 403, 'POST', 'https://SECRET', { body: JSON.stringify(options.body) });
        }
        assert.deepEqual(overwrites.map(o => [o.id, o.type]), [['guild', 0], ['bot', 1]]);
        assert.equal(BigInt(overwrites[0]!.deny) & P.ViewChannel, P.ViewChannel);
        return {};
      } },
    },
  } as unknown as GuildChannelManager;
  const send = (options: GuildChannelCreateOptions) => GuildChannelManager.prototype.create.call(manager, options);
  // The previous payload fails this documented API contract despite having all five guild bits.
  await assert.rejects(send({ name: 'ticket-test', type: ChannelType.GuildText, parent: 'category', permissionOverwrites: [{ id: 'bot', type: 1, allow: botPermissions, deny: 0n }] }), { code: 50013 });
  f.guild.channels.create = async data => { await send({ ...data, name: 'ticket-test', type: ChannelType.GuildText }); return f.channel; };
  assert.equal(await f.gateway.create(f.ticket), 'channel');
  assert.equal(posts, 2);
});

test('preflight distinguishes role hierarchy, unsafe targets and category overrides without identifiers', async () => {
  const cases: [string, (f: ReturnType<typeof adapterFixture>) => void][] = [
    ['bot_below_developer', f => { f.me.roles.highest.comparePositionTo = role => role.id === 'dev' ? 0 : 1; }],
    ['bot_below_student', f => { f.me.roles.highest.comparePositionTo = role => role.id === 'student' ? -1 : 1; }],
    ['invalid_roles', f => { f.roles.delete('dev'); }],
    ['invalid_roles', f => { f.roles.get('dev')!.managed = true; }],
    ['unsafe_role_permissions', f => { f.roles.get('student')!.permissions.add(P.Administrator); }],
    ['bot_administrator_forbidden', f => { f.me.permissions.add(P.Administrator); }],
    ['invalid_bot_member', f => { f.me.id = 'wrong'; }],
    ['wrong_guild', f => { f.ticket.guild = 'wrong'; }],
    ['category_missing_view', f => { f.categoryPermissions.remove(P.ViewChannel); }],
    ['category_missing_manage_channels', f => { f.categoryPermissions.remove(P.ManageChannels); }],
    ['category_missing_manage_roles', f => { f.categoryPermissions.remove(P.ManageRoles); }],
    ['category_missing_basic', f => { f.categoryPermissions.remove(P.SendMessages); }],
  ];
  for (const [type, change] of cases) {
    const f = adapterFixture(); change(f);
    await assert.rejects(f.gateway.create(f.ticket), error => {
      assert.deepEqual(diagnostic(error, 'interaction'), { stage: 'create_validate', type, code: null });
      return true;
    });
    assert.equal(f.payload(), undefined);
  }
});

test('fresh member validation rejects departed or no-longer-authorized owners before channel POST', async () => {
  for (const change of [
    (f: ReturnType<typeof adapterFixture>) => { f.owner.roles.cache.clear(); },
    (f: ReturnType<typeof adapterFixture>) => { f.owner.user.bot = true; },
    (f: ReturnType<typeof adapterFixture>) => { f.owner.guild.id = 'wrong'; },
    (f: ReturnType<typeof adapterFixture>) => { f.guild.members.fetch = async () => { throw new DiscordAPIError({ code: 10007, message: 'PRIVATE' }, 10007, 404, 'GET', 'https://SECRET', {}); }; },
  ]) {
    const f = adapterFixture(); change(f);
    await assert.rejects(f.gateway.create(f.ticket), error => {
      const info = diagnostic(error, 'interaction');
      assert.equal(info.stage, 'create_member');
      assert.ok(info.type === 'invalid_ticket_member' || (info.type === 'discord_api' && info.code === 10007));
      return true;
    });
    assert.equal(f.payload(), undefined);
  }
});

test('non-admin creation omits ManageRoles and keeps participants hidden until secure replaces the full list', async () => {
  const f = adapterFixture();
  assert.equal(await f.gateway.create(f.ticket), 'channel');
  const payload = f.payload()!;
  assert.equal(payload.topic, 'aeust-ticket:v1:ticket-id');
  assert.equal(payload.parent, 'category');
  for (const overwrite of payload.permissionOverwrites) {
    assert.equal((overwrite.allow | overwrite.deny) & P.ManageRoles, 0n);
    assert.equal(overwrite.allow & P.ViewChannel, overwrite.id === 'bot' ? P.ViewChannel : 0n);
  }
  for (const overwrite of payload.permissionOverwrites) assert.equal((overwrite.allow | overwrite.deny) & ~f.me.permissions.bitfield, 0n);
  await f.gateway.secure({ ...f.ticket, channel: 'channel' });
  assert.deepEqual(f.repaired(), privateOverwrites('guild', 'dev', 'owner', 'bot'));
});

test('departed ticket owner is removed from overwrites while Developer recovery stays available', async () => {
  const f = adapterFixture();
  f.guild.members.fetch = async () => { throw new DiscordAPIError({ code: 10007, message: 'PRIVATE' }, 10007, 404, 'GET', 'https://SECRET', {}); };
  await f.gateway.secure({ ...f.ticket, channel: 'channel', state: 'open' });
  assert.deepEqual(f.repaired(), privateOverwrites('guild', 'dev', 'owner', 'bot').filter(o => o.id !== 'owner'));
  assert.equal(f.channel.permissionsFor(f.roles.get('student')!).has(P.ViewChannel), false);
  assert.equal(f.channel.permissionsFor(f.roles.get('dev')!).has(P.ViewChannel), true);
  // Rejoining restores only the recorded owner's access, with the full checks.
  f.guild.members.fetch = async () => f.owner;
  await f.gateway.secure({ ...f.ticket, channel: 'channel', state: 'open' });
  assert.equal(f.channel.permissionsFor(f.owner).has(P.ViewChannel), true);
});

test('member lookup permission and network failures never become departed-owner success', async () => {
  for (const error of [new Error('network'), new DiscordAPIError({ code: 50013, message: 'PRIVATE' }, 50013, 403, 'GET', 'https://SECRET', {})]) {
    const f = adapterFixture();
    f.guild.members.fetch = async () => { throw error; };
    await assert.rejects(f.gateway.secure({ ...f.ticket, channel: 'channel' }));
    assert.equal(f.repaired(), undefined);
  }
});

test('guild permission preflight and API rejection have distinct safe diagnostic stages', async () => {
  const f = adapterFixture();
  f.me.permissions.remove(P.ManageRoles);
  await assert.rejects(f.gateway.create(f.ticket), error => {
    assert.deepEqual(diagnostic(error, 'interaction'), { stage: 'create_validate', type: 'missing_bot_guild_permissions', code: null });
    return true;
  });
  assert.equal(f.payload(), undefined);
  f.me.permissions.add(P.ManageRoles);
  f.guild.channels.create = async () => { throw new DiscordAPIError({ code: 50035, message: 'SECRET' }, 50035, 400, 'POST', 'https://SECRET', { body: 'PRIVATE' }); };
  await assert.rejects(f.gateway.create(f.ticket), error => {
    assert.deepEqual(diagnostic(error, 'interaction'), { stage: 'channel_create', type: 'discord_api', code: 50035 });
    return true;
  });
});

test('second-stage 50013 regression: participants inheriting ManageRoles fail before PATCH', async () => {
  for (const target of ['owner', 'dev', 'guild', 'extra']) {
    const f = adapterFixture();
    (target === 'owner' ? f.owner : f.roles.get(target)!).permissions.add(P.ManageRoles);
    await assert.rejects(f.gateway.secure({ ...f.ticket, channel: 'channel' }), /participant_management/);
    assert.equal(f.repaired(), undefined);
  }
});

test('secure rejects unsafe effective permissions even when returned overwrites look correct', async () => {
  const f = adapterFixture();
  f.channel.permissionsFor = () => new PermissionsBitField(botPermissions);
  await assert.rejects(f.gateway.secure({ ...f.ticket, channel: 'channel' }), /effective/);
});

test('real discord.js set serializer: second-stage PATCH omits ManageRoles allow and deny', async () => {
  const f = adapterFixture();
  const apply = f.channel.permissionOverwrites.set;
  const manager = {
    guild: { id: 'guild' }, resolve: () => f.channel,
    client: {
      rest: { patch: async (route: string, options: { body: { permission_overwrites: { id: string; type: number; allow: string; deny: string }[] } }) => {
        assert.equal(route, '/channels/channel');
        const entries = options.body.permission_overwrites.map(o => ({ ...o, allow: BigInt(o.allow), deny: BigInt(o.deny) }));
        await apply(entries);
        return {};
      } },
      actions: { ChannelUpdate: { handle: () => ({ updated: f.channel }) } },
    },
  } as unknown as GuildChannelManager;
  const overwrites = { channel: { edit: (options: GuildChannelEditOptions) => GuildChannelManager.prototype.edit.call(manager, 'channel', options) } } as unknown as PermissionOverwriteManager;
  f.channel.permissionOverwrites.set = async value => { await PermissionOverwriteManager.prototype.set.call(overwrites, value); };
  await assert.rejects(f.channel.permissionOverwrites.set([{ id: 'bot', type: 1, allow: botPermissions, deny: 0n }]), { code: 50013 });
  await assert.rejects(f.channel.permissionOverwrites.set([{ id: 'owner', type: 1, allow: 0n, deny: P.ManageRoles }]), { code: 50013 });
  await f.gateway.secure({ ...f.ticket, channel: 'channel' });
  assert.equal(f.channel.permissionsFor(f.owner).has(P.ViewChannel), true);
});

test('Discord effective member permissions preserve privacy across multiple roles', () => {
  const cache = new Collection(privateOverwrites('guild', 'dev', 'owner', 'bot').map(o => [o.id, {
    ...o, allow: new PermissionsBitField(o.allow), deny: new PermissionsBitField(o.deny),
  }]));
  const channel = Object.assign(Object.create(GuildChannel.prototype) as GuildChannel, {
    guild: { id: 'guild', ownerId: 'administrator', members: { resolve: (member: GuildMember) => member } }, permissionOverwrites: { cache },
  });
  for (const [id, roleIds, visible] of [
    ['other', ['guild', 'student', 'extra'], false],
    ['owner', ['guild', 'student', 'extra'], true],
    ['developer', ['guild', 'dev', 'extra'], true],
  ] as const) {
    const member = { id, roles: { cache: new Collection(roleIds.map(role => [role, {
      permissions: new PermissionsBitField(P.ViewChannel | P.SendMessages | P.ReadMessageHistory | P.ManageChannels),
    }])) } } as unknown as GuildMember;
    const effective = channel.permissionsFor(member);
    assert.equal(effective.has(P.ViewChannel), visible);
    if (visible) {
      assert.equal(effective.has(P.ManageChannels), false);
      assert.equal(effective.has(P.ManageRoles), false);
    }
  }
});

test('recovery refuses wrong category, type, or a replacement channel ID', async () => {
  const ticket: Ticket = { id: 'test', guild: 'guild', user: 'owner', channel: 'original', state: 'open', created: 0, updated: 0 };
  const valid = { id: 'original', type: ChannelType.GuildText, topic: 'aeust-ticket:v1:test', parentId: 'category' };
  for (const change of [{ parentId: 'other' }, { type: ChannelType.GuildAnnouncement }, { id: 'replacement' }, { topic: 'changed' }]) {
    const channel = { ...valid, ...change };
    const client = { guilds: { fetch: async () => ({ channels: { fetch: async () => new Collection([[channel.id, channel]]) } }) } } as unknown as Client;
    const gateway = new DiscordGateway(client, { guild: 'guild', category: 'category' } as Config);
    await assert.rejects(gateway.find(ticket), /ticket_channel_mismatch/);
  }
});

test('recovery rejects duplicate markers even when the stored channel exists', async () => {
  const ticket: Ticket = { id: 'test-id', guild: 'guild', user: 'owner', channel: 'one', state: 'open', created: 0, updated: 0 };
  const one = { id: 'one', type: ChannelType.GuildText, topic: 'aeust-ticket:v1:test-id', parentId: 'category' };
  const two = { ...one, id: 'two' };
  const client = { guilds: { fetch: async () => ({ channels: { fetch: async (id?: string) => id ? one : new Collection([['one', one], ['two', two]]) } }) } } as unknown as Client;
  const gateway = new DiscordGateway(client, { guild: 'guild', category: 'category' } as Config);
  await assert.rejects(gateway.find(ticket), /duplicate_ticket_channels/);
});

test('only confirmed unknown channel counts as missing; access and network errors remain failures', async () => {
  const ticket: Ticket = { id: 'test', guild: 'guild', user: 'owner', channel: 'original', state: 'open', created: 0, updated: 0 };
  const apiError = (code: number) => new DiscordAPIError({ code, message: 'PRIVATE' }, code, 403, 'GET', 'https://SECRET', {});
  for (const error of [apiError(10003), apiError(50001), apiError(50013), new Error('timeout')]) {
    const client = { guilds: { fetch: async () => ({ channels: { fetch: async (id?: string) => {
      if (id) throw error;
      return new Collection();
    } } }) } } as unknown as Client;
    const gateway = new DiscordGateway(client, { guild: 'guild', category: 'category' } as Config);
    if (error instanceof DiscordAPIError && error.code === 10003) assert.equal(await gateway.find(ticket), undefined);
    else await assert.rejects(gateway.find(ticket));
  }
});
test('effective channel permission: unrelated students cannot view; owner and Developer can', () => {
  const overwrites = privateOverwrites('guild', 'dev', 'owner', 'bot');
  const effectiveView = (user: string, roles: string[]) => {
    let permissions = P.ViewChannel | P.SendMessages;
    const everyone = overwrites[0]!;
    permissions = (permissions & ~everyone.deny) | everyone.allow;
    for (const overwrite of overwrites.slice(1)) {
      if (roles.includes(overwrite.id) || overwrite.id === user) permissions = (permissions & ~overwrite.deny) | overwrite.allow;
    }
    return (permissions & P.ViewChannel) !== 0n;
  };
  assert.equal(effectiveView('unrelated-student', ['student']), false);
  assert.equal(effectiveView('owner', ['student']), true);
  assert.equal(effectiveView('developer', ['dev']), true);
  assert.equal(effectiveView('bot', []), true);
});
test('Discord adapter sends explicit mention suppression even with hostile content', async () => {
  const ticket: Ticket = { id: 'test-id', guild: 'guild', user: 'owner', channel: 'channel', state: 'open', created: 0, updated: 0 };
  let payload: unknown;
  const channel = { id: 'channel', type: ChannelType.GuildText, topic: 'aeust-ticket:v1:test-id', parentId: 'category', send: async (data: unknown) => { payload = data; } };
  const client = { guilds: { fetch: async () => ({ channels: { fetch: async () => channel } }) } } as unknown as Client;
  const gateway = new DiscordGateway(client, { guild: 'guild', category: 'category' } as Config);
  await gateway.reply(ticket, '@everyone <@123> <@&456>');
  assert.deepEqual(payload, { content: '開發者回覆：\n@everyone <@123> <@&456>', allowedMentions: noMentions });
  channel.topic = 'unrelated';
  await assert.rejects(gateway.reply(ticket, 'should not send'), /ticket_channel_mismatch/);
});

test('reply adapter preserves channel lookup, binding and message send failures through outer operations', async () => {
  for (const failure of ['fetch', 'binding', 'missing', 'send', 'network'] as const) {
    const ticket: Ticket = { id: 'offline-ticket', guild: 'guild', user: 'owner', channel: 'channel', state: 'open', created: 0, updated: 0 };
    let sends = 0;
    const channel = {
      type: ChannelType.GuildText, parentId: 'category', topic: failure === 'binding' ? 'PRIVATE' : 'aeust-ticket:v1:offline-ticket',
      send: async () => {
        sends++;
        if (failure === 'network') throw new Error('PRIVATE TOKEN network error');
        throw new DiscordAPIError({ code: 50013, message: 'PRIVATE TOKEN' }, 50013, 403, 'POST', 'https://PRIVATE', { body: 'PRIVATE CONTENT' });
      },
    };
    const client = { guilds: { fetch: async () => ({ channels: { fetch: async () => {
      if (failure === 'fetch') throw new DiscordAPIError({ code: 50001, message: 'PRIVATE' }, 50001, 403, 'GET', 'https://PRIVATE', {});
      return failure === 'missing' ? null : channel;
    } } }) } } as unknown as Client;
    const gateway = new DiscordGateway(client, { guild: 'guild', category: 'category' } as Config);
    const expected = {
      fetch: { stage: 'channel_fetch', type: 'discord_api', code: 50001 },
      binding: { stage: 'channel_validate', type: 'ticket_channel_mismatch', code: null },
      missing: { stage: 'reply_channel', type: 'ticket_channel_missing', code: null },
      send: { stage: 'reply_send', type: 'discord_api', code: 50013 },
      network: { stage: 'reply_send', type: 'error', code: null },
    }[failure];
    await assert.rejects(gateway.reply(ticket, 'PRIVATE CONTENT'), error => {
      assert.deepEqual(diagnostic(error, 'service'), expected);
      assert.ok(!JSON.stringify(error).includes('PRIVATE'));
      return true;
    });
    assert.equal(sends, failure === 'send' || failure === 'network' ? 1 : 0);
  }
});
