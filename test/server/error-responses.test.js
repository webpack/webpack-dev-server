import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import connect from "connect";
import { expect } from "expect";
import request from "supertest";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/static/webpack.config.js";
import portsMap from "../ports-map.js";

const [defaultAppPort, connectAppPort] = portsMap["error-responses"];
// A `file:` URL `fileURLToPath` refuses on every platform: an encoded `/`.
// One with a host (`file://x/y`) throws on POSIX only; on Windows it is a UNC
// path, which `launch-editor` turns down later, on its own.
const unreadableFileName = "file:///a%2Fb";
const staticDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../fixtures/static/static",
);

/**
 * @param {string} text a response body
 */
function expectNoInternals(text) {
  expect(text).not.toContain(staticDirectory);
  expect(text).not.toContain("node_modules");
  expect(text).not.toMatch(/\bat \S+ \(/);
}

describe("error responses", () => {
  describe("with the default Express app", () => {
    const server = new Server(
      { port: defaultAppPort, static: staticDirectory },
      webpack(config),
    );

    before(async () => {
      await server.start();
    });

    after(async () => {
      await server.stop();
    });

    it("does not expose a stack trace when a static file is read as a directory", async () => {
      const response = await request(server.app)
        .get("/index.html/x")
        .set("Host", "localhost");

      expect(response.status).toBeGreaterThanOrEqual(400);
      expectNoInternals(response.text);
    });

    it("does not expose a stack trace for an undecodable path", async () => {
      const response = await request(server.app)
        .get("/%")
        .set("Host", "localhost");

      expect(response.status).toBe(400);
      expectNoInternals(response.text);
    });

    it("answers 400 to open-editor with a fileName launch-editor cannot read", async () => {
      const response = await request(server.app)
        .get("/webpack-dev-server/open-editor")
        .query({ fileName: unreadableFileName })
        .set("Host", "localhost");

      expect(response.status).toBe(400);
      expect(response.text).toBe("Invalid fileName");
    });
  });

  describe("with a connect app", () => {
    const server = new Server(
      { port: connectAppPort, app: () => connect() },
      webpack(config),
    );

    before(async () => {
      await server.start();
    });

    after(async () => {
      await server.stop();
    });

    for (const method of ["get", "head"]) {
      it(`answers 400 to a ${method.toUpperCase()} open-editor with a fileName launch-editor cannot read, and keeps serving`, async () => {
        const agent = request(server.app);
        const response = await agent[method]("/webpack-dev-server/open-editor")
          .query({ fileName: unreadableFileName })
          .set("Host", "localhost");

        expect(response.status).toBe(400);

        const next = await request(server.app)
          .get("/main.js")
          .set("Host", "localhost");

        expect(next.status).toBe(200);
      });
    }
  });
});
