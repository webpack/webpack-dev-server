import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { expect } from "expect";
import request from "supertest";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/client-config/webpack.config.js";
import portsMap from "../ports-map.js";

const [port, mountedPort] = portsMap["static-deny"];
const origin = `http://localhost:${port}`;

describe("static.deny", () => {
  let directory;

  before(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "static-deny-"));

    for (const file of [
      ".env",
      ".env.local",
      "server.key",
      "cert.PEM",
      ".npmrc",
      ".git/config",
      "nested/.env.production",
      "index.txt",
      "notes.md",
      "listing/readme.txt",
      "listing/private.key",
      "internal.html",
      "docs/index.html",
      "private/a.txt",
      "\u{1F600}.txt",
      "\uFB03.txt",
      "page",
      "page.html",
      "multi/index.html",
      "multi/index2.html",
      "race/index.html",
      "race/index2.html",
      "race/page.html",
      "race/page.htm",
      "dot-index/.home.html",
      "plain/page.html",
      "plain/index.html",
      "own/page.html",
      ...(path.sep === "/" ? ["back\\slash.html"] : []),
    ]) {
      fs.mkdirSync(path.dirname(path.join(directory, file)), {
        recursive: true,
      });
      fs.writeFileSync(path.join(directory, file), file);
    }
  });

  after(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });

  async function serve(staticOptions, serverOptions = {}, configOptions = {}) {
    const server = new Server(
      { port, ...serverOptions, static: { directory, ...staticOptions } },
      webpack({ ...config, ...configOptions }),
    );

    await server.start();

    return server;
  }

  /**
   * A request sent as written, for targets a client library would rewrite.
   * @param {string} target request target
   * @returns {Promise<{ status: number, body: string }>} the response
   */
  function rawGet(target) {
    return new Promise((resolve, reject) => {
      const socket = net.connect(port, "localhost", () => {
        socket.write(
          `GET ${target} HTTP/1.1\r\nHost: localhost:${port}\r\nConnection: close\r\n\r\n`,
        );
      });
      let data = "";

      socket.setEncoding("utf8");
      socket.on("data", (chunk) => {
        data += chunk;
      });
      socket.on("end", () => {
        const [head, ...rest] = data.split("\r\n\r\n");

        resolve({
          status: Number(head.split(" ", 2)[1]),
          body: rest.join("\r\n\r\n"),
        });
      });
      socket.on("error", reject);
    });
  }

  describe("left out, as it is by default", () => {
    let server;

    before(async () => {
      // Dotfiles allowed, to show `deny` is what keeps them out below.
      server = await serve({ staticOptions: { dotfiles: "allow" } });
    });

    after(async () => {
      await server.stop();
    });

    it("serves every file, as before", async () => {
      await request(origin).get("/.env").expect(200);
      await request(origin).get("/server.key").expect(200);
    });
  });

  describe("true", () => {
    let server;

    before(async () => {
      server = await serve({
        deny: true,
        staticOptions: { dotfiles: "allow" },
      });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses the default secrets, wherever they are", async () => {
      for (const file of [
        "/.env",
        "/.env.local",
        "/server.key",
        "/.npmrc",
        "/.git/config",
        "/nested/.env.production",
      ]) {
        await request(origin).get(file).expect(403);
      }
    });

    it("refuses them under another case or an encoded name", async () => {
      await request(origin).get("/cert.PEM").expect(403);
      // An encoded dot is still a dot.
      // cspell:disable-next-line
      await request(origin).get("/%2Eenv").expect(403);
      await request(origin).get("/nested%2F.env.production").expect(403);
    });

    it("refuses a path that does not decode", async () => {
      await request(origin).get("/%E0%A4%A").expect(403);
    });

    it("refuses the names Windows reads as the same file", async () => {
      const { platform } = process;

      // The rule reads `process.platform` per request, so this tries what a
      // Windows machine would be sent, on any machine.
      Object.defineProperty(process, "platform", { value: "win32" });

      try {
        // An alternate data stream of a file is the file.
        // cspell:disable-next-line
        await request(origin).get("/.env::$DATA").expect(403);
        // Windows drops trailing dots and spaces from a name.
        await request(origin).get("/server.key.").expect(403);
        await request(origin).get("/server.key%20").expect(403);
        await request(origin).get("/index.txt").expect(200);
      } finally {
        Object.defineProperty(process, "platform", { value: platform });
      }
    });

    it("serves everything else", async () => {
      await request(origin).get("/index.txt").expect(200, "index.txt");
      await request(origin).get("/notes.md").expect(200);
    });

    it("leaves other methods to the handlers after it", async () => {
      const response = await request(origin).post("/.env");

      expect(response.status).not.toBe(403);
    });

    it("answers a path through a file, or out of the directory, as before", async () => {
      // Whatever `serve-static` answers (ENOTDIR), it is not the file.
      expect((await request(origin).get("/index.txt/x")).status).not.toBe(200);
      expect((await rawGet("/%2e%2e/outside.txt")).status).not.toBe(200);
    });

    it("leaves them out of the directory listing", async () => {
      const { text } = await request(origin).get("/listing/").expect(200);

      expect(text).toContain("readme.txt");
      expect(text).not.toContain("private.key");
    });
  });

  describe("patterns of your own", () => {
    let server;

    before(async () => {
      server = await serve({ deny: ["*.{md,txt}", "server.k?y"] });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses what they match, and only that", async () => {
      await request(origin).get("/notes.md").expect(403);
      await request(origin).get("/index.txt").expect(403);
      await request(origin).get("/server.key").expect(403);
      await request(origin).get("/cert.PEM").expect(200);
    });
  });

  describe("request targets `serve-static` reads differently", () => {
    let server;

    before(async () => {
      server = await serve({
        deny: [".env", "*.key", ".git", "private"],
        staticOptions: { dotfiles: "allow" },
      });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses a denied file followed by `#`", async () => {
      expect((await rawGet("/server.key#")).status).toBe(403);
      expect((await rawGet("/.env#x")).status).toBe(403);
      expect((await rawGet("/.git/config#")).status).toBe(403);
    });

    it("refuses a denied directory in an absolute-form target", async () => {
      // cspell:disable-next-line
      const response = await rawGet("http://h%70rivate/a.txt");

      expect(response.status).not.toBe(200);
      expect(response.body).not.toContain("private/a.txt");
      expect((await rawGet("http://localhost/private/a.txt")).status).toBe(403);
    });
  });

  describe("names `serve-static` adds itself", () => {
    let server;

    before(async () => {
      server = await serve({
        deny: ["internal.html", "index.html"],
        staticOptions: { extensions: ["html"] },
      });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses a denied file reached through `extensions`", async () => {
      await request(origin).get("/internal.html").expect(403);
      await request(origin).get("/internal").expect(403);
      await request(origin).get("/internal/.").expect(403);
      // cspell:disable-next-line
      await request(origin).get("/%69nternal").expect(403);
    });

    it("refuses a denied directory index", async () => {
      await request(origin).get("/docs/").expect(403);
      await request(origin).get("/docs/index.html").expect(403);
    });

    it("serves everything else", async () => {
      await request(origin).get("/index.txt").expect(200);
    });
  });

  describe("names `serve-static` adds, but would not serve", () => {
    let server;

    before(async () => {
      server = await serve({
        deny: ["page.html", "index2.html"],
        staticOptions: {
          extensions: ["html"],
          index: ["index.html", "index2.html"],
        },
      });
    });

    after(async () => {
      await server.stop();
    });

    it("serves a file that exists without the extension", async () => {
      const response = await request(origin)
        .get("/page")
        .buffer(true)
        .parse((res, callback) => {
          let data = "";

          res.on("data", (chunk) => {
            data += chunk;
          });
          res.on("end", () => callback(null, data));
        })
        .expect(200);

      // No extension, so no text type: read the body as it came.
      expect(response.body).toBe("page");
    });

    it("serves the first index that exists", async () => {
      await request(origin).get("/multi/").expect(200, "multi/index.html");
      await request(origin).get("/multi/index2.html").expect(403);
    });
  });

  describe("a file `serve-static` adds that goes away once checked", () => {
    let server;

    before(async () => {
      server = await serve(
        {
          deny: ["index2.html", "page.htm"],
          staticOptions: {
            extensions: ["html", "htm"],
            index: ["index.html", "index2.html"],
          },
        },
        {
          // Take away the file the guard approved, before it is served.
          setupMiddlewares: (middlewares) => {
            const at = middlewares.findIndex(
              (middleware) => middleware.name === "express-static",
            );

            middlewares.splice(at, 0, {
              name: "remove-approved",
              middleware: (req, res, next) => {
                const approved = {
                  "/race/": "race/index.html",
                  "/race/page": "race/page.html",
                }[req.originalUrl];

                if (approved) {
                  fs.rmSync(path.join(directory, approved), { force: true });
                }

                next();
              },
            });

            return middlewares;
          },
        },
      );
    });

    after(async () => {
      await server.stop();
    });

    it("does not serve the next one in its place", async () => {
      // What answers instead (a directory listing, a 404) does not matter;
      // the denied file must not.
      const index = await request(origin).get("/race/");

      expect(index.status).not.toBe(403);
      expect(index.text).not.toBe("race/index2.html");

      const page = await request(origin).get("/race/page").buffer(true);

      expect(page.status).not.toBe(403);
      expect(page.text).not.toBe("race/page.htm");
    });
  });

  describe("names `serve-static` adds, served as before", () => {
    let server;

    before(async () => {
      server = await serve(
        {
          deny: ["unrelated.txt"],
          staticOptions: { extensions: "html", index: ".home.html" },
        },
        {
          // Answered by a handler of its own in place of the stock one.
          setupMiddlewares: (middlewares) => {
            const at = middlewares.findIndex(
              (middleware) => middleware.name === "express-static",
            );

            middlewares.splice(at, 0, {
              name: "own-page",
              path: "/own",
              middleware: (req, res, next) => {
                if (req.url === "/page") {
                  res.end("own page");
                  return;
                }

                next();
              },
            });

            return middlewares;
          },
        },
      );
    });

    after(async () => {
      await server.stop();
    });

    it("takes `extensions` as a single string", async () => {
      await request(origin).get("/plain/page").expect(200, "plain/page.html");
    });

    it("serves a dotfile index for the directory, not the dotfile itself", async () => {
      await request(origin)
        .get("/dot-index/")
        .expect(200, "dot-index/.home.html");
      await request(origin).get("/dot-index/.home.html").expect(404);
    });

    it("still redirects a directory to its trailing slash", async () => {
      await request(origin)
        .get("/plain")
        .expect(301)
        .expect("Location", "/plain/");
    });

    it("still redirects where the directory is mounted to its trailing slash", async () => {
      const mounted = await serve(
        {
          directory: path.join(directory, "plain"),
          deny: ["unrelated.txt"],
          publicPath: "/mounted",
        },
        { port: mountedPort },
      );

      try {
        await request(`http://localhost:${mountedPort}`)
          .get("/mounted")
          .expect(301)
          .expect("Location", "/mounted/");
      } finally {
        await mounted.stop();
      }
    });

    it("hands a handler of your own the request as it came", async () => {
      await request(origin).get("/own/page").expect(200, "own page");
    });

    it("reads a backslash as part of a name on POSIX", async (t) => {
      if (path.sep !== "/") {
        t.skip("a backslash is a separator here");
        return;
      }

      await request(origin)
        .get("/back%5C%73lash")
        .expect(200, "back\\slash.html");
    });
  });

  describe("an empty extension", () => {
    let server;

    before(async () => {
      if (process.platform !== "win32") {
        fs.mkdirSync(path.join(directory, "empty-extension"), {
          recursive: true,
        });
        fs.writeFileSync(
          path.join(directory, "empty-extension/page."),
          "empty-extension/page.",
        );
      }

      server = await serve({
        deny: ["unrelated.txt"],
        staticOptions: { extensions: [""] },
      });
    });

    after(async () => {
      await server.stop();
    });

    it("serves the file it adds", async (t) => {
      if (process.platform === "win32") {
        t.skip("a name cannot end with a dot here");
        return;
      }

      const response = await request(origin)
        .get("/empty-extension/page")
        .buffer(true)
        .parse((res, callback) => {
          let data = "";

          res.on("data", (chunk) => {
            data += chunk;
          });
          res.on("end", () => callback(null, data));
        })
        .expect(200);

      expect(response.body).toBe("empty-extension/page.");
    });
  });

  describe("the hot endpoint, while a build is under way", () => {
    let server;
    let release = () => {};
    let held = Promise.resolve();

    before(async () => {
      server = await serve(
        { deny: true },
        { webSocketServer: "sse" },
        {
          plugins: [
            ...(config.plugins || []),
            {
              apply(compiler) {
                compiler.hooks.make.tapPromise("hold", () => held);
              },
            },
          ],
        },
      );
      await new Promise((resolve) => {
        server.middleware.waitUntilValid(resolve);
      });
    });

    after(async () => {
      release();
      await server.stop();
    });

    it("answers without waiting for the build", async () => {
      ({ promise: held, resolve: release } = Promise.withResolvers());
      server.middleware.invalidate();

      try {
        const hotPath = server.middleware.context.hot.path;
        const response = await new Promise((resolve, reject) => {
          const req = http.get(`${origin}${hotPath}`, (res) => {
            resolve(res);
            req.destroy();
          });

          req.on("error", reject);
          req.setTimeout(2000, () => req.destroy(new Error("timed out")));
        });

        expect(server.middleware.context.state).toBe(false);
        expect(response.statusCode).toBe(200);
        expect(response.headers["content-type"]).toMatch(/^text\/event-stream/);
      } finally {
        release();
      }
    });
  });

  describe("names that fold to a denied one", () => {
    let server;

    before(async () => {
      server = await serve({ deny: true });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses Unicode spellings that compare equal", async () => {
      // KELVIN SIGN for `k`, a zero-width non-joiner, a fullwidth `E`.
      await request(origin).get("/server.%E2%84%AAey").expect(403);
      await request(origin).get("/%E2%80%8C.env").expect(403);
      await request(origin).get("/.%EF%BC%A5nv").expect(403);
    });

    it("refuses a name with trailing dots or spaces on any platform", async () => {
      await request(origin).get("/server.key.").expect(403);
      await request(origin).get("/server.key..%20").expect(403);
    });
  });

  describe("patterns that are costly as a regular expression", () => {
    let server;

    before(async () => {
      server = await serve({ deny: ["*-*-*.json", "?.txt", "{unclosed"] });
    });

    after(async () => {
      await server.stop();
    });

    it("answers a long path promptly", async () => {
      const start = Date.now();

      // `send` names the outcome (a name this long is 414 on most disks);
      // what matters is that the check let it through at once.
      const response = await request(origin).get(`/${"-".repeat(8000)}`);

      expect(response.status).not.toBe(200);
      expect(Date.now() - start).toBeLessThan(2000);
    });

    it("lets `?` match one character outside the Basic Multilingual Plane", async () => {
      await request(origin).get("/%F0%9F%98%80.txt").expect(403);
    });

    it("lets `?` match one character that folds to several", async () => {
      // U+FB03 LATIN SMALL LIGATURE FFI, which folds to `ffi`.
      await request(origin).get("/%EF%AC%83.txt").expect(403);
    });

    it("reads an unclosed `{` as an ordinary character", async () => {
      await request(origin).get("/index.txt").expect(200);
    });
  });

  describe("with historyApiFallback rewrites", () => {
    let server;

    before(async () => {
      server = await serve(
        { deny: true, staticOptions: { dotfiles: "allow" } },
        {
          historyApiFallback: {
            rewrites: [{ from: /^\/secret$/, to: "/server.key" }],
          },
        },
      );
    });

    after(async () => {
      await server.stop();
    });

    it("refuses a rewrite to a denied file", async () => {
      await request(origin)
        .get("/secret")
        .set("Accept", "text/html")
        .expect(403);
    });
  });

  describe("with writeToDisk and the output path in the static directory", () => {
    let server;

    before(async () => {
      server = await serve(
        { deny: true, staticOptions: { dotfiles: "allow" } },
        { devMiddleware: { writeToDisk: true } },
        { output: { path: directory } },
      );
    });

    after(async () => {
      await server.stop();
    });

    it("refuses the denied files webpack-dev-middleware would serve", async () => {
      await request(origin).get("/.env").expect(403);
      await request(origin).get("/server.key").expect(403);
      await request(origin).get("/nested/.env.production").expect(403);
    });

    it("leaves requests the middleware refuses or answers itself to it", async () => {
      // Refused by webpack-dev-middleware for walking out of the output path.
      expect((await rawGet("/a/../../x")).status).not.toBe(200);
      // Not a URL at all.
      expect((await rawGet("//[")).status).not.toBe(200);
    });

    it("still serves the build and the rest of the directory", async () => {
      await request(origin).get("/main.js").expect(200);
      await request(origin).get("/index.txt").expect(200);
    });
  });

  describe("with a proxy, and not watched", () => {
    let server;

    before(async () => {
      server = await serve(
        { deny: true, watch: false, staticOptions: { dotfiles: "allow" } },
        { proxy: [{ context: ["/api"], target: "http://localhost:1" }] },
      );
    });

    after(async () => {
      await server.stop();
    });

    it("refuses denied files all the same", async () => {
      await request(origin).get("/.env").expect(403);
      await request(origin).get("/index.txt").expect(200);
      expect(server.staticWatchers).toHaveLength(0);
    });
  });

  describe("watched", () => {
    let server;
    let ready;

    before(async () => {
      server = new Server(
        { port, static: { directory, deny: true, watch: true } },
        webpack(config),
      );

      // Waited for on the watcher itself, from the moment it exists: what
      // it knows mid-scan says nothing about whether it is done.
      const { push } = server.staticWatchers;

      ready = new Promise((resolve) => {
        server.staticWatchers.push = (...watchers) => {
          for (const watcher of watchers) {
            watcher.once("ready", resolve);
          }

          return push.apply(server.staticWatchers, watchers);
        };
      });

      await server.start();
      await ready;
    });

    after(async () => {
      await server.stop();
    });

    it("does not watch denied files, so changes to them are not announced", () => {
      // the files and directories the watcher found, ignored ones left out
      const watched = server.staticWatchers[0]
        .getTimeInfoEntries()
        .keys()
        .map((file) => path.relative(directory, file))
        .toArray();

      expect(watched).toContain("index.txt");
      expect(watched).not.toContain("server.key");
      expect(watched).not.toContain(".env");
      expect(watched).not.toContain(".git");
      expect(watched).not.toContain(path.join("nested", ".env.production"));
    });
  });
});
