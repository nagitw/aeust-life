import { ChannelType, OverwriteType, PermissionFlagsBits as P, type Client, type TextChannel } from 'discord.js';
import type { Config } from './config.ts';
import { basic, botPermissions, noMentions, privateOverwrites } from './security.ts';

export interface WebDiscordConfig { category: string; notificationChannel: string; notificationRole: string }
export interface DiscordWebTicket { id: string; type: string; content: string; channel: string | null; claimedUser: string | null }
export const webMarker = (id: string) => `aeust-web:v1:${id}`;
export function webDiscordConfig(env: NodeJS.ProcessEnv, cfg: Config): WebDiscordConfig | undefined {
  if (env.WEB_BOT_ENABLED !== 'true') return undefined;
  const id = (key: string) => { const value = env[key]?.trim(); if (!value || !/^[1-9]\d{16,19}$/.test(value)) throw new Error('invalid_web_discord_config'); return value; };
  const result = { category: id('WEB_TICKET_CATEGORY_ID'), notificationChannel: id('WEB_NOTIFICATION_CHANNEL_ID'), notificationRole: id('WEB_NOTIFICATION_ROLE_ID') };
  if (result.notificationRole !== cfg.developerRole || result.category === cfg.category || result.notificationChannel === cfg.panel) throw new Error('web_isolation_required');
  return result;
}
export function webOverwrites(guild: string, developer: string, bot: string, user: string | null) {
  if (user) return privateOverwrites(guild, developer, user, bot);
  return [
    { id: guild, type: OverwriteType.Role, deny: P.ViewChannel, allow: 0n },
    { id: developer, type: OverwriteType.Role, allow: basic, deny: P.ManageChannels },
    { id: bot, type: OverwriteType.Member, allow: botPermissions & ~P.ManageRoles, deny: 0n },
  ];
}
export const notificationPayload = (id: string, role: string) => ({ content: `<@&${role}> 網站回饋 ${id}`, allowedMentions: { parse: [] as ('roles' | 'users' | 'everyone')[], roles: [role], users: [] as string[], repliedUser: false } });
export class WebDiscordGateway {
  readonly client: Client;
  readonly cfg: Config;
  readonly web: WebDiscordConfig;
  constructor(client: Client, cfg: Config, web: WebDiscordConfig) {
    this.client = client;
    this.cfg = cfg;
    this.web = web;
  }
  async guild() { return this.client.guilds.fetch(this.cfg.guild); }
  async actor(id: string) {
    const member = await (await this.guild()).members.fetch({ user: id, force: true });
    return { id: member.id, guild: member.guild.id, bot: member.user.bot, roles: [...member.roles.cache.keys()] };
  }
  async validate() {
    const guild = await this.guild();
    const roles = await guild.roles.fetch();
    const bot = await guild.members.fetchMe({ force: true });
    const developer = roles.get(this.cfg.developerRole), student = roles.get(this.cfg.studentRole);
    if (!developer || !student || developer.managed || student.managed || bot.permissions.has(P.Administrator) || !bot.permissions.has(botPermissions)) throw new Error('unsafe_web_roles');
    if (this.web.notificationRole !== developer.id || bot.roles.highest.comparePositionTo(developer) <= 0 || bot.roles.highest.comparePositionTo(student) <= 0) throw new Error('unsafe_web_hierarchy');
    if (roles.some(role => role.permissions.has(P.ManageRoles) && !role.permissions.has(P.Administrator) && !(role.managed && role.tags?.botId === bot.id))) throw new Error('unsafe_web_management');
    if (developer.permissions.has(P.Administrator) || student.permissions.has(P.Administrator)) throw new Error('unsafe_web_roles');
    const category = await guild.channels.fetch(this.web.category, { force: true });
    const channel = await guild.channels.fetch(this.web.notificationChannel, { force: true });
    if (category?.type !== ChannelType.GuildCategory || !category.permissionsFor(bot).has(botPermissions) || channel?.type !== ChannelType.GuildText) throw new Error('invalid_web_channels');
    if (!channel.permissionsFor(bot).has(basic) || !channel.permissionsFor(developer).has(basic)) throw new Error('invalid_web_notification_permissions');
    // Strict allowlist prevents another role or member from inheriting notification access.
    const overwrites = channel.permissionOverwrites.cache;
    if (!overwrites.get(guild.id)?.deny.has(P.ViewChannel) || overwrites.some(o => o.allow.has(P.ViewChannel) && ![developer.id, bot.id].includes(o.id))) throw new Error('notification_not_private');
    if (channel.permissionsFor(guild.roles.everyone).has(P.ViewChannel) || channel.permissionsFor(student).has(P.ViewChannel)) throw new Error('notification_not_private');
    if (!developer.mentionable && !channel.permissionsFor(bot).has(P.MentionEveryone)) throw new Error('notification_role_not_mentionable');
  }
  async find(ticket: DiscordWebTicket) {
    const channels = await (await this.guild()).channels.fetch();
    const matches = channels.filter(c => c?.type === ChannelType.GuildText && c.topic === webMarker(ticket.id));
    if (matches.size > 1) throw new Error('duplicate_web_channels');
    const found = matches.first();
    if (found && (found.parentId !== this.web.category || (ticket.channel && ticket.channel !== found.id))) throw new Error('web_channel_mismatch');
    return found?.id;
  }
  async create(ticket: DiscordWebTicket) {
    await this.validate();
    const guild = await this.guild();
    const channel = await guild.channels.create({ name: `web-${ticket.id.slice(0, 8)}`, type: ChannelType.GuildText, parent: this.web.category, topic: webMarker(ticket.id), permissionOverwrites: webOverwrites(guild.id, this.cfg.developerRole, this.client.user!.id, null) });
    return channel.id;
  }
  async channel(ticket: DiscordWebTicket): Promise<TextChannel> {
    if (!ticket.channel) throw new Error('missing_web_channel');
    const channel = await (await this.guild()).channels.fetch(ticket.channel, { force: true });
    if (channel?.type !== ChannelType.GuildText || channel.topic !== webMarker(ticket.id) || channel.parentId !== this.web.category) throw new Error('web_channel_mismatch');
    return channel;
  }
  async secure(ticket: DiscordWebTicket) {
    await this.validate();
    if (ticket.claimedUser) {
      const actor = await this.actor(ticket.claimedUser);
      if (actor.bot || actor.guild !== this.cfg.guild || !actor.roles.includes(this.cfg.studentRole)) throw new Error('invalid_web_claim_member');
    }
    const expected = webOverwrites(this.cfg.guild, this.cfg.developerRole, this.client.user!.id, ticket.claimedUser);
    await (await this.channel(ticket)).permissionOverwrites.set(expected);
    const fresh = await this.channel(ticket);
    if (fresh.permissionOverwrites.cache.size !== expected.length || expected.some(o => { const actual = fresh.permissionOverwrites.cache.get(o.id); return !actual || actual.type !== o.type || actual.allow.bitfield !== o.allow || actual.deny.bitfield !== o.deny; })) throw new Error('web_overwrites_mismatch');
  }
  async content(ticket: DiscordWebTicket) {
    const message = await (await this.channel(ticket)).send({ content: `${webMarker(ticket.id)}\n類型：${ticket.type}\n${ticket.content}`, allowedMentions: noMentions });
    return message.id;
  }
  async notification(ticket: DiscordWebTicket) {
    await this.validate();
    const channel = await (await this.guild()).channels.fetch(this.web.notificationChannel, { force: true });
    if (channel?.type !== ChannelType.GuildText) throw new Error('invalid_web_notification');
    return (await channel.send(notificationPayload(ticket.id, this.web.notificationRole))).id;
  }
  async findMessage(ticket: DiscordWebTicket, notification: boolean) {
    const channel = notification ? await (await this.guild()).channels.fetch(this.web.notificationChannel, { force: true }) : await this.channel(ticket);
    if (channel?.type !== ChannelType.GuildText) throw new Error('invalid_web_channel');
    const messages = await channel.messages.fetch({ limit: 100, cache: false });
    const expected = notification ? notificationPayload(ticket.id, this.web.notificationRole).content : undefined;
    const matches = messages.filter(m => m.author.id === this.client.user?.id && (notification ? m.content === expected : m.content.startsWith(`${webMarker(ticket.id)}\n`)));
    if (matches.size > 1) throw new Error('duplicate_web_messages');
    // No evidence in the bounded recent history means manual review, never a resend.
    return matches.first()?.id;
  }
}
