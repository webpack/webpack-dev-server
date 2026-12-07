import http from "node:http";
import net from "node:net";
import { afterEach, describe, it } from "node:test";
import { setTimeout } from "node:timers/promises";
import { expect } from "expect";
import webpack from "webpack";
import WebSocket from "ws";
import Server from "../../lib/Server.js";
import config from "../fixtures/client-config/webpack.config.js";
import portsMap from "../ports-map.js";

const [port, ownSocketPort] = portsMap["hot-socket-hardening"];

/**
 * Send a WebSocket handshake on a raw socket.
 * @param {string} path request target
 * @param {Record<string, string>=} extraHeaders more headers
 * @returns {Promise<net.Socket>} the connected socket
 */
function handshake(path, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1", () => {
      const headers = {
        Host: `localhost:${port}`,
        Connection: "Upgrade",
        Upgrade: "websocket",
        "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==",
        "Sec-WebSocket-Version": "13",
        ...extraHeaders,
      };

      socket.write(
        `GET ${path} HTTP/1.1\r\n${Object.entries(headers)
          .map(([name, value]) => `${name}: ${value}\r\n`)
          .join("")}\r\n`,
      );
      resolve(socket);
    });

    socket.on("error", reject);
  });
}

/**
 * @param {net.Socket} socket socket
 * @returns {Promise<string>} what the server wrote before closing
 */
function readUntilClose(socket) {
  return new Promise((resolve, reject) => {
    let data = "";
    const timer = globalThis.setTimeout(() => {
      socket.destroy();
      reject(new Error(`Left open, after: ${JSON.stringify(data)}`));
    }, 3000);

    socket.setEncoding("utf8");
    socket.on("data", (chunk) => {
      data += chunk;
    });
    socket.on("close", () => {
      globalThis.clearTimeout(timer);
      resolve(data);
    });
  });
}

/**
 * @returns {Promise<number | undefined>} the status of a plain request
 */
function get() {
  return new Promise((resolve) => {
    http
      .get(
        `http://127.0.0.1:${port}/`,
        { headers: { host: "localhost" } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      )
      .on("error", () => resolve(undefined));
  });
}

describe("hot socket hardening", () => {
  /** @type {Server | undefined} */
  let server;

  afterEach(async () => {
    await server?.stop();
    server = undefined;
  });

  it("answers a handshake for another path with 404", async () => {
    server = new Server({ port, host: "127.0.0.1" }, webpack(config));
    await server.start();

    const socket = await handshake("/other");
    const response = await readUntilClose(socket);

    expect(response).toMatch(/^HTTP\/1\.1 404 Not Found\r\n/);
  });

  it("survives a reset on an upgrade the hot endpoint declines", async () => {
    server = new Server({ port, host: "127.0.0.1" }, webpack(config));
    await server.start();

    // Another listener that leaves the upgrade pending, as a proxy's does
    // while it resolves: the socket stays open, with no `error` listener but
    // the one this server adds, for the reset to reach.
    const received = [];

    server.server.on("upgrade", (req) => received.push(req.url));

    const uncaught = [];
    const onUncaught = (error) => uncaught.push(error);

    process.on("uncaughtException", onUncaught);

    try {
      for (const path of ["/other", "/ws/other"]) {
        const socket = await handshake(path);

        await setTimeout(100);
        expect(received).toContain(path);
        expect(socket.destroyed).toBe(false);
        socket.resetAndDestroy();
        await setTimeout(100);
      }

      expect(uncaught).toEqual([]);
      expect(await get()).toBe(200);
    } finally {
      process.off("uncaughtException", onUncaught);
    }
  });

  it("checks the origin of a socket on a port of its own before listen()", async () => {
    server = new Server(
      {
        port,
        host: "127.0.0.1",
        webSocketServer: { type: "ws", options: { port: ownSocketPort } },
      },
      webpack(config),
    );

    // What plugin mode does on `watchRun`; `listen()` waits for the first
    // build to finish.
    await server.setup();

    const result = await new Promise((resolve) => {
      const client = new WebSocket(`ws://127.0.0.1:${ownSocketPort}/ws`, {
        headers: { origin: "http://evil.example" },
      });
      const messages = [];

      client.on("message", (data) => messages.push(String(data)));
      client.on("close", () => resolve({ closed: true, messages }));
      client.on("error", () => resolve({ closed: true, messages }));
      globalThis.setTimeout(() => {
        client.terminate();
        resolve({ closed: false, messages });
      }, 3000);
    });

    expect(result.closed).toBe(true);
    expect(result.messages.join("\n")).toMatch(/Invalid Host\/Origin header/);
  });
  it("guards a middleware that setupMiddlewares assigned", async () => {
    const subscribed = [];

    server = new Server(
      {
        port,
        host: "127.0.0.1",
        setupMiddlewares: (middlewares, devServer) => {
          // A stand-in for a middleware of the user's own, such as one a Hono
          // app builds: all this server asks of it here is `onConnect`.
          const middleware = (req, res, next) => next();

          middleware.onConnect = (listener) => subscribed.push(listener);
          middleware.waitUntilValid = (callback) => callback?.();
          middleware.close = (callback) => callback?.();
          devServer.middleware = middleware;

          return middlewares;
        },
      },
      webpack(config),
    );

    await server.setup();

    expect(subscribed).toHaveLength(1);

    // Called again, as `setup()` paths may: still one subscription.
    server.guardHotEndpoint();

    expect(subscribed).toHaveLength(1);
  });
});
