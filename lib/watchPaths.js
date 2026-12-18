import fs from "node:fs/promises";
import path from "node:path";
import picomatch from "picomatch";

/** @typedef {(filePath: string) => boolean} PathMatcher */

/**
 * @typedef {object} GlobDialect
 * @property {(pattern: string) => { base: string, glob: string }} scan split a pattern into its literal base and glob, which is empty for a literal path
 * @property {(value: string) => string} escape escape a literal path for use in a glob
 * @property {(patterns: string[]) => PathMatcher} compile compile globs into one matcher
 */

// Characters that can start glob syntax; a pattern without them is a literal path.
const GLOB_SYNTAX = /[*?[{]|[!+@]\(/;

// TODO in the next major release: require a webpack with `webpack.util.glob` and drop picomatch
/** @type {GlobDialect} */
const picomatchGlob = {
  scan: (pattern) => {
    const { base, glob, isGlob } = picomatch.scan(pattern);

    return { base, glob: isGlob ? glob : "" };
  },
  escape: (value) => value.replaceAll(/[!()*+?@[\]{|}]/g, String.raw`\$&`),
  compile: (patterns) => picomatch(patterns),
};

/** @type {Promise<GlobDialect> | undefined} */
let globDialect;

/**
 * Lazily load the glob dialect of the optional `webpack` peer dependency.
 * @returns {Promise<GlobDialect>} `webpack.util.glob`, or picomatch when webpack is missing or has no `webpack.util.glob`
 */
function loadGlob() {
  globDialect ??= import("webpack")
    .then((m) => m.default.util.glob || picomatchGlob)
    .catch(() => picomatchGlob);

  return globDialect;
}

/**
 * Resolve watcher roots and compile path filters once, before watching starts.
 * @param {string | string[]} watchPath watched paths
 * @param {import("./Server.js").WatchOptions} options watch options
 * @returns {Promise<{ roots: string[], isWatched: PathMatcher, ignored: (string | RegExp | PathMatcher)[] }>} compiled paths
 */
export default async function createWatchPaths(watchPath, options) {
  const cwd = path.resolve(options.cwd || process.cwd());
  const toPosix = (/** @type {string} */ value) => value.replaceAll("\\", "/");
  const toAbsolute = (/** @type {string} */ value) =>
    path.resolve(cwd, toPosix(value));
  const withSlash = (/** @type {string} */ value) =>
    value.endsWith("/") ? value : `${value}/`;
  const literalMatcher = (/** @type {string} */ literal) => {
    const prefix = withSlash(literal);

    return (/** @type {string} */ filePath) =>
      filePath === literal || filePath.startsWith(prefix);
  };

  /**
   * Existing paths can contain glob characters. Only the remaining suffix is
   * interpreted as a pattern when finding a watch root.
   * @param {string} pattern path or glob
   * @param {boolean} exclusion preserve the configured glob's matches as well
   * @returns {Promise<{ root: string, matches: (filePath: string) => boolean }>} compiled pattern
   */
  const compile = async (pattern, exclusion) => {
    const absolute = toAbsolute(pattern);
    if (!GLOB_SYNTAX.test(pattern)) {
      return { root: absolute, matches: literalMatcher(toPosix(absolute)) };
    }

    const glob = await loadGlob();

    if (!glob.scan(toPosix(pattern)).glob) {
      return { root: absolute, matches: literalMatcher(toPosix(absolute)) };
    }

    const globAt = (/** @type {string} */ root, /** @type {string} */ rest) =>
      `${glob.escape(withSlash(toPosix(root)))}${rest}`;

    // A glob also matches its own spelling, as in a file named `[ab].txt`.
    const sources = [glob.escape(toPosix(absolute))];

    if (exclusion) {
      // Never narrow an exclusion just because a glob-looking path exists.
      sources.push(toPosix(absolute));

      // cwd is a literal directory, even when it contains glob characters.
      const relative = path.relative(cwd, absolute);
      const configured = glob.scan(
        toPosix(
          path.isAbsolute(pattern) &&
            relative !== ".." &&
            !relative.startsWith(`..${path.sep}`) &&
            !path.isAbsolute(relative)
            ? relative
            : pattern,
        ),
      );

      if (configured.glob) {
        sources.push(
          globAt(toAbsolute(configured.base || "."), configured.glob),
        );
      }
    }

    let literal = absolute;

    while (true) {
      // An existing terminal file must not turn a positive glob into a
      // literal watch and hide its other matches.
      const useExistingFile = exclusion || literal !== absolute;
      const exists = await fs.stat(literal).then(
        (stats) => useExistingFile || stats.isDirectory(),
        () => false,
      );
      const parent = path.dirname(literal);

      if (exists || parent === literal) break;

      literal = parent;
    }

    const rest = toPosix(path.relative(literal, absolute));
    const { glob: restGlob, base } = glob.scan(rest);
    const isGlob = restGlob !== "";
    const root = isGlob ? path.resolve(literal, base) : absolute;

    if (isGlob) sources.push(globAt(literal, rest));

    const isGlobMatch =
      sources.length > 0 ? glob.compile(sources) : () => false;
    const isLiteralMatch = isGlob
      ? () => false
      : literalMatcher(toPosix(absolute));

    return {
      root,
      matches: (filePath) => isLiteralMatch(filePath) || isGlobMatch(filePath),
    };
  };

  const roots = new Set();
  /** @type {((filePath: string) => boolean)[]} */
  const included = [];
  /** @type {((filePath: string) => boolean)[]} */
  const excluded = [];

  for (const item of [watchPath].flat()) {
    const pattern = toPosix(item);
    const negated = pattern.startsWith("!") && pattern[1] !== "(";
    const compiled = await compile(
      negated ? pattern.slice(1) : pattern,
      negated,
    );

    if (negated) {
      excluded.push(compiled.matches);
    } else {
      roots.add(compiled.root);
      included.push(compiled.matches);
    }
  }

  /** @type {(string | RegExp | PathMatcher)[]} */
  const ignored = [];

  for (const item of /** @type {(string | RegExp | ((filePath: string) => boolean))[]} */ (
    [options.ignored || []].flat()
  )) {
    if (typeof item === "string" && item) {
      const { matches } = await compile(item, true);

      ignored.push((filePath) => matches(toPosix(filePath)));
    } else {
      ignored.push(item);
    }
  }

  return {
    roots: [...roots],
    isWatched: (item) => {
      const filePath = toPosix(toAbsolute(item));

      return (
        excluded.every((matches) => !matches(filePath)) &&
        included.some((matches) => matches(filePath))
      );
    },
    ignored,
  };
}
