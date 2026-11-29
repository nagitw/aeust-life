import { REST, Routes } from 'discord.js';
import { config } from './config.ts';
import { commands } from './discord.ts';

// Explicit operator action only. Never invoked by tests or normal startup.
try {
  const cfg = config(process.env);
  const rest = new REST({ version: '10', retries: 0 }).setToken(cfg.token);
  // Create/upsert only our named guild commands; do not overwrite unrelated commands.
  for (const command of commands) await rest.post(Routes.applicationGuildCommands(cfg.application, cfg.guild), { body: command });
  console.log('Ticket guild commands registered. Configure Developer command access in Server Integrations.');
} catch {
  console.error('Command registration failed. Check backend configuration and application/guild access.');
  process.exitCode = 1;
}
