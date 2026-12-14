import { nanoid } from "nanoid";
import { DexieDatabase } from "@/common/storage/databases";
import { Migrator } from "@/common/storage/migrator";
import { DriveSync } from "@/common/storage/cloud/driveSync";
import { ExtensionSettings, getDriveClientId } from "@/common/extension/settings";
import { createService, type ProxiedObject } from "@/common/messaging";
import { getAuthToken, setAuthToken } from "@/common/mapgenie";

import backgroundService from "./background.service";
import mapgenieService from "./mapgenie.service";

import { Key } from "@/common/storage";
import type { UserData } from "@/common/storage";
import type { Bookmark } from "@/common/bookmark";
import type { DriveStatus } from "@/common/storage/cloud/driveSync";

class BackendService {
  private readonly migrator = new Migrator();
  private readonly database = new DexieDatabase();

  private readonly mapgenie = mapgenieService.use();
  private readonly background = backgroundService.use();

  // Mirrors the active profile to a JSON file in the user's own Google Drive.
  // Local IndexedDB is still the source of truth; this is a copy they own.
  private readonly driveSync = new DriveSync(
    () => this.getSnapshot(),
    (userId, games) => this.restoreSnapshot(userId, games),
    () => this.background.getGoogleDriveToken(false)
  );

  private async getSnapshot() {
    const active = await this.database.profiles.getActive();
    const userId = active?.id ?? 0;
    const games = userId
      ? await this.database.export(userId)
      : {};

    return { userId, games };
  }

  private async restoreSnapshot(
    _userId: number,
    games: Record<string, UserData>
  ) {
    // Import into the profile that is active *now*, not the one stored in the
    // file. The file may have been made under a real account, a guest profile
    // or another machine, and writing to that id would put the restored data
    // in a bucket the current map never reads - the map would stay at 0 even
    // though the import "succeeded".
    const active = await this.database.profiles.getActive();
    if (!active) {
      throw new Error("No active profile to restore into.");
    }

    logger.debug(`Restoring ${Object.keys(games).length} game(s) into profile ${active.id}.`);
    await this.database.import(active.id, games as Record<number, UserData>);
  }

  public async driveIsConfigured() {
    return Boolean(await getDriveClientId());
  }

  /**
   * Every change calls this. The cloud copy is only updated automatically when
   * the user turned that on, so a plain mark never overwrites their backup
   * without permission.
   */
  private async scheduleCloudSave() {
    try {
      if (!(await ExtensionSettings.autoCloudSave.getValue())) return;
      this.driveSync.scheduleSave();
    } catch (error) {
      logger.debug("Could not schedule the cloud save.", error);
    }
  }

  public async getAutoCloudSave() {
    return ExtensionSettings.autoCloudSave.getValue();
  }

  public async setAutoCloudSave(enabled: boolean) {
    await ExtensionSettings.autoCloudSave.setValue(enabled);
    return this.driveStatus();
  }

  public async driveSetClientId(clientId: string) {
    await ExtensionSettings.driveClientId.setValue(clientId.trim());
  }
  public async driveStatus(): Promise<DriveStatus> {
    return await this.driveSync.status(
      await this.driveIsConfigured(),
      await ExtensionSettings.autoCloudSave.getValue()
    );
  }

  /** Opens the Google consent window and keeps the token in the session. */
  public async driveConnect(): Promise<DriveStatus> {
    const token = await this.background.getGoogleDriveToken();
    await this.driveSync.setToken(token);
    return await this.driveSync.status(
      true,
      await ExtensionSettings.autoCloudSave.getValue()
    );
  }

  public async driveDisconnect(): Promise<DriveStatus> {
    this.driveSync.clearToken();
    return await this.driveSync.status(
      true,
      await ExtensionSettings.autoCloudSave.getValue()
    );
  }

  public async driveSaveNow(): Promise<DriveStatus> {
    await this.driveSync.saveNow();
    return await this.driveSync.status(
      true,
      await ExtensionSettings.autoCloudSave.getValue()
    );
  }

  public async driveCheck() {
    await this.driveSync.check();
    return await this.driveSync.status(
      true,
      await ExtensionSettings.autoCloudSave.getValue()
    );
  }

  public async driveLoadNow() {
    const info = await this.driveSync.loadNow();
    return { info, status: await this.driveSync.status(
      true,
      await ExtensionSettings.autoCloudSave.getValue()
    ) };
  }

  /** Used by the popup to build a file the user saves to their own disk. */
  public async exportActiveUser(gameId?: number) {
    const user = await this.database.profiles.getActive();
    if (user === null) {
      throw new Error("No active user profile found");
    }
    return this.export(user.id, gameId);
  }

  public storageEstimate() {
    return navigator.storage.estimate();
  }

  public getAuthToken() {
    return getAuthToken();
  }

  public setAuthToken(token: string | null) {
    setAuthToken(token);
  }

  public async isLoggedIn() {
    if (this.getAuthToken()) return true;
    return (await this.database.profiles.getUser()) !== null;
  }

  public isStoragePersisted() {
    return navigator.storage.persisted();
  }

  public async storageRequestPersist() {
    const alreadyPersisted = await navigator.storage.persisted();
    if (alreadyPersisted) return true;

    return navigator.storage.persist();
  }

  public async migrate(domain: string, key: Key) {
    await this.migrator.migrate(domain, key);
  }

  public async updateUser(pageUser?: { id: number; name?: string }) {
    if (!this.getAuthToken()) {
      // Without a token the account can't be looked up, but the id the page
      // itself reports is enough to keep a local profile for it. With
      // neither, leave whatever is stored alone: we can't tell logged out
      // from a page that just doesn't expose the user.
      if (pageUser) {
        const existing = await this.database.profiles.getUser();
        const name =
          pageUser.name ??
          (existing?.id === pageUser.id ? existing.name : "MapGenie account");
        await this.database.profiles.replaceUser(pageUser.id, name);
      }
      return;
    }

    const userData = await this.mapgenie.fetchUser(1);

    await this.database.profiles.replaceUser(userData.id, userData.username);
  }

  public async importAccountData(
    key: Key,
    data: {
      locations: number[];
      trackedCategoryIds: number[];
      notes: MG.Note[];
    }
  ) {
    await this.database.setData(key, {
      locations: Object.fromEntries(data.locations.map((id) => [id, true])),
      trackedCategoryIds: data.trackedCategoryIds,
      notes: data.notes,
      presetOrdering: [],
      presets: [],
    });
    void this.scheduleCloudSave();
  }

  public async import(games: Record<number, UserData>) {
    const user = await this.database.profiles.getActive();
    if (user === null) {
      throw new Error("No active user profile found");
    }

    await this.database.import(user.id, games);
    void this.scheduleCloudSave();
  }

  public async export(userId: number, gameId?: number) {
    const games = await this.database.export(userId, gameId);

    return { userId, games };
  }

  public async getData(key: Key) {
    return this.database.getData(key);
  }

  // Backs the "Copy progress from the current profile" checkbox when
  // creating a MapGenie native profile (see common/mapgenie/nativeProfiles.ts).
  public async copyProfileData(fromKey: Key, toKey: Key) {
    const data = await this.database.getData(fromKey);
    await this.database.setData(toKey, data);
    void this.scheduleCloudSave();
  }

  public async removeData(key: Key) {
    await this.database.removeData(key);
    void this.scheduleCloudSave();
  }

  /** Drops every saved record of one game in the active profile. */
  public async removeGameData(gameId: number) {
    const active = await this.database.profiles.getActive();
    if (!active) {
      throw new Error("No active user profile found");
    }

    await this.database.removeData(new Key(gameId, active.id));
    void this.scheduleCloudSave();
  }

  public async markLocationFound(
    key: Key,
    locationId: number,
    found: boolean,
    title?: string,
    category?: string
  ) {
    await this.database.locations.setFound(key, locationId, found);
    await this.recordHistory(key, "location.set", {
      locationId,
      found,
      title,
      category,
    });
    void this.scheduleCloudSave();
  }

  /** Appends one undoable action. Failures never break the action itself. */
  private async recordHistory(
    key: Key,
    action: string,
    payload: Record<string, unknown>
  ) {
    try {
      // Always file the entry under the profile that is active now: the key
      // can point at a guest or a native slot, and the history tab reads the
      // active profile, so mixing them made the log look empty.
      const active = await this.database.profiles.getActive();

      await this.database.history.add({
        user_id: active?.id ?? key.userId,
        game_id: key.gameId,
        at: Date.now(),
        action,
        payload,
      });
    } catch (error) {
      logger.debug("Could not record history entry.", error);
    }
  }

  public async ping(): Promise<string> {
    return "pong";
  }

  /** Row counts of the local database, used by the status tab. */
  public async getDataStats() {
    const [locations, notes, presets, categoryFilters] = await Promise.all([
      this.database.locations.table.count(),
      this.database.notes.table.count(),
      this.database.presets.table.count(),
      this.database.categoryFilters.table.count(),
    ]);

    return { locations, notes, presets, categoryFilters };
  }

  public async getHistory(limit = 100) {
    const active = await this.database.profiles.getActive();
    if (!active) return this.database.history.listAll(limit);
    return this.database.history.list(active.id, limit);
  }

  public async clearHistory() {
    const active = await this.database.profiles.getActive();
    if (!active) return;
    await this.database.history.clear(active.id);
  }

  /** Reverts one entry. Returns false when it is missing or already undone. */
  public async undoHistory(entryId: number) {
    const entry = await this.database.history.get(entryId);
    if (!entry || entry.undone) return false;

    const key = new Key(entry.game_id, entry.user_id);

    switch (entry.action) {
      case "location.set": {
        const { locationId, found } = entry.payload as {
          locationId: number;
          found: boolean;
        };
        await this.database.locations.setFound(key, locationId, !found);
        break;
      }
      case "note.add": {
        const { noteId } = entry.payload as { noteId: string };
        await this.database.notes.delete(noteId);
        break;
      }
      case "note.update": {
        const { before } = entry.payload as {
          before: Record<string, unknown>;
        };
        await this.database.notes.table.put(before as never);
        break;
      }
      case "note.delete": {
        const { note } = entry.payload as { note: Record<string, unknown> };
        await this.database.notes.table.put(note as never);
        break;
      }
      case "preset.add": {
        const { presetId } = entry.payload as { presetId: number };
        await this.database.presets.delete(presetId);
        await this.database.presetsOrdering.delete(presetId);
        break;
      }
      case "preset.delete": {
        const { preset } = entry.payload as {
          preset: Record<string, unknown>;
        };
        await this.database.presets.table.put(preset as never);
        break;
      }
      default:
        throw new Error(`This action cannot be undone: ${entry.action}`);
    }

    await this.database.history.markUndone(entryId);
    void this.scheduleCloudSave();
    return true;
  }

  /** Reverts the most recent entry that was not undone yet. */
  public async undoLastHistory() {
    const entries = await this.getHistory(100);
    const entry = entries.find((item) => !item.undone);
    if (!entry?.id) return null;

    await this.undoHistory(entry.id);
    return entry;
  }

  public async deleteLocations(key: Key, locationIds: number[]) {
    await this.database.locations.deleteIds(key, locationIds);
    void this.scheduleCloudSave();
  }

  public async trackCategory(key: Key, categoryId: number, track: boolean) {
    await this.database.categories.setTracked(key, categoryId, track);
    void this.scheduleCloudSave();
  }

  public async getCategoryFilters(key: Key) {
    return this.database.categoryFilters.get(key);
  }

  public async setCategoryFilters(key: Key, filters: Record<number, boolean>) {
    await this.database.categoryFilters.set(key, filters);
    void this.scheduleCloudSave();
  }

  public async addNote(key: Key, note: Omit<MG.Note, "id" | "created_at">) {
    const created_at = new Date().toISOString();
    const id = await this.database.notes.add(key, { ...note, created_at });
    const user_id = key.userId;
    await this.recordHistory(key, "note.add", { noteId: id, title: note.title });
    void this.scheduleCloudSave();
    return { ...note, user_id, created_at, id };
  }

  public async updateNote(id: string, updates: Partial<MG.Note>) {
    const before = await this.database.notes.table.get(id);
    const result = await this.database.notes.update(id, updates);
    if (before) {
      await this.recordHistory(
        new Key(before.game_id, before.user_id),
        "note.update",
        { noteId: id, before }
      );
    }
    void this.scheduleCloudSave();
    return result;
  }

  public async deleteNote(noteId: string) {
    const before = await this.database.notes.table.get(noteId);
    const result = await this.database.notes.delete(noteId);
    if (before) {
      await this.recordHistory(
        new Key(before.game_id, before.user_id),
        "note.delete",
        { note: before }
      );
    }
    void this.scheduleCloudSave();
    return result;
  }

  public async addPreset(
    key: Key,
    preset: Omit<MG.Preset, "id" | "order">,
    ordering: number[]
  ) {
    return this.database.transaction(
      "rw",
      this.database.presets.table,
      this.database.presetsOrdering.table,
      async () => {
        const order = ordering.length;
        const id = await this.database.presets.add(key, preset);

        await this.reorderPresets(key, [...ordering, id]);

        await this.recordHistory(key, "preset.add", {
          presetId: id,
          title: preset.title,
        });
        void this.scheduleCloudSave();
        return { ...preset, order, id };
      }
    );
  }

  public async deletePreset(presetId: number) {
    const before = await this.database.presets.table.get(presetId);
    await this.database.presets.delete(presetId);
    await this.database.presetsOrdering.delete(presetId);
    if (before) {
      await this.recordHistory(
        new Key(before.game_id, before.user_id),
        "preset.delete",
        { preset: before }
      );
    }
    void this.scheduleCloudSave();
  }

  public async reorderPresets(key: Key, ordering: number[]) {
    await this.database.presetsOrdering.set(key, ordering);
    void this.scheduleCloudSave();
  }

  public async getBookmarks() {
    return this.database.bookmarks.get();
  }

  public async addBookmark(bookmark: Omit<Bookmark, "createdAt">) {
    const createdAt = new Date().toISOString();
    await this.database.bookmarks.add({ ...bookmark, createdAt });
  }

  public async deleteBookmark(url: string) {
    await this.database.bookmarks.delete(url);
  }

  public async getActiveProfile() {
    return this.database.profiles.getActive();
  }

  public async getProfiles() {
    return this.database.profiles.get();
  }

  public async addGuestProfile() {
    return this.database.profiles.addGuest();
  }

  public async deleteGuestProfile() {
    await this.database.profiles.deleteGuest();
    return this.database.profiles.get();
  }

  public async setActiveProfile(id: number) {
    await this.database.profiles.setActive(id);
  }
}

const backendService = createService({
  context: BackendService,
  namespace: "BackendService",
  heartbeatTimeout: import.meta.env.SERVICE_TIMEOUT,
});

namespace backendService {
  export type Instance = ProxiedObject<BackendService>;
}

export default backendService;
