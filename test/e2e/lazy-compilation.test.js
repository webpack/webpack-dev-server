import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import { expect } from "expect";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/client-config/webpack.config.js";
import lazyCompilationMultipleEntriesConfig from "../fixtures/lazy-compilation-multiple-entries/webpack.config.js";
import lazyCompilationSingleEntryConfig from "../fixtures/lazy-compilation-single-entry/webpack.config.js";
import runBrowser from "../helpers/run-browser.js";
import portsMap from "../ports-map.js";

const port = portsMap["lazy-compilation"];

describe("lazy compilation", () => {
  // TODO freezes because webpack doesn't close `eventsource`, uncomment once fixed upstream
  it.skip("should work with single entry", async (t) => {
    const compiler = webpack(lazyCompilationSingleEntryConfig);
    const server = new Server({ port }, compiler);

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

      await page.goto(`http://localhost:${port}/test.html`, {
        waitUntil: "domcontentloaded",
      });
      await new Promise((resolve) => {
        const interval = setInterval(() => {
          if (consoleMessages.includes("Hey.")) {
            clearInterval(interval);

            resolve();
          }
        }, 100);
      });

      t.assert.snapshot(consoleMessages);
      t.assert.snapshot(pageErrors);
    } finally {
      await browser.close();
      await server.stop();
    }
  });

  it.skip("should work with multiple entries", async (t) => {
    const compiler = webpack(lazyCompilationMultipleEntriesConfig);
    const server = new Server({ port }, compiler);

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

      await page.goto(`http://localhost:${port}/test-one.html`, {
        waitUntil: "domcontentloaded",
      });
      await new Promise((resolve) => {
        const interval = setInterval(() => {
          if (consoleMessages.includes("One.")) {
            clearInterval(interval);

            resolve();
          }
        }, 100);
      });

      await page.goto(`http://localhost:${port}/test-two.html`, {
        waitUntil: "domcontentloaded",
      });
      await new Promise((resolve) => {
        const interval = setInterval(() => {
          if (consoleMessages.includes("Two.")) {
            clearInterval(interval);

            resolve();
          }
        }, 100);
      });

      t.assert.snapshot(consoleMessages);
      t.assert.snapshot(pageErrors);
    } finally {
      await browser.close();
      await server.stop();
    }
  });

  it("should serve the lazy compilation backend from its own server", async (t) => {
    const compiler = webpack(config);
    /** @type {((options: { client: string, listen?: { port: number } }) => { client: string, server?: unknown, urlBase?: string }) | undefined} */
    let transport;
    // The installed webpack may predate the hook, so a stand-in provides it.
    compiler.webpack = {
      ...webpack,
      hmr: {
        LazyCompilationPlugin: {
          getCompilerHooks: (hookCompiler) => {
            t.assert.strictEqual(hookCompiler, compiler);

            return {
              transport: {
                tap: (name, fn) => {
                  transport = fn;
                },
              },
            };
          },
        },
      },
    };
    const server = new Server({ port }, compiler);

    await server.start();

    try {
      const options = transport({ client: "client.js" });

      // Not the server itself, which the backend would answer on ahead of
      // the `Host` and `Origin` checks, but one standing in for it.
      t.assert.notStrictEqual(options.server, server.server);
      t.assert.strictEqual(typeof options.server.listen, "function");
      t.assert.strictEqual(options.urlBase, `http://localhost:${port}`);
      t.assert.strictEqual(options.client, "client.js");

      // A custom backend gets this server's options with it.
      const backend = () => {};
      const custom = transport({ client: "client.js", backend });

      t.assert.strictEqual(custom.backend, backend);
      t.assert.strictEqual(custom.server, options.server);
      t.assert.strictEqual(custom.urlBase, `http://localhost:${port}`);

      for (const own of [
        { client: "client.js", listen: { port: 1 } },
        { client: "client.js", listen: 0 },
      ]) {
        t.assert.strictEqual(transport(own), own);
      }
    } finally {
      await server.stop();
    }
  });

  it("should serve the lazy compilation backend from the server it restarts on", async (t) => {
    const compiler = webpack(config);
    /** @type {((options: { client: string }) => { client: string, server?: unknown }) | undefined} */
    let transport;
    let taps = 0;
    compiler.webpack = {
      ...webpack,
      hmr: {
        LazyCompilationPlugin: {
          getCompilerHooks: () => ({
            transport: {
              tap: (name, fn) => {
                taps++;
                transport = fn;
              },
            },
          }),
        },
      },
    };
    const server = new Server({ port }, compiler);

    await server.start();
    const first = server.server;
    const standIn = transport({ client: "client.js" }).server;
    await server.stop();
    await server.start();

    try {
      t.assert.strictEqual(taps, 1);
      t.assert.notStrictEqual(server.server, first);
      // The same stand-in, so open pages reconnect to the same urls.
      t.assert.strictEqual(transport({ client: "client.js" }).server, standIn);
    } finally {
      await server.stop();
    }
  });

  it("should keep the lazy compilation backend's own server on port 0", async (t) => {
    const compiler = webpack(config);
    /** @type {((options: { client: string }) => { client: string, server?: unknown }) | undefined} */
    let transport;
    compiler.webpack = {
      ...webpack,
      hmr: {
        LazyCompilationPlugin: {
          getCompilerHooks: () => ({
            transport: {
              tap: (name, fn) => {
                transport = fn;
              },
            },
          }),
        },
      },
    };
    const server = new Server({ port: 0 }, compiler);

    await server.start();

    try {
      const options = { client: "client.js" };

      t.assert.strictEqual(transport(options), options);
    } finally {
      await server.stop();
    }
  });

  describe("on the dev server's own port", () => {
    /**
     * @param {string} target request path
     * @param {Record<string, string>} headers request headers
     * @returns {Promise<{ status: number, headers: import("node:http").IncomingHttpHeaders }>} the response head
     */
    const head = (target, headers) =>
      new Promise((resolve, reject) => {
        const req = http.get(
          { host: "127.0.0.1", port, path: target, headers },
          (res) => {
            resolve({ status: res.statusCode, headers: res.headers });
            req.destroy();
          },
        );

        req.on("error", reject);
        req.setTimeout(5000, () => req.destroy(new Error("timed out")));
      });

    it("lets only the pages that may use this server open the stream", async (t) => {
      const compiler = webpack(lazyCompilationSingleEntryConfig);
      const server = new Server({ port }, compiler);

      await server.start();

      try {
        const main = await new Promise((resolve, reject) => {
          http
            .get(`http://localhost:${port}/main.js`, (res) => {
              let body = "";

              res.setEncoding("utf8");
              res.on("data", (chunk) => {
                body += chunk;
              });
              res.on("end", () => resolve(body));
            })
            .on("error", reject);
        });
        const [prefix] = /\/lazy-compilation-using-\d+-/.exec(
          decodeURIComponent(main),
        );
        const own = `localhost:${port}`;

        // Another site, whether by script, by `<img>` or by navigating.
        for (const headers of [
          { host: own, origin: "http://evil.example" },
          {
            host: own,
            "sec-fetch-site": "cross-site",
            "sec-fetch-mode": "no-cors",
          },
          {
            host: own,
            "sec-fetch-site": "cross-site",
            "sec-fetch-mode": "navigate",
          },
          // A url another site chose, though `Sec-Fetch-Site` says `none`.
          { host: own, "sec-fetch-site": "none", "sec-fetch-mode": "navigate" },
          // A name rebound to this machine.
          {
            host: `evil.example:${port}`,
            origin: `http://evil.example:${port}`,
          },
        ]) {
          const response = await head(`${prefix}x`, headers);

          t.assert.strictEqual(response.status, 403, JSON.stringify(headers));
        }

        // The page's own origin, and pages at other names of this machine,
        // which the stream's `localhost` url is cross-origin to.
        for (const origin of [
          `http://localhost:${port}`,
          `http://app.localhost:${port}`,
          `http://127.0.0.2:${port}`,
        ]) {
          const response = await head(`${prefix}x`, { host: own, origin });

          t.assert.strictEqual(response.status, 200, origin);
          t.assert.match(
            response.headers["content-type"],
            /text\/event-stream/,
          );
          t.assert.strictEqual(
            response.headers["access-control-allow-origin"],
            origin,
          );
          t.assert.match(response.headers.vary, /Origin/);
          t.assert.strictEqual(
            response.headers["access-control-allow-methods"],
            undefined,
          );
        }

        // A same-origin stream sends no `Origin`.
        const sameOrigin = await head(`${prefix}x`, {
          host: own,
          "sec-fetch-site": "same-origin",
        });

        t.assert.strictEqual(sameOrigin.status, 200);
        t.assert.strictEqual(
          sameOrigin.headers["access-control-allow-origin"],
          undefined,
        );

        // A url no backend answers is left to the rest of the server.
        const unknown = await head("/lazy-compilation-using-999-x", {
          host: own,
        });

        t.assert.strictEqual(unknown.status, 404);
      } finally {
        await server.stop();
      }
    });
  });

  for (const scope of ["", "@team"]) {
    it(`tells the page which modules a stream starts compiling${scope ? ", from a path with an @ in it, through a symbolic link" : ""}`, async () => {
      // The backend's key replaces `@`, which no decoding brings back.
      const tmp = scope
        ? fs.mkdtempSync(path.join(os.tmpdir(), "wds-lazy-"))
        : undefined;
      // Reached through a symbolic link, as macOS's temporary directory is:
      // webpack resolves the module to its real path, the context is not.
      const context = tmp
        ? path.join(tmp, "link", scope, "app")
        : lazyCompilationSingleEntryConfig.context;

      if (tmp) {
        const real = path.join(tmp, "real", scope, "app");

        fs.mkdirSync(real, { recursive: true });
        fs.copyFileSync(
          path.join(lazyCompilationSingleEntryConfig.context, "entry.js"),
          path.join(real, "entry.js"),
        );
        fs.symlinkSync(
          path.join(tmp, "real"),
          path.join(tmp, "link"),
          process.platform === "win32" ? "junction" : "dir",
        );
      }

      const compiler = webpack({
        ...lazyCompilationSingleEntryConfig,
        context,
      });
      const server = new Server({ port }, compiler);

      await server.start();

      /** @type {import("node:http").ClientRequest[]} */
      const streams = [];

      try {
        const hot = server.getHotMiddleware();
        const published = [];
        const publish = hot.publish.bind(hot);

        hot.publish = (payload) => {
          published.push(payload);

          return publish(payload);
        };

        const main = await new Promise((resolve, reject) => {
          http
            .get(`http://localhost:${port}/main.js`, (res) => {
              let body = "";

              res.setEncoding("utf8");
              res.on("data", (chunk) => {
                body += chunk;
              });
              res.on("end", () => resolve(body));
            })
            .on("error", reject);
        });
        const [prefix] = /\/lazy-compilation-using-\d+-/.exec(
          decodeURIComponent(main),
        );
        // The key the backend handed out for the entry, as the page has it.
        const [, key] = /const data = "([^"]*entry\.js)"/.exec(main);
        /**
         * @returns {Promise<void>} once the stream is open
         */
        const open = () =>
          new Promise((resolve, reject) => {
            const req = http.get(
              {
                host: "127.0.0.1",
                port,
                path: `${prefix}${key}`,
                headers: { host: `localhost:${port}` },
              },
              (res) => {
                res.resume();
                resolve();
              },
            );

            req.on("error", reject);
            streams.push(req);
          });

        await open();

        const lazyCompiling = published.filter(
          (payload) => payload.action === "lazy-compiling",
        );

        expect(lazyCompiling).toEqual([
          {
            action: "lazy-compiling",
            name: undefined,
            modules: ["./entry.js"],
          },
        ]);

        // Already in use: no build, so nothing to say.
        await open();

        expect(
          published.filter((payload) => payload.action === "lazy-compiling"),
        ).toHaveLength(1);

        // A key the backend never handed out starts no build either.
        await new Promise((resolve, reject) => {
          const req = http.get(
            {
              host: "127.0.0.1",
              port,
              path: `${prefix}${encodeURIComponent("/not/a/module.js")}`,
              headers: { host: `localhost:${port}` },
            },
            (res) => {
              res.resume();
              resolve();
            },
          );

          req.on("error", reject);
          streams.push(req);
        });

        expect(
          published.filter((payload) => payload.action === "lazy-compiling"),
        ).toHaveLength(1);
      } finally {
        for (const stream of streams) {
          stream.destroy();
        }

        await server.stop();

        if (tmp) {
          fs.rmSync(tmp, { recursive: true, force: true });
        }
      }
    });
  }

  it("names only the modules a stream starts compiling, not those it keeps", async () => {
    const compiler = webpack(lazyCompilationMultipleEntriesConfig);
    const server = new Server({ port }, compiler);

    await server.start();

    /** @type {import("node:http").ClientRequest[]} */
    const streams = [];

    try {
      const hot = server.getHotMiddleware();
      const published = [];
      const publish = hot.publish.bind(hot);

      hot.publish = (payload) => {
        published.push(payload);

        return publish(payload);
      };

      /**
       * @param {string} file bundle to fetch
       * @returns {Promise<string>} its source
       */
      const fetchText = (file) =>
        new Promise((resolve, reject) => {
          http
            .get(`http://localhost:${port}/${file}`, (res) => {
              let body = "";

              res.setEncoding("utf8");
              res.on("data", (chunk) => {
                body += chunk;
              });
              res.on("end", () => resolve(body));
            })
            .on("error", reject);
        });
      const one = await fetchText("one.js");
      const two = await fetchText("two.js");
      const [prefix] = /\/lazy-compilation-using-\d+-/.exec(
        decodeURIComponent(one),
      );
      const [, keyOne] = /const data = "([^"]*one\.js)"/.exec(one);
      const [, keyTwo] = /const data = "([^"]*two\.js)"/.exec(two);
      /**
       * @param {string} keys the keys the stream names
       * @returns {Promise<void>} once the stream is open
       */
      const open = (keys) =>
        new Promise((resolve, reject) => {
          const req = http.get(
            {
              host: "127.0.0.1",
              port,
              path: `${prefix}${keys}`,
              headers: { host: `localhost:${port}` },
            },
            (res) => {
              res.resume();
              resolve();
            },
          );

          req.on("error", reject);
          streams.push(req);
        });
      const lazyCompiling = () =>
        published.filter((payload) => payload.action === "lazy-compiling");

      // The backend reads `two.js?x` as a key of its own, which it never
      // handed out: only `one.js` starts compiling.
      await open(`${keyOne}@${keyTwo}?x`);
      await new Promise((resolve) => {
        server.middleware.waitUntilValid(resolve);
      });

      expect(lazyCompiling()).toEqual([
        { action: "lazy-compiling", name: undefined, modules: ["./one.js"] },
      ]);

      // The page starts using `two.js` too: its stream names both, and only
      // `two.js` is compiled.
      await open(`${keyOne}@${keyTwo}`);

      expect(lazyCompiling()).toEqual([
        { action: "lazy-compiling", name: undefined, modules: ["./one.js"] },
        { action: "lazy-compiling", name: undefined, modules: ["./two.js"] },
      ]);
    } finally {
      for (const stream of streams) {
        stream.destroy();
      }

      await server.stop();
    }
  });

  it("names every module still pending when another page starts one before the build ends", async () => {
    const compiler = webpack(lazyCompilationMultipleEntriesConfig);
    const server = new Server({ port }, compiler);

    await server.start();

    /** @type {import("node:http").ClientRequest[]} */
    const streams = [];
    const { promise: buildHeld, resolve: releaseBuild } =
      /** @type {PromiseWithResolvers<void>} */ (Promise.withResolvers());

    try {
      const hot = server.getHotMiddleware();
      const published = [];
      const publish = hot.publish.bind(hot);

      hot.publish = (payload) => {
        published.push(payload);

        return publish(payload);
      };

      /**
       * @param {string} file bundle to fetch
       * @returns {Promise<string>} its source
       */
      const fetchText = (file) =>
        new Promise((resolve, reject) => {
          http
            .get(`http://localhost:${port}/${file}`, (res) => {
              let body = "";

              res.setEncoding("utf8");
              res.on("data", (chunk) => {
                body += chunk;
              });
              res.on("end", () => resolve(body));
            })
            .on("error", reject);
        });
      const one = await fetchText("one.js");
      const two = await fetchText("two.js");
      const [prefix] = /\/lazy-compilation-using-\d+-/.exec(
        decodeURIComponent(one),
      );
      const [, keyOne] = /const data = "([^"]*one\.js)"/.exec(one);
      const [, keyTwo] = /const data = "([^"]*two\.js)"/.exec(two);
      /**
       * @param {string} keys the keys the stream names
       * @returns {Promise<void>} once the stream is open
       */
      const open = (keys) =>
        new Promise((resolve, reject) => {
          const req = http.get(
            {
              host: "127.0.0.1",
              port,
              path: `${prefix}${keys}`,
              headers: { host: `localhost:${port}` },
            },
            (res) => {
              res.resume();
              resolve();
            },
          );

          req.on("error", reject);
          streams.push(req);
        });
      const lazyCompiling = () =>
        published.filter((payload) => payload.action === "lazy-compiling");

      // The build the first stream starts is held until the second has been
      // heard, so it cannot finish, and empty the list, in between.
      compiler.hooks.beforeCompile.tapAsync(
        "hold-build",
        (_params, callback) => {
          buildHeld.then(() => callback());
        },
      );

      await open(keyOne);
      // Another page starts `two.js` before that build has finished: the
      // page shows one list per compilation and replaces it, so this one
      // names both.
      await open(keyTwo);

      expect(lazyCompiling()).toEqual([
        { action: "lazy-compiling", name: undefined, modules: ["./one.js"] },
        {
          action: "lazy-compiling",
          name: undefined,
          modules: ["./one.js", "./two.js"],
        },
      ]);
    } finally {
      releaseBuild();

      for (const stream of streams) {
        stream.destroy();
      }

      await server.stop();
    }
  });
});
