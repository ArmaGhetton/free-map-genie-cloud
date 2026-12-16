/**
 * Site monitor: watches mapgenie.io for changes that matter to the extension.
 *
 * What it records:
 *  - sitemap.xml: URL list with <lastmod> (new maps/pages, changed pages);
 *  - the JS bundles of a map page (map.<hash>.js, maplibre.<hash>.js, ...):
 *    a new hash means the site deployed new code;
 *  - hints from the map bundle: onChange* handlers, settings switches and
 *    localStorage keys ("mg:..."). New ones usually mean new site features.
 *
 * The state lives in tools/site-monitor-state.json. On changes the script
 * writes site-monitor-report.md and emits `changed=true` for the workflow.
 * The first run (no state yet) only records the baseline.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const STATE_FILE = "tools/site-monitor-state.json";
const REPORT_FILE = "site-monitor-report.md";
const MAP_PAGE = "https://mapgenie.io/days-gone/maps/oregon";
const SITEMAP_URL = "https://mapgenie.io/sitemap.xml";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const normalizeKey = (key) => key.toLowerCase().replace(/:+$/, "");

const parseSitemap = (xml) => {
  const urls = {};
  for (const match of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const block = match[1];
    const loc = /<loc>([^<]+)<\/loc>/.exec(block)?.[1]?.trim();
    if (!loc) continue;
    const lastmod = /<lastmod>([^<]+)<\/lastmod>/.exec(block)?.[1]?.trim() ?? "";
    urls[loc] = lastmod;
  }
  return urls;
};

const extractHints = (js) => {
  const handlers = [
    ...new Set(js.match(/onChange[A-Z][A-Za-z0-9]{2,}/g) ?? []),
  ].sort();

  const switches = new Set();
  for (const pattern of [
    /render(?:Pro)?SwitchRow\(\s*"([^"]+)"\s*,\s*[^,]+\s*,\s*"([^"]+)"/g,
    /"([a-z0-9-]+-(?:checkbox|switch|toggle))"/gi,
  ]) {
    for (const match of js.matchAll(pattern)) {
      if (match[2]) switches.add(`${match[1]} | ${match[2]}`);
      else switches.add(match[1]);
    }
  }

  const keys = new Set();
  for (const match of js.matchAll(/mg:[a-z0-9_:.-]+/gi)) {
    keys.add(normalizeKey(match[0]));
  }
  for (const match of js.matchAll(/["'](:[a-z][a-z0-9_]{3,})["']/gi)) {
    if (/remember|categor|view|hidden|note/i.test(match[1])) {
      keys.add(normalizeKey(match[1]));
    }
  }

  return {
    handlers,
    switches: [...switches].sort(),
    keys: [...keys].sort(),
  };
};

const collect = async () => {
  const browser = await chromium.launch({
    headless: false,
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  });

  try {
    const context = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1400, height: 950 },
    });
    const page = await context.newPage();

    // A real map page visit: gets past the CDN challenge and gives us the
    // HTML with the current bundle URLs.
    await page.goto(MAP_PAGE, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await page
      .waitForFunction(() => (window.mapData?.locations?.length ?? 0) > 0, undefined, {
        timeout: 90000,
      })
      .catch(() => {});
    await sleep(8000);

    // The CDN challenge only lets the page's own fetch through, so both the
    // sitemap and the map HTML are read from inside the page.
    const html = await page.evaluate(async (url) => {
      try {
        return await (await fetch(url)).text();
      } catch {
        return "";
      }
    }, MAP_PAGE);

    const scripts = [
      ...new Set(
        [...html.matchAll(/https:\/\/cdn\.mapgenie\.io\/js\/[^"']+\.js/g)].map((m) => m[0])
      ),
    ].sort();

    let sitemapXml = "";
    for (let attempt = 0; attempt < 4; attempt++) {
      sitemapXml = await page.evaluate(async (url) => {
        try {
          return await (await fetch(url)).text();
        } catch {
          return "";
        }
      }, SITEMAP_URL);
      if (sitemapXml.includes("<urlset") || sitemapXml.includes("<sitemapindex")) {
        break;
      }
      sitemapXml = "";
      await sleep(5000);
    }
    if (!sitemapXml) throw new Error("sitemap.xml did not return XML");

    const mapBundle = scripts.find((url) => /\/map\.[0-9a-f]+\.js$/i.test(url));
    let hints = { handlers: [], switches: [], keys: [] };
    if (mapBundle) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const js = await page.evaluate(async (url) => {
          try {
            const response = await fetch(url);
            const text = await response.text();
            return response.ok && text.length > 10000 ? text : "";
          } catch {
            return "";
          }
        }, mapBundle);
        if (js) {
          hints = extractHints(js);
          break;
        }
        await sleep(4000);
      }
    }

    return {
      sitemap: parseSitemap(sitemapXml),
      scripts,
      hints,
      mapBundle: mapBundle ?? "",
    };
  } finally {
    await browser.close();
  }
};

const diffList = (before, after) => ({
  added: after.filter((item) => !before.includes(item)),
  removed: before.filter((item) => !after.includes(item)),
});

// ---------------------------------------------------------------- main

const collected = await collect();

const state = existsSync(STATE_FILE)
  ? JSON.parse(readFileSync(STATE_FILE, "utf8"))
  : null;

const current = {
  updatedAt: new Date().toISOString(),
  sitemap: collected.sitemap,
  scripts: collected.scripts,
  hints: collected.hints,
};

const stateContent = `${JSON.stringify(current, null, 1)}\n`;
writeFileSync(STATE_FILE, stateContent, "utf8");

if (!state) {
  console.log(
    `Baseline recorded: ${Object.keys(collected.sitemap).length} sitemap URLs, ` +
      `${collected.scripts.length} scripts, ` +
      `${collected.hints.handlers.length} handlers, ` +
      `${collected.hints.switches.length} switches, ` +
      `${collected.hints.keys.length} keys.`
  );
  console.log("changed=false");
  if (process.env.GITHUB_OUTPUT) {
    writeFileSync(process.env.GITHUB_OUTPUT, "changed=false\n", { flag: "a" });
  }
  process.exit(0);
}

const lines = [];
const section = (title) => lines.push("", `### ${title}`, "");

// Bundle hashes.
const scriptsDiff = diffList(state.scripts ?? [], collected.scripts ?? []);
const bundlesChanged =
  scriptsDiff.added.length > 0 || scriptsDiff.removed.length > 0;

if (bundlesChanged) {
  section("Бандлы карты изменились (деплой сайта)");
  for (const url of scriptsDiff.added) lines.push(`- новый: \`${url}\``);
  for (const url of scriptsDiff.removed) lines.push(`- исчез: \`${url}\``);
}

// Hints in the map bundle.
const before = state.hints ?? { handlers: [], switches: [], keys: [] };
const handlers = diffList(before.handlers ?? [], collected.hints.handlers);
const switches = diffList(before.switches ?? [], collected.hints.switches);
const keys = diffList(before.keys ?? [], collected.hints.keys);

if (handlers.added.length || handlers.removed.length) {
  section("Обработчики настроек/функций (onChange*)");
  for (const item of handlers.added) lines.push(`- появился: \`${item}\``);
  for (const item of handlers.removed) lines.push(`- исчез: \`${item}\``);
}

if (switches.added.length || switches.removed.length) {
  section("Переключатели настроек");
  for (const item of switches.added) lines.push(`- появился: \`${item}\``);
  for (const item of switches.removed) lines.push(`- исчез: \`${item}\``);
}

if (keys.added.length || keys.removed.length) {
  section("Ключи localStorage (mg:...)");
  for (const item of keys.added) lines.push(`- появился: \`${item}\``);
  for (const item of keys.removed) lines.push(`- исчез: \`${item}\``);
}

// Sitemap.
const beforeSite = state.sitemap ?? {};
const afterSite = collected.sitemap ?? {};
const newUrls = Object.keys(afterSite).filter((url) => !(url in beforeSite));
const goneUrls = Object.keys(beforeSite).filter((url) => !(url in afterSite));
const changedUrls = Object.keys(afterSite).filter(
  (url) => url in beforeSite && beforeSite[url] !== afterSite[url]
);

if (newUrls.length || goneUrls.length || changedUrls.length) {
  section(
    `Sitemap: новых ${newUrls.length}, изменено ${changedUrls.length}, исчезло ${goneUrls.length}`
  );
  if (newUrls.length) {
    lines.push("**Новые страницы:**", "");
    for (const url of newUrls.slice(0, 40)) {
      lines.push(`- ${url} (lastmod ${afterSite[url] || "—"})`);
    }
    if (newUrls.length > 40) lines.push(`- … и ещё ${newUrls.length - 40}`);
    lines.push("");
  }
  if (changedUrls.length) {
    lines.push("**Изменённые последними:**", "");
    const recent = changedUrls
      .sort((a, b) => String(afterSite[b]).localeCompare(String(afterSite[a])))
      .slice(0, 30);
    for (const url of recent) {
      lines.push(`- ${url}: ${beforeSite[url] || "—"} → ${afterSite[url] || "—"}`);
    }
    if (changedUrls.length > recent.length)
      lines.push(`- … и ещё ${changedUrls.length - recent.length}`);
    lines.push("");
  }
  if (goneUrls.length) {
    lines.push(`**Исчезли из sitemap:** ${goneUrls.length} (${goneUrls.slice(0, 10).join(", ")})`);
  }
}

const changed = bundlesChanged || lines.length > 0;

if (!changed) {
  console.log("No changes.");
  if (process.env.GITHUB_OUTPUT) {
    writeFileSync(process.env.GITHUB_OUTPUT, "changed=false\n", { flag: "a" });
  }
  process.exit(0);
}

const report = [
  `## Мониторинг mapgenie.io — ${new Date().toISOString()}`,
  "",
  `Проверена карта: ${MAP_PAGE}`,
  `Бандл карты: \`${collected.mapBundle || "—"}\``,
  ...lines,
  "",
  "_Подробности — в коммите `tools/site-monitor-state.json`._",
  "",
].join("\n");

writeFileSync(REPORT_FILE, report, "utf8");
console.log(report);
if (process.env.GITHUB_OUTPUT) {
  writeFileSync(process.env.GITHUB_OUTPUT, "changed=true\n", { flag: "a" });
}
