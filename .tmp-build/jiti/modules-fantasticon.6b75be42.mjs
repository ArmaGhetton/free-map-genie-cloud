"use strict";Object.defineProperty(exports, "__esModule", { value: true });exports.default = void 0;var _modules = await jitiImport("wxt/modules");
var _fantasticon = await jitiImport("fantasticon");






var _nodePath = _interopRequireDefault(await jitiImport("node:path"));
var _nodeFs = _interopRequireDefault(await jitiImport("node:fs"));function _interopRequireDefault(e) {return e && e.__esModule ? e : { default: e };}


















const generateFmgIconFont = async (
outputDir,
{ fontTypes, assetTypes, ...options }) =>
{
  return (0, _fantasticon.generateFonts)(
    {
      ...options,
      outputDir,
      pathOptions: {
        ts: options.pathOptions?.ts
      },
      fontTypes: fontTypes,
      assetTypes: assetTypes,
      fontsUrl: "/assets"
    },
    false
  );
};var _default = exports.default =

(0, _modules.defineWxtModule)({
  name: "fantasticon",
  configKey: "fantasticon",
  setup(wxt, options) {
    if (!options) return;

    options.name ??= "icons";
    // Match Fantasticon's defaults for both generation and public path types.
    const fontTypes = options.fontTypes ??= ["eot", "woff2", "woff"];
    const assetTypes = options.assetTypes ??= ["css", "html", "json", "ts"];

    const outputDir = _nodePath.default.join(".icons", options.name, wxt.config.browser);

    if (!_nodeFs.default.existsSync(outputDir)) {
      _nodeFs.default.mkdirSync(outputDir, { recursive: true });
    }

    wxt.hook("build:publicAssets", async (_wxt, assets) => {
      try {
        const results = await generateFmgIconFont(outputDir, {
          ...options
        });

        for (const { writePath } of results.writeResults) {
          if (writePath.endsWith(".ts")) continue;

          assets.push({
            relativeDest: _nodePath.default.join(
              "assets",
              _nodePath.default.relative(outputDir, writePath)
            ),
            absoluteSrc: _nodePath.default.resolve(writePath)
          });
        }
      } catch (err) {
        wxt.logger.error(
          "Fantasticon generation failed:",
          String(err).replace(/^Error: /, "")
        );
      }
    });

    wxt.hook("prepare:publicPaths", async (_wxt, paths) => {
      const name = options?.name || "icons";

      if (assetTypes.includes("ts")) {
        await generateFmgIconFont(outputDir, {
          ...options,
          assetTypes: ["ts"],
          fontTypes: []
        });
      }

      if (assetTypes.includes("css")) {
        paths.push(`assets/${name}.css`);
      }

      for (const type of fontTypes) {
        paths.push(`assets/${name}.${type}`);
      }
    });
  }
}); /* v9-ba1226ae64b9424c */
