export interface Config {
  token: string; application: string; guild: string; developerRole: string; studentRole: string;
  category: string; panel: string; database: string; cooldown: number; retention: number;
}
export function config(env: NodeJS.ProcessEnv): Config {
  const id = (key: string): string => {
    const value = env[key]?.trim();
    if (!value || !/^[1-9]\d{16,19}$/.test(value)) throw new Error(`invalid_config:${key}`);
    return value;
  };
  const number = (key: string, fallback: number, min: number, max: number) => {
    const value = Number(env[key] ?? fallback);
    if (!Number.isInteger(value) || value < min || value > max) throw new Error(`invalid_config:${key}`);
    return value;
  };
  const token = env.DISCORD_BOT_TOKEN?.trim();
  if (!token) throw new Error('invalid_config:DISCORD_BOT_TOKEN');
  const result: Config = {
    token, application: id('DISCORD_APPLICATION_ID'), guild: id('DISCORD_GUILD_ID'),
    developerRole: id('DISCORD_DEVELOPER_ROLE_ID'), studentRole: id('DISCORD_STUDENT_ROLE_ID'),
    category: id('DISCORD_TICKET_CATEGORY_ID'), panel: id('DISCORD_PANEL_CHANNEL_ID'),
    database: env.TICKET_DB_PATH?.trim() || './data/tickets.sqlite',
    cooldown: number('TICKET_COOLDOWN_SECONDS', 60, 10, 3600) * 1000,
    retention: number('TICKET_RETENTION_DAYS', 30, 1, 365),
  };
  if (new Set([result.guild, result.developerRole, result.studentRole]).size !== 3 || result.category === result.panel) throw new Error('invalid_config:distinct_ids');
  return result;
}
