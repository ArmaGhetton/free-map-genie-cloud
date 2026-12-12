import {
  downloadBackupFile,
  findBackupFile,
  uploadBackupFile,
  BACKUP_FILE_NAME,
} from "@/common/google/drive";
import { SaveHelper } from "@/common/storage/saves";
import { SerializedFile } from "@/common/storage/saves/file";

import type { UserData } from "../format";

export interface BackupSnapshot {
  userId: number;
  games: Record<number, UserData>;
}

export interface DriveStatus {
  /** A Google OAuth client id is stored. */
  configured: boolean;
  /** A token is held in memory for this session. */
  connected: boolean;
  email: string | null;
  lastSavedAt: number | null;
  lastCheckedAt: number | null;
  cloudSavedAt: string | null;
  /** Mirrors changes automatically when on; manual saves always work. */
  autoSave: boolean;
}

const AUTOSAVE_DEBOUNCE_MS = 5000;

/** Where the session is kept so it survives the backend process restarting. */
// v2: the access scope changed to drive.file, so a token saved under the old
// appdata consent must never be restored.
const SESSION_KEY = "fmg:driveSession:v2";

/** Google access tokens last about an hour; treat them as stale sooner. */
interface StoredSession {
  token: string;
  email: string | null;
  savedAt: number;
  lastSavedAt: number | null;
  lastCheckedAt: number | null;
  cloudSavedAt: string | null;
}

/**
 * Mirrors the local save to a single JSON file in the user's own Google Drive.
 * Local IndexedDB stays the source of truth; this is a copy the user owns and
 * can restore from on another machine.
 *
 * The file uses the same v3 shape as the manual export, so a backup downloaded
 * to disk and a backup in Drive are interchangeable.
 */
export class DriveSync {
  private token: string | null = null;
  private email: string | null = null;

  private lastSavedAt: number | null = null;
  private lastCheckedAt: number | null = null;
  private cloudSavedAt: string | null = null;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private loaded = false;

  public constructor(
    private readonly getSnapshot: () => Promise<BackupSnapshot>,
    private readonly restoreSnapshot: (
      userId: number,
      games: Record<number, UserData>
    ) => Promise<void>,
    /** Asks Google for a fresh token without showing anything, if possible. */
    private readonly refreshToken?: () => Promise<string>
  ) {}

  public get isConnected() {
    return this.token !== null;
  }

  /**
   * The backend lives in the offscreen document, which Chrome can tear down
   * and recreate at any time. Without this the popup could show "connected"
   * while the next save failed with "Google Drive is not connected".
   */
  private async ensureLoaded() {
    if (this.loaded) return;
    this.loaded = true;

    try {
      const stored = await browser.storage.local.get(SESSION_KEY);
      const session = stored?.[SESSION_KEY] as StoredSession | undefined;
      if (!session?.token) return;

      // An old token is still restored: the first Drive call answers 401 and
      // triggers a silent refresh, which is better than dropping the session
      // and asking the user to reconnect by hand.
      this.token = session.token;
      this.email = session.email ?? null;
      this.lastSavedAt = session.lastSavedAt ?? null;
      this.lastCheckedAt = session.lastCheckedAt ?? null;
      this.cloudSavedAt = session.cloudSavedAt ?? null;
    } catch (error) {
      logger.debug("Could not restore the Google Drive session.", error);
    }
  }

  private async persist() {
    if (!this.token) {
      await browser.storage.local.remove(SESSION_KEY).catch(() => undefined);
      return;
    }

    const session: StoredSession = {
      token: this.token,
      email: this.email,
      savedAt: Date.now(),
      lastSavedAt: this.lastSavedAt,
      lastCheckedAt: this.lastCheckedAt,
      cloudSavedAt: this.cloudSavedAt,
    };

    await browser.storage.local.set({ [SESSION_KEY]: session }).catch(() => undefined);
  }

  /** Hands over a fresh access token obtained by the background service. */
  public async setToken(token: string) {
    this.token = token;
    this.email = await this.fetchEmail(token).catch(() => null);
    this.loaded = true;
    await this.persist();
  }

  public clearToken() {
    this.token = null;
    this.email = null;
    void browser.storage.local.remove(SESSION_KEY).catch(() => undefined);
  }

  private async fetchEmail(token: string): Promise<string | null> {
    const response = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as { email?: string };
    return payload.email ?? null;
  }

  public async status(
    configured: boolean,
    autoSave = false
  ): Promise<DriveStatus> {
    await this.ensureLoaded();
    return {
      configured,
      connected: this.token !== null,
      email: this.email,
      lastSavedAt: this.lastSavedAt,
      lastCheckedAt: this.lastCheckedAt,
      cloudSavedAt: this.cloudSavedAt,
      autoSave,
    };
  }

  private async requireToken() {
    await this.ensureLoaded();
    if (!this.token) {
      throw new Error("Google Drive is not connected");
    }
    return this.token;
  }

  private async runWithToken<T>(operation: (token: string) => Promise<T>) {
    const token = await this.requireToken();
    try {
      return await operation(token);
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error);

      // Only a 401 means "the token is gone". A 403 is a permission or API
      // problem (scope not granted, Drive API disabled) and must be shown as
      // it is, otherwise a fixable setting looks like a login problem and the
      // token gets thrown away for nothing.
      if (!/HTTP 401/.test(message)) throw error;

      // Access tokens last about an hour. Try a silent refresh first, so the
      // user does not have to reconnect every hour while their Google session
      // is still alive.
      if (this.refreshToken) {
        try {
          const fresh = await this.refreshToken();
          await this.setToken(fresh);
          return await operation(fresh);
        } catch (refreshError) {
          logger.debug("Silent Google token refresh failed.", refreshError);
        }
      }

      this.clearToken();
      throw new Error("Google Drive session expired, connect again.");
    }
  }

  /** Full save of the current profile, used by the manual button. */
  public async saveNow() {
    await this.ensureLoaded();
    const snapshot = await this.getSnapshot();
    const content = JSON.stringify({
      version: 3,
      userId: snapshot.userId,
      createdAt: new Date().toISOString(),
      games: Object.fromEntries(
        Object.entries(snapshot.games).map(([gameId, data]) => [
          gameId,
          {
            locations: Object.keys(data.locations).map(Number),
            trackedCategoryIds: data.trackedCategoryIds,
            presets: data.presets,
            presetOrdering: data.presetOrdering,
            notes: data.notes,
          },
        ])
      ),
    });

    const info = await this.runWithToken((token) =>
      uploadBackupFile(token, content)
    );

    this.lastSavedAt = Date.now();
    this.lastCheckedAt = Date.now();
    this.cloudSavedAt = info.modifiedTime;
    await this.persist();

    return info;
  }

  /** Debounced save so a burst of marks becomes one upload. */
  public scheduleSave(_key?: unknown) {
    if (!this.token) return;

    if (this.saveTimer) clearTimeout(this.saveTimer);

    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow().catch((error) =>
        logger.error("Failed to save the cloud backup.", error)
      );
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  /** Reads the cloud copy without applying it, for the status line. */
  public async check() {
    await this.ensureLoaded();
    const file = await this.runWithToken((token) => findBackupFile(token));
    this.lastCheckedAt = Date.now();
    this.cloudSavedAt = file?.modifiedTime ?? null;
    await this.persist();
    return file;
  }

  /** Downloads and applies the cloud copy over the local save. */
  public async loadNow() {
    await this.ensureLoaded();
    const download = await this.runWithToken((token) =>
      downloadBackupFile(token)
    );
    if (!download) {
      this.lastCheckedAt = Date.now();
      await this.persist();
      return null;
    }

    // Parse with the same reader the file import uses. The backup stores marks
    // as an array of ids, while storage wants an object of `id -> true`;
    // feeding the array straight into storage turned the indexes (0, 1, 2...)
    // into location ids, so the import reported marks but the map showed none.
    const { saves } = new SaveHelper().read([
      new SerializedFile(BACKUP_FILE_NAME, download.content),
    ]);

    const save = saves[0];
    if (!save) {
      throw new Error("The cloud backup has an unexpected format.");
    }

    await this.restoreSnapshot(save.userId ?? 0, save.games);

    this.lastCheckedAt = Date.now();
    this.lastSavedAt = this.lastCheckedAt;
    this.cloudSavedAt = download.info.modifiedTime;
    await this.persist();

    const games = Object.values(save.games);
    const locations = games.reduce(
      (total, game) => total + Object.keys(game.locations ?? {}).length,
      0
    );

    return {
      ...download.info,
      games: games.length,
      locations,
    };
  }
}
