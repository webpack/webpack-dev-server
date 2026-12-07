import { afterEach, beforeEach, describe, it } from "node:test";

import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/simple-config-other/webpack.config.js";
import consoleTexts from "../helpers/console-texts.js";
import runBrowser from "../helpers/run-browser.js";
import portsMap from "../ports-map.js";

const port = portsMap["compress-option"];

describe("compress option", () => {
  describe("enabled by default when not specified", () => {
    let compiler;
    let server;
    let page;
    let browser;
    let pageErrors;
    let consoleMessages;

    beforeEach(async () => {
      compiler = webpack(config);

      server = new Server({ port }, compiler);

      await server.start();

      ({ page, browser } = await runBrowser());

      pageErrors = [];
      consoleMessages = [];
    });

    afterEach(async () => {
      await browser.close();
      await server.stop();
    });

    it("should handle GET request to bundle file", async (t) => {
      page
        .on("console", (message) => {
          consoleMessages.push(message);
        })
        .on("pageerror", (error) => {
          pageErrors.push(error);
        });

      const response = await page.goto(`http://localhost:${port}/main.js`, {
        waitUntil: "networkidle0",
      });

      t.assert.snapshot(response.status());

      t.assert.snapshot(response.headers()["content-encoding"]);

      t.assert.snapshot(await consoleTexts(consoleMessages));

      t.assert.snapshot(pageErrors);
    });
  });

  describe("as true", () => {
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
          compress: true,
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

    it("should handle GET request to bundle file", async (t) => {
      page
        .on("console", (message) => {
          consoleMessages.push(message);
        })
        .on("pageerror", (error) => {
          pageErrors.push(error);
        });

      const response = await page.goto(`http://localhost:${port}/main.js`, {
        waitUntil: "networkidle0",
      });

      t.assert.snapshot(response.status());

      t.assert.snapshot(response.headers()["content-encoding"]);

      t.assert.snapshot(await consoleTexts(consoleMessages));

      t.assert.snapshot(pageErrors);
    });
  });

  describe("as false", () => {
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
          compress: false,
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

    it("should handle GET request to bundle file", async (t) => {
      page
        .on("console", (message) => {
          consoleMessages.push(message);
        })
        .on("pageerror", (error) => {
          pageErrors.push(error);
        });

      const response = await page.goto(`http://localhost:${port}/main.js`, {
        waitUntil: "networkidle0",
      });

      t.assert.snapshot(response.status());

      t.assert.snapshot(response.headers()["content-encoding"]);

      t.assert.snapshot(await consoleTexts(consoleMessages));

      t.assert.snapshot(pageErrors);
    });
  });
});
