import { OverwriteType, PermissionFlagsBits as P } from 'discord.js';
import type { Config } from './config.ts';

export const noMentions = { parse: [] as ('roles' | 'users' | 'everyone')[], repliedUser: false };
export const basic = P.ViewChannel | P.SendMessages | P.ReadMessageHistory;
export const botPermissions = basic | P.ManageChannels | P.ManageRoles;
export interface Actor { id: string; guild: string; bot: boolean; roles: readonly string[] }
export type Action = 'open' | 'setup' | 'reply' | 'close' | 'recover';
export function authorize(actor: Actor, action: Action, cfg: Pick<Config, 'guild' | 'developerRole' | 'studentRole'>): void {
  if (actor.guild !== cfg.guild || actor.bot || !/^[1-9]\d{16,19}$/.test(actor.id)) throw new Error('forbidden');
  if (!actor.roles.includes(action === 'open' ? cfg.studentRole : cfg.developerRole)) throw new Error('forbidden');
}
export function privateOverwrites(guild: string, developer: string, owner: string, bot: string) {
  if (new Set([guild, developer, owner, bot]).size !== 4) throw new Error('unsafe_overwrites');
  // Do not set MANAGE_ROLES in either allow or deny as a non-admin bot.
  // secureChannel rejects participants inheriting it before opening access.
  const restricted = P.ManageChannels;
  return [
    { id: guild, type: OverwriteType.Role, deny: P.ViewChannel, allow: 0n },
    { id: developer, type: OverwriteType.Role, allow: basic, deny: restricted },
    { id: owner, type: OverwriteType.Member, allow: basic, deny: restricted },
    { id: bot, type: OverwriteType.Member, allow: botPermissions & ~P.ManageRoles, deny: 0n },
  ];
}

export function creatingOverwrites(guild: string, bot: string) {
  if (guild === bot) throw new Error('unsafe_overwrites');
  // Create Guild Channel forbids MANAGE_ROLES allow AND deny for non-admins.
  // Explicit overwrites replace parent inheritance. Keep all participants hidden
  // until the ID is persisted and secure() applies the final private overwrites.
  return [
    { id: guild, type: OverwriteType.Role, deny: P.ViewChannel, allow: 0n },
    { id: bot, type: OverwriteType.Member, allow: botPermissions & ~P.ManageRoles, deny: 0n },
  ];
}
