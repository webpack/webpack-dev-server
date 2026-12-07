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
import path from "node:path";
import fs from "graceful-fs";

/** @import { BigIntStats } from "node:fs" */
/** @typedef {(name: string) => boolean} NameMatcher */

const STAR = 0;
const ANY = 1;

/** @typedef {(typeof STAR | typeof ANY | string)[]} Tokens */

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
  return name.normalize("NFKC").replaceAll(IGNORABLE, "").toLowerCase();
}

/**
 * `{a,b}` expanded into each alternative. Braces do not nest; a `{` with no
 * `}` after it is an ordinary character.
 * @param {string} pattern pattern
 * @returns {string[]} the pattern once for each alternative
 */
function expandBraces(pattern) {
  const open = pattern.indexOf("{");
  const close = open === -1 ? -1 : pattern.indexOf("}", open);

  if (close === -1) {
    return [pattern];
  }

  const prefix = pattern.slice(0, open);
  const rest = expandBraces(pattern.slice(close + 1));

  return pattern
    .slice(open + 1, close)
    .split(",")
    .flatMap((alternative) =>
      rest.map((suffix) => `${prefix}${alternative}${suffix}`),
    );
}

/**
 * @param {string} pattern one alternative, folded
 * @returns {Tokens} its tokens, by code point, with runs of `*` merged
 */
function tokenize(pattern) {
  /** @type {Tokens} */
  const tokens = [];

  for (const char of pattern) {
    if (char === "*") {
      if (tokens.at(-1) !== STAR) {
        tokens.push(STAR);
      }
    } else {
      tokens.push(char === "?" ? ANY : char);
    }
  }

  return tokens;
}

/**
 * Wildcard matching without backtracking into earlier stars: the work grows
 * with the length of the name times the length of the pattern, whatever the
 * pattern, so a long request cannot stall the server.
 * @param {Tokens} tokens tokens
 * @param {string[]} chars the name, by code point
 * @returns {boolean} whether the whole name matches
 */
function matchTokens(tokens, chars) {
  let token = 0;
  let char = 0;
  let starToken = -1;
  let starChar = 0;

  while (char < chars.length) {
    const current = tokens[token];

    if (
      token < tokens.length &&
      current !== STAR &&
      (current === ANY || current === chars[char])
    ) {
      token++;
      char++;
    } else if (token < tokens.length && current === STAR) {
      starToken = token++;
      starChar = char;
    } else if (starToken !== -1) {
      token = starToken + 1;
      char = ++starChar;
    } else {
      return false;
    }
  }

  while (tokens[token] === STAR) {
    token++;
  }

  return token === tokens.length;
}

/**
 * One path segment against the patterns: `*` and `?` within the segment
 * (`?` is one character, astral ones included), `{a,b}` for alternatives,
 * case-insensitively.
 * @param {string[]} patterns patterns
 * @returns {NameMatcher} whether a segment matches one of them
 */
export function createNameMatcher(patterns) {
  const compiled = patterns.flatMap((pattern) =>
    expandBraces(fold(pattern)).map(tokenize),
  );

  return (name) => {
    const chars = [...fold(name)];

    return compiled.some((tokens) => matchTokens(tokens, chars));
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
 * @param {string} filePath path
 * @returns {Promise<BigIntStats | undefined>} its stats, if it exists
 */
function stat(filePath) {
  return new Promise((resolve) => {
    fs.stat(filePath, { bigint: true }, (error, stats) => {
      resolve(error ? undefined : stats);
    });
  });
}

/**
 * @param {string} directory directory
 * @returns {Promise<string[] | undefined>} its entries, if it can be read
 */
function readdir(directory) {
  return new Promise((resolve) => {
    fs.readdir(directory, (error, entries) => {
      resolve(error ? undefined : entries);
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
 */

/**
 * @typedef {object} StaticDeny
 * @property {NameMatcher} isNameDenied whether one file name must not be served or listed
 * @property {(pathname: string) => Promise<boolean>} isRequestDenied whether `serve-static` would answer this request path (relative to where the directory is mounted, still encoded) with a denied file
 * @property {(filename: string) => Promise<boolean>} isFileDenied whether an absolute path is inside the directory, under a denied name
 */

/**
 * @param {StaticDenyOptions} options options
 * @returns {StaticDeny} the checks for one static directory
 */
export function createStaticDeny({ directory, patterns, staticOptions = {} }) {
  const root = path.resolve(directory);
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
  const extensionNames = Array.isArray(extensions)
    ? extensions.map((extension) => String(extension).replace(/^\./, ""))
    : [];

  /**
   * @param {string} relativePath a path relative to the directory
   * @returns {Promise<boolean>} whether it opens a denied name
   */
  const isRelativeDenied = async (relativePath) => {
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

  return {
    isNameDenied: (name) => isSegmentDenied(name, matches),

    async isRequestDenied(pathname) {
      let decoded;

      try {
        decoded = decodeURIComponent(pathname);
      } catch {
        // Not a path any file has; `serve-static` would refuse it as well.
        return true;
      }

      // The names `send` may answer with: the path, a directory's index for
      // a path ending in `/`, and the path with each of `extensions` added
      // when it has none of its own. `send` adds them to the normalized
      // path, so `/internal/.` is `internal.html` as well.
      const candidates = [decoded];
      const normalized = path.posix.normalize(
        `/${decoded.replaceAll("\\", "/")}`,
      );

      if (decoded.endsWith("/")) {
        for (const name of indexNames) {
          candidates.push(path.posix.join(normalized, name));
        }
      } else if (!path.posix.extname(normalized)) {
        for (const extension of extensionNames) {
          candidates.push(`${normalized}.${extension}`);
        }
      }

      for (const candidate of candidates) {
        if (await isRelativeDenied(candidate)) {
          return true;
        }
      }

      return false;
    },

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

      return isRelativeDenied(relative);
    },
  };
}
