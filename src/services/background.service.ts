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

  public async ping(): Promise<string> {
    return "pong";
  }

  public async reloadActiveTab(): Promise<void> {
    const tab = await this.getActiveTab();
    if (tab?.id !== undefined) {
      await browser.tabs.reload(tab.id);
    }
  }

  /**
   * Reloads MapGenie tabs, not the active one: the data manager is the active
   * tab while it is open, and reloading it would throw away its state.
   */
  public async reloadMapgenieTabs(): Promise<void> {
    const tabs = await browser.tabs.query({
      url: ["*://mapgenie.io/*", "*://*.mapgenie.io/*"],
    });

    for (const tab of tabs) {
      if (tab.id !== undefined) {
        await browser.tabs.reload(tab.id);
      }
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
  /**
   * Returns an access token. `interactive` false asks Google silently: it only
   * works while the browser still has a Google session and the consent was
   * given before, but that is the normal case, so an expired token can be
   * refreshed without bothering the user. Interactive is used on the explicit
   * "Connect Google Drive" click.
   */
  public async getGoogleDriveToken(interactive = true): Promise<string> {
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
    // Not incremental: ask for exactly this set every time. With incremental
    // auth Google can answer a previously granted (smaller) set, which is how
    // a token without drive.file showed up and every Drive call failed 403.
    authUrl.searchParams.set("include_granted_scopes", "false");
    // `consent` shows the screen and grants the current scopes; `none` asks
    // silently and fails cleanly when interaction is needed.
    authUrl.searchParams.set("prompt", interactive ? "consent" : "none");

    const redirectedTo = await browser.identity
      .launchWebAuthFlow({
        url: authUrl.toString(),
        interactive,
      })
      .catch((error: unknown) => {
        throw new Error(
          `Google sign-in needs interaction: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      });

    if (!redirectedTo) {
      throw new Error("Google sign-in was cancelled or denied.");
    }

    const redirected = new URL(redirectedTo);
    const denied = redirected.searchParams.get("error");
    if (denied) {
      throw new Error(`Google sign-in failed: ${denied}`);
    }

    const accessToken = redirected.hash
      ? new URLSearchParams(redirected.hash.slice(1)).get("access_token")
      : null;
    if (!accessToken) {
      throw new Error("Google sign-in did not return an access token.");
    }

    // Google can hand back a token that simply does not carry the Drive scope
    // (for example when the scope is not listed under Data Access in the
    // Cloud project). Without this check the failure shows up later as a
    // confusing 403 from the Drive API.
    await this.assertDriveScope(accessToken);

    return accessToken;
  }

  private async assertDriveScope(accessToken: string): Promise<void> {
    try {
      const response = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(
          accessToken
        )}`
      );
      if (!response.ok) return;

      const payload = (await response.json()) as { scope?: string };
      if (!payload.scope) return;
      if (payload.scope.includes("auth/drive.file")) return;

      throw new Error(
        `Google did not grant Drive access (granted: ${payload.scope}). ` +
          "Add https://www.googleapis.com/auth/drive.file under Data Access " +
          "in the Google Cloud project, then connect again."
      );
    } catch (error) {
      if (error instanceof Error && /did not grant Drive access/.test(error.message)) {
        throw error;
      }
      // A failed check must not block a token that may be fine.
      logger.debug("Could not verify the Google token scope.", error);
    }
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
