import { DiscordAPIError, HTTPError } from 'discord.js';

export type Stage = 'startup' | 'client' | 'interaction' | 'acknowledge' | 'response' | 'actor_fetch' | 'create_validate' | 'create_member' | 'channel_create' | 'channel_secure' | 'store_open' | 'recover_find' | 'recover_secure' | 'recover_remove' | 'recover_store' | 'service'
  | 'ticket_lookup' | 'reply_validate' | 'channel_reply' | 'channel_fetch' | 'channel_validate' | 'reply_channel' | 'reply_send';
const localTypes = new Set([
  'ticket_not_found', 'ticket_not_open', 'invalid_content',
  'participant_management_not_denied', 'missing_bot_channel_permissions', 'unexpected_overwrites',
  'effective_basic_permissions_failed', 'effective_participant_management_failed', 'effective_visibility_failed',
  'wrong_application', 'invalid_roles', 'unsafe_role_permissions', 'bot_administrator_forbidden',
  'missing_bot_guild_permissions', 'bot_role_hierarchy', 'invalid_channels', 'missing_bot_permissions',
  'unsafe_overwrites', 'ticket_channel_mismatch', 'duplicate_ticket_channels', 'missing_channel_id',
  'ticket_channel_missing', 'recovery_wait', 'forbidden', 'cooldown', 'rate_limited',
  'wrong_guild', 'invalid_bot_member', 'invalid_ticket_member', 'bot_below_developer', 'bot_below_student',
  'category_missing_view', 'category_missing_manage_channels', 'category_missing_manage_roles', 'category_missing_basic', 'panel_missing_basic',
]);
export interface Diagnostic { stage: Stage; type: string; code: number | null }
class OperationError extends Error {
  readonly metadata: Diagnostic;
  constructor(metadata: Diagnostic) {
    super(metadata.type);
    this.metadata = metadata;
  }
}
export function diagnostic(error: unknown, stage: Stage): Diagnostic {
  if (error instanceof OperationError) return error.metadata;
  if (error instanceof DiscordAPIError) return {
    stage, type: 'discord_api', code: typeof error.code === 'number' && Number.isSafeInteger(error.code) && error.code >= 0 ? error.code : null,
  };
  if (error instanceof HTTPError) return { stage, type: 'http', code: null };
  const type = error instanceof Error
    ? localTypes.has(error.message) ? error.message : error instanceof TypeError ? 'type_error' : 'error'
    : 'unknown';
  return { stage, type, code: null };
}
export async function operation<T>(stage: Stage, run: () => T | Promise<T>): Promise<T> {
  try { return await run(); }
  catch (error) { throw new OperationError(diagnostic(error, stage)); }
}
export function report(error: unknown, stage: Stage): void {
  console.error(JSON.stringify(diagnostic(error, stage)));
}
