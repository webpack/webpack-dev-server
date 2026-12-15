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

    // A static directory that is itself a link.
    fs.symlinkSync(directory, path.join(base, "public-link"), "junction");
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
