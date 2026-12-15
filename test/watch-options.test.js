import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { expect } from "expect";
import Server from "../lib/Server.js";

const cwd = fileURLToPath(
  new URL("./fixtures/watch-files-config/public/", import.meta.url),
);

describe("watch options", () => {
  it("resolves relative watch ignores against their cwd", async () => {
    const server = new Server({ liveReload: false });
    await server.watchFiles(".", {
      cwd,
      ignored: ["assets", (file) => file === path.join(cwd, "other.html")],
    });

    const [watcher] = server.staticWatchers;
    try {
      const { ignored } = watcher.watcherOptions;
      expect(ignored(path.join(cwd, "assets/example.js"))).toBe(true);
      expect(ignored(path.join(cwd, "other.html"))).toBe(true);
      expect(ignored(path.join(cwd, "assets-sibling.js"))).toBe(false);
    } finally {
      watcher.close();
    }
  });

  it("retains the legacy Chokidar polling environment overrides", async () => {
    const oldPolling = process.env.CHOKIDAR_USEPOLLING;
    const oldInterval = process.env.CHOKIDAR_INTERVAL;
    const server = new Server({ liveReload: false });
    try {
      process.env.CHOKIDAR_USEPOLLING = "TRUE";
      process.env.CHOKIDAR_INTERVAL = "250";
      await server.watchFiles(cwd, { usePolling: false, interval: 400 });
      expect(server.staticWatchers[0].options.poll).toBe(250);

      process.env.CHOKIDAR_USEPOLLING = "0";
      await server.watchFiles(cwd, { usePolling: true });
      expect(server.staticWatchers[1].options.poll).toBe(false);

      delete process.env.CHOKIDAR_USEPOLLING;
      await server.watchFiles(cwd, { usePolling: true, interval: 400 });
      expect(server.staticWatchers[2].options.poll).toBe(250);

      process.env.CHOKIDAR_INTERVAL = "invalid";
      await server.watchFiles(cwd, { usePolling: true, interval: 400 });
      expect(server.staticWatchers[3].options.poll).toBe(400);
    } finally {
      for (const watcher of server.staticWatchers) watcher.close();

      if (oldPolling === undefined) delete process.env.CHOKIDAR_USEPOLLING;
      else process.env.CHOKIDAR_USEPOLLING = oldPolling;

      if (oldInterval === undefined) delete process.env.CHOKIDAR_INTERVAL;
      else process.env.CHOKIDAR_INTERVAL = oldInterval;
    }
  });
});
