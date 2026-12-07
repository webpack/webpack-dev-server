/**
 * One path segment against the patterns: `*` and `?` within the segment
 * (`?` is one character, astral ones included), `{a,b}` for alternatives,
 * case-insensitively.
 * @param {string[]} patterns patterns
 * @returns {NameMatcher} whether a segment matches one of them
 */
export function createNameMatcher(patterns: string[]): NameMatcher;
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
export function createStaticDeny({
  directory,
  patterns,
  staticOptions,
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
   * whether an absolute path is inside the directory, under a denied name
   */
  isFileDenied: (filename: string) => Promise<boolean>;
};
export type NameMatcher = (name: string) => boolean;
export type Tokens = (typeof STAR | typeof ANY | string)[];
/** @import { BigIntStats } from "node:fs" */
/** @typedef {(name: string) => boolean} NameMatcher */
declare const STAR: 0;
declare const ANY: 1;
export {};
