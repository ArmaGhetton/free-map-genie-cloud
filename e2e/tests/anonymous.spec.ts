import { expect } from "@playwright/test";

import { test } from "../helpers/fixtures";

// Smoke tests that need no MapGenie account. They answer one question: does
// the extension still work against the real site? No repository secrets are
// involved, so this suite stays meaningful in CI.
//
// The @no-auth tag tells the storageState fixture to skip the login flow.

test.describe("anonymous smoke", () => {
  test(
    "the extension boots a map without an account",
    { tag: "@no-auth" },
    async ({ page }) => {
      test.setTimeout(120000);

      await page.goto("https://mapgenie.io/tarkov/maps/factory", {
        waitUntil: "domcontentloaded",
      });

      // The map script is replayed by the extension, so this also proves the
      // gated script was unlocked and ran.
      await page.waitForFunction(() => !!window.mapManager, undefined, {
        timeout: 90000,
      });

      const state = await page.evaluate(() => ({
        mapId: window.mapData?.map?.id ?? null,
        markers: window.mapData?.locations?.length ?? 0,
      }));

      expect(state.mapId).toBe(68); // Factory
      expect(state.markers).toBeGreaterThan(100);
    }
  );

  test(
    "Pro map markers are recovered from the public API",
    { tag: "@no-auth" },
    async ({ page }) => {
      test.setTimeout(150000);

      await page.goto("https://mapgenie.io/tarkov/maps/factory?fmgMapId=75", {
        waitUntil: "domcontentloaded",
      });

      await page.waitForFunction(() => window.mapData?.map?.id === 75, undefined, {
        timeout: 90000,
      });

      // Reserve is a real Pro map. MapGenie serves it with no locations to a
      // free account, so markers only appear while the extension keeps
      // recovering them; this is the check that fails when that route dies.
      await expect
        .poll(() => page.evaluate(() => window.mapData!.locations.length), {
          timeout: 60000,
        })
        .toBeGreaterThan(100);
    }
  );

  test(
    "the popup connects to the page",
    { tag: "@no-auth" },
    async ({ page, extensionId }) => {
      test.setTimeout(120000);

      await page.goto("https://mapgenie.io/tarkov/maps/factory", {
        waitUntil: "domcontentloaded",
      });
      await page.waitForFunction(() => !!window.mapManager, undefined, {
        timeout: 90000,
      });

      // The popup is web-accessible so it can be embedded, which is also how
      // it is tested here. It only renders the page info when the content
      // script's backend answers, so "map" and "connected" together mean the
      // whole messaging chain is alive.
      await page.evaluate((id) => {
        const frame = document.createElement("iframe");
        frame.id = "fmg-popup-test";
        frame.src = `chrome-extension://${id}/popup.html`;
        frame.style.cssText =
          "position:fixed;top:0;right:0;width:420px;height:600px;z-index:99999999;border:0";
        document.body.appendChild(frame);
      }, extensionId);

      const frame = page.frameLocator("#fmg-popup-test");
      await expect(frame.locator("body")).toContainText("map", { timeout: 30000 });
      await expect
        .poll(() => frame.locator("body").innerText(), { timeout: 30000 })
        .toContain("connected");
    }
  );

  test(
    "the extension reports no boot errors",
    { tag: "@no-auth" },
    async ({ page }) => {
      test.setTimeout(120000);

      const failures: string[] = [];
      page.on("console", (message) => {
        const text = message.text();
        if (message.type() !== "error") return;
        // Only the extension's own errors matter; the site logs plenty of
        // blocked ads and trackers on its own.
        if (!/FMG|page\.js/.test(text)) return;
        if (!/failed|error|timed out/i.test(text)) return;
        failures.push(text.slice(0, 300));
      });

      await page.goto("https://mapgenie.io/tarkov/maps/factory", {
        waitUntil: "domcontentloaded",
      });
      await page.waitForFunction(() => !!window.mapManager, undefined, {
        timeout: 90000,
      });
      await page.waitForTimeout(5000);

      expect(failures).toEqual([]);
    }
  );
});
