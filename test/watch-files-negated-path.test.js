import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { expect } from "expect";
import Server from "../lib/Server.js";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Edits the files until the watcher announces the last of them.
 * @param {string[]} watchPath what to watch
 * @param {string} cwd directory the paths are relative to
 * @param {string[]} files files to edit, the last one has to be announced
 * @returns {Promise<string[]>} names of the announced files
 */
async function announcedFiles(watchPath, cwd, files) {
  const announced = new Set();
  const server = {
    options: { liveReload: true },
    staticWatchers: [],
    getHotMiddleware: () => ({
      publish: ({ file }) => announced.add(path.basename(file)),
    }),
    publishLegacy() {},
  };

  await Server.prototype.watchFiles.call(server, watchPath, { cwd });

  const expected = path.basename(files.at(-1));

  try {
    for (let i = 0; i < 50 && !announced.has(expected); i++) {
      await delay(200);

      for (const file of files) {
        fs.appendFileSync(file, "change");
      }
    }

    // Let the changes made in the last round arrive.
    await delay(300);
  } finally {
    await Promise.all(server.staticWatchers.map((watcher) => watcher.close()));
  }

  return [...announced].toSorted();
}

describe("watchFiles with a negated path that is not a glob", () => {
  let cwd;
  let file;
  let skipped;
  let nested;

  before(() => {
    cwd = fs.mkdtempSync(path.join(dirname, "fixtures", "watch-negated-"));
    file = path.join(cwd, "public", "file.txt");
    skipped = path.join(cwd, "public", "skipped.txt");
    nested = path.join(cwd, "public", "skipped", "nested.txt");

    fs.mkdirSync(path.dirname(nested), { recursive: true });

    for (const item of [file, skipped, nested]) {
      fs.writeFileSync(item, "");
    }
  });

  after(() => {
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  it("should not watch an excluded file", async () => {
    await expect(
      announcedFiles(["public/**/*.txt", "!public/skipped.txt"], cwd, [
        skipped,
        file,
      ]),
    ).resolves.toEqual(["file.txt"]);
  });

  it("should not watch what is inside an excluded directory", async () => {
    await expect(
      announcedFiles(["public", "!public/skipped"], cwd, [nested, file]),
    ).resolves.toEqual(["file.txt"]);
  });
});
