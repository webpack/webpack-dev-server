import { describe, it } from "node:test";
import { expect } from "expect";
import webpack from "webpack";
import WebSocket from "ws";
import Server from "../../lib/Server.js";
import config from "../fixtures/client-config/webpack.config.js";
import consoleTexts from "../helpers/console-texts.js";
import runBrowser from "../helpers/run-browser.js";
import waitFor from "../helpers/wait-for.js";
import portsMap from "../ports-map.js";

const port = portsMap["web-socket-communication"];

// The heartbeat is the middleware's hot endpoint's now, set through its
// `heartbeat` option. These tests need it to tick within their own lifetime.
const { getHotOptions: originalHotOptions } = Server.prototype;

Server.prototype.getHotOptions = async function getHotOptions(...args) {
  return { ...(await originalHotOptions.apply(this, args)), heartbeat: 100 };
};

/**
 * @param {Server} server a started server
 * @returns {Set<unknown>} the clients connected to its hot endpoint, kept current
 */
function trackClients(server) {
  const clients = new Set();

  server.middleware.onConnect((client) => {
    clients.add(client);
    client.on("close", () => {
      clients.delete(client);
    });
  });

  return clients;
}

describe("web socket communication", () => {
  const webSocketServers = ["ws"];

  for (const websocketServer of webSocketServers) {
    it(`should work and close web socket client connection when web socket server closed ("${websocketServer}")`, async (t) => {
      const compiler = webpack(config);
      const devServerOptions = {
        port,
        webSocketServer: websocketServer,
      };
      const server = new Server(devServerOptions, compiler);

      await server.start();

      const { page, browser } = await runBrowser();

      try {
        const pageErrors = [];
        const consoleMessages = [];

        page
          .on("console", (message) => {
            consoleMessages.push(message.text());
          })
          .on("pageerror", (error) => {
            pageErrors.push(error);
          });

        await page.goto(`http://localhost:${port}/`, {
          waitUntil: "networkidle0",
        });

        await server.stop();
        // Wait for the last message the client logs when the connection drops.
        // Waiting only for "Disconnected!" would race with the reconnect line
        // that the snapshot also records.
        await waitFor(() =>
          consoleMessages.includes(
            "[webpack-dev-server] Trying to reconnect...",
          ),
        );

        t.assert.snapshot(consoleMessages);
        t.assert.snapshot(pageErrors);
      } finally {
        await browser.close();
      }
    });

    it(`should work and terminate client that is not alive ("${websocketServer}")`, async (t) => {
      const compiler = webpack(config);
      const devServerOptions = {
        port,
        webSocketServer: websocketServer,
      };
      const server = new Server(devServerOptions, compiler);

      await server.start();

      const clients = trackClients(server);

      const { page, browser } = await runBrowser();

      try {
        const pageErrors = [];
        const consoleMessages = [];

        page
          .on("console", (message) => {
            consoleMessages.push(message);
          })
          .on("pageerror", (error) => {
            pageErrors.push(error);
          });

        await page.goto(`http://localhost:${port}/`, {
          waitUntil: "networkidle0",
        });
        // Tearing down the browser below makes the client log "Disconnected!"
        // and "Trying to reconnect...", and those can still reach the console
        // listener before the CDP connection goes away. Record what the page
        // logged while it was alive first, so the teardown cannot race into
        // the snapshot.
        const loadedConsoleMessages = consoleMessages.map((message) =>
          message.text(),
        );
        const loadedPageErrors = [...pageErrors];

        await browser.close();

        // Wait for the heartbeat to notice the client is gone. Polling keeps
        // this quick on a fast machine without being too short on a slow one.
        await waitFor(() => clients.size === 0);

        expect([...clients]).toHaveLength(0);
        t.assert.snapshot(loadedConsoleMessages);
        t.assert.snapshot(loadedPageErrors);
      } finally {
        await server.stop();
      }
    });

    it(`should work and reconnect when the connection is lost ("${websocketServer}")`, async (t) => {
      const compiler = webpack(config);
      const devServerOptions = {
        port,
        webSocketServer: websocketServer,
      };
      const server = new Server(devServerOptions, compiler);

      await server.start();

      const { page, browser } = await runBrowser();

      try {
        const pageErrors = [];
        const consoleMessages = [];

        page
          .on("console", (message) => {
            consoleMessages.push(message);
          })
          .on("pageerror", (error) => {
            pageErrors.push(error);
          });

        await page.goto(`http://localhost:${port}/`, {
          waitUntil: "networkidle0",
        });

        await server.stop();
        await server.start();

        await page.waitForNavigation({
          waitUntil: "networkidle0",
        });

        t.assert.snapshot(await consoleTexts(consoleMessages));
        t.assert.snapshot(pageErrors);
      } finally {
        await browser.close();
        await server.stop();
      }
    });
  }

  it('should work and do heartbeat using ("ws" web socket server)', async () => {
    const compiler = webpack(config);
    const devServerOptions = {
      port,
      webSocketServer: "ws",
    };
    const server = new Server(devServerOptions, compiler);

    await server.start();

    // The sweep terminates a client that has not ponged within 100ms, and a
    // compilation can block the event loop for longer than that, so let the
    // build settle before connecting rather than racing it.
    await new Promise((resolve) => {
      server.middleware.waitUntilValid(resolve);
    });

    let opened = false;
    let received = false;

    await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://localhost:${devServerOptions.port}/ws`, {
        headers: {
          host: `localhost:${devServerOptions.port}`,
          origin: `http://localhost:${devServerOptions.port}`,
        },
      });

      ws.on("open", () => {
        opened = true;
      });

      ws.on("error", (error) => {
        reject(error);
      });

      ws.on("ping", () => {
        if (opened && received) {
          ws.close();
        }
      });

      ws.on("message", (data) => {
        const message = JSON.parse(data);

        // The catch-up a newly connected client is sent: `sync` is a build it
        // is already running, `built` one it is not. Either says the socket
        // carries what the compiler knows.
        if (message.action === "sync" || message.action === "built") {
          received = true;
        }
      });

      ws.on("close", () => {
        resolve();
      });
    });

    expect(opened).toBe(true);
    expect(received).toBe(true);

    await server.stop();
  });
});
