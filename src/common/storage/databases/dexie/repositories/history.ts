import { AbstractRepository } from "./abstract";

import type { Key } from "../../../key";

export interface HistoryEntryModel {
  /** Auto-incremented by Dexie. */
  id?: number;
  game_id: number;
  user_id: number;
  at: number;
  /** What happened, e.g. "location.mark". */
  action: string;
  /** Everything needed to undo it. */
  payload: Record<string, unknown>;
  /** Set when the entry was already undone. */
  undone?: boolean;
}

/**
 * Append-only log of user actions, used by the history tab and by undo.
 * Bounded in size by the caller when reading.
 */
export class HistoryRepositoryV1 extends AbstractRepository<
  HistoryEntryModel,
  number
> {
  public readonly tableName = "history";
  public readonly index = "++id, user_id, at, [user_id+at]";

  public async add(entry: Omit<HistoryEntryModel, "id">) {
    return this.table.add(entry);
  }

  public async get(id: number) {
    return this.table.get(id);
  }

  public async list(userId: number, limit = 100) {
    const entries = await this.table
      .where({ user_id: userId })
      .toArray();

    return entries.sort((a, b) => b.at - a.at).slice(0, limit);
  }

  /** Every entry, used when no profile is clearly active yet. */
  public async listAll(limit = 100) {
    const entries = await this.table.toArray();
    return entries.sort((a, b) => b.at - a.at).slice(0, limit);
  }

  public async markUndone(id: number) {
    await this.table.update(id, { undone: true });
  }

  public async clear(userId: number) {
    await this.table.where({ user_id: userId }).delete();
  }
}

export type { Key };
