import { t } from "@/common/i18n";

import { CustomSetting, StorageEntry } from "../customSetting";

/**
 * Turns the middle-click mass marking on the category filters on or off.
 * On by default; the preference is shared across games because it is about the
 * mouse, not about a particular map.
 */
export class MassMarkSetting extends CustomSetting {
  public get label() {
    return t("settings.massMark");
  }

  private setting!: StorageEntry<boolean>;

  public get enabled() {
    return this.setting?.value !== false;
  }

  public async init() {
    this.setting = StorageEntry.get<boolean>("common", "mass_mark_enabled");
  }

  public async load() {
    // Nothing to restore on the map: massMark reads the value on every click.
  }

  protected enable(): void {
    this.setting.value = true;
  }

  protected disable(): void {
    this.setting.value = false;
  }
}

/** Shared key and default used by the map handler. */
export const MASS_MARK_STORAGE = () =>
  StorageEntry.get<boolean>("common", "mass_mark_enabled");

export const isMassMarkEnabled = () =>
  MASS_MARK_STORAGE().value !== false;
