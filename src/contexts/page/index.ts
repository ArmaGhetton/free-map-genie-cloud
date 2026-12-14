import "@/common/messaging/contexts/window";

import {
  MapgenieAdBlocker,
  getPageType,
  getAuthToken,
  type PageType,
} from "@/common/mapgenie";

import pageService from "@/services/page.service";
import extensionService from "@/services/extension.service";
import backendService from "@/services/backend.service";

import { t } from "@/common/i18n";
import { showMapLoadError } from "@/common/mapgenie/mapLoadError";

import { HomePage } from "./pages/home";
import { GameHomePage } from "./pages/game-home";
import { MapPage } from "./pages/map";
import { GuidePage } from "./pages/guide";
import { LoginPage } from "./pages/login";

const FMG = Symbol.for("FMG");

declare global {
  interface Window {
    [FMG]?: boolean;
  }
}

const getPageScript = async (pageType: PageType) => {
  switch (pageType) {
    case "home":
      return new HomePage();
    case "game-home":
      return new GameHomePage();
    case "map":
      return new MapPage();
    case "guide":
      return new GuidePage();
    case "login":
      return new LoginPage();
    default:
      return null;
  }
};

const checkReload = () => {
  if (FMG in window) {
    window.location.reload();
  } else {
    window[FMG] = true;
  }
};

const fetchAccountName = async (id: number) => {
  const cacheKey = `fmg:account-name:${id}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) return cached;

    let href: string | undefined;
    for (let i = 0; i < 40 && !href; i++) {
      href = document.querySelector<HTMLAnchorElement>('a[href$="/account"]')
        ?.href;
      if (!href) await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!href) return undefined;

    const res = await fetch(href, { credentials: "same-origin" });
    if (!res.ok) return undefined;

    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const name = doc.querySelector(".account-profile-name")?.textContent?.trim();
    if (name) localStorage.setItem(cacheKey, name);
    return name || undefined;
  } catch {
    return undefined;
  }
};

const waitForPageUserId = async (timeout = 10000) => {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const user = window.user;
    const id = user?.realId ?? user?.id;
    if (typeof id === "number" && id >= 0) return id;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return undefined;
};

const initializeBackendUserState = async (
  backend: backendService.Instance
) => {
  // This runs as soon as the page script starts, while the backend service may
  // still be coming up. Each step used to be one straight `await`, so a single
  // failed round trip aborted the whole function and the account profile was
  // never stored. The popup then listed no profiles at all ("User not
  // logged in.") even though the map itself knew the account.
  const attempt = async <T>(label: string, run: () => Promise<T>) => {
    let lastError: unknown;
    for (let i = 0; i < 3; i++) {
      try {
        return await run();
      } catch (err) {
        lastError = err;
        await new Promise((resolve) => setTimeout(resolve, 1000 * (i + 1)));
      }
    }
    logger.debug(`Could not ${label}; continuing with local FMG data.`, lastError);
    return undefined;
  };

  try {
    // Set auth token in backend service
    const auth = getAuthToken();
    await attempt("store the auth token", () => backend.setAuthToken(auth));
    if (auth) {
      await attempt("refresh the account profile", () => backend.updateUser());
      return;
    }

    // MapGenie no longer renders the auth-token meta tag, so the account is
    // identified from the page's own window.user. The profile is saved right
    // away (so the popup sees it as early as possible) and renamed once the
    // account name has been read.
    const id = await waitForPageUserId();
    if (id === undefined) return;
    const saved = await attempt("save the account profile", () =>
      backend.updateUser({ id })
    );
    if (saved === undefined) return;

    const name = await fetchAccountName(id);
    if (name) {
      await attempt("rename the account profile", () =>
        backend.updateUser({ id, name })
      );
    }
  } catch (err) {
    logger.debug(
      "Could not refresh MapGenie account profile; continuing with local FMG data.",
      err
    );
  }
};

/**
 * Rare but real: MapGenie's own scripts sometimes stop half way, the layout is
 * there but mapData/mapManager never arrive. Without a guard the page just sits
 * there looking broken, so after a grace period we offer a reload.
 */
const startMapWatchdog = () => {
  const GRACE_MS = 25000;

  window.setTimeout(() => {
    const mapReady =
      Boolean(window.mapManager) &&
      (window.mapData?.locations?.length ?? 0) > 0;

    if (mapReady) return;
    if (document.getElementById("fmg-map-load-error")) return;

    logger.warn("Map did not finish loading in time, offering a reload.");
    showMapLoadError({
      message: t("notice.mapStuck"),
      showOriginal: false,
    });
  }, GRACE_MS);
};

export default defineUnlistedScript(async () => {
  const extension = extensionService.use();
  let failed: boolean = false;
  let pageType: PageType = "unknown";
  let pageScript: Awaited<ReturnType<typeof getPageScript>> = null;

  try {
    const backend = backendService.use();

    pageType = await getPageType();
    pageScript = await getPageScript(pageType);

    if (!pageScript) return;

    void initializeBackendUserState(backend);

    // Reload if script was already injected
    checkReload();

    logger.log(`Initializing page ${pageType} script.`);

    if (pageType === "map") {
      startMapWatchdog();
    }

    MapgenieAdBlocker.start();
    MapgenieAdBlocker.removePrivacyPopup();

    await pageScript.start();

    logger.log(`Page ${pageType} script initialized.`);
  } catch (err) {
    failed = true;

    logger.error(`Page ${pageType} script failed to initialize.`, err);
  } finally {
    await extension.unmountLoadingOverlay();
  }

  if (pageScript) {
    pageService.provide({ failed, page: pageScript });
  }
});
