import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { expect } from "expect";
import Server from "../lib/Server.js";

const dirname = path.dirname(fileURLToPath(import.meta.url));
// Folder names whose characters mean something in a glob.
const folders = ["New folder (2)", "app[1]"];

/**
 * Edits the files until the watcher announces the last of them.
 * @param {string | string[]} watchPath what to watch
 * @param {import("../lib/Server.js").WatchOptions} watchOptions watch options
 * @param {string[]} files files to edit, the last one has to be announced
 * @returns {Promise<string[]>} names of the announced files
 */
async function announcedFiles(watchPath, watchOptions, files) {
  const announced = new Set();
  const server = {
    options: { liveReload: true },
    staticWatchers: [],
    getHotMiddleware: () => ({
      publish: ({ file }) => announced.add(path.basename(file)),
    }),
    publishLegacy() {},
  };

  await Server.prototype.watchFiles.call(server, watchPath, watchOptions);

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

/**
 * @param {string} folder folder name
 * @param {() => string} getRoot returns the directory to create it in
 */
function describeFolder(folder, getRoot) {
  describe(folder, () => {
    let cwd;
    let file;
    let skipped;

    before(() => {
      cwd = path.join(getRoot(), folder);
      file = path.join(cwd, "public", "file.txt");
      skipped = path.join(cwd, "public", "skipped.txt");

      fs.mkdirSync(path.join(cwd, "public"), { recursive: true });
      fs.writeFileSync(file, "");
      fs.writeFileSync(skipped, "");
    });

    it("should watch a directory", async () => {
      await expect(
        announcedFiles(path.join(cwd, "public"), {}, [file]),
      ).resolves.toEqual(["file.txt"]);
    });

    it("should watch a file", async () => {
      await expect(announcedFiles(file, {}, [file])).resolves.toEqual([
        "file.txt",
      ]);
    });

    it("should watch a glob relative to `cwd`", async () => {
      await expect(
        announcedFiles("public/**/*.txt", { cwd }, [file]),
      ).resolves.toEqual(["file.txt"]);
    });

    it("should watch an absolute glob", async () => {
      const glob = `${cwd.replaceAll("\\", "/")}/public/**/*.txt`;

      await expect(announcedFiles(glob, {}, [file])).resolves.toEqual([
        "file.txt",
      ]);
    });

    it("should not watch what a negated glob excludes", async () => {
      await expect(
        announcedFiles(["public/**/*.txt", "!public/skip*"], { cwd }, [
          skipped,
          file,
        ]),
      ).resolves.toEqual(["file.txt"]);
    });

    it("should not watch an ignored file", async () => {
      await expect(
        announcedFiles(path.join(cwd, "public"), { ignored: skipped }, [
          skipped,
          file,
        ]),
      ).resolves.toEqual(["file.txt"]);
    });

    it("should not watch what an ignored glob matches", async () => {
      await expect(
        announcedFiles(
          path.join(cwd, "public"),
          { cwd, ignored: "public/skip*" },
          [skipped, file],
        ),
      ).resolves.toEqual(["file.txt"]);
    });
  });
}

describe("watchFiles in a folder with glob characters in its name", () => {
  let temporary;

  before(() => {
    temporary = fs.mkdtempSync(
      path.join(dirname, "fixtures", "watch-special-"),
    );
  });

  after(() => {
    fs.rmSync(temporary, { recursive: true, force: true });
  });

  const getRoot = () => temporary;

  for (const folder of folders) {
    describeFolder(folder, getRoot);
  }
});
