import { createService, type ProxyInstance } from "@/common/messaging";
import { getPageType } from "@/common/mapgenie";

import type { Bookmark, ImageUrl } from "@/common/bookmark";
import type { Page } from "@/contexts/page/pages/page";

type PartialBookmark = {
  title: string | null;
  url: string | null;
  preview: ImageUrl | null;
  icon?: ImageUrl | null;
};

const validateBookmark: (
  bookmark: PartialBookmark
) => asserts bookmark is Omit<Bookmark, "pageType" | "createdAt"> = (
  bookmark
) => {
  const missing = Object.entries(bookmark)
    .map(([name, element]) => (element ? name : null))
    .filter((name) => name === null)
    .join(", ");

  if (missing) {
    logger.error(
      "Missing required meta tags for bookmark creation, missing: " + missing,
      window.location.href
    );

    throw new Error(
      "Missing required meta tags for bookmark creation, missing: " + missing
    );
  }
};

const getPageInfoFromHead = (): PartialBookmark => {
  const urlMeta = document.head.querySelector<HTMLMetaElement>(
    "meta[property='og:url']"
  );

  const iconLink = document.head.querySelector<HTMLLinkElement>(
    "link[rel='apple-touch-icon']"
  );

  const titleMeta = document.head.querySelector<HTMLMetaElement>(
    "meta[property='og:title']"
  );

  const imageMeta = document.head.querySelector<HTMLMetaElement>(
    "meta[property='og:image']"
  );

  return {
    url: urlMeta?.content || null,
    title: titleMeta?.content || null,
    preview: imageMeta?.content || null,
    icon: iconLink?.href || null,
  };
};

const getPreviewForMap = (preview: ImageUrl | null): ImageUrl | null => {
  if (window.mapData?.maps.length! <= 1) {
    return preview;
  }

  const map = window.mapData!.map;
  const game = window.game!;
  const url = `https://cdn.mapgenie.io/images/games/${game.slug}/maps/${map.slug}.jpg`;

  const fallback = typeof preview === "string" ? preview : preview?.fallback;

  return fallback ? { url, fallback } : null;
};

export interface PageState {
  failed: boolean;
  page: Page;
}

export class PageService {
  private readonly failed: boolean;
  private readonly page: Page;

  constructor({ failed, page }: PageState) {
    this.failed = failed;
    this.page = page;
  }

  public async createBookmark(): Promise<Bookmark> {
    if (this.failed) {
      throw new Error("Page script failed to initialize");
    }

    let { url, title, preview, icon } = getPageInfoFromHead();

    const params = new URLSearchParams(window.location.search);
    const fmgMapId = params.get("fmgMapId");

    const mapId = fmgMapId ?? window.mapData?.map.id;

    // Fetch map data if mapId is available
    if (mapId) {
      // Validate map ID matches
      const map = window.mapData!.map;
      if (mapId != map.id) {
        throw new Error("Map ID mismatch");
      }

      const game = window.game!;

      preview = getPreviewForMap(preview);

      if (game.title !== map.title) {
        title = game.title + " | " + map.title;
      } else {
        title = game.title;
      }
    }

    // Append fmgMapId to URL if present
    if (fmgMapId) {
      url = `${url}?fmgMapId=${fmgMapId}`;
    }

    const bookmark = { url, preview, title, icon };
    validateBookmark(bookmark);

    const pageType = await getPageType();

    return {
      ...bookmark,
      pageType: pageType,
      createdAt: new Date().toISOString(),
    };
  }

  public async getInfo(): Promise<Record<string, any>> {
    if (this.failed) {
      return {
        state: "crashed",
      };
    }

    const info = await this.page.info();
    return {
      pageType: await getPageType(),
      state: "running",
      ...info,
    };
  }

  /** Centres the map on a location, used by the history tab. */
  public async focusLocation(locationId: number) {
    if (this.failed) {
      throw new Error("Page script failed to initialize");
    }

    const mapManager = window.mapManager;
    if (typeof mapManager?.panToLocation !== "function") {
      return false;
    }

    mapManager.panToLocation(locationId);
    this.pulseLocation(locationId);
    return true;
  }

  /** Draws a short-lived ring around the marker so the eye can find it. */
  private pulseLocation(locationId: number) {
    const location = window.mapData?.locations?.find(
      (item) => item.id === locationId
    );
    const map = window.mapManager?.map;

    if (!location || !map?.getContainer || typeof map.project !== "function") {
      return;
    }

    const container = map.getContainer();
    if (!container) return;

    const ring = document.createElement("div");
    ring.setAttribute("fmg-pulse", "");
    ring.style.cssText = [
      "position:absolute",
      "left:0",
      "top:0",
      "width:44px",
      "height:44px",
      "margin:-22px 0 0 -22px",
      "border:2px solid #7cb342",
      "border-radius:50%",
      "pointer-events:none",
      "z-index:5",
      "box-shadow:0 0 0 4px rgba(124,179,66,.25)",
      "animation:fmg-pulse 700ms ease-out 3",
    ].join(";");

    if (!document.querySelector("style[fmg-pulse-style]")) {
      const style = document.createElement("style");
      style.setAttribute("fmg-pulse-style", "");
      style.textContent =
        "@keyframes fmg-pulse{0%{opacity:0;transform:scale(.35)}35%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.9)}}";
      (document.head ?? document.documentElement).append(style);
    }

    const place = () => {
      const point = map.project([
        Number(location.longitude),
        Number(location.latitude),
      ]) as { x: number; y: number };
      ring.style.left = `${point.x}px`;
      ring.style.top = `${point.y}px`;
    };

    place();
    container.append(ring);

    const onMove = () => place();
    map.on?.("move", onMove);
    map.on?.("zoom", onMove);

    window.setTimeout(() => {
      map.off?.("move", onMove);
      map.off?.("zoom", onMove);
      ring.remove();
    }, 2200);
  }

  public async ping() {
    return "pong";
  }

  /**
   * Applies an undone mark to the live map without reloading the page: updates
   * the Redux store (found list, counters, progress) and the MapLibre marker
   * state. Nothing is sent to MapGenie — the extension's own database already
   * holds the rolled-back value.
   */
  public async applyFoundChange(locationId: number, found: boolean) {
    const store = window.store;
    const mapManager = window.mapManager;

    if (!store || !mapManager) return false;

    // The single-location action is deliberate: MapGenie's bulk
    // MG:USER:MARK_LOCATIONS reducer ADDS to the counter when unmarking,
    // while MG:USER:MARK_LOCATION decrements it correctly.
    store.dispatch({
      type: "MG:USER:MARK_LOCATION",
      meta: { locationId, found },
    } as never);

    // MapGenie copies foundLocations in Redux, so window.user.locations (read
    // by the page restore code) has to be kept in sync by hand.
    if (window.user) {
      if (found) window.user.locations[locationId] = true;
      else delete window.user.locations[locationId];
    }

    return true;
  }

  /** Technical state of the page scripts, used by the status tab. */
  public async getDiagnostics() {
    const map = window.mapManager?.map;
    let mapLoaded: boolean | null = null;

    try {
      if (typeof map?.loaded === "function") mapLoaded = map.loaded();
    } catch {
      mapLoaded = null;
    }

    return {
      interceptor: Boolean((window as { __fmgInterceptor?: boolean }).__fmgInterceptor),
      mapDataLocations: window.mapData?.locations?.length ?? 0,
      mapManager: Boolean(window.mapManager),
      mapLoaded,
      gameId: window.game?.id ?? null,
      mapId: window.mapData?.map?.id ?? null,
    };
  }

  public async getPageType() {
    return getPageType();
  }
}

const pageService = createService({
  context: PageService,
  namespace: "PageService",
  heartbeatTimeout: import.meta.env.SERVICE_TIMEOUT,
});

namespace pageService {
  export type Instance = ProxyInstance<typeof PageService>;
}

export default pageService;
