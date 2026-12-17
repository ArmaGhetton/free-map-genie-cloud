import { t } from "@/common/i18n";

import { CustomSetting, type StorageEntry } from "../customSetting";

/**
 * Hides the marks you have already found. Ticked: found marks are hidden and
 * only unfound ones stay on the map. Unticked: everything is visible again.
 * The choice is remembered per game, so a reload keeps the map as you left it.
 */
export class HideFoundLocationsSetting extends CustomSetting {
  public get label() {
    return t("settings.hideFoundLocations");
  }

  /** Unlike the site's Hide found, this choice survives a reload. */
  public get note() {
    return t("settings.hideFoundLocationsNote");
  }

  private setting!: StorageEntry<boolean>;

  public get enabled() {
    return this.setting?.value === true;
  }

  /** Uses the site's own Show found button when it can, so the map refreshes. */
  private applyShown(shown: boolean) {
    const button = document.querySelector<HTMLElement>("#toggle-found");
    const current = window.mapManager?.showFoundLocations;

    if (button && !button.classList.contains("disabled") && current !== shown) {
      button.click();
      return;
    }

    window.mapManager?.setFoundLocationsShown(shown);
  }

  public async init() {
    const gameId = await this.waitForGameId();

    this.setting = this.StorageEntry.get<boolean>(
      ["game", gameId],
      "hide_found_locations"
    );

    await this.waitForMapManager();
    await this.waitForMapLoaded();
  }

  public async load() {
    if (this.setting.value === true) {
      this.applyShown(false);
    }
  }

  protected enable(): void {
    this.setting.value = true;
    this.applyShown(false);
  }

  protected disable(): void {
    this.setting.value = false;
    this.applyShown(true);
  }
}
