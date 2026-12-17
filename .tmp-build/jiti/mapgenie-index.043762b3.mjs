"use strict";Object.defineProperty(exports, "__esModule", { value: true });exports.default = void 0;

var _nodePath = _interopRequireDefault(await jitiImport("node:path"));
var _nodeFs = _interopRequireDefault(await jitiImport("node:fs"));

var _modules = await jitiImport("wxt/modules");

var _server = _interopRequireDefault(await jitiImport("./server"));
var _defines = _interopRequireDefault(await jitiImport("./defines"));function _interopRequireDefault(e) {return e && e.__esModule ? e : { default: e };} /// <reference types="../../src/types/mapgenie/api.d.ts" />



const fetchDomains = async (wxt) => {
  wxt.logger.log("[MapGenie] Fetching domains from MapGenie API");

  const res = await fetch("https://mapgenie.io/api/v1/games");
  const data = await res.json();
  const games = data;

  const domains = Array.from(
    new Set(
      games.map((game) => new URL(game.config.url)).map((url) => url.host)
    )
  );

  return domains;
};

const replaceAllUrls = (arr, domains) => {
  if (!arr) return;

  const idx = arr.findIndex((url) => url === "<mapgenie_domains>") ?? -1;
  if (idx === -1) return;
  arr.splice(idx, 1);
  arr.push(...domains.map((d) => `*://${d}/*`));
};var _default = exports.default =

(0, _modules.defineWxtModule)({
  setup(wxt) {
    let domains = null;

    // Add custom defines
    (0, _modules.addViteConfig)(wxt, () => ({ define: _defines.default }));

    wxt.hook("entrypoints:resolved", async (wxt, entrypoints) => {
      domains ??= await fetchDomains(wxt);

      for (const ep of entrypoints) {
        if ("matches" in ep.options) {
          replaceAllUrls(ep.options.matches, domains);
        }
      }
    });

    wxt.hook("build:manifestGenerated", async (wxt, manifest) => {
      if (!manifest.web_accessible_resources) return;

      domains ??= await fetchDomains(wxt);

      for (const resource of manifest.web_accessible_resources) {
        if (typeof resource === "string") continue;
        replaceAllUrls(resource.matches, domains);
      }
    });

    const mapgenieDevPort = process.env.MAPGENIE_DEV_PORT ?? 3001;
    const mapgenieDevHost = process.env.MAPGENIE_DEV_HOST ?? "localhost";

    const mapgenieDevOrigin = `http://${mapgenieDevHost}:${mapgenieDevPort}`;

    const mapgenieApiUrl = mapgenieDevOrigin + "/api/v1";

    // Define MAPGENIE_API_URL based on environment
    (0, _modules.addViteConfig)(wxt, (env) => {
      return {
        define: {
          "import.meta.env.MAPGENIE_API_URL":
          env.mode === "development" ?
          JSON.stringify(mapgenieApiUrl) :
          JSON.stringify("https://www.mapgenie.io/api/v1")
        }
      };
    });

    // Setup dev server proxy for MapGenie
    wxt.hook("server:created", (wxt) => {
      (0, _server.default)(wxt, Number(mapgenieDevPort), mapgenieDevHost);
    });

    // Add MapGenie types
    wxt.hook("prepare:types", (wxt, types) => {
      types.push({
        path: "mapgenie.d.ts",
        text: _nodeFs.default.readFileSync(
          _nodePath.default.resolve(__dirname, "mapgenie.d.ts"),
          "utf-8"
        ),
        tsReference: true
      });
    });
  }
}); /* v9-de03969e8c1f500a */
