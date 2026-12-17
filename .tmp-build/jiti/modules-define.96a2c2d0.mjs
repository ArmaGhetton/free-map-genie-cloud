"use strict";Object.defineProperty(exports, "__esModule", { value: true });exports.default = void 0;var _modules = await jitiImport("wxt/modules");var _default = exports.default =







(0, _modules.defineWxtModule)({
  configKey: "define",
  setup(wxt, define) {
    if (!define) return;

    (0, _modules.addViteConfig)(wxt, () => ({ define }));
  }
}); /* v9-a232c7a85bca61a8 */
