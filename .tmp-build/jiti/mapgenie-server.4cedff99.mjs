"use strict";Object.defineProperty(exports, "__esModule", { value: true });exports.default = setupServer;var _express = _interopRequireDefault(await jitiImport("express"));
var _axios = _interopRequireDefault(await jitiImport("axios"));
var _chalk = _interopRequireDefault(await jitiImport("chalk"));
var _nodeHttp = _interopRequireDefault(await jitiImport("node:http"));

var _axiosCacheInterceptor = await jitiImport("axios-cache-interceptor");function _interopRequireDefault(e) {return e && e.__esModule ? e : { default: e };}



const PREFIX = _chalk.default.yellow("[MapGenie Dev Server]");









const mapgenieApi = (0, _axiosCacheInterceptor.setupCache)(
  _axios.default.create({
    baseURL: "https://www.mapgenie.io"
  }),
  {
    interpretHeader: false,
    ttl: Infinity
  }
);

const stringify = (data) => {
  if (data instanceof Error) {
    return JSON.stringify({
      message: data.message,
      name: data.name,
      stack: data.stack
    });
  } else {
    return JSON.stringify(data);
  }
};

function setupServer(
wxt,
port = 8080,
hostname = "localhost")
{
  const app = (0, _express.default)();

  app.use("/api/v1", async (req, res) => {
    const headers = { ...req.headers };
    delete headers.host;

    try {
      const { data, cached } = await mapgenieApi.get(req.originalUrl, {
        headers: headers
      });

      const cachedText = cached ? _chalk.default.green("Yes") : _chalk.default.red("No");
      wxt.logger.log(
        PREFIX,
        _chalk.default.blue(req.method),
        req.originalUrl,
        `Cached: ${cachedText}`
      );

      res.setHeader("Content-Type", "application/json");
      res.status(200);
      res.send(data);
    } catch (error) {
      let status = 500;
      let data = "";

      if (error instanceof _axios.default.AxiosError) {
        status = error.response?.status || 500;
        data = error.response?.data || "";
      }

      wxt.logger.error(
        PREFIX,
        _chalk.default.blue(req.method),
        req.originalUrl,
        _chalk.default.redBright(stringify(data ?? error))
      );

      res.status(500).send(data ?? stringify(error));
    }
  });

  const server = _nodeHttp.default.createServer(app);

  server.listen(port, hostname, () => {
    const origin = `http://${hostname}:${port}`;

    wxt.logger.log(PREFIX, `listening on ${_chalk.default.blueBright(origin)}`);
  });
} /* v9-c9095430714cc4c2 */
