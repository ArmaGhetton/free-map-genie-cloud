import {
  downloadBackupFile,
  findBackupFile,
  uploadBackupFile,
} from "@/common/google/drive";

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
}

const AUTOSAVE_DEBOUNCE_MS = 5000;

/**
 * Mirrors the local save to a single JSON file in the user's own Google Drive
 * (hidden `appDataFolder`). Local IndexedDB stays the source of truth; this is
 * a copy the user owns and can restore from on another machine.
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

  public constructor(
    private readonly getSnapshot: () => Promise<BackupSnapshot>,
    private readonly restoreSnapshot: (
      userId: number,
      games: Record<number, UserData>
    ) => Promise<void>
  ) {}

  public get isConnected() {
    return this.token !== null;
  }

  /** Hands over a fresh access token obtained by the background service. */
  public async setToken(token: string) {
    this.token = token;
    this.email = await this.fetchEmail(token).catch(() => null);
  }

  public clearToken() {
    this.token = null;
    this.email = null;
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

  public status(configured: boolean): DriveStatus {
    return {
      configured,
      connected: this.token !== null,
      email: this.email,
      lastSavedAt: this.lastSavedAt,
      lastCheckedAt: this.lastCheckedAt,
      cloudSavedAt: this.cloudSavedAt,
    };
  }

  private requireToken() {
    if (!this.token) {
      throw new Error("Google Drive is not connected");
    }
    return this.token;
  }

  private async runWithToken<T>(operation: (token: string) => Promise<T>) {
    const token = this.requireToken();
    try {
      return await operation(token);
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error);
      if (!/HTTP 401|HTTP 403/.test(message)) throw error;

      // The access token expired (they last about an hour). Ask for a fresh
      // one by telling the caller to reconnect, instead of silently failing.
      this.clearToken();
      throw new Error("Google Drive session expired, connect again.");
    }
  }

  /** Full save of the current profile, used by the manual button. */
  public async saveNow() {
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
    const file = await this.runWithToken((token) => findBackupFile(token));
    this.lastCheckedAt = Date.now();
    this.cloudSavedAt = file?.modifiedTime ?? null;
    return file;
  }

  /** Downloads and applies the cloud copy over the local save. */
  public async loadNow() {
    const download = await this.runWithToken((token) =>
      downloadBackupFile(token)
    );
    if (!download) {
      this.lastCheckedAt = Date.now();
      return null;
    }

    const parsed = JSON.parse(download.content) as {
      version?: number;
      userId?: number;
      games?: Record<string, UserData>;
    };

    if (parsed.version !== 3 || typeof parsed.userId !== "number" || !parsed.games) {
      throw new Error("The cloud backup has an unexpected format.");
    }

    await this.restoreSnapshot(parsed.userId, parsed.games);

    this.lastCheckedAt = Date.now();
    this.lastSavedAt = this.lastCheckedAt;
    this.cloudSavedAt = download.info.modifiedTime;

    return download.info;
  }
}
