import { ExtensionSettings, getDriveClientId } from "@/common/extension/settings";
import { createService, type ProxiedObject } from "@/common/messaging";
import { DRIVE_SCOPE } from "@/common/google/drive";

import { WindowManager } from "@/common/windowManager";

class BackgroundService {
  private readonly windowManager = new WindowManager();

  public async getActiveTab(): Promise<Browser.tabs.Tab | undefined> {
    const tabs = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });
    return tabs[0] ?? undefined;
  }

  public async reloadActiveTab(): Promise<void> {
    const tab = await this.getActiveTab();
    if (tab?.id !== undefined) {
      await browser.tabs.reload(tab.id);
    }
  }

  public async setExtensionEnabled(enabled: boolean) {
    await ExtensionSettings.enabled.setValue(enabled);
  }

  public async getExtensionEnabled() {
    return ExtensionSettings.enabled.getValue();
  }

  public async openDataManager() {
    await this.windowManager.open(browser.runtime.getURL("dataManager.html"), {
      focused: true,
      width: 1000,
      height: 800,
    });
  }

  public async closeDataManager() {
    await this.windowManager.close(browser.runtime.getURL("dataManager.html"));
  }

  // chrome.identity is only available in privileged extension pages
  // (background, popup) — not in the content script running inside the
  // offscreen document's iframe, where the rest of cloud backup actually
  // happens. So the token is fetched here and handed to the backend.
  //
  // The OAuth client id belongs to whoever built the extension and lives in
  // settings, so no shared/foreign project is baked into the build. The client
  // needs the extension's redirect URI registered and the Drive appdata scope
  // allowed; the README covers creating one.
  public async getGoogleDriveToken(): Promise<string> {
    const clientId = await getDriveClientId();
    if (!clientId) {
      throw new Error("Google OAuth client id is not set");
    }

    // Firefox's redirect URL ends with "/", and Google Cloud Console won't
    // save an allizom.org redirect URI with it. Google compares the URI
    // character by character, so it is sent without the slash there.
    const redirectUri = import.meta.env.FIREFOX
      ? browser.identity.getRedirectURL().replace(/\/$/, "")
      : browser.identity.getRedirectURL();

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("response_type", "token");
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("scope", DRIVE_SCOPE);
    // `consent`, not `select_account`: the granted scopes changed from
    // drive.appdata to drive.file, and Google otherwise reuses the previous
    // consent and hands back a token without the new scope.
    authUrl.searchParams.set("prompt", "consent");
    authUrl.searchParams.set("include_granted_scopes", "true");

    const redirectedTo = await browser.identity.launchWebAuthFlow({
      url: authUrl.toString(),
      interactive: true,
    });
    if (!redirectedTo) {
      throw new Error("Google sign-in was cancelled or denied.");
    }

    const accessToken = new URL(redirectedTo).hash
      ? new URLSearchParams(new URL(redirectedTo).hash.slice(1)).get(
          "access_token"
        )
      : null;
    if (!accessToken) {
      throw new Error("Google sign-in did not return an access token.");
    }

    return accessToken;
  }
}

const backgroundService = createService({
  context: BackgroundService,
  namespace: "BackgroundService",
  heartbeatTimeout: import.meta.env.SERVICE_TIMEOUT,
});

namespace backgroundService {
  export type Instance = ProxiedObject<BackgroundService>;
}

export default backgroundService;
