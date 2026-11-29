import type { Config } from './config.ts';
import { authorize, type Action, type Actor } from './security.ts';
import { Store, type Ticket } from './store.ts';
import { operation } from './diagnostics.ts';

export interface Gateway {
  actor(id: string): Promise<Actor>;
  create(ticket: Ticket): Promise<string>;
  find(ticket: Ticket): Promise<string | undefined>;
  secure(ticket: Ticket): Promise<void>;
  remove(ticket: Ticket): Promise<void>;
  reply(ticket: Ticket, content: string): Promise<void>;
  panel(): Promise<void>;
}
export interface Request { id: string; guild: string; user: string; channel: string; action: Action; content?: string; target?: string; release?: boolean }
export class TicketService {
  private tail: Promise<unknown> = Promise.resolve();
  private queued = 0;
  readonly store: Store;
  readonly cfg: Config;
  readonly gateway: Gateway;
  constructor(store: Store, cfg: Config, gateway: Gateway) { this.store = store; this.cfg = cfg; this.gateway = gateway; }
  run(request: Request): Promise<string> {
    if (this.queued >= 50) return Promise.reject(new Error('busy'));
    this.queued++;
    const job = this.tail.then(() => this.execute(request));
    this.tail = job.catch(() => {}).finally(() => { this.queued--; });
    return job;
  }
  private async execute(request: Request): Promise<string> {
    if (request.guild !== this.cfg.guild) throw new Error('forbidden');
    // Fetch roles after queueing, never trust interaction payload role claims.
    const actor = await operation('actor_fetch', () => this.gateway.actor(request.user));
    try {
      if (actor.id !== request.user) throw new Error('forbidden');
      authorize(actor, request.action, this.cfg);
    } catch (error) {
      this.store.audit(request.user, 'permission_denied');
      throw error;
    }
    if (!this.store.claim(request.id, actor.id, request.action)) return '這次操作已處理，請勿重複送出。';
    try {
      if (request.action === 'setup' || request.action === 'open') {
        if (request.channel !== this.cfg.panel) throw new Error('wrong_panel');
        if (request.action === 'setup') {
          await this.gateway.panel();
          this.store.audit(actor.id, 'panel_published');
          return '開票入口已發布。';
        }
        const ticket = this.store.reserve(this.cfg.guild, actor.id);
        if (!ticket.fresh) return ticket.channel ? `你已有未結工單：<#${ticket.channel}>` : '開票結果確認中，請聯絡 Developer 使用 /recover；請勿重複開票。';
        const channel = await operation('channel_create', () => this.gateway.create(ticket));
        await operation('store_open', () => this.store.open(ticket.id, channel));
        // Persist before the second API write; failure keeps this same ticket locked.
        await operation('channel_secure', () => this.gateway.secure({ ...ticket, channel, state: 'open' }));
        return `私人 Ticket 已建立：<#${channel}>。請在頻道中描述想法。`;
      }
      if (request.action === 'recover') {
        if (!request.target || !/^[1-9]\d{16,19}$/.test(request.target)) throw new Error('invalid_target');
        const ticket = this.store.active(this.cfg.guild, request.target);
        if (!ticket) return '沒有未結工單。';
        const result = await this.recover(ticket, request.release ?? false);
        this.store.audit(actor.id, 'recovery_requested', ticket.id);
        return result;
      }
      const ticket = await operation('ticket_lookup', () => {
        const found = this.store.byChannel(this.cfg.guild, request.channel);
        if (!found) throw new Error('ticket_not_found');
        return found;
      });
      await operation('channel_secure', () => this.gateway.secure(ticket));
      if (request.action === 'reply') {
        const content = await operation('reply_validate', () => {
          if (ticket.state !== 'open') throw new Error('ticket_not_open');
          const value = request.content?.trim();
          if (!value || value.length > 1800) throw new Error('invalid_content');
          return value;
        });
        // Claim persisted before sending: never retry an ambiguous send automatically.
        await operation('channel_reply', () => this.gateway.reply(ticket, content));
        this.store.audit(actor.id, 'reply_sent', ticket.id);
        return '已回覆。';
      }
      this.store.closing(ticket.id);
      this.store.audit(actor.id, 'close_requested', ticket.id);
      await this.gateway.remove(ticket);
      this.store.closed(ticket.id);
      return '工單已關閉，頻道已刪除。';
    } catch (error) {
      // Do not persist user text, token, exception message or Discord response bodies.
      this.store.audit(actor.id, `${request.action}_failed`);
      this.store.failure(error, 'service');
      throw error;
    }
  }
  private async recover(ticket: Ticket, release: boolean): Promise<string> {
    const channel = await operation('recover_find', () => this.gateway.find(ticket));
    if (channel) {
      const found = { ...ticket, channel };
      await operation('recover_secure', () => this.gateway.secure(found));
      if (ticket.state === 'closing') {
        await operation('recover_remove', () => this.gateway.remove(found));
        await operation('recover_store', () => this.store.closed(ticket.id));
        return '已完成先前確認的關票，頻道已刪除。';
      }
      if (ticket.state === 'creating') await operation('recover_store', () => this.store.open(ticket.id, channel));
      return `已確認私人頻道並復原工單：<#${channel}>。`;
    } else if (ticket.state !== 'creating') {
      await operation('recover_store', () => this.store.closed(ticket.id));
      return '已確認原頻道不存在，工單已結案。';
    } else if (release) {
      if (Date.now() - ticket.created < 600_000) throw new Error('recovery_wait');
      this.store.audit(null, 'missing_creation_released', ticket.id);
      await operation('recover_store', () => this.store.closed(ticket.id));
      return '已依 Developer 明確要求釋放預留，可以重新開票。';
    }
    return '找不到頻道，仍保留 creating 預留。至少等待十分鐘、人工確認沒有遺留頻道或其他 Bot 程序後，才可明確使用 release:true。';
  }
  async reconcile(): Promise<void> {
    for (const ticket of this.store.pending(this.cfg.guild)) await this.recover(ticket, false);
  }
}
