import { afterEach, beforeEach, describe, it } from "node:test";
import { expect } from "expect";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/client-config/webpack.config.js";
import consoleTexts from "../helpers/console-texts.js";
import runBrowser from "../helpers/run-browser.js";
import portsMap from "../ports-map.js";

const port = portsMap["on-listening-option"];

describe("onListening option", () => {
  let compiler;
  let server;
  let page;
  let browser;
  let pageErrors;
  let consoleMessages;
  let onListeningIsRunning = false;

  beforeEach(async () => {
    compiler = webpack(config);
    server = new Server(
      {
        onListening: (devServer) => {
          if (!devServer) {
            throw new Error("webpack-dev-server is not defined");
          }

          onListeningIsRunning = true;

          devServer.app.use("/listening/some/path", (req, res, next) => {
            if (req.method === "GET") {
              res.setHeader("Content-Type", "text/html; charset=utf-8");
              res.end("listening");
              return;
            } else if (req.method === "POST") {
              res.setHeader("Content-Type", "text/html; charset=utf-8");
              res.end("listening POST");
              return;
            }

            return next();
          });
        },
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

  it("should handle GET request to /listening/some/path route", async (t) => {
    page
      .on("console", (message) => {
        consoleMessages.push(message);
      })
      .on("pageerror", (error) => {
        pageErrors.push(error);
      });

    const response = await page.goto(
      `http://localhost:${port}/listening/some/path`,
      {
        waitUntil: "networkidle0",
      },
    );

    expect(onListeningIsRunning).toBe(true);

    t.assert.snapshot(response.headers()["content-type"]);

    t.assert.snapshot(response.status());

    t.assert.snapshot(await response.text());

    t.assert.snapshot(await consoleTexts(consoleMessages));

    t.assert.snapshot(pageErrors);
  });

  it("should handle POST request to /listening/some/path route", async (t) => {
    await page.setRequestInterception(true);

    page
      .on("console", (message) => {
        consoleMessages.push(message);
      })
      .on("pageerror", (error) => {
        pageErrors.push(error);
      })
      .on("request", (interceptedRequest) => {
        if (interceptedRequest.isInterceptResolutionHandled()) return;

        interceptedRequest.continue({ method: "POST" });
      });

    const response = await page.goto(
      `http://localhost:${port}/listening/some/path`,
      {
        waitUntil: "networkidle0",
      },
    );

    expect(onListeningIsRunning).toBe(true);

    t.assert.snapshot(response.headers()["content-type"]);

    t.assert.snapshot(response.status());

    t.assert.snapshot(await response.text());

    t.assert.snapshot(await consoleTexts(consoleMessages));

    t.assert.snapshot(pageErrors);
  });
});
