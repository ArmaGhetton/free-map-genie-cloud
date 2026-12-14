import { t } from "@/common/i18n";

import type { Services } from "./types";

export type CheckStatus = "ok" | "warn" | "fail";

export interface CheckResult {
  id: string;
  label: string;
  status: CheckStatus;
  detail?: string;
}

const result = (
  id: string,
  label: string,
  status: CheckStatus,
  detail?: string
): CheckResult => ({ id, label, status, detail });

const withTimeout = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      window.setTimeout(() => reject(new Error(t("status.timeout"))), ms)
    ),
  ]);

const errorText = (error: unknown) =>
  String(error instanceof Error ? error.message : error);

/**
 * The checks follow the data path: extension -> background -> page script ->
 * map -> interceptor -> backend -> database -> profile -> cloud. The first
 * broken link is the one that matters, later ones report "not checked".
 */
export const runChecks = async (services: Services): Promise<CheckResult[]> => {
  const results: CheckResult[] = [];
  const manifest = browser.runtime.getManifest();

  results.push(
    result(
      "extension",
      t("status.extension"),
      "ok",
      `${manifest.name} ${manifest.version}`
    )
  );

  // Background service worker.
  let backgroundOk = false;
  try {
    await withTimeout(services.background.ping(), 5000);
    backgroundOk = true;
    results.push(result("background", t("status.background"), "ok"));
  } catch (error) {
    results.push(
      result("background", t("status.background"), "fail", errorText(error))
    );
  }

  // Content/page script on the active tab.
  const [tab] = await browser.tabs
    .query({ active: true, currentWindow: true })
    .catch(() => []);
  const tabUrl = tab?.url ?? "";
  const onMapPage = tabUrl.includes("mapgenie.io");

  let pageOk = false;
  if (!backgroundOk) {
    results.push(
      result(
        "pageScript",
        t("status.pageScript"),
        "warn",
        t("status.notChecked")
      )
    );
  } else {
    try {
      await withTimeout(services.page.ping(), 5000);
      pageOk = true;
      results.push(
        result("pageScript", t("status.pageScript"), "ok", tabUrl)
      );
    } catch {
      results.push(
        result(
          "pageScript",
          t("status.pageScript"),
          onMapPage ? "fail" : "warn",
          onMapPage ? t("status.connectionHint") : t("status.pageHint")
        )
      );
    }
  }

  let diagnostics:
    | {
        interceptor: boolean;
        mapDataLocations: number;
        mapManager: boolean;
        mapLoaded: boolean | null;
        gameId: number | null;
        mapId: number | null;
      }
    | undefined;

  if (pageOk) {
    try {
      diagnostics = await withTimeout(services.page.getDiagnostics(), 5000);
    } catch {
      diagnostics = undefined;
    }
  }

  if (!diagnostics) {
    results.push(
      result("map", t("status.map"), "warn", t("status.notChecked"))
    );
    results.push(
      result("interceptor", t("status.interceptor"), "warn", t("status.notChecked"))
    );
  } else {
    const mapReady = diagnostics.mapManager && diagnostics.mapDataLocations > 0;
    results.push(
      result(
        "map",
        t("status.map"),
        mapReady ? "ok" : "warn",
        mapReady
          ? t("status.mapDetails", {
              game: diagnostics.gameId ?? "?",
              map: diagnostics.mapId ?? "?",
              count: diagnostics.mapDataLocations,
            })
          : t("status.mapLoading")
      )
    );

    results.push(
      result(
        "interceptor",
        t("status.interceptor"),
        diagnostics.interceptor ? "ok" : "fail",
        diagnostics.interceptor
          ? t("status.interceptorOn")
          : t("status.interceptorOff")
      )
    );
  }

  // Backend service (the data provider).
  let backendOk = false;
  try {
    await withTimeout(services.backend.ping(), 5000);
    backendOk = true;
    results.push(result("backend", t("status.backend"), "ok"));
  } catch (error) {
    results.push(
      result("backend", t("status.backend"), "fail", errorText(error))
    );
  }

  // Local database.
  if (!backendOk) {
    results.push(
      result("database", t("status.database"), "warn", t("status.notChecked"))
    );
  } else {
    try {
      const stats = await withTimeout(services.backend.getDataStats(), 5000);
      results.push(
        result(
          "database",
          t("status.database"),
          "ok",
          t("status.databaseStats", {
            locations: stats.locations,
            notes: stats.notes,
            presets: stats.presets,
          })
        )
      );
    } catch (error) {
      results.push(
        result("database", t("status.database"), "fail", errorText(error))
      );
    }
  }

  // Account profile.
  try {
    const profile = await withTimeout(
      services.backend.getActiveProfile(),
      5000
    );
    results.push(
      profile
        ? result(
            "profile",
            t("status.profile"),
            "ok",
            `#${profile.id}${profile.name ? ` · ${profile.name}` : ""}`
          )
        : result(
            "profile",
            t("status.profile"),
            "warn",
            t("status.profileMissing")
          )
    );
  } catch (error) {
    results.push(
      result("profile", t("status.profile"), "fail", errorText(error))
    );
  }

  // Cloud backup.
  try {
    const drive = await withTimeout(services.backend.driveStatus(), 8000);
    if (drive.connected) {
      results.push(
        result(
          "drive",
          t("status.drive"),
          "ok",
          drive.email
            ? `${drive.email}${
                drive.cloudSavedAt
                  ? ` · ${new Date(drive.cloudSavedAt).toLocaleString()}`
                  : ""
              }`
            : t("status.driveConnected")
        )
      );
    } else {
      results.push(
        result(
          "drive",
          t("status.drive"),
          "warn",
          drive.configured
            ? t("status.driveNotConnected")
            : t("status.driveNotConfigured")
        )
      );
    }
  } catch (error) {
    results.push(result("drive", t("status.drive"), "fail", errorText(error)));
  }

  return results;
};

export const buildReport = (results: CheckResult[]) => {
  const manifest = browser.runtime.getManifest();
  const lines = [
    `Free Map Genie Cloud ${manifest.version}`,
    navigator.userAgent,
    "",
    ...results.map(
      (entry) =>
        `[${entry.status.toUpperCase()}] ${entry.label}: ${entry.detail ?? ""}`
    ),
  ];

  return lines.join("\n");
};
