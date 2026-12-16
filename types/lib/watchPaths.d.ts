/** @typedef {(filePath: string) => boolean} PathMatcher */
/**
 * Resolve watcher roots and compile path filters once, before watching starts.
 * @param {string | string[]} watchPath watched paths
 * @param {import("./Server.js").WatchOptions} options watch options
 * @returns {Promise<{ roots: string[], isWatched: PathMatcher, ignored: (string | RegExp | PathMatcher)[] }>} compiled paths
 */
export default function createWatchPaths(
  watchPath: string | string[],
  options: import("./Server.js").WatchOptions,
): Promise<{
  roots: string[];
  isWatched: PathMatcher;
  ignored: (string | RegExp | PathMatcher)[];
}>;
export type PathMatcher = (filePath: string) => boolean;
