import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/client-config/webpack.config.js";
import portsMap from "../ports-map.js";

const port = portsMap["static-follow-symlinks"];
const origin = `http://localhost:${port}`;
// A link to a file needs privileges on Windows; one to a directory is made as
// a junction there, which does not.
const fileLinks = process.platform !== "win32";

describe("static.followSymlinks", () => {
  let base;
  let directory;

  before(() => {
    base = fs.mkdtempSync(path.join(os.tmpdir(), "static-follow-symlinks-"));
    directory = path.join(base, "public");

    const write = (file, content = file) => {
      fs.mkdirSync(path.dirname(path.join(base, file)), { recursive: true });
      fs.writeFileSync(path.join(base, file), content);
    };

    write("public/plain.txt");
    write("public/inside/a.txt");
    write("outside/secret.txt", "SECRET");
    write("outside/index.html", "SECRET INDEX");

    // Out of the directory, and into it.
    fs.symlinkSync(
      path.join(base, "outside"),
      path.join(directory, "out"),
      "junction",
    );
    fs.symlinkSync(
      path.join(directory, "inside"),
      path.join(directory, "in-link"),
      "junction",
    );

    if (fileLinks) {
      fs.symlinkSync(
        path.join(base, "outside/secret.txt"),
        path.join(directory, "secret-link.txt"),
      );
      fs.symlinkSync(
        path.join(directory, "plain.txt"),
        path.join(directory, "plain-link.txt"),
      );
    }

    if (fileLinks) {
      // A link out, and a link that points nowhere through it: its `..` is
      // read after `pivot` leads out, not before.
      fs.mkdirSync(path.join(base, "outside/sub"));
      fs.symlinkSync(
        path.join(base, "outside/sub"),
        path.join(directory, "pivot"),
      );
      fs.symlinkSync("pivot/../missing.txt", path.join(directory, "through"));
      // A link out to a directory that is not there yet, and a link to it
      // spelled with a trailing separator.
      fs.symlinkSync(
        path.join(base, "outside/later-dir"),
        path.join(directory, "pivot-later"),
      );
      fs.symlinkSync("pivot-later/", path.join(directory, "slash"));
    }

    // A static directory that is itself a link.
    fs.symlinkSync(directory, path.join(base, "public-link"), "junction");

    // Links that point nowhere yet, out and in, and two that point at each
    // other.
    fs.symlinkSync(
      path.join(base, "outside-later"),
      path.join(directory, "dangling-out"),
      "junction",
    );
    fs.symlinkSync(
      path.join(directory, "inside-later"),
      path.join(directory, "dangling-in"),
      "junction",
    );
    fs.symlinkSync(
      path.join(directory, "loop-b"),
      path.join(directory, "loop-a"),
      "junction",
    );
    fs.symlinkSync(
      path.join(directory, "loop-a"),
      path.join(directory, "loop-b"),
      "junction",
    );
  });

  after(() => {
    fs.rmSync(base, { recursive: true, force: true });
  });

  async function serve(staticOptions) {
    const server = new Server(
      { port, static: { directory, ...staticOptions } },
      webpack(config),
    );

    await server.start();

    return server;
  }

  describe("left out, as it is by default", () => {
    let server;

    before(async () => {
      server = await serve({});
    });

    after(async () => {
      await server.stop();
    });

    it("follows a link out of the directory, as before", async () => {
      await request(origin).get("/out/secret.txt").expect(200, "SECRET");
    });
  });

  describe("false", () => {
    let server;

    before(async () => {
      server = await serve({ followSymlinks: false });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses a file a link to a directory leads to outside", async () => {
      await request(origin).get("/out/secret.txt").expect(403);
    });

    it("refuses a missing one there too, so that existence is not told", async () => {
      await request(origin).get("/out/missing.txt").expect(403);
    });

    it("refuses the index `serve-static` would add outside", async () => {
      await request(origin).get("/out/").expect(403);
    });

    it("refuses a link to a file outside", { skip: !fileLinks }, async () => {
      await request(origin).get("/secret-link.txt").expect(403);
    });

    it("follows a link to somewhere inside the directory", async () => {
      await request(origin)
        .get("/in-link/a.txt")
        .expect(200, "public/inside/a.txt");
    });

    it("follows a link to a file inside", { skip: !fileLinks }, async () => {
      await request(origin)
        .get("/plain-link.txt")
        .expect(200, "public/plain.txt");
    });

    it("refuses a link out that points nowhere yet, and once it does", async () => {
      await request(origin).get("/dangling-out/secret.txt").expect(403);

      fs.mkdirSync(path.join(base, "outside-later"));
      fs.writeFileSync(path.join(base, "outside-later/secret.txt"), "SECRET");

      try {
        await request(origin).get("/dangling-out/secret.txt").expect(403);
      } finally {
        fs.rmSync(path.join(base, "outside-later"), {
          recursive: true,
          force: true,
        });
      }
    });

    it("answers a link inside that points nowhere as a missing file", async () => {
      await request(origin).get("/dangling-in/a.txt").expect(404);
    });

    it(
      "refuses a link that points nowhere through a link out",
      { skip: !fileLinks },
      async () => {
        await request(origin).get("/through").expect(403);
      },
    );

    it(
      "refuses a link with a trailing separator to a link out that points nowhere",
      { skip: !fileLinks },
      async () => {
        await request(origin).get("/slash").expect(403);
      },
    );

    it("refuses links that point at each other", async () => {
      await request(origin).get("/loop-a/a.txt").expect(403);
    });

    it("serves a plain file and answers a missing one as before", async () => {
      await request(origin).get("/plain.txt").expect(200, "public/plain.txt");
      await request(origin).get("/missing.txt").expect(404);
    });
  });

  describe("false, for a directory that is itself a link", () => {
    let server;

    before(async () => {
      server = await serve({
        directory: path.join(base, "public-link"),
        followSymlinks: false,
      });
    });

    after(async () => {
      await server.stop();
    });

    it("serves what is inside it, and refuses what leads out", async () => {
      await request(origin).get("/plain.txt").expect(200, "public/plain.txt");
      await request(origin).get("/out/secret.txt").expect(403);
    });
  });

  describe("false, for a directory made once the server runs", () => {
    let server;
    let later;

    before(async () => {
      later = path.join(base, "later");
      server = await serve({ directory: later, followSymlinks: false });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses what a link in it leads to outside", async () => {
      // Asked for before the directory is there.
      await request(origin).get("/out/secret.txt").expect(404);

      fs.mkdirSync(later);
      fs.symlinkSync(
        path.join(base, "outside"),
        path.join(later, "out"),
        "junction",
      );

      await request(origin).get("/out/secret.txt").expect(403);
    });
  });

  describe("false, for a build output that shares the directory", () => {
    let server;

    before(async () => {
      server = new Server(
        {
          port,
          static: { directory, followSymlinks: false },
          // Served from the disk, as a real output file system is.
          devMiddleware: { outputFileSystem: fs },
        },
        webpack({ ...config, output: { ...config.output, path: directory } }),
      );

      await server.start();
    });

    after(async () => {
      await server.stop();
    });

    it("refuses a file the middleware would serve through a link out", async () => {
      await request(origin).get("/out/secret.txt").expect(403);
    });

    it("serves the build", async () => {
      await request(origin).get("/main.js").expect(200);
    });
  });

  describe("false, with the names `serve-static` adds", () => {
    let server;

    before(async () => {
      fs.writeFileSync(path.join(directory, "page.html"), "page");
      fs.mkdirSync(path.join(directory, "idx"));
      fs.writeFileSync(path.join(directory, "idx/index.html"), "index");

      if (fileLinks) {
        // Links out that point nowhere yet, where `send` looks for a name.
        fs.symlinkSync(
          path.join(base, "outside/later.html"),
          path.join(directory, "later.html"),
        );
        fs.symlinkSync(
          path.join(base, "outside/first.html"),
          path.join(directory, "idx/first.html"),
        );
      }

      server = await serve({
        followSymlinks: false,
        staticOptions: {
          extensions: ["html"],
          index: ["first.html", "index.html"],
        },
      });
    });

    after(async () => {
      await server.stop();
    });

    it("serves the names it adds inside the directory", async () => {
      await request(origin).get("/page").expect(200, "page");
    });

    it(
      "refuses an extension file that is a link out pointing nowhere yet",
      { skip: !fileLinks },
      async () => {
        await request(origin).get("/later").expect(403);
      },
    );

    it(
      "refuses an index looked for before the one served, when it is a link out",
      { skip: !fileLinks },
      async () => {
        await request(origin).get("/idx/").expect(403);
      },
    );
  });

  describe("false, with an added name that leaves the directory", () => {
    let server;

    before(async () => {
      fs.mkdirSync(path.join(directory, "dir.html"));

      server = await serve({
        followSymlinks: false,
        // `send` appends it as written and the file system reads the `..`.
        staticOptions: { extensions: ["html/../../outside/secret.txt"] },
      });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses the file `send` would open outside", async () => {
      await request(origin).get("/dir").expect(403);
    });
  });

  describe("false, with `deny`", () => {
    let server;

    before(async () => {
      server = await serve({ followSymlinks: false, deny: ["plain.txt"] });
    });

    after(async () => {
      await server.stop();
    });

    it("refuses both", async () => {
      await request(origin).get("/plain.txt").expect(403);
      await request(origin).get("/out/secret.txt").expect(403);
      await request(origin).get("/in-link/a.txt").expect(200);
    });
  });
});
