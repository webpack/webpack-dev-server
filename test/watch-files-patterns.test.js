import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { expect } from "expect";
import Server from "../lib/Server.js";

const dirname = path.dirname(fileURLToPath(import.meta.url));

describe("watchFiles patterns", () => {
  let temporary;
  let cwd;

  before(() => {
    temporary = fs.mkdtempSync(
      path.join(dirname, "fixtures", "watch-patterns-"),
    );
    cwd = path.join(temporary, "project[1]");
    fs.mkdirSync(path.join(cwd, "public", "[ab]"), { recursive: true });
    fs.writeFileSync(path.join(cwd, "public", "[ab].txt"), "");
    fs.writeFileSync(path.join(cwd, "public", "a.txt"), "");
  });

  after(() => {
    fs.rmSync(temporary, { recursive: true, force: true });
  });

  const getCwd = () => cwd;

  for (const absolute of [false, true]) {
    it(`keeps a positive ${absolute ? "absolute" : "relative"} glob when its spelling is also a file`, async (t) => {
      const cwd = getCwd();
      const published = [];
      const server = new Server({ liveReload: true });
      server.getHotMiddleware = () => ({
        publish: (message) => published.push(message.file),
      });
      server.publishLegacy = () => {};
      t.after(() => {
        for (const watcher of server.staticWatchers) watcher.close();
      });

      const pattern = "public/[ab].txt";
      await server.watchFiles(absolute ? path.join(cwd, pattern) : pattern, {
        cwd,
      });
      const [watcher] = server.staticWatchers;
      const matching = path.join(cwd, "public", "a.txt");
      const literal = path.join(cwd, pattern);
      const unrelated = path.join(cwd, "public", "c.txt");

      for (const file of [matching, literal, unrelated]) {
        watcher.emit("change", file, 0, "test", "change");
      }

      expect(published).toEqual([matching, literal]);
    });
  }

  for (const absolute of [false, true]) {
    for (const ignored of [false, true]) {
      for (const pattern of ["public/[ab].txt", "public/[ab]/*.txt"]) {
        it(`preserves ${absolute ? "absolute" : "relative"} ${ignored ? "ignored" : "negated"} glob ${pattern}`, async (t) => {
          const cwd = getCwd();
          const published = [];
          const server = new Server({ liveReload: true });
          server.getHotMiddleware = () => ({
            publish: (message) => published.push(message.file),
          });
          server.publishLegacy = () => {};
          t.after(() => {
            for (const watcher of server.staticWatchers) watcher.close();
          });

          const root = path.dirname(cwd);
          const exclusion = absolute ? path.join(cwd, pattern) : pattern;
          await server.watchFiles(ignored ? root : [root, `!${exclusion}`], {
            cwd,
            ...(ignored && { ignored: exclusion }),
          });
          const [watcher] = server.staticWatchers;
          const suffix = pattern.endsWith("/*.txt") ? "a/file.txt" : "a.txt";
          const excluded = path.join(cwd, "public", suffix);
          const literalExcluded = path.join(cwd, pattern.replace("*", "file"));
          const legacyExcluded = path.join(root, "project1", "public", suffix);
          const included = path.join(cwd, "public", "other.txt");

          if (ignored) {
            expect(watcher.watcherOptions.ignored(excluded)).toBe(true);
            expect(watcher.watcherOptions.ignored(literalExcluded)).toBe(true);
            expect(watcher.watcherOptions.ignored(legacyExcluded)).toBe(true);
            expect(watcher.watcherOptions.ignored(included)).toBe(false);
          } else {
            watcher.emit("change", excluded, 0, "test", "change");
            watcher.emit("change", literalExcluded, 0, "test", "change");
            watcher.emit("change", legacyExcluded, 0, "test", "change");
            watcher.emit("change", included, 0, "test", "change");
            expect(published).toEqual([included]);
          }
        });
      }
    }
  }
});
