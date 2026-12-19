import { Injectable, Logger } from '@nestjs/common';

/**
 * In-process domain events (architecture §3, P-69). A module publishes a fact after it is saved; other modules
 * (notifications first) listen. A failing listener is logged and never undoes or blocks the publisher's work.
 */
export interface DomainEvent {
  /** e.g. "task.assigned"; the publishing module lists its events in its manifest. */
  type: string;
  actorId: string | null;
  /** Who the fact concerns: people directly, and/or every active member of these companies. */
  audience: { userIds?: string[]; companyIds?: string[] };
  /** The record it is about, so a reader can open it. */
  ref: { kind: string; id: string; companyId?: string | null };
  /** Short human text naming the record (a task title, a ticket subject); never internal notes or scores. */
  subject: string;
  data?: Record<string, string | number | boolean | null>;
}

export type DomainEventListener = (e: DomainEvent) => void | Promise<void>;

@Injectable()
export class DomainEvents {
  private readonly listeners: DomainEventListener[] = [];
  private readonly logger = new Logger('DomainEvents');

  on(listener: DomainEventListener) {
    this.listeners.push(listener);
  }

  async publish(e: DomainEvent): Promise<void> {
    for (const l of this.listeners) {
      try {
        await l(e);
      } catch (err) {
        this.logger.error(`listener failed for ${e.type}: ${(err as Error).message}`);
      }
    }
  }
}
