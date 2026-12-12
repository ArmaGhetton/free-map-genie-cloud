import { LazyGetter } from "lazy-get-decorator";

export class ExtensionSettings {
  @LazyGetter()
  public static get enabled() {
    return storage.defineItem<boolean>("local:enabled", {
      fallback: true,
    });
  }

  /**
   * Google OAuth client id owned by whoever build the extension. Needed for
   * cloud backup: without it no token can be requested, so the feature stays
   * off and everything stays local.
   */
  @LazyGetter()
  public static get driveClientId() {
    return storage.defineItem<string>("local:driveClientId", {
      fallback: "",
    });
  }
}
