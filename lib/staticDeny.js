/*
 * `static.deny`: the names a `static` directory must never serve.
 *
 * The request path is only a request for a file. `serve-static` may answer it
 * with another name (an extension it adds, a directory's index), and the file
 * system may resolve it to a file listed under another spelling (another
 * case, an 8.3 short name, a Unicode variant, trailing dots). So the check
 * runs on every name the request can be served under, and when the directory
 * does not list a name as asked, on the names the same file is listed under.
 */
import fs from "node:fs";
import path from "node:path";

/** @import { BigIntStats } from "node:fs" */
/** @typedef {(name: string) => boolean} NameMatcher */

/**
 * A state of a pattern's automaton. `char` consumes that character of a
 * name, `any` one character, `star` any number of them; `split` goes on to
 * each of `outs` without consuming anything, and `match` ends the pattern.
 * @typedef {{ type: "char", char: string, next: State } | { type: "any", next: State } | { type: "star", next: State } | { type: "split", outs: State[] } | { type: "match" }} State
 */

/** @typedef {{ type: "char", char: string } | { type: "any" } | { type: "star" }} Item */

// Characters file systems leave out when they compare names (ext4's
// casefolding, APFS, HFS+), so `.e<U+200C>nv` can open `.env`.
const IGNORABLE = /\p{Default_Ignorable_Code_Point}/gu;

/**
 * The form two names are compared in: compatibility-normalized, without the
 * code points file systems ignore, and lowercase, so `.ENV`, a fullwidth or
 * Kelvin-sign spelling all compare equal to `.env`.
 * @param {string} name name
 * @returns {string} the folded name
 */
function fold(name) {
  return (
    name
      .normalize("NFKC")
      .replaceAll(IGNORABLE, "")
      .toLowerCase()
      // The final form of sigma is the same letter: `ος` is `ΟΣ` too.
      .replaceAll("\u03C2", "\u03C3")
  );
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * A name as the automaton reads it: one entry per character as a reader sees
 * it (a grapheme cluster, so `e` and a combining accent are the one `é` a
 * pattern would spell), each folded on its own. Folding can turn one
 * character into several (`ﬃ` into `ffi`, or `\u0344` into two marks); it
 * is still one character to `?`, and its folded characters still meet a
 * pattern's literal ones. Patterns are folded the same way, so case
 * mappings that depend on context (a final `Σ`) come out alike on both
 * sides.
 * @param {string} name name
 * @returns {string[]} the name, by character, folded
 */
function toUnits(name) {
  /** @type {string[]} */
  const units = [];

  for (const { segment } of graphemes.segment(name)) {
    const folded = fold(segment);

    if (folded) {
      units.push(folded);
    }
  }

  return units;
}

/**
 * @param {string} text part of a pattern, folded, without braces
 * @returns {Item[]} its items, with runs of `*` merged
 */
function toItems(text) {
  /** @type {Item[]} */
  const items = [];

  for (const char of text) {
    if (char === "*") {
      if (items.at(-1)?.type !== "star") {
        items.push({ type: "star" });
      }
    } else if (char === "?") {
      items.push({ type: "any" });
    } else {
      items.push({ type: "char", char });
    }
  }

  return items;
}

/**
 * @param {Item[]} items items
 * @param {State} next the state after them
 * @returns {State} the state they start at
 */
function chain(items, next) {
  let state = next;

  for (let index = items.length - 1; index >= 0; index--) {
    const item = items[index];

    state =
      item.type === "char"
        ? { type: "char", char: item.char, next: state }
        : { type: item.type, next: state };
  }

  return state;
}

/**
 * One pattern as an automaton. Each `{a,b}` group becomes a `split` into its
 * alternatives, which join again after it, so the automaton grows with the
 * length of the pattern however many groups follow one another. Braces do
 * not nest; a `{` with no `}` after it is an ordinary character.
 * @param {string} pattern pattern
 * @returns {State} its start state
 */
function compile(pattern) {
  const folded = toUnits(pattern).join("");
  /** @type {(Item[] | string[])[]} */
  const parts = [];
  let rest = folded;

  for (;;) {
    const open = rest.indexOf("{");
    const close = open === -1 ? -1 : rest.indexOf("}", open);

    if (close === -1) {
      parts.push(toItems(rest));
      break;
    }

    parts.push(
      toItems(rest.slice(0, open)),
      rest.slice(open + 1, close).split(","),
    );
    rest = rest.slice(close + 1);
  }

  /** @type {State} */
  let state = { type: "match" };

  for (let index = parts.length - 1; index >= 0; index--) {
    const part = parts[index];

    // Even indexes are items, odd ones a group's alternatives.
    if (index % 2 === 0) {
      state = chain(/** @type {Item[]} */ (part), state);
    } else {
      /** @type {State} */
      const after = state;
      /** @type {State[]} */
      const outs = /** @type {string[]} */ (part).map(
        /**
         * @param {string} alternative alternative
         * @returns {State} its start state
         */
        (alternative) => chain(toItems(alternative), after),
      );

      state = { type: "split", outs };
    }
  }

  return state;
}

/**
 * @param {Iterable<State>} states states
 * @returns {Set<State>} them, and every state they reach without consuming
 */
function closure(states) {
  /** @type {Set<State>} */
  const result = new Set();
  const pending = [...states];

  while (pending.length > 0) {
    const state = /** @type {State} */ (pending.pop());

    if (result.has(state)) {
      continue;
    }

    result.add(state);

    if (state.type === "split") {
      pending.push(...state.outs);
    } else if (state.type === "star") {
      pending.push(state.next);
    }
  }

  return result;
}

/**
 * Run the automaton over a name: one set of states per character, so the
 * work grows with the length of the name times that of the pattern, whatever
 * the pattern, and a long request cannot stall the server.
 * @param {State} start start state
 * @param {string[]} units the name, by code point, folded
 * @returns {boolean} whether the whole name matches
 */
function run(start, units) {
  let states = closure([start]);

  for (const unit of units) {
    /** @type {State[]} */
    const next = [];
    // By code point: an astral character is one literal in the pattern,
    // and must be one here too, not two surrogate halves. A character that
    // folds to several (`ﬃ`, or `t` with a combining mark) is met by as many
    // literals in a row, or by a `*` for any part of it; `?` only ever takes
    // a whole one.
    const chars = [...unit];
    /** @type {Set<State>} */
    let current = new Set();

    for (const state of states) {
      if (state.type === "any") {
        next.push(state.next);
      } else {
        current.add(state);
      }
    }

    for (let index = 0; index < chars.length && current.size > 0; index++) {
      /** @type {State[]} */
      const advanced = [];

      for (const candidate of current) {
        if (candidate.type === "char" && candidate.char === chars[index]) {
          advanced.push(candidate.next);
        } else if (candidate.type === "star") {
          advanced.push(candidate);
        }
      }

      if (index === chars.length - 1) {
        next.push(...advanced);
      }

      current = closure(advanced);
    }

    if (next.length === 0) {
      return false;
    }

    states = closure(next);
  }

  for (const state of states) {
    if (state.type === "match") {
      return true;
    }
  }

  return false;
}

/**
 * One path segment against the patterns: `*` and `?` within the segment
 * (`?` is one character as written, astral ones included), `{a,b}` for
 * alternatives, case-insensitively.
 * @param {string[]} patterns patterns
 * @returns {NameMatcher} whether a segment matches one of them
 */
export function createNameMatcher(patterns) {
  const compiled = patterns.map(compile);

  return (name) => {
    const units = toUnits(name);

    return compiled.some((start) => run(start, units));
  };
}

/**
 * @param {string} name a path segment as requested
 * @param {NameMatcher} matches matcher
 * @returns {boolean} whether the segment must not be served
 */
function isSegmentDenied(name, matches) {
  if (!name) {
    return false;
  }

  // An alternate data stream (`.env::$DATA`) is the file itself.
  if (process.platform === "win32" && name.includes(":")) {
    return true;
  }

  // Windows and FAT drop trailing dots and spaces from a name (`.env.`).
  return matches(name) || matches(name.replace(/[. ]+$/, ""));
}

/**
 * Errors that mean a path is not there to be served. Any other error (out
 * of file descriptors, no permission, ...) says nothing about the file, so
 * it fails the check, and a failed check refuses the request.
 */
const NOT_THERE = new Set(["ENOENT", "ENOTDIR", "ENAMETOOLONG"]);

/**
 * @param {NodeJS.ErrnoException | null} error error of a file system call
 * @param {T} result its result
 * @param {(value: T | undefined) => void} resolve resolve
 * @param {(reason: Error) => void} reject reject
 * @template T
 */
function settle(error, result, resolve, reject) {
  if (!error) {
    resolve(result);
  } else if (NOT_THERE.has(/** @type {string} */ (error.code))) {
    resolve(undefined);
  } else {
    reject(error);
  }
}

/**
 * @param {string} filePath path
 * @returns {Promise<BigIntStats | undefined>} its stats, if it exists
 */
function stat(filePath) {
  return new Promise((resolve, reject) => {
    fs.stat(filePath, { bigint: true }, (error, stats) => {
      settle(error, stats, resolve, reject);
    });
  });
}

/**
 * @param {string} directory directory
 * @returns {Promise<string[] | undefined>} its entries, if it is a directory
 */
function readdir(directory) {
  return new Promise((resolve, reject) => {
    fs.readdir(directory, (error, entries) => {
      settle(error, entries, resolve, reject);
    });
  });
}

/**
 * @param {BigIntStats} a stats
 * @param {BigIntStats} b stats
 * @returns {boolean} whether both are the same file
 */
function isSameFile(a, b) {
  return a.ino === b.ino && a.dev === b.dev;
}

/**
 * Walk a path the way the file system resolves it. Where a directory does not
 * list a segment as it was spelled, the file it opens is traced back to the
 * entries that are that same file, and their names are judged instead.
 * @param {string} root directory the path is relative to
 * @param {string[]} segments the path, normalized, by segment
 * @param {NameMatcher} matches matcher
 * @returns {Promise<boolean>} whether the path opens a denied name
 */
async function isAliasDenied(root, segments, matches) {
  let directory = root;

  for (const segment of segments) {
    const entries = await readdir(directory);

    // Not a directory, or not there: nothing further down is served.
    if (!entries) {
      return false;
    }

    let name = segment;

    if (!entries.includes(segment)) {
      const target = await stat(path.join(directory, segment));

      if (!target) {
        return false;
      }

      /** @type {string[]} */
      const aliases = [];

      for (const entry of entries) {
        const entryStats = await stat(path.join(directory, entry));

        if (entryStats && isSameFile(entryStats, target)) {
          aliases.push(entry);
        }
      }

      // A file that answers to a name no entry of its directory has, and that
      // cannot be traced back to one, is not served on trust.
      if (aliases.length === 0) {
        return true;
      }

      if (aliases.some((alias) => isSegmentDenied(alias, matches))) {
        return true;
      }

      [name] = aliases;
    }

    directory = path.join(directory, name);
  }

  return false;
}

/**
 * @typedef {object} StaticDenyOptions
 * @property {string} directory the static directory
 * @property {string[]} patterns its `deny` patterns
 * @property {{ index?: boolean | string | string[], extensions?: boolean | string[] }=} staticOptions its `staticOptions`, for the names `serve-static` adds to a request
 * @property {boolean=} followSymlinks whether a symbolic link (or a Windows junction) may lead out of the directory; `true` when left out
 */

/**
 * @typedef {object} RequestCheck
 * @property {boolean} denied whether the request is for a denied file, or for one a link leads to out of the directory when `followSymlinks` is `false`
 * @property {string=} served the path (decoded, from the directory, with a leading `/`) of the index or extension file that was checked in place of the request path: serve exactly that one, as later candidates were not checked
 * @property {string=} index the name of that index, when it is one
 * @property {string=} extension the extension of that file, when it is one
 * @property {string[]=} tried the index or extension files looked for, in order, up to the one approved, as the absolute paths `send` opens
 */

/**
 * @typedef {object} StaticDeny
 * @property {NameMatcher} isNameDenied whether one file name must not be served or listed
 * @property {(pathname: string) => Promise<boolean>} isRequestDenied whether `serve-static` would answer this request path (relative to where the directory is mounted, still encoded) with a denied file
 * @property {(pathname: string) => Promise<RequestCheck>} checkRequest the same check, and the file it approved in place of the path, when `serve-static` would add an index or an extension to it
 * @property {(filename: string) => Promise<boolean>} isFileDenied whether an absolute path is inside the directory, under a denied name
 */

/**
 * @param {StaticDenyOptions} options options
 * @returns {StaticDeny} the checks for one static directory
 */
export function createStaticDeny({
  directory,
  patterns,
  staticOptions = {},
  followSymlinks = true,
}) {
  const root = path.resolve(directory);
  /**
   * Whether a path in the directory is, once its links are resolved,
   * somewhere outside it. For a path that does not exist, the nearest part
   * of it that does is judged, and a link that points nowhere is judged by
   * where it points: a link out of the directory is refused whether or not
   * anything is there yet, so whether a file exists out there cannot be told
   * from the answer.
   * @param {string} filename an absolute path, as it will be opened: a `..`
   * in it is left to the file system, which reads it through the links before
   * it, as the read itself will
   * @returns {Promise<boolean>} whether it leads out
   */
  const leadsOutFrom = async (filename) => {
    // Resolved every time: the directory may not exist yet, or may itself be
    // a link that is pointed elsewhere while the server runs.
    let rootPath;

    try {
      rootPath = await fs.promises.realpath(root);
    } catch {
      // No directory, nothing served from it.
      return false;
    }

    let current = filename;

    // As many links as one path may go through before it is taken for a loop.
    for (let links = 0; links <= 40;) {
      let real;

      try {
        real = await fs.promises.realpath(current);
      } catch {
        // A trailing separator would have `lstat` follow a link to where it
        // points, which is not there, and the link itself be passed over.
        const trimmed = current.replace(/[\\/]+$/, "");

        if (trimmed.length > path.parse(current).root.length) {
          current = trimmed;
        }

        let stats;

        try {
          stats = await fs.promises.lstat(current);
        } catch {
          // Nothing here: judge the nearest part that is there.
          const parent = path.dirname(current);

          if (parent === current) {
            return false;
          }

          current = parent;
          continue;
        }

        if (!stats.isSymbolicLink()) {
          return false;
        }

        // A link that points nowhere, or into a loop: judged by where it
        // points, spelled as it is. Its `..` is left to the file system,
        // which reads it through the links before it, as opening it would.
        const target = await fs.promises.readlink(current);

        current = path.isAbsolute(target)
          ? target
          : `${path.dirname(current)}${path.sep}${target}`;
        links += 1;
        continue;
      }

      const relative = path.relative(rootPath, real);

      return (
        relative === ".." ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
      );
    }

    return true;
  };

  /**
   * @param {string} relativePath a path relative to the directory
   * @returns {Promise<boolean>} whether it leads out
   */
  const leadsOut = (relativePath) =>
    leadsOutFrom(path.join(root, relativePath));
  const matches = createNameMatcher(patterns);
  const { index, extensions } = staticOptions;
  /** @type {string[]} */
  const indexNames =
    index === false
      ? []
      : typeof index === "string"
        ? [index]
        : Array.isArray(index)
          ? index
          : ["index.html"];
  /** @type {string[]} */
  const extensionNames = (
    typeof extensions === "string"
      ? [extensions]
      : Array.isArray(extensions)
        ? extensions
        : []
  ).map((extension) => String(extension).replace(/^\./, ""));

  /**
   * @param {string} relativePath a path relative to the directory
   * @returns {Promise<boolean>} whether it opens a denied name
   */
  const isRelativeDenied = async (relativePath) => {
    // Only a check of links, with no names to keep out.
    if (patterns.length === 0) {
      return false;
    }

    // Every segment as written, `..` and all: a denied name anywhere in it is
    // reason enough, and nothing past it needs resolving.
    if (
      relativePath
        .split(/[\\/]/)
        .some((segment) => isSegmentDenied(segment, matches))
    ) {
      return true;
    }

    const normalized = path.normalize(`.${path.sep}${relativePath}`);

    // Out of the directory: `serve-static` refuses it.
    if (normalized === ".." || normalized.startsWith(`..${path.sep}`)) {
      return false;
    }

    return isAliasDenied(
      root,
      normalized
        .split(path.sep)
        .filter((segment) => segment && segment !== "."),
      matches,
    );
  };

  /**
   * @param {string} pathname request path, still encoded
   * @returns {Promise<RequestCheck>} the result
   */
  const checkNames = async (pathname) => {
    let decoded;

    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      // Not a path any file has; `serve-static` would refuse it as well.
      return { denied: true };
    }

    // The path as requested is judged whatever it resolves to.
    if (await isRelativeDenied(decoded)) {
      return { denied: true };
    }

    // Then the name `send` would answer with in its place, if it adds one:
    // for a path ending in `/`, the first of `index` that is a file; for
    // a path with no extension that does not exist, the first of the path
    // with each of `extensions` added that is a file. `send` works on the
    // normalized path, so `/internal/.` can be `internal.html` too.
    // A backslash is a separator only where the platform says so; on
    // POSIX it is part of a name.
    const normalized = path.posix.normalize(
      `/${path.sep === "\\" ? decoded.replaceAll("\\", "/") : decoded}`,
    );
    /** @type {{ path: string, index?: string, extension?: string }[]} */
    let candidates = [];

    if (decoded.endsWith("/")) {
      candidates = indexNames.map((name) => ({
        path: path.posix.join(normalized, name),
        index: name,
      }));
    } else if (
      !path.posix.extname(normalized) &&
      extensionNames.length > 0 &&
      !(await stat(path.join(root, normalized)))
    ) {
      candidates = extensionNames.map((extension) => ({
        path: `${normalized}.${extension}`,
        extension,
      }));
    }

    /** @type {string[]} */
    const tried = [];

    for (const candidate of candidates) {
      const candidateStats = await stat(path.join(root, candidate.path));

      // As `send` spells it, which joins an index to the path and appends an
      // extension to it, `..` and all.
      tried.push(
        candidate.index === undefined
          ? `${path.join(root, normalized)}.${candidate.extension}`
          : path.join(root, normalized, candidate.index),
      );

      if (candidateStats && !candidateStats.isDirectory()) {
        return {
          denied: await isRelativeDenied(candidate.path),
          served: candidate.path,
          index: candidate.index,
          extension: candidate.extension,
          tried,
        };
      }
    }

    return { denied: false, tried };
  };

  /**
   * @param {string} pathname request path, still encoded
   * @returns {Promise<RequestCheck>} the result
   */
  const checkRequest = async (pathname) => {
    const result = await checkNames(pathname);

    if (result.denied || followSymlinks) {
      const { tried, ...check } = result;

      return check;
    }

    // The path asked for, and the index or extension files `send` looks for
    // in its place up to the one it answers with, judged by where they
    // really are. One looked for before it counts too: a link out that
    // points nowhere yet is passed over, and would not be once it did.
    const decoded = decodeURIComponent(pathname);
    const requested = path.posix.normalize(
      `/${path.sep === "\\" ? decoded.replaceAll("\\", "/") : decoded}`,
    );
    const { tried = [], ...check } = result;

    const normalized = path.normalize(`.${requested}`);

    // The path asked for, unless it is out of the directory by its spelling,
    // which `serve-static` refuses.
    if (
      normalized !== ".." &&
      !normalized.startsWith(`..${path.sep}`) &&
      (await leadsOut(normalized))
    ) {
      return { ...check, denied: true };
    }

    // The names it adds, which `send` does not hold to the directory: an
    // `index` or `extensions` entry with `..` in it is opened as written.
    for (const filename of tried) {
      if (await leadsOutFrom(filename)) {
        return { ...check, denied: true };
      }
    }

    return check;
  };

  return {
    isNameDenied: (name) => isSegmentDenied(name, matches),

    checkRequest,

    isRequestDenied: async (pathname) => (await checkRequest(pathname)).denied,

    async isFileDenied(filename) {
      const absolute = path.resolve(filename);
      let relative = path.relative(root, absolute);

      if (
        relative === ".." ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
      ) {
        // Not inside by its spelling, but it may still be, under another one
        // (`STATIC` for `static`, on a case-insensitive disk): compare the
        // directories themselves, up from the file.
        const rootStats = await stat(root);

        if (!rootStats) {
          return false;
        }

        /** @type {string[]} */
        const tail = [];
        let current = absolute;

        relative = "";

        for (;;) {
          const parent = path.dirname(current);

          if (parent === current) {
            return false;
          }

          tail.unshift(path.basename(current));

          const parentStats = await stat(parent);

          if (parentStats && isSameFile(parentStats, rootStats)) {
            relative = tail.join(path.sep);
            break;
          }

          current = parent;
        }
      }

      if (await isRelativeDenied(relative)) {
        return true;
      }

      // A file the build output shares with the directory, served through a
      // link from outside it.
      return !followSymlinks && leadsOut(path.normalize(relative));
    },
  };
}
