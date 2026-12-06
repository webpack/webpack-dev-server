import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { expect } from "expect";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/client-config/webpack.config.js";
import consoleTexts from "../helpers/console-texts.js";
import runBrowser from "../helpers/run-browser.js";
import sessionSubscribe from "../helpers/session-subscribe.js";
import portsMap from "../ports-map.js";

const port = portsMap["client-option"];

describe("client option", () => {
  describe("default behaviour", () => {
    let compiler;
    let server;
    let page;
    let browser;
    let pageErrors;
    let consoleMessages;

    beforeEach(async () => {
      compiler = webpack(config);

      server = new Server(
        {
          client: {
            webSocketTransport: "ws",
          },
          webSocketServer: "ws",
          port,
        },
        compiler,
      );

      await server.start();

      ({ page, browser } = await runBrowser());

      pageErrors = [];
      consoleMessages = [];
    });

    afterEach(async () => {
      await browser.close();
      await server.stop();
    });

    it("responds with a 200 status code for / path", async (t) => {
      page
        .on("console", (message) => {
          consoleMessages.push(message);
        })
        .on("pageerror", (error) => {
          pageErrors.push(error);
        });

      const webSocketRequests = [];
      const session = await page.createCDPSession();

      await session.send("Target.setAutoAttach", {
        autoAttach: true,
        flatten: true,
        waitForDebuggerOnStart: true,
      });

      await sessionSubscribe(session);

      session.on("Network.webSocketCreated", (test) => {
        webSocketRequests.push(test);
      });

      const response = await page.goto(`http://localhost:${port}/`, {
        waitUntil: "networkidle0",
      });

      // overlay should be true by default
      expect(server.options.client.overlay).toBe(true);

      t.assert.snapshot(response.status());

      t.assert.snapshot(webSocketRequests.map((request) => request.url));

      t.assert.snapshot(await consoleTexts(consoleMessages));

      t.assert.snapshot(pageErrors);
    });
  });

  describe("should respect path option", () => {
    let compiler;
    let server;
    let page;
    let browser;
    let pageErrors;
    let consoleMessages;

    beforeEach(async () => {
      compiler = webpack(config);

      server = new Server(
        {
          client: {
            webSocketTransport: "ws",
            webSocketURL: {
              pathname: "/foo/test/bar",
            },
          },
          webSocketServer: {
            type: "ws",
            options: {
              path: "/foo/test/bar",
            },
          },
          host: "localhost",
          port,
        },
        compiler,
      );

      await server.start();

      ({ page, browser } = await runBrowser());

      pageErrors = [];
      consoleMessages = [];
    });

    afterEach(async () => {
      await browser.close();
      await server.stop();
    });

    it("responds with a websocket with the /foo/test/bar path", async (t) => {
      page
        .on("console", (message) => {
          consoleMessages.push(message);
        })
        .on("pageerror", (error) => {
          pageErrors.push(error);
        });

      const webSocketRequests = [];
      const session = await page.createCDPSession();

      await session.send("Target.setAutoAttach", {
        autoAttach: true,
        flatten: true,
        waitForDebuggerOnStart: true,
      });

      await sessionSubscribe(session);

      session.on("Network.webSocketCreated", (test) => {
        webSocketRequests.push(test);
      });

      await page.goto(`http://localhost:${port}/`, {
        waitUntil: "networkidle0",
      });

      t.assert.snapshot(webSocketRequests.map((request) => request.url));

      t.assert.snapshot(await consoleTexts(consoleMessages));

      t.assert.snapshot(pageErrors);
    });
  });

  describe("configure client entry", () => {
    let compiler;
    let server;
    let page;
    let browser;
    let pageErrors;
    let consoleMessages;

    beforeEach(async () => {
      compiler = webpack(config);

      server = new Server(
        {
          client: false,
          port,
        },
        compiler,
      );

      await server.start();

      ({ page, browser } = await runBrowser());

      pageErrors = [];
      consoleMessages = [];
    });

    afterEach(async () => {
      await browser.close();
      await server.stop();
    });

    it("should disable client entry", async (t) => {
      page
        .on("console", (message) => {
          consoleMessages.push(message);
        })
        .on("pageerror", (error) => {
          pageErrors.push(error);
        });

      const webSocketRequests = [];
      const session = await page.createCDPSession();

      await session.send("Target.setAutoAttach", {
        autoAttach: true,
        flatten: true,
        waitForDebuggerOnStart: true,
      });

      await sessionSubscribe(session);

      session.on("Network.webSocketCreated", (test) => {
        webSocketRequests.push(test);
      });

      const response = await page.goto(`http://localhost:${port}/main.js`, {
        waitUntil: "networkidle0",
      });

      t.assert.snapshot(webSocketRequests);

      t.assert.snapshot(response.status());

      expect(await response.text()).not.toMatch(/client\/index\.js/);

      t.assert.snapshot(await consoleTexts(consoleMessages));

      t.assert.snapshot(pageErrors);
    });
  });

  describe("override client entry", () => {
    let compiler;
    let server;
    let page;
    let browser;

    class OverrideServer extends Server {
      getClientEntry() {
        return fileURLToPath(
          import.meta.resolve("../fixtures/custom-client/CustomClientEntry.js"),
        );
      }

      getClientHotEntry() {
        return fileURLToPath(
          import.meta
            .resolve("../fixtures/custom-client/CustomClientHotEntry.js"),
        );
      }
    }

    beforeEach(async () => {
      compiler = webpack(config);

      server = new OverrideServer(
        {
          port,
        },
        compiler,
      );

      await server.start();

      ({ page, browser } = await runBrowser());
    });

    afterEach(async () => {
      await browser.close();
      await server.stop();
    });

    it("should disable client entry", async (t) => {
      const response = await page.goto(`http://localhost:${port}/main.js`, {
        waitUntil: "networkidle0",
      });

      t.assert.snapshot(response.status());

      const content = await response.text();
      expect(content).toContain("CustomClientEntry.js");
      expect(content).toContain("CustomClientHotEntry.js");
    });
  });

  describe("webSocketTransport", () => {
    const clientModes = [
      {
        title: 'as a string ("ws")',
        client: {
          webSocketTransport: "ws",
        },
        webSocketServer: "ws",
        shouldThrow: false,
      },
      {
        title: 'as a path ("ws")',
        client: {
          // The published path, which is webpack-dev-middleware's WebSocket
          // client re-exported — a transport named by module rather than by
          // the `"ws"` shorthand, which is what this option is for.
          webSocketTransport: fileURLToPath(
            import.meta.resolve("../../client/clients/WebSocketClient.js"),
          ),
        },
        webSocketServer: "ws",
        shouldThrow: false,
      },
      {
        title: "as a nonexistent path (ws)",
        client: {
          webSocketTransport: "/bad/path/to/implementation",
        },
        webSocketServer: "ws",
        shouldThrow: true,
      },
    ];

    describe("passed to server", () => {
      for (const data of clientModes) {
        it(`${data.title} ${
          data.shouldThrow ? "should throw" : "should not throw"
        }`, async () => {
          const compiler = webpack(config);

          const server = new Server(
            {
              client: data.client,
              port,
            },
            compiler,
          );

          let thrownError;

          try {
            await server.start();
          } catch (error) {
            thrownError = error;
          }

          if (data.shouldThrow) {
            expect(thrownError.message).toMatch(
              /client\.webSocketTransport must be a string/,
            );
          }

          await server.stop();
        });
      }
    });
  });
});
