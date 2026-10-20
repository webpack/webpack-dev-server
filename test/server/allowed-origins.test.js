import { describe, it } from "node:test";
import { expect } from "expect";
import webpack from "webpack";
import Server from "../../lib/Server.js";
import config from "../fixtures/simple-config/webpack.config.js";

async function createServer(options) {
  const server = new Server(options, webpack(config));

  await server.normalizeOptions();

  return server;
}

const host = { host: "localhost:8080" };

describe("allowedOrigins", () => {
  // TODO in the next major release remove, with "auto", and expect `[]`
  // (the page's own origin only) as the default.
  describe('"auto", the default', () => {
    // Exactly the rules `allowedHosts` has always implied, so leaving the
    // option out changes nothing.
    it("allows the page's own hostname, on any port and loopback alias", async () => {
      const server = await createServer({});

      expect(server.options.allowedOrigins).toBe("auto");

      for (const origin of [
        "http://localhost:8080",
        "http://localhost:3000",
        "http://127.0.0.1:8080",
        "http://[::1]:8080",
        "file:///tmp/index.html",
        "chrome-extension://abcdef",
      ]) {
        expect(server.isOriginAllowed({ ...host, origin })).toBe(true);
      }

      for (const origin of ["http://evil.example.com", "null", undefined]) {
        expect(server.isOriginAllowed({ ...host, origin })).toBe(false);
      }
    });

    it('still lets every origin through with `allowedHosts: "all"`', async () => {
      const server = await createServer({ allowedHosts: "all" });

      expect(
        server.isOriginAllowed({ ...host, origin: "https://evil.example.com" }),
      ).toBe(true);
    });

    it("compares the origin with a `Host` that `allowedHosts` lists", async () => {
      const server = await createServer({ allowedHosts: ["myapp.test"] });

      // A page on an IP literal, `localhost` or a name under it, reaching
      // this server through the listed name.
      for (const origin of [
        "http://203.0.113.7",
        "http://10.9.8.7:3000",
        "http://localhost:3000",
        "http://evil.localhost",
      ]) {
        expect(
          server.isOriginAllowed({ host: "myapp.test:8080", origin }),
        ).toBe(false);
      }

      expect(
        server.isOriginAllowed({
          host: "myapp.test:8080",
          origin: "http://myapp.test:8080",
        }),
      ).toBe(true);
    });

    it("takes `client.webSocketURL.hostname` for a `Host`, not for an origin to trust", async () => {
      const server = await createServer({
        client: { webSocketURL: "ws://localhost:8080/ws" },
      });

      expect(server.isValidHost({ host: "localhost:8080" }, "host")).toBe(true);
      expect(
        server.isOriginAllowed({ ...host, origin: "http://10.9.8.7" }),
      ).toBe(false);
      // The early exit of the cross-origin check: not opened to other sites.
      expect(server.isValidHost(host, "host", false)).toBe(false);

      const named = await createServer({
        client: { webSocketURL: "ws://dev.example:8080/ws" },
      });

      expect(named.isValidHost({ host: "dev.example:8080" }, "host")).toBe(
        true,
      );
      expect(
        named.isValidHost({ host: "dev.example:8080" }, "host", false),
      ).toBe(false);
      expect(
        named.isOriginAllowed({
          host: "dev.example:8080",
          origin: "http://attacker.example",
        }),
      ).toBe(false);
      // Its own page, browsed under that name, is still let in.
      expect(
        named.isOriginAllowed({
          host: "dev.example:8080",
          origin: "http://dev.example:8080",
        }),
      ).toBe(true);
      expect(
        named.isOriginAllowed({
          host: "attacker.example",
          origin: "http://attacker.example",
        }),
      ).toBe(false);
    });

    it("takes only a scheme ending in `-extension` for a browser extension", async () => {
      const server = await createServer({ host: "127.0.0.1" });

      for (const origin of [
        "chrome-extension://abcdef",
        "moz-extension://abcdef",
        "safari-web-extension://abcdef",
        "file:///index.html",
      ]) {
        expect(server.isOriginAllowed({ ...host, origin })).toBe(true);
      }

      for (const origin of [
        "http://evil-extension:8000",
        "https://evil-extension:8443",
        "http://a.b-extension:80",
      ]) {
        expect(server.isOriginAllowed({ ...host, origin })).toBe(false);
      }
    });

    it("still allows the origins `allowedHosts` lists", async () => {
      const server = await createServer({ allowedHosts: [".example.com"] });

      expect(
        server.isOriginAllowed({
          host: "dev.example.com:8080",
          origin: "https://app.example.com",
        }),
      ).toBe(true);
    });

    it('takes "auto" given explicitly, alone or from the CLI, the same way', async () => {
      for (const allowedOrigins of ["auto", ["auto"]]) {
        const server = await createServer({
          allowedHosts: "all",
          allowedOrigins,
        });

        expect(server.options.allowedOrigins).toBe("auto");
        expect(
          server.isOriginAllowed({ ...host, origin: "https://evil.example" }),
        ).toBe(true);
      }
    });
  });

  describe("a list", () => {
    it("allows the page's own origin and the listed ones, whatever `allowedHosts` says", async () => {
      const server = await createServer({
        allowedHosts: "all",
        allowedOrigins: ["https://app.example.com:3000"],
      });

      for (const origin of [
        "https://app.example.com:3000",
        "http://localhost:8080",
        // Through a proxy that ends TLS in front of the server.
        "https://localhost:8080",
        "file:///tmp/index.html",
        "chrome-extension://abcdef",
      ]) {
        expect(server.isOriginAllowed({ ...host, origin })).toBe(true);
      }

      for (const origin of [
        // Another server's page on the same machine, unless listed.
        "http://localhost:3000",
        "http://127.0.0.1:8080",
        "http://[::1]:8080",
        "http://app.localhost:8080",
        "http://app.example.com:3000",
        "https://app.example.com:3001",
        "https://app.example.com.evil.test:3000",
        "https://sub.app.example.com:3000",
        "https://evil.example.com",
        "null",
        "",
        undefined,
      ]) {
        expect(server.isOriginAllowed({ ...host, origin })).toBe(false);
      }
    });

    it("no longer allows the origins `allowedHosts` lists", async () => {
      const server = await createServer({
        allowedHosts: [".example.com"],
        allowedOrigins: [],
      });

      expect(server.options.allowedOrigins).toEqual([]);
      expect(
        server.isOriginAllowed({
          host: "dev.example.com:8080",
          origin: "https://app.example.com",
        }),
      ).toBe(false);
      expect(
        server.isOriginAllowed({
          host: "dev.example.com:8080",
          origin: "https://dev.example.com:8080",
        }),
      ).toBe(true);
    });

    it("compares the page's own origin with `Host` by host and port exactly", async () => {
      const server = await createServer({ allowedOrigins: [] });

      expect(
        server.isOriginAllowed({
          host: "localhost:80",
          origin: "http://localhost",
        }),
      ).toBe(true);
      expect(
        server.isOriginAllowed({
          host: "dev.example.com",
          origin: "https://dev.example.com",
        }),
      ).toBe(true);
      expect(
        server.isOriginAllowed({
          host: "LOCALHOST:8080",
          origin: "http://localhost:8080",
        }),
      ).toBe(true);
      expect(
        server.isOriginAllowed({
          host: "dev.example.com",
          origin: "https://dev.example.com:8443",
        }),
      ).toBe(false);
      expect(
        server.isOriginAllowed({
          host: "local host",
          origin: "http://localhost",
        }),
      ).toBe(false);

      for (const hostHeader of ["evil@localhost", "localhost/x", ""]) {
        expect(
          server.isOriginAllowed({
            host: hostHeader,
            origin: "http://localhost",
          }),
        ).toBe(false);
      }
    });

    it("serializes each entry and drops an 'auto' among them", async () => {
      const server = await createServer({
        allowedOrigins: ["auto", "https://EXAMPLE.com:443/", "http://[::1]:80"],
      });

      expect(server.options.allowedOrigins).toEqual([
        "https://example.com",
        "http://[::1]",
      ]);
    });

    it("refuses an entry that is not an origin", async () => {
      await expect(
        createServer({ allowedOrigins: ["https://example.com/path"] }),
      ).rejects.toThrow("Invalid options object");
      await expect(
        createServer({ allowedOrigins: ["https://example.com:99999"] }),
      ).rejects.toThrow("Invalid URL");
    });

    it("allows nothing it cannot compare with a Host", async () => {
      const server = await createServer({ allowedOrigins: [] });

      expect(server.isOriginAllowed({ origin: "http://localhost:8080" })).toBe(
        false,
      );
    });

    it("does not trust forwarded headers", async () => {
      const server = await createServer({ allowedOrigins: [] });

      expect(
        server.isOriginAllowed({
          ...host,
          origin: "https://evil.example.com",
          "x-forwarded-host": "evil.example.com",
        }),
      ).toBe(false);
    });
  });

  describe("an extension-like hostname", () => {
    it("is not taken for a browser extension with a list either", async () => {
      const server = await createServer({
        allowedOrigins: ["http://app.example"],
      });

      expect(
        server.isOriginAllowed({
          ...host,
          origin: "http://evil-extension:8000",
        }),
      ).toBe(false);
      expect(
        server.isOriginAllowed({
          ...host,
          origin: "chrome-extension://abcdef",
        }),
      ).toBe(true);
    });
  });

  describe('"all"', () => {
    it("allows every origin and keeps the `Host` check", async () => {
      const server = await createServer({ allowedOrigins: "all" });

      expect(
        server.isOriginAllowed({ ...host, origin: "https://example.com" }),
      ).toBe(true);
      expect(server.isValidHost({ host: "evil.example.com" }, "host")).toBe(
        false,
      );
    });

    it("wins over a list it appears in", async () => {
      const server = await createServer({
        allowedOrigins: ["https://example.com", "all"],
      });

      expect(server.options.allowedOrigins).toBe("all");
    });
  });
});
