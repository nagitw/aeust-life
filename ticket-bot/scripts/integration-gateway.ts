import { ChannelType, PermissionFlagsBits as P, type TextChannel } from 'discord.js';
import { DiscordGateway } from '../src/discord.ts';
import { creatingOverwrites } from '../src/security.ts';
import type { Ticket } from '../src/store.ts';
import { requireSafe, type RunFiles } from './integration-support.ts';

// Separate namespace: production reconciliation cannot recognize these channels.
export class IntegrationGateway extends DiscordGateway {
  run!: RunFiles;
  marker(ticket: Ticket): string { return `aeust-integration:v1:${this.run.id}:${ticket.id}`; }
  name(): string { return `test-ticket-${this.run.id}`; }
  check(channel: TextChannel, ticket: Ticket): void {
    requireSafe(ticket.id === this.run.manifest.ticket && ticket.guild === this.cfg.guild &&
      channel.guildId === this.cfg.guild && channel.type === ChannelType.GuildText &&
      channel.parentId === this.cfg.category && channel.name === this.name() &&
      channel.topic === this.marker(ticket) && (!ticket.channel || ticket.channel === channel.id), 'test_channel_binding_mismatch');
  }
  override async create(ticket: Ticket): Promise<string> {
    await this.validate();
    requireSafe(ticket.id === this.run.manifest.ticket && ticket.guild === this.cfg.guild, 'test_ticket_binding_mismatch');
    const overwrites = creatingOverwrites(this.cfg.guild, this.client.user!.id);
    requireSafe(overwrites.length === 2 && overwrites[0]!.id === this.cfg.guild &&
      overwrites[0]!.allow === 0n && overwrites[0]!.deny === P.ViewChannel &&
      overwrites[1]!.id === this.client.user!.id && (overwrites[1]!.allow & P.ViewChannel) !== 0n,
    'initial_bot_only_required');
    const channel = await (await this.guild()).channels.create({
      name: this.name(), type: ChannelType.GuildText, parent: this.cfg.category,
      topic: this.marker(ticket), permissionOverwrites: overwrites,
      reason: `Controlled integration test ${this.run.id}`,
    });
    return channel.id;
  }
  override async find(ticket: Ticket): Promise<string | undefined> {
    const channels = await (await this.guild()).channels.fetch();
    const matches = channels.filter(c => c?.type === ChannelType.GuildText && c.topic === this.marker(ticket));
    requireSafe(matches.size <= 1, 'duplicate_test_channels');
    const channel = matches.first();
    if (!channel) return undefined;
    requireSafe(channel.type === ChannelType.GuildText, 'test_channel_binding_mismatch');
    this.check(channel, ticket);
    return channel.id;
  }
  async testChannel(ticket: Ticket): Promise<TextChannel> {
    requireSafe(ticket.channel, 'known_channel_required');
    const channel = await (await this.guild()).channels.fetch(ticket.channel, { force: true });
    requireSafe(channel?.type === ChannelType.GuildText, 'test_channel_binding_mismatch');
    this.check(channel, ticket);
    return channel;
  }
  override async secure(ticket: Ticket): Promise<void> {
    await this.secureChannel(ticket, () => this.testChannel(ticket));
  }
  override async remove(ticket: Ticket): Promise<void> {
    await (await this.testChannel(ticket)).delete('Manually confirmed integration test cleanup');
  }
}
