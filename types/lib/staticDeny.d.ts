/**
 * One path segment against the patterns: `*` and `?` within the segment
 * (`?` is one character as written, astral ones included), `{a,b}` for
 * alternatives, case-insensitively.
 * @param {string[]} patterns patterns
 * @returns {NameMatcher} whether a segment matches one of them
 */
export function createNameMatcher(patterns: string[]): NameMatcher;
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
  staticOptions,
  followSymlinks,
}: StaticDenyOptions): StaticDeny;
export type StaticDenyOptions = {
  /**
   * the static directory
   */
  directory: string;
  /**
   * its `deny` patterns
   */
  patterns: string[];
  /**
   * its `staticOptions`, for the names `serve-static` adds to a request
   */
  staticOptions?:
    | {
        index?: boolean | string | string[];
        extensions?: boolean | string[];
      }
    | undefined;
  /**
   * whether a symbolic link (or a Windows junction) may lead out of the directory; `true` when left out
   */
  followSymlinks?: boolean | undefined;
};
export type RequestCheck = {
  /**
   * whether the request is for a denied file, or for one a link leads to out of the directory when `followSymlinks` is `false`
   */
  denied: boolean;
  /**
   * the path (decoded, from the directory, with a leading `/`) of the index or extension file that was checked in place of the request path: serve exactly that one, as later candidates were not checked
   */
  served?: string | undefined;
  /**
   * the name of that index, when it is one
   */
  index?: string | undefined;
  /**
   * the extension of that file, when it is one
   */
  extension?: string | undefined;
  /**
   * the index or extension files looked for, in order, up to the one approved, as the absolute paths `send` opens
   */
  tried?: string[] | undefined;
};
export type StaticDeny = {
  /**
   * whether one file name must not be served or listed
   */
  isNameDenied: NameMatcher;
  /**
   * whether `serve-static` would answer this request path (relative to where the directory is mounted, still encoded) with a denied file
   */
  isRequestDenied: (pathname: string) => Promise<boolean>;
  /**
   * the same check, and the file it approved in place of the path, when `serve-static` would add an index or an extension to it
   */
  checkRequest: (pathname: string) => Promise<RequestCheck>;
  /**
   * whether an absolute path is inside the directory, under a denied name
   */
  isFileDenied: (filename: string) => Promise<boolean>;
};
export type NameMatcher = (name: string) => boolean;
/**
 * A state of a pattern's automaton. `char` consumes that character of a
 * name, `any` one character, `star` any number of them; `split` goes on to
 * each of `outs` without consuming anything, and `match` ends the pattern.
 */
export type State =
  | {
      type: "char";
      char: string;
      next: State;
    }
  | {
      type: "any";
      next: State;
    }
  | {
      type: "star";
      next: State;
    }
  | {
      type: "split";
      outs: State[];
    }
  | {
      type: "match";
    };
export type Item =
  | {
      type: "char";
      char: string;
    }
  | {
      type: "any";
    }
  | {
      type: "star";
    };
