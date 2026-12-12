import { waitForProperty } from "@/common/object";

import { StorageEntry } from "./storageEntry";

export { StorageEntry };

export abstract class CustomSetting {
  public abstract readonly label: string;

  public abstract get enabled(): boolean;

  private _loaded = false;
  private _failed = false;
  private loadedCallbacks = new Set<() => void>();

  protected StorageEntry = StorageEntry;

  protected abstract enable(): void;
  protected abstract disable(): void;

  public abstract init(): Promise<void> | void;
  public abstract load(): Promise<void> | void;

  public constructor() {
    Promise.resolve()
      .then(async () => {
        // A map boots in stages (map script replay included), and on a cold
        // or busy machine that can take well over 10s. Timing the settings
        // out that early only produced console errors and left them
        // half-initialised, so wait as long as the map genuinely needs.
        await this.withTimeout(
          Promise.resolve().then(() => this.init()),
          30000,
          `Initializing setting "${this.label}"`
        );

        if (this.applicable) {
          await this.withTimeout(
            Promise.resolve().then(() => this.load()),
            15000,
            `Loading setting "${this.label}"`
          );
        }
      })
      .catch((error) => {
        this._failed = true;
        console.error("Error initializing setting:", error);
      })
      .finally(() => {
        this.markLoaded();
      });
  }

  public get applicable(): boolean {
    return true;
  }

  public get loaded(): boolean {
    return this._loaded;
  }

  public get failed(): boolean {
    return this._failed;
  }

  public onLoaded(callback: () => void): void {
    if (this._loaded) {
      callback();
    } else {
      this.loadedCallbacks.add(callback);
    }
  }

  public onChange(enabled: boolean) {
    if (enabled) {
      this.enable();
    } else {
      this.disable();
    }
  }

  protected async waitForMapManager() {
    // waitForProperty has its own 10s default, which a cold boot can exceed
    // while the map script is still being replayed.
    return waitForProperty(window, "mapManager", 30000);
  }

  private async waitForMapObject(timeout = 5000) {
    await this.waitForMapManager();

    const deadline = Date.now() + timeout;
    while (!window.mapManager?.map && Date.now() < deadline) {
      await new Promise((resolve) => window.setTimeout(resolve, 100));
    }

    return window.mapManager?.map ?? null;
  }

  protected async waitForMapLoaded() {
    const map = await this.waitForMapObject();

    if (!map) {
      logger.warn("MapGenie map object was not available before timeout.");
      return;
    }

    if (typeof map.loaded === "function" && map.loaded()) {
      return;
    }

    if (typeof map.on !== "function") {
      return;
    }

    return this.withTimeout(
      new Promise<void>((resolve) => {
        map.on("load", () => resolve());
        map.on("idle", () => resolve());
      }),
      5000,
      "Waiting for MapGenie map load"
    ).catch((error) => {
      logger.warn("Map load event did not arrive before timeout.", error);
    });
  }

  protected async waitForStore() {
    return waitForProperty(window, "store", 30000);
  }

  protected get store() {
    return window.store!;
  }

  protected getState() {
    return this.store.getState();
  }

  protected async waitForGameId() {
    await waitForProperty(window, "game", 30000);
    return window.game!.id;
  }

  private markLoaded() {
    this._loaded = true;
    this.loadedCallbacks.forEach((callback) => callback());
    this.loadedCallbacks.clear();
  }

  private async withTimeout<T>(
    promise: Promise<T>,
    timeout: number,
    message: string
  ) {
    let handle: number | undefined;

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      handle = window.setTimeout(
        () => reject(new Error(`${message} timed out after ${timeout}ms.`)),
        timeout
      );
    });

    try {
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      if (handle !== undefined) {
        window.clearTimeout(handle);
      }
    }
  }
}
