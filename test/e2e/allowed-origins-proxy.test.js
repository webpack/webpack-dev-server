import http from "node:http";
import { connect as connectHttp2 } from "node:http2";
import { after, before, describe, it } from "node:test";
import connect from "connect";
import { expect } from "expect";
import request from "supertest";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/client-config/webpack.config.js";
import portsMap from "../ports-map.js";

const [port, backendPort, http2Port] = portsMap["allowed-origins-proxy"];
const serverOrigin = `http://localhost:${port}`;
const listedOrigin = "http://app.localhost:3000";
// The page's own origin, the host and port it reached the server by: allowed,
// without credentials.
const ownOrigin = serverOrigin;
const ownHttp2Origin = `https://localhost:${http2Port}`;

/**
 * @param {string | undefined} value a `Vary` header
 * @returns {string[]} its names, in lower case
 */
function varyNames(value = "") {
  return value
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
}

describe("allowedOrigins as a list, behind a proxy", () => {
  let server;
  let backend;

  before(async () => {
    // A target with a CORS policy of its own, as Hono's
    // `cors({ origin: [...], credentials: true })`: it leaves out
    // `Access-Control-Allow-Origin` for an origin it refuses, and still says
    // `Access-Control-Allow-Credentials`.
    backend = http.createServer((req, res) => {
      res.setHeader("Vary", "Accept-Encoding");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Cache-Control", "max-age=600");

      if (req.url === "/api/grants" && req.headers.origin) {
        res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
      }

      res.end("secret");
    });
    await new Promise((resolve) => {
      backend.listen(backendPort, "127.0.0.1", resolve);
    });

    server = new Server(
      {
        port,
        allowedHosts: "all",
        allowedOrigins: [listedOrigin],
        // `compression` hands headers given to `writeHead` over to
        // `setHeader` first, which would hide how they are applied.
        compress: false,
        proxy: [
          { context: ["/api"], target: `http://127.0.0.1:${backendPort}` },
        ],
        setupMiddlewares: (middlewares) => {
          middlewares.push({
            path: "/write-head",
            middleware: (req, res) => {
              res.writeHead(200, {
                Vary: "Accept-Encoding",
                "Access-Control-Allow-Credentials": "true",
              });
              res.end("secret");
            },
          });

          middlewares.push({
            path: "/write-head-raw-refuses",
            middleware: (req, res) => {
              res.writeHead(200, [
                "Vary",
                "Accept-Encoding",
                "Access-Control-Allow-Credentials",
                "true",
              ]);
              res.end("secret");
            },
          });
          middlewares.push({
            path: "/write-head-raw",
            middleware: (req, res) => {
              res.writeHead(200, [
                "Access-Control-Allow-Origin",
                req.headers.origin,
                "Access-Control-Allow-Credentials",
                "true",
              ]);
              res.end("secret");
            },
          });

          return middlewares;
        },
      },
      webpack(config),
    );
    await server.start();
  });

  after(async () => {
    await server.stop();
    await new Promise((resolve) => {
      backend.close(resolve);
    });
  });

  for (const path of [
    "/api/refuses",
    "/write-head",
    "/write-head-raw-refuses",
  ]) {
    it(`gives no credentials to an origin it allows without them (${path})`, async () => {
      const response = await request(serverOrigin)
        .get(path)
        .set("Origin", ownOrigin)
        .expect("Access-Control-Allow-Origin", ownOrigin)
        .expect(200);

      expect(
        response.headers["access-control-allow-credentials"],
      ).toBeUndefined();
    });

    it(`keeps Origin in Vary next to the handler's own (${path})`, async () => {
      const response = await request(serverOrigin)
        .get(path)
        .set("Origin", listedOrigin)
        .expect("Access-Control-Allow-Origin", listedOrigin)
        .expect("Access-Control-Allow-Credentials", "true")
        .expect(200);

      expect(varyNames(response.headers.vary)).toEqual(
        expect.arrayContaining(["accept-encoding", "origin"]),
      );
    });
  }

  for (const path of ["/api/grants", "/write-head-raw"]) {
    it(`leaves a handler that names the origin itself to decide its credentials (${path})`, async () => {
      await request(serverOrigin)
        .get(path)
        .set("Origin", ownOrigin)
        .expect("Access-Control-Allow-Origin", ownOrigin)
        .expect("Access-Control-Allow-Credentials", "true")
        .expect(200);
    });
  }

  for (const path of ["/main.js", "/api/refuses"]) {
    it(`varies an answer judged by Referer on what it was judged by (${path})`, async () => {
      const response = await request(serverOrigin)
        .get(path)
        .set("Referer", `${listedOrigin}/`)
        .set("Sec-Fetch-Site", "cross-site")
        .set("Sec-Fetch-Mode", "no-cors")
        .expect("Cross-Origin-Resource-Policy", "cross-origin")
        .expect(200);

      expect(varyNames(response.headers.vary)).toEqual(
        expect.arrayContaining([
          "origin",
          "referer",
          "sec-fetch-site",
          "sec-fetch-mode",
        ]),
      );
    });
  }
});

describe("allowedOrigins as a list, over HTTP/2", () => {
  let server;

  before(async () => {
    server = new Server(
      {
        port: http2Port,
        server: "http2",
        app: () => connect(),
        allowedHosts: "all",
        allowedOrigins: [listedOrigin],
        compress: false,
        setupMiddlewares: (middlewares) => {
          // HTTP/2 also takes headers as `[name, value]` pairs.
          middlewares.push({
            path: "/write-head-pairs",
            middleware: (req, res) => {
              res.writeHead(200, [
                ["vary", "Accept-Encoding"],
                ["access-control-allow-credentials", "true"],
              ]);
              res.end("secret");
            },
          });

          return middlewares;
        },
      },
      webpack(config),
    );
    await server.start();
  });

  after(async () => {
    await server.stop();
  });

  it("checks headers given to writeHead as pairs", async () => {
    const client = connectHttp2(`https://localhost:${http2Port}`, {
      rejectUnauthorized: false,
    });

    try {
      const headers = await new Promise((resolve, reject) => {
        const req = client.request({
          ":path": "/write-head-pairs",
          origin: ownHttp2Origin,
        });

        req.on("response", resolve);
        req.on("error", reject);
        req.resume();
        req.end();
      });

      expect(headers[":status"]).toBe(200);
      expect(headers["access-control-allow-origin"]).toBe(ownHttp2Origin);
      expect(headers["access-control-allow-credentials"]).toBeUndefined();
      expect(varyNames(headers.vary)).toEqual(
        expect.arrayContaining(["accept-encoding", "origin"]),
      );
    } finally {
      client.close();
    }
  });
});
