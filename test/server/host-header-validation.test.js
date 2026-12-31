import path from "node:path";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import { expect } from "expect";
import { fn } from "jest-mock";
import request from "supertest";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/simple-config/webpack.config.js";
import portsMap from "../ports-map.js";

const port = portsMap["host-header-validation"];
const allowedHostsOptions = ["auto", ["trusted.example"], "all"];
const invalidHosts = [
  "file:invalid",
  "chrome-extension:invalid",
  "moz-extension:invalid",
  "localhost:invalid",
  "localhost:65536",
  "http://localhost",
  "//localhost",
  "user@localhost",
  "localhost/path",
  "localhost\\path",
  "localhost?query",
  "localhost#fragment",
  " localhost",
  "localhost ",
];

describe("Host header validation", () => {
  for (const allowedHosts of allowedHostsOptions) {
    describe(`with allowedHosts ${JSON.stringify(allowedHosts)}`, () => {
      const server = new Server({ allowedHosts });

      for (const headerName of ["host", ":authority"]) {
        for (const value of invalidHosts) {
          it(`should reject ${headerName} ${JSON.stringify(value)}`, () => {
            expect(
              server.isValidHost({ [headerName]: value }, headerName),
            ).toBe(false);
          });
        }

        for (const value of [
          "localhost",
          "localhost:8080",
          "127.0.0.1:8080",
          "[::1]:8080",
        ]) {
          it(`should accept ${headerName} ${value}`, () => {
            expect(
              server.isValidHost({ [headerName]: value }, headerName),
            ).toBe(true);
          });
        }
      }
    });
  }

  it("should check hosts named file or chrome-extension against allowedHosts", () => {
    for (const host of ["file", "chrome-extension"]) {
      expect(
        new Server({ allowedHosts: "auto" }).isValidHost(
          { host: `${host}:80` },
          "host",
        ),
      ).toBe(false);
      expect(
        new Server({ allowedHosts: [host] }).isValidHost(
          { host: `${host}:80` },
          "host",
        ),
      ).toBe(true);
    }
  });

  describe("with capital letters in the configured hostname", () => {
    const cases = [
      ["host", { allowedHosts: "auto", host: "My-Machine" }, "my-machine"],
      ["allowedHosts", { allowedHosts: ["Dev.Example"] }, "dev.example"],
      [
        "a wildcard in allowedHosts",
        { allowedHosts: [".Dev.Example"] },
        "app.dev.example",
      ],
      [
        "client.webSocketURL.hostname",
        {
          allowedHosts: "auto",
          client: { webSocketURL: { hostname: "Dev.Example" } },
        },
        "dev.example",
      ],
    ];

    for (const [name, options, hostname] of cases) {
      it(`should accept it from ${name}`, () => {
        const server = new Server(options);

        for (const host of [hostname, hostname.toUpperCase()]) {
          expect(server.isValidHost({ host: `${host}:8080` }, "host")).toBe(
            true,
          );
        }
      });

      it(`should still reject other hosts with ${name}`, () => {
        const server = new Server(options);

        for (const host of ["evil.example", `${hostname}.evil.example`]) {
          expect(server.isValidHost({ host }, "host")).toBe(false);
        }
      });
    }

    it("should accept an Origin allowedHosts lists", () => {
      const server = new Server({ allowedHosts: ["Dev.Example"] });

      expect(
        server.isValidHost({ origin: "http://dev.example:8080" }, "origin"),
      ).toBe(true);
      expect(
        server.isValidHost({ origin: "http://evil.example" }, "origin"),
      ).toBe(false);
    });
  });

  it("should not treat a Host with an Origin protocol as same-origin", () => {
    const server = new Server({ allowedHosts: "auto" });

    for (const host of [
      "file:invalid",
      "chrome-extension:invalid",
      "file:80",
    ]) {
      expect(server.isSameOrigin({ host, origin: "http://example.com" })).toBe(
        false,
      );
    }
  });
});

describe("Origin header validation", () => {
  for (const allowedHosts of allowedHostsOptions) {
    describe(`with allowedHosts ${JSON.stringify(allowedHosts)}`, () => {
      const server = new Server({ allowedHosts });

      for (const origin of [
        "file:///index.html",
        "chrome-extension://extension-id",
        "moz-extension://extension-id",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "http://[::1]:8080",
      ]) {
        it(`should still accept Origin ${origin}`, () => {
          expect(server.isValidHost({ origin }, "origin")).toBe(true);
        });
      }

      for (const origin of [
        undefined,
        "null",
        "http://localhost:invalid",
        "http://untrusted.example",
      ]) {
        it(`should accept Origin ${origin} only when allowedHosts is all`, () => {
          expect(server.isValidHost({ origin }, "origin")).toBe(
            allowedHosts === "all",
          );
        });
      }

      it("should honor the configured allowed hostname for Origin", () => {
        expect(
          server.isValidHost(
            { origin: "http://trusted.example:8080" },
            "origin",
          ),
        ).toBe(allowedHosts !== "auto");
      });
    });
  }
});

describe("Open editor URL handling", () => {
  const launchEditor = fn();
  let launchEditorMock;

  before(() => {
    launchEditorMock = mock.module("launch-editor", {
      defaultExport: launchEditor,
    });
  });

  beforeEach(() => {
    launchEditor.mockClear();
  });

  after(() => {
    launchEditorMock.restore();
  });

  for (const allowedHosts of allowedHostsOptions) {
    describe(`with allowedHosts ${JSON.stringify(allowedHosts)}`, () => {
      const server = new Server({ allowedHosts, port }, webpack(config));

      before(async () => {
        await server.start();
      });

      after(async () => {
        await server.stop();
      });

      for (const host of ["file:invalid", "chrome-extension:invalid"]) {
        for (const route of ["/webpack-dev-server/open-editor", "/main.js"]) {
          it(`should reject Host ${host} on ${route} without exposing a stack trace`, async () => {
            const response = await request(server.app)
              .get(route)
              .set("Host", host);

            expect(response.status).toBe(403);
            expect(response.text).toBe("Invalid Host header");
            expect(launchEditor).not.toHaveBeenCalled();
          });
        }
      }

      it("should reject malformed request URLs without exposing a stack trace", async () => {
        const response = await request(server.app)
          .get("/webpack-dev-server/open-editor//[")
          .set("Host", "localhost");

        expect(response.status).toBe(400);
        expect(response.text).toBe("Invalid URL");
        expect(launchEditor).not.toHaveBeenCalled();
      });

      it("should still open the requested file relative to the compiler context", async () => {
        const fileName = "./src/file with spaces.js:3:7";
        const response = await request(server.app)
          .get("/webpack-dev-server/open-editor")
          .query({ fileName })
          .set("Host", "localhost");

        expect(response.status).toBe(200);
        expect(launchEditor).toHaveBeenCalledTimes(1);
        expect(launchEditor).toHaveBeenCalledWith(
          path.resolve(config.context, fileName),
        );
      });
    });
  }
});

describe("Open editor reached through a network address", () => {
  const launchEditor = fn();
  const host = `192.0.2.2:${port}`;
  let launchEditorMock;

  before(() => {
    launchEditorMock = mock.module("launch-editor", {
      defaultExport: launchEditor,
    });
  });

  beforeEach(() => {
    launchEditor.mockClear();
  });

  after(() => {
    launchEditorMock.restore();
  });

  for (const allowedOrigins of ["auto", []]) {
    describe(`with allowedOrigins ${JSON.stringify(allowedOrigins)}`, () => {
      const server = new Server(
        { allowedHosts: "all", allowedOrigins, port },
        webpack(config),
      );

      before(async () => {
        await server.start();
      });

      after(async () => {
        await server.stop();
      });

      const open = () =>
        request(server.app)
          .get("/webpack-dev-server/open-editor")
          .query({ fileName: "./src/index.js" })
          .set("Host", host);

      // An `http:` page that is not on `localhost` is not a secure context,
      // so a browser sends it neither `Sec-Fetch-Site` nor, for an image,
      // `Origin`.
      it("refuses a request that shows no page, or another one", async () => {
        await open().expect(403);
        await open().set("Referer", "http://evil.example/").expect(403);
        await open().set("Referer", `http://${host}.evil.example/`).expect(403);
        expect(launchEditor).not.toHaveBeenCalled();
      });

      it("opens the editor for the server's own page, by its Referer", async () => {
        await open().set("Referer", `http://${host}/app/`).expect(200);
        expect(launchEditor).toHaveBeenCalledTimes(1);
      });

      it("opens the editor for a browser that sends Sec-Fetch-Site", async () => {
        await open().set("Sec-Fetch-Site", "same-origin").expect(200);
        await open().set("Sec-Fetch-Site", "cross-site").expect(403);
        expect(launchEditor).toHaveBeenCalledTimes(1);
      });

      if (Array.isArray(allowedOrigins)) {
        it("opens the editor for the hot token", async () => {
          await request(server.app)
            .get("/webpack-dev-server/open-editor")
            .query({
              fileName: "./src/index.js",
              token: server.middleware.token,
            })
            .set("Host", host)
            .expect(200);
          expect(launchEditor).toHaveBeenCalledTimes(1);
        });
      }
    });
  }
});

describe("Open editor once allowedOrigins is set", () => {
  const launchEditor = fn();
  const host = `localhost:${port}`;
  const listedOrigin = "http://app.localhost:3000";
  let launchEditorMock;

  before(() => {
    launchEditorMock = mock.module("launch-editor", {
      defaultExport: launchEditor,
    });
  });

  beforeEach(() => {
    launchEditor.mockClear();
  });

  after(() => {
    launchEditorMock.restore();
  });

  for (const allowedOrigins of [[listedOrigin], "all"]) {
    describe(`with allowedOrigins ${JSON.stringify(allowedOrigins)}`, () => {
      const server = new Server(
        { allowedHosts: "all", allowedOrigins, port },
        webpack(config),
      );

      before(async () => {
        await server.start();
      });

      after(async () => {
        await server.stop();
      });

      /**
       * @param {Record<string, string>=} query extra query parameters
       * @returns {import("supertest").Test} the request
       */
      const open = (query = {}) =>
        request(server.app)
          .get("/webpack-dev-server/open-editor")
          .query({ fileName: "./src/index.js", ...query })
          .set("Host", host);

      it("refuses a page it lets use the server, but not act on the machine", async () => {
        await open()
          .set("Origin", listedOrigin)
          .set("Sec-Fetch-Site", "same-site")
          .expect(403);
        await open().set("Origin", listedOrigin).expect(403);
        await open().set("Origin", "http://localhost:3000").expect(403);
        await open().set("Origin", "file://").expect(403);
        await open().set("Origin", "chrome-extension://abcdef").expect(403);
        expect(launchEditor).not.toHaveBeenCalled();
      });

      it("opens the editor for the server's own page", async () => {
        await open().set("Sec-Fetch-Site", "same-origin").expect(200);
        await open().set("Origin", `http://${host}`).expect(200);
        // Through `localhost` a browser sends `Sec-Fetch-Site`, so a request
        // without it is not a page's.
        await open().expect(200);
        expect(launchEditor).toHaveBeenCalledTimes(3);
      });

      it("opens the editor for a page that carries the hot token", async () => {
        await open({ token: server.middleware.token })
          .set("Origin", listedOrigin)
          .set("Sec-Fetch-Site", "same-site")
          .expect(200);
        await open({ token: "wrong" })
          .set("Origin", listedOrigin)
          .set("Sec-Fetch-Site", "same-site")
          .expect(403);
        expect(launchEditor).toHaveBeenCalledTimes(1);
      });
    });
  }
});
