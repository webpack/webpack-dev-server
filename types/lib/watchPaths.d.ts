/**
 * Resolve watcher roots and compile path filters once, before watching starts.
 * @param {string | string[]} watchPath watched paths
 * @param {import("./Server.js").WatchOptions} options watch options
 * @param {GlobDialect=} webpackGlob `webpack.util.glob` of the compiler's webpack, picomatch when omitted
 * @returns {Promise<{ roots: string[], isWatched: PathMatcher, ignored: (string | RegExp | PathMatcher)[] }>} compiled paths
 */
export default function createWatchPaths(
  watchPath: string | string[],
  options: import("./Server.js").WatchOptions,
  webpackGlob?: GlobDialect | undefined,
): Promise<{
  roots: string[];
  isWatched: PathMatcher;
  ignored: (string | RegExp | PathMatcher)[];
}>;
export type PathMatcher = (filePath: string) => boolean;
export type GlobDialect = {
  /**
   * split a pattern into its literal base and glob; for a literal path the glob is empty and the base is the path it names
   */
  scan: (pattern: string) => {
    base: string;
    glob: string;
  };
  /**
   * escape a literal path for use in a glob
   */
  escape: (value: string) => string;
  /**
   * compile globs into one matcher
   */
  compile: (patterns: string[]) => PathMatcher;
};
