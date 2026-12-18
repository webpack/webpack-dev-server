import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { expect } from "expect";

const dirname = path.dirname(fileURLToPath(import.meta.url));

// Runs in a child process whose `webpack` import fails, as when the optional
// peer dependency is not installed.
const child = `
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "webpack") {
      const error = new Error("Cannot find package 'webpack'");
      error.code = "ERR_MODULE_NOT_FOUND";
      throw error;
    }
    return next(specifier, context);
  },
});

const [url, cwd] = process.argv.slice(1);
const { default: createWatchPaths } = await import(url);
const watched = async (pattern, file) => {
  const { isWatched } = await createWatchPaths(pattern, { cwd });
  return isWatched(file);
};
const result = {
  literal: await watched("public", "public/a.txt"),
  globCharacters: await watched("app[1]", "app[1]/a.txt"),
  glob: await watched("public/*.txt", "public/a.txt"),
  globMiss: await watched("public/*.js", "public/a.txt"),
};

process.stdout.write(JSON.stringify(result));
`;

describe("watchFiles without webpack", () => {
  let cwd;

  before(() => {
    cwd = fs.mkdtempSync(path.join(dirname, "fixtures", "watch-no-webpack-"));
    fs.mkdirSync(path.join(cwd, "public"));
    fs.mkdirSync(path.join(cwd, "app[1]"));
    fs.writeFileSync(path.join(cwd, "public", "a.txt"), "");
    fs.writeFileSync(path.join(cwd, "app[1]", "a.txt"), "");
  });

  after(() => {
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  it("watches literal paths and matches globs with picomatch", async () => {
    const url = pathToFileURL(
      path.join(dirname, "..", "lib", "watchPaths.js"),
    ).href;
    const { stdout } = await promisify(execFile)(process.execPath, [
      "--input-type=module",
      "--eval",
      child,
      url,
      cwd,
    ]);
    const result = JSON.parse(stdout);

    expect(result.literal).toBe(true);
    expect(result.globCharacters).toBe(true);
    expect(result.glob).toBe(true);
    expect(result.globMiss).toBe(false);
  });
});
