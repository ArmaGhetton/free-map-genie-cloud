/**
 * Site monitor: watches mapgenie.io as a whole for changes that matter to the
 * extension.
 *
 * What it records:
 *  - sitemap.xml: every URL with <lastmod> (new games/maps/pages, changed
 *    pages);
 *  - the site's own JS bundles referenced by key pages (home, a game page, a
 *    map page, FAQ, membership). Bundles on cdn.mapgenie.io / mapgenie.io
 *    only — ads and analytics are ignored. A new hash in a bundle name means
 *    the site deployed new code;
 *  - hints from those bundles: onChange* handlers, settings switches and
 *    localStorage keys ("mg:..."). New ones usually mean new site features.
 *
 * The state lives in tools/site-monitor-state.json. On changes the script
 * writes site-monitor-report.md and emits `changed=true` for the workflow.
 * The first run (or an old state format) only records the baseline.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const STATE_FILE = "tools/site-monitor-state.json";
const REPORT_FILE = "site-monitor-report.md";
const SITEMAP_URL = "https://mapgenie.io/sitemap.xml";
const STATE_VERSION = 2;

const PAGES = [
  ["home", "https://mapgenie.io/"],
  ["game", "https://mapgenie.io/days-gone"],
  ["map", "https://mapgenie.io/days-gone/maps/oregon"],
  ["faqs", "https://mapgenie.io/faqs"],
  ["membership", "https://mapgenie.io/membership"],
];

const OWN_HOSTS = new Set(["mapgenie.io", "www.mapgenie.io", "cdn.mapgenie.io"]);
const PAGE_WAIT = 6000;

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

const extractScripts = (html) => {
  const urls = new Set();
  for (const match of html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)) {
    const raw = match[1];
    let parsed;
    try {
      parsed = new URL(raw, "https://mapgenie.io/");
    } catch {
      continue;
    }
    if (!OWN_HOSTS.has(parsed.hostname)) continue;
    if (!parsed.pathname.endsWith(".js")) continue;
    urls.add(`${parsed.origin}${parsed.pathname}`);
  }
  return [...urls].sort();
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

    // The CDN challenge only lets the page's own fetch through (plus cookies
    // from a real visit), so pages, the sitemap and the bundles are all read
    // from inside the browser.
    const pageFetch = (url) =>
      page.evaluate(async (target) => {
        try {
          const response = await fetch(target);
          return response.ok ? await response.text() : "";
        } catch {
          return "";
        }
      }, url);

    const fetchWithRetry = async (url, attempts = 3) => {
      for (let attempt = 0; attempt < attempts; attempt++) {
        const text = await pageFetch(url);
        if (text) return text;
        await sleep(4000);
      }
      return "";
    };

    // Visit the map once: it gets past the challenge and warms the session.
    await page.goto(PAGES[2][1], {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await page
      .waitForFunction(() => (window.mapData?.locations?.length ?? 0) > 0, undefined, {
        timeout: 90000,
      })
      .catch(() => {});
    await sleep(8000);

    const pages = {};
    const allScripts = new Set();
    for (const [name, url] of PAGES) {
      const html = await fetchWithRetry(url);
      const scripts = html ? extractScripts(html) : [];
      pages[name] = scripts;
      for (const script of scripts) allScripts.add(script);
      if (!html) console.log(`warn: empty HTML for ${name} (${url})`);
    }

    let sitemapXml = "";
    for (let attempt = 0; attempt < 4; attempt++) {
      sitemapXml = await pageFetch(SITEMAP_URL);
      if (sitemapXml.includes("<urlset") || sitemapXml.includes("<sitemapindex")) {
        break;
      }
      sitemapXml = "";
      await sleep(5000);
    }
    if (!sitemapXml) throw new Error("sitemap.xml did not return XML");

    const handlers = new Set();
    const switches = new Set();
    const keys = new Set();
    const fetched = [];

    for (const script of [...allScripts].sort()) {
      const js = await fetchWithRetry(script, 2);
      if (!js || js.length < 2000 || !/function|=>/.test(js)) continue;
      fetched.push(script);
      const hints = extractHints(js);
      hints.handlers.forEach((item) => handlers.add(item));
      hints.switches.forEach((item) => switches.add(item));
      hints.keys.forEach((item) => keys.add(item));
    }

    return {
      sitemap: parseSitemap(sitemapXml),
      pages,
      scripts: [...allScripts].sort(),
      fetched,
      hints: {
        handlers: [...handlers].sort(),
        switches: [...switches].sort(),
        keys: [...keys].sort(),
      },
    };
  } finally {
    await browser.close();
  }
};

const diffList = (before, after) => ({
  added: after.filter((item) => !before.includes(item)),
  removed: before.filter((item) => !after.includes(item)),
});

const classify = (url) => {
  let path;
  try {
    path = new URL(url).pathname.split("/").filter(Boolean);
  } catch {
    return "other";
  }
  if (path.length === 0) return "other";
  if (path.includes("maps")) return "map";
  if (path.length === 1) return "game";
  return "page";
};

// ---------------------------------------------------------------- main

const collected = await collect();

const state = existsSync(STATE_FILE)
  ? JSON.parse(readFileSync(STATE_FILE, "utf8"))
  : null;

const current = {
  version: STATE_VERSION,
  updatedAt: new Date().toISOString(),
  sitemap: collected.sitemap,
  pages: collected.pages,
  scripts: collected.scripts,
  hints: collected.hints,
};

writeFileSync(STATE_FILE, `${JSON.stringify(current, null, 1)}\n`, "utf8");

if (!state || state.version !== STATE_VERSION) {
  console.log(
    `Baseline recorded: ${Object.keys(collected.sitemap).length} sitemap URLs, ` +
      `${collected.scripts.length} own scripts on ${Object.keys(collected.pages).length} pages ` +
      `(${collected.fetched.length} fetched), ` +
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

// Bundles per page.
const beforePages = state.pages ?? {};
const afterPages = collected.pages ?? {};
const pagesChanged = [];
for (const [name, url] of PAGES) {
  const diff = diffList(beforePages[name] ?? [], afterPages[name] ?? []);
  if (diff.added.length || diff.removed.length) {
    pagesChanged.push({ name, url, diff });
  }
}

if (pagesChanged.length) {
  section("JS-бандлы сайта изменились (деплой)");
  for (const { name, url, diff } of pagesChanged) {
    lines.push(`**${name}** — ${url}`);
    for (const item of diff.added) lines.push(`- новый: \`${item}\``);
    for (const item of diff.removed) lines.push(`- исчез: \`${item}\``);
    lines.push("");
  }
}

// Hints from all bundles.
const beforeHints = state.hints ?? { handlers: [], switches: [], keys: [] };
const handlers = diffList(beforeHints.handlers ?? [], collected.hints.handlers);
const switches = diffList(beforeHints.switches ?? [], collected.hints.switches);
const keys = diffList(beforeHints.keys ?? [], collected.hints.keys);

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
    const groups = { game: [], map: [], page: [], other: [] };
    for (const url of newUrls) groups[classify(url)].push(url);
    const titles = {
      game: "новые игры",
      map: "новые карты",
      page: "прочие страницы",
      other: "прочее",
    };
    for (const key of ["game", "map", "page", "other"]) {
      if (!groups[key].length) continue;
      lines.push(`**Новые URL — ${titles[key]} (${groups[key].length}):**`, "");
      for (const url of groups[key].slice(0, 25)) {
        lines.push(`- ${url} (lastmod ${afterSite[url] || "—"})`);
      }
      if (groups[key].length > 25) lines.push(`- … и ещё ${groups[key].length - 25}`);
      lines.push("");
    }
  }
  if (changedUrls.length) {
    lines.push(`**Изменённые страницы (${changedUrls.length}):**`, "");
    const recent = changedUrls
      .sort((a, b) => String(afterSite[b]).localeCompare(String(afterSite[a])))
      .slice(0, 25);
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

const changed = pagesChanged.length > 0 || lines.length > 0;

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
  `Страницы: ${PAGES.map(([name, url]) => `${name} (${url})`).join(", ")}`,
  `Проверено бандлов: ${collected.scripts.length}, из них прочитано: ${collected.fetched.length}`,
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
