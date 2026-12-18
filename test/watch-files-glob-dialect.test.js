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
