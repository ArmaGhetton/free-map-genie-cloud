import { LazyGetter } from "lazy-get-decorator";

import { BUILT_IN_CLIENT_ID } from "@/common/google/drive";

export class ExtensionSettings {
  @LazyGetter()
  public static get enabled() {
    return storage.defineItem<boolean>("local:enabled", {
      fallback: true,
    });
  }

  /**
   * Google OAuth client id. The build ships with one, so cloud backup works
   * without any setup; a value saved here overrides it for people who want to
   * run their own Google Cloud project.
   */
  @LazyGetter()
  public static get driveClientId() {
    return storage.defineItem<string>("local:driveClientId", {
      fallback: "",
    });
  }

  /**
   * Off by default: the cloud copy is only updated when the user presses Save
   * now, so nothing is overwritten behind their back. Turning it on mirrors
   * every change a few seconds later.
   */
  @LazyGetter()
  public static get autoCloudSave() {
    return storage.defineItem<boolean>("local:autoCloudSave", {
      fallback: false,
    });
  }
}

/** The client id to use right now: the user's own choice, else the shipped one. */
export const getDriveClientId = async (): Promise<string> => {
  const stored = await ExtensionSettings.driveClientId.getValue();
  return stored.trim() || BUILT_IN_CLIENT_ID;
};
