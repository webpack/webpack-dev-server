import path from "node:path";
import { after, before, describe, it, mock } from "node:test";
import { expect } from "expect";

// A file system that answers to names its directories do not list, as FAT
// (8.3 short names), casefolded ext4 and case-insensitive APFS and NTFS do.
const root = path.resolve("/srv/static");
const files = new Map([
  [root, { ino: 1n, entries: [".env", ".git", "index.txt", "main.js"] }],
  [path.join(root, ".env"), { ino: 2n }],
  [path.join(root, ".git"), { ino: 3n, entries: ["config"] }],
  [path.join(root, ".git", "config"), { ino: 4n }],
  [path.join(root, "index.txt"), { ino: 5n }],
  [path.join(root, "main.js"), { ino: 6n }],
]);
// Names the file system resolves, though no directory lists them.
const aliases = new Map([
  // cspell:disable
  [path.join(root, "ENV~1"), path.join(root, ".env")],
  [path.join(root, "GIT~1"), path.join(root, ".git")],
  [path.join(root, "GIT~1", "config"), path.join(root, ".git", "config")],
  [path.join(root, "INDEX~1.TXT"), path.join(root, "index.txt")],
  [path.resolve("/srv/STATIC"), root],
  // cspell:enable
  [path.join(root, "untraceable"), path.join(root, "untraceable")],
]);

/**
 * @param {string} filePath path
 * @returns {string} the path the file system opens for it
 */
function resolve(filePath) {
  return aliases.get(filePath) ?? filePath;
}

// Set to a function of the call (`readdir` or `stat`) and its path that
// returns an error code, to make that call fail with it.
let failWith;

/**
 * @param {"readdir" | "stat"} call call
 * @param {string} filePath its path
 * @param {(error: Error) => void} callback its callback
 * @returns {boolean} whether the call failed
 */
function injectFailure(call, filePath, callback) {
  const code = failWith?.(call, filePath);

  if (code) {
    callback(Object.assign(new Error(code), { code }));
  }

  return Boolean(code);
}

const fakeFs = {
  readdir(directory, callback) {
    if (injectFailure("readdir", directory, callback)) {
      return;
    }

    const file = files.get(resolve(directory));

    if (file && file.entries) {
      callback(null, [...file.entries]);
    } else {
      callback(Object.assign(new Error("ENOTDIR"), { code: "ENOTDIR" }));
    }
  },
  stat(filePath, options, callback) {
    if (injectFailure("stat", filePath, callback)) {
      return;
    }

    const target = resolve(filePath);
    const file =
      files.get(target) ??
      (target === path.join(root, "untraceable") ? { ino: 99n } : undefined);

    if (file) {
      callback(null, {
        ino: file.ino,
        dev: 1n,
        isDirectory: () => Boolean(file.entries),
      });
    } else {
      callback(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));
    }
  },
};

describe("static.deny on a file system with aliases", () => {
  let fsMock;
  let createStaticDeny;
  let staticDeny;

  before(async () => {
    fsMock = mock.module("node:fs", { defaultExport: fakeFs });

    // A copy of its own: the module may already be loaded, with the real
    // file system, by whatever imported the server first.
    ({ createStaticDeny } = await import("../lib/staticDeny.js?simulated-fs"));

    staticDeny = createStaticDeny({
      directory: root,
      patterns: [".env", ".git"],
    });
  });

  after(() => {
    fsMock.restore();
  });

  it("refuses a short name for a denied file or directory", async () => {
    // cspell:disable
    expect(await staticDeny.isRequestDenied("/ENV~1")).toBe(true);
    expect(await staticDeny.isRequestDenied("/GIT~1/config")).toBe(true);
    // cspell:enable
  });

  it("serves a short name for any other file", async () => {
    // cspell:disable-next-line
    expect(await staticDeny.isRequestDenied("/INDEX~1.TXT")).toBe(false);
    expect(await staticDeny.isRequestDenied("/index.txt")).toBe(false);
    expect(await staticDeny.isRequestDenied("/missing.txt")).toBe(false);
  });

  describe("fails, and so refuses, when the file system cannot answer", () => {
    /**
     * @param {"readdir" | "stat"} call the call to fail
     * @param {string} relativePath the path, in the directory, to fail it for
     * @param {() => Promise<unknown>} check the check that has to fail
     */
    async function expectFailure(call, relativePath, check) {
      const failing = path.join(root, relativePath);

      failWith = (name, filePath) =>
        name === call && filePath === failing ? "EMFILE" : undefined;

      try {
        await expect(check()).rejects.toThrow("EMFILE");
      } finally {
        failWith = undefined;
      }
    }

    it("reading the directory", async () => {
      await expectFailure("readdir", "", () =>
        staticDeny.isRequestDenied("/index.txt"),
      );
    });

    it("finding the file a name it does not list opens", async () => {
      // cspell:disable-next-line
      await expectFailure("stat", "ENV~1", () =>
        // cspell:disable-next-line
        staticDeny.isRequestDenied("/ENV~1"),
      );
    });

    it("comparing it with the names it does list", async () => {
      await expectFailure("stat", "main.js", () =>
        // cspell:disable-next-line
        staticDeny.isRequestDenied("/ENV~1"),
      );
    });

    it("checking the path before adding an extension to it", async () => {
      const withExtensions = createStaticDeny({
        directory: root,
        patterns: [".env"],
        staticOptions: { extensions: ["txt"] },
      });

      await expectFailure("stat", "index", () =>
        withExtensions.checkRequest("/index"),
      );
    });

    it("checking the path with an extension added", async () => {
      const withExtensions = createStaticDeny({
        directory: root,
        patterns: [".env"],
        staticOptions: { extensions: ["txt"] },
      });

      await expectFailure("stat", "index.txt", () =>
        withExtensions.checkRequest("/index"),
      );
    });

    it("checking an index", async () => {
      const withIndex = createStaticDeny({
        directory: root,
        patterns: [".env"],
        staticOptions: { index: ["index.txt"] },
      });

      await expectFailure("stat", "index.txt", () =>
        withIndex.checkRequest("/"),
      );
    });
  });

  it("treats a path that is not there as not denied", async () => {
    failWith = () => "ENOENT";

    try {
      expect(await staticDeny.isRequestDenied("/missing")).toBe(false);
    } finally {
      failWith = undefined;
    }
  });

  it("refuses a name it cannot trace back to a listed one", async () => {
    expect(await staticDeny.isRequestDenied("/untraceable")).toBe(true);
  });

  it("finds a file inside the directory under another spelling of it", async () => {
    // cspell:disable
    expect(
      await staticDeny.isFileDenied(path.resolve("/srv/STATIC/.env")),
    ).toBe(true);
    expect(
      await staticDeny.isFileDenied(path.resolve("/srv/STATIC/ENV~1")),
    ).toBe(true);
    expect(
      await staticDeny.isFileDenied(path.resolve("/srv/STATIC/main.js")),
    ).toBe(false);
    // cspell:enable
    expect(await staticDeny.isFileDenied(path.resolve("/srv/other/.env"))).toBe(
      false,
    );
  });
});

describe("static.deny patterns", () => {
  it("match each segment the way the README says", async () => {
    const { createNameMatcher } = await import("../lib/staticDeny.js");
    const matches = createNameMatcher([".env.*", "*.{pem,key}", "server.k?y"]);

    expect(matches(".env.local")).toBe(true);
    expect(matches(".ENV.LOCAL")).toBe(true);
    expect(matches(".env")).toBe(false);
    expect(matches("cert.PEM")).toBe(true);
    expect(matches("server.kay")).toBe(true);
    expect(matches("server.ky")).toBe(false);
    expect(matches("index.html")).toBe(false);
  });

  it("let `?` stand for one character as written, even one that folds to several", async () => {
    const { createNameMatcher } = await import("../lib/staticDeny.js");
    const matches = createNameMatcher(["?.txt", "office"]);

    // U+FB03 LATIN SMALL LIGATURE FFI folds to `ffi`.
    expect(matches("\uFB03.txt")).toBe(true);
    expect(matches("o\uFB03ce")).toBe(true);
    expect(matches("ab.txt")).toBe(false);
    // U+0344 is one character, though it decomposes into two marks.
    expect(matches("\u0344.txt")).toBe(true);
    // As is `e` with a combining accent.
    expect(matches("e\u0301.txt")).toBe(true);
  });

  it("compare literals by character, outside the Basic Multilingual Plane too", async () => {
    const { createNameMatcher } = await import("../lib/staticDeny.js");
    const matches = createNameMatcher(["\u{1F600}.txt", "\u{1F600}*.md"]);

    expect(matches("\u{1F600}.txt")).toBe(true);
    expect(matches("\u{1F600}notes.md")).toBe(true);
    expect(matches("\u{1F601}.txt")).toBe(false);
  });

  it("fold a pattern and a name the same way", async () => {
    const { createNameMatcher } = await import("../lib/staticDeny.js");

    // Composed and decomposed `é`, either way round.
    expect(createNameMatcher(["\u00E9.txt"])("e\u0301.txt")).toBe(true);
    expect(createNameMatcher(["e\u0301.txt"])("\u00E9.txt")).toBe(true);
    expect(createNameMatcher(["e\u0301.txt"])("E\u0301.TXT")).toBe(true);
    // A final capital sigma, which lowercases by its context.
    expect(createNameMatcher(["\u039F\u03A3.txt"])("\u039F\u03A3.txt")).toBe(
      true,
    );
    expect(createNameMatcher(["\u039F\u03A3.txt"])("\u03BF\u03C3.txt")).toBe(
      true,
    );
    expect(createNameMatcher(["\u039F\u03A3.txt"])("\u03BF\u03C2.txt")).toBe(
      true,
    );
    expect(createNameMatcher(["\u03BF\u03C2.txt"])("\u039F\u03A3.TXT")).toBe(
      true,
    );
  });

  it("let `*` take any part of a character, and `?` only a whole one", async () => {
    const { createNameMatcher } = await import("../lib/staticDeny.js");

    // `t` and U+0305 COMBINING OVERLINE are one character.
    expect(createNameMatcher(["secret*"])("secret\u0305.txt")).toBe(true);
    expect(createNameMatcher(["{a,b}*"])("b\u0305")).toBe(true);
    // U+FB03 folds to `ffi`.
    expect(createNameMatcher(["*i"])("\uFB03")).toBe(true);
    expect(createNameMatcher(["f*"])("\uFB03")).toBe(true);
    expect(createNameMatcher(["*f"])("\uFB03")).toBe(false);
    expect(createNameMatcher(["s?i"])("s\uFB03")).toBe(false);
  });

  it("compile brace groups without expanding every combination", async () => {
    const { createNameMatcher } = await import("../lib/staticDeny.js");
    const start = Date.now();
    // 2^25 combinations, were they expanded.
    const matches = createNameMatcher(["{a,b}".repeat(25)]);

    expect(matches(`${"ab".repeat(12)}a`)).toBe(true);
    expect(matches("a".repeat(24))).toBe(false);
    expect(Date.now() - start).toBeLessThan(1000);
  });
});
