"use strict";Object.defineProperty(exports, "__esModule", { value: true });exports.default = void 0;var _nodePath = _interopRequireDefault(await jitiImport("node:path"));
var _modules = await jitiImport("wxt/modules");function _interopRequireDefault(e) {return e && e.__esModule ? e : { default: e };}var _default = exports.default =

(0, _modules.defineWxtModule)({
  setup(wxt) {
    const generateEntrypointName = (file) => {
      return file.replaceAll(/[\/\\]/g, "-").replace(/\.[^/.]+$/, "");
    };

    wxt.hook("build:manifestGenerated", (wxt, manifest) => {
      if (!manifest.background_page) return;

      const name = generateEntrypointName(manifest.background_page);

      const isFirefox = wxt.config.browser === "firefox";
      if (isFirefox) {
        manifest.background = {
          page: name + ".html"
        };
      }

      delete manifest.background_page;
    });

    wxt.hook("entrypoints:resolved", (wxt, entrypoints) => {
      if (!wxt.config.manifest.background_page) return;

      const isFirefox = wxt.config.browser === "firefox";
      if (!isFirefox) return;

      const name = generateEntrypointName(wxt.config.manifest.background_page);

      const entrypointsDir = _nodePath.default.resolve(
        wxt.config.srcDir,
        wxt.config.entrypointsDir
      );

      entrypoints.push({
        name,
        outputDir: wxt.config.outDir,
        inputPath: _nodePath.default.resolve(
          entrypointsDir,
          wxt.config.manifest.background_page
        ),
        type: "unlisted-page",
        options: {}
      });

      console.log("Resolved entrypoints:", entrypoints.length);
    });
  }
}); /* v9-ed2e8fd9ad6a1910 */
