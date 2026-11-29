import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { diagnostic, type Stage } from './diagnostics.ts';

export interface Ticket { id: string; guild: string; user: string; channel: string | null; state: 'creating' | 'open' | 'closing' | 'closed'; created: number; updated: number }
export class Store {
  readonly db: DatabaseSync;
  readonly cooldown: number;
  constructor(path: string, cooldown: number) {
    this.cooldown = cooldown;
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS tickets (
        id TEXT PRIMARY KEY, guild TEXT NOT NULL, user TEXT NOT NULL, channel TEXT UNIQUE,
        state TEXT NOT NULL CHECK(state IN ('creating','open','closing','closed')),
        created INTEGER NOT NULL, updated INTEGER NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS one_active ON tickets(guild,user) WHERE state != 'closed';
      CREATE TABLE IF NOT EXISTS interactions (id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS interaction_rate ON interactions(actor,created);
      CREATE TABLE IF NOT EXISTS cooldowns (guild TEXT NOT NULL,user TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(guild,user));
      CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, actor TEXT, action TEXT NOT NULL,ticket TEXT,created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS lease (id INTEGER PRIMARY KEY CHECK(id=1),owner TEXT NOT NULL,expires INTEGER NOT NULL);`);
  }
  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); this.db.exec('COMMIT'); return result; }
    catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  audit(actor: string | null, action: string, ticket: string | null = null, now = Date.now()): void {
    this.db.prepare('INSERT INTO audit(actor,action,ticket,created) VALUES (?,?,?,?)').run(actor, action, ticket, now);
  }
  failure(error: unknown, stage: Stage): void {
    // Existing audit schema; diagnostic rows contain no actor, content or raw error.
    this.audit(null, `failure:${JSON.stringify(diagnostic(error, stage))}`);
  }
  claim(id: string, actor: string, action: string, now = Date.now()): boolean {
    return this.transaction(() => {
      if (this.db.prepare('SELECT id FROM interactions WHERE id=?').get(id)) return false;
      const count = this.db.prepare('SELECT count(*) AS n FROM interactions WHERE actor=? AND created>?').get(actor, now - 10_000)!;
      if (Number(count.n) >= 5) throw new Error('rate_limited');
      this.db.prepare('INSERT INTO interactions VALUES (?,?,?,?)').run(id, actor, action, now);
      return true;
    });
  }
  active(guild: string, user: string): Ticket | undefined {
    return this.db.prepare("SELECT * FROM tickets WHERE guild=? AND user=? AND state!='closed'").get(guild, user) as unknown as Ticket | undefined;
  }
  byChannel(guild: string, channel: string): Ticket | undefined {
    return this.db.prepare("SELECT * FROM tickets WHERE guild=? AND channel=? AND state!='closed'").get(guild, channel) as unknown as Ticket | undefined;
  }
  pending(guild: string): Ticket[] {
    return this.db.prepare("SELECT * FROM tickets WHERE guild=? AND state!='closed'").all(guild) as unknown as Ticket[];
  }
  reserve(guild: string, user: string, now = Date.now()): Ticket & { fresh: boolean } {
    return this.transaction(() => {
      const active = this.active(guild, user);
      if (active) return { ...active, fresh: false };
      const last = this.db.prepare('SELECT created FROM cooldowns WHERE guild=? AND user=?').get(guild, user);
      if (last && now - Number(last.created) < this.cooldown) throw new Error('cooldown');
      const ticket: Ticket = { id: randomUUID(), guild, user, channel: null, state: 'creating', created: now, updated: now };
      this.db.prepare('INSERT INTO tickets VALUES (?,?,?,?,?,?,?)').run(ticket.id, guild, user, null, 'creating', now, now);
      this.db.prepare('INSERT OR REPLACE INTO cooldowns VALUES (?,?,?)').run(guild, user, now);
      this.audit(user, 'open_reserved', ticket.id, now);
      return { ...ticket, fresh: true };
    });
  }
  open(id: string, channel: string): void {
    this.transaction(() => {
      this.db.prepare("UPDATE tickets SET state='open',channel=?,updated=? WHERE id=? AND state='creating'").run(channel, Date.now(), id);
      this.audit(null, 'opened', id);
    });
  }
  closing(id: string): void {
    this.db.prepare("UPDATE tickets SET state='closing',updated=? WHERE id=? AND state='open'").run(Date.now(), id);
  }
  closed(id: string, now = Date.now()): void {
    this.transaction(() => {
      this.db.prepare("UPDATE tickets SET state='closed',updated=? WHERE id=?").run(now, id);
      this.audit(null, 'closed', id, now);
    });
  }
  lease(owner: string, now = Date.now()): boolean {
    return this.transaction(() => {
      const current = this.db.prepare('SELECT * FROM lease WHERE id=1').get();
      if (current && current.owner !== owner && Number(current.expires) > now) return false;
      this.db.prepare('INSERT OR REPLACE INTO lease VALUES (1,?,?)').run(owner, now + 30_000);
      return true;
    });
  }
  prune(retentionDays: number, now = Date.now()): void {
    this.transaction(() => {
      const cutoff = now - retentionDays * 86_400_000;
      this.db.prepare("DELETE FROM tickets WHERE state='closed' AND updated<?").run(cutoff);
      this.db.prepare('DELETE FROM audit WHERE created<?').run(cutoff);
      this.db.prepare('DELETE FROM interactions WHERE created<?').run(cutoff);
      this.db.prepare('DELETE FROM cooldowns WHERE created<?').run(cutoff);
    });
  }
  close(): void { this.db.close(); }
}
