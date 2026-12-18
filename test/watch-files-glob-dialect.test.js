import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { expect } from "expect";
import webpack from "webpack";
import Server from "../lib/Server.js";
import createWatchPaths from "../lib/watchPaths.js";

const cwd = path.resolve("/project");
const negatedClass = async (glob) => {
  const { isWatched } = await createWatchPaths(
    "public/[!a].txt",
    { cwd },
    glob,
  );

  return {
    a: isWatched(path.join(cwd, "public/a.txt")),
    b: isWatched(path.join(cwd, "public/b.txt")),
  };
};

describe("watchFiles glob dialect", () => {
  it("reads `[!a]` as a negated class with webpack.util.glob", async () => {
    expect(await negatedClass(webpack.util.glob)).toEqual({
      a: false,
      b: true,
    });
  });

  it("falls back to picomatch without webpack.util.glob", async () => {
    expect(await negatedClass(undefined)).toEqual({ a: true, b: false });
  });

  for (const [name, glob] of [
    ["webpack.util.glob", webpack.util.glob],
    ["picomatch", undefined],
  ]) {
    it(`watches what a single-item class names and its spelling with ${name}`, async () => {
      const watched = await createWatchPaths("public/[a].txt", { cwd }, glob);
      const excluded = await createWatchPaths(
        ["public", "!public/[a].txt"],
        { cwd },
        glob,
      );

      for (const file of ["public/a.txt", "public/[a].txt"]) {
        expect(watched.isWatched(path.join(cwd, file))).toBe(true);
        expect(excluded.isWatched(path.join(cwd, file))).toBe(false);
      }
      expect(watched.roots).toEqual([path.join(cwd, "public")]);
    });
  }

  it("stops at the filesystem root for a `..` file name", async () => {
    const { root } = path.parse(cwd);
    const { roots } = await createWatchPaths(
      path.join(root, "..[a]", "file.txt"),
      { cwd },
      webpack.util.glob,
    );

    expect(roots).toEqual([root]);
  });

  it("keeps a sibling `..` file name inside cwd", async () => {
    const { roots } = await createWatchPaths(
      "..[a].txt",
      { cwd },
      webpack.util.glob,
    );

    expect(roots).toEqual([cwd]);
  });

  for (const [name, glob] of [
    ["webpack.util.glob", webpack.util.glob],
    ["picomatch", undefined],
  ]) {
    it(`watches an existing \`[a]\` folder only as spelled with ${name}`, async (t) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wds-glob-"));
      t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
      fs.mkdirSync(path.join(dir, "[a]"));
      fs.mkdirSync(path.join(dir, "a"));

      const { roots, isWatched } = await createWatchPaths(
        "[a]",
        { cwd: dir },
        glob,
      );

      expect(roots).toEqual([path.join(dir, "[a]")]);
      expect(isWatched(path.join(dir, "[a]", "x.txt"))).toBe(true);
      expect(isWatched(path.join(dir, "a", "x.txt"))).toBe(false);
    });
  }

  for (const [name, glob] of [
    ["webpack.util.glob", webpack.util.glob],
    ["picomatch", undefined],
  ]) {
    it(`still watches \`a.txt\` when a \`[a].txt\` file exists with ${name}`, async (t) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wds-glob-"));
      t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
      fs.writeFileSync(path.join(dir, "[a].txt"), "");
      fs.writeFileSync(path.join(dir, "a.txt"), "");

      const { roots, isWatched } = await createWatchPaths(
        "[a].txt",
        { cwd: dir },
        glob,
      );

      expect(roots).toEqual([dir]);
      expect(isWatched(path.join(dir, "a.txt"))).toBe(true);
    });
  }

  for (const [name, glob] of [
    ["webpack.util.glob", webpack.util.glob],
    ["picomatch", undefined],
  ]) {
    it(`matches a missing \`[a]\` folder's named path, not its contents, with ${name}`, async (t) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wds-glob-"));
      t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

      const { isWatched } = await createWatchPaths("[a]", { cwd: dir }, glob);

      expect(isWatched(path.join(dir, "a"))).toBe(true);
      expect(isWatched(path.join(dir, "a", "x.txt"))).toBe(false);
    });
  }

  for (const [name, glob] of [
    ["webpack.util.glob", webpack.util.glob],
    ["picomatch", undefined],
  ]) {
    it(`reads cwd literally in an absolute single-item class with ${name}`, async (t) => {
      const parent = fs.mkdtempSync(path.join(os.tmpdir(), "wds-glob-"));
      t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
      const dir = path.join(parent, "w[x]");
      fs.mkdirSync(path.join(dir, "public"), { recursive: true });

      const { isWatched } = await createWatchPaths(
        ["public", `!${path.join(dir, "public", "[a].txt")}`],
        { cwd: dir },
        glob,
      );

      expect(isWatched(path.join(dir, "public", "a.txt"))).toBe(false);
      expect(isWatched(path.join(dir, "public", "b.txt"))).toBe(true);
    });
  }

  for (const [name, glob] of [
    ["webpack.util.glob", webpack.util.glob],
    ["picomatch", undefined],
  ]) {
    it(`decodes a single-item class under an existing bracketed folder with ${name}`, async (t) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wds-glob-"));
      t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
      fs.mkdirSync(path.join(dir, "public[1]"));
      const file = path.join(dir, "public[1]", "a.txt");

      const watched = await createWatchPaths(
        "public[1]/[a].txt",
        { cwd: dir },
        glob,
      );
      const excluded = await createWatchPaths(
        ["public[1]", "!public[1]/[a].txt"],
        { cwd: dir },
        glob,
      );

      expect(watched.roots).toEqual([path.join(dir, "public[1]")]);
      expect(watched.isWatched(file)).toBe(true);
      expect(excluded.isWatched(file)).toBe(false);
    });

    it(`keeps a missing folder under an existing bracketed folder literal with ${name}`, async (t) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wds-glob-"));
      t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
      fs.mkdirSync(path.join(dir, "[a]"));
      fs.mkdirSync(path.join(dir, "a"));
      fs.writeFileSync(path.join(dir, "a", "out"), "");

      const { roots, isWatched } = await createWatchPaths(
        "[a]/out",
        { cwd: dir },
        glob,
      );

      expect(roots).toEqual([path.join(dir, "[a]", "out")]);
      expect(isWatched(path.join(dir, "a", "out"))).toBe(false);
    });
  }

  it("takes webpack.util.glob from the server's compiler", async (t) => {
    const compiler = webpack({ mode: "development", entry: {} });
    const server = new Server({ liveReload: false }, compiler);
    t.after(() => {
      for (const watcher of server.staticWatchers) watcher.close();
    });
    const calls = [];
    const { compile } = webpack.util.glob;
    t.mock.method(webpack.util.glob, "compile", (patterns) => {
      calls.push(patterns);
      return compile(patterns);
    });

    await server.watchFiles("public/*.txt", { cwd });

    expect(calls).toHaveLength(1);
  });
});
