export default Server;
export type Schema = import("schema-utils").Schema;
export type Compiler = import("webpack").Compiler;
export type MultiCompiler = import("webpack").MultiCompiler;
export type WebpackConfiguration = import("webpack").Configuration;
export type StatsOptions = import("webpack").StatsOptions;
export type StatsCompilation = import("webpack").StatsCompilation;
export type Stats = import("webpack").Stats;
export type MultiStats = import("webpack").MultiStats;
export type NetworkInterfaceInfo = import("os").NetworkInterfaceInfo;
export type WatchOptions = import("chokidar").ChokidarOptions;
export type FSWatcher = InstanceType<
  {
    new (options?: import("watchpack").WatchOptions | undefined): {
      options: import("watchpack").WatchOptions;
      aggregateTimeout: number;
      watcherOptions: import("watchpack").NormalizedWatchOptions;
      watcherManager: import("watchpack").WatcherManager;
      fileWatchers: Map<
        string,
        {
          watchpack: /*elided*/ any;
          paths: string | string[];
          watcher: import("watchpack/types/DirectoryWatcher.js").Watcher<
            import("watchpack/types/DirectoryWatcher.js").FileWatcherEvents
          >;
          get files(): string[];
          set files(files: string | string[]);
          update(files: string | string[]): void;
          onError(err: unknown, seen: Set<unknown>): boolean;
          close(): void;
        }
      >;
      directoryWatchers: Map<
        string,
        {
          watchpack: /*elided*/ any;
          directories: string[];
          watcher: import("watchpack/types/DirectoryWatcher.js").Watcher<
            import("watchpack/types/DirectoryWatcher.js").DirectoryWatcherEvents
          >;
          update(directories: string | string[]): void;
          onError(err: unknown, seen: Set<unknown>): boolean;
          close(): void;
        }
      >;
      _missing: Set<string>;
      startTime: number | undefined;
      paused: boolean;
      aggregatedChanges: import("watchpack").Changes;
      aggregatedRemovals: import("watchpack").Removals;
      aggregateTimer: undefined | NodeJS.Timeout;
      _onTimeout(): void;
      _atomicDelay: number;
      _heldRemovals:
        Map<string, Map<string, import("watchpack").HeldRemoval>> | undefined;
      _cwd: string | undefined;
      _depth: number | undefined;
      _awaitWriteFinish:
        | {
            stabilityThreshold: number;
            pollInterval: number;
          }
        | undefined;
      _pendingWrites: Map<string, import("watchpack").PendingWrite> | undefined;
      _emittedErrors: WeakSet<Error> | undefined;
      _watchId: number;
      _catchUps: Map<
        string,
        Map<
          | {
              watchpack: /*elided*/ any;
              paths: string | string[];
              watcher: import("watchpack/types/DirectoryWatcher.js").Watcher<
                import("watchpack/types/DirectoryWatcher.js").FileWatcherEvents
              >;
              get files(): string[];
              set files(files: string | string[]);
              update(files: string | string[]): void;
              onError(err: unknown, seen: Set<unknown>): boolean;
              close(): void;
            }
          | {
              watchpack: /*elided*/ any;
              directories: string[];
              watcher: import("watchpack/types/DirectoryWatcher.js").Watcher<
                import("watchpack/types/DirectoryWatcher.js").DirectoryWatcherEvents
              >;
              update(directories: string | string[]): void;
              onError(err: unknown, seen: Set<unknown>): boolean;
              close(): void;
            },
          {
            startTime: number;
          }
        >
      >;
      _readyScheduled: boolean;
      _readyWaiting: boolean;
      _readyEmitted: number;
      watch(
        arg1: string | Iterable<string>,
        arg2?: import("watchpack").WatchPathsOptions | undefined,
      ): void;
      watch(
        arg1: Iterable<string>,
        arg2: Iterable<string>,
        arg3?: number | undefined,
      ): void;
      watch(arg1: import("watchpack").WatchMethodOptions): void;
      add(
        arg1: string | Iterable<string>,
        arg2?: import("watchpack").WatchPathsOptions | undefined,
      ): /*elided*/ any;
      add(arg1: import("watchpack").WatchMethodOptions): /*elided*/ any;
      _catchUp(
        w:
          | {
              watchpack: /*elided*/ any;
              paths: string | string[];
              watcher: import("watchpack/types/DirectoryWatcher.js").Watcher<
                import("watchpack/types/DirectoryWatcher.js").FileWatcherEvents
              >;
              get files(): string[];
              set files(files: string | string[]);
              update(files: string | string[]): void;
              onError(err: unknown, seen: Set<unknown>): boolean;
              close(): void;
            }
          | {
              watchpack: /*elided*/ any;
              directories: string[];
              watcher: import("watchpack/types/DirectoryWatcher.js").Watcher<
                import("watchpack/types/DirectoryWatcher.js").DirectoryWatcherEvents
              >;
              update(directories: string | string[]): void;
              onError(err: unknown, seen: Set<unknown>): boolean;
              close(): void;
            },
        before: string[],
        startTime: number | undefined,
      ): void;
      _catchUpEvents(
        watcher:
          | import("watchpack").Watcher<import("watchpack").FileWatcherEvents>
          | import("watchpack").Watcher<
              import("watchpack").DirectoryWatcherEvents
            >,
        startTime: number,
      ): [
        string | undefined,
        number,
        import("watchpack").EventType,
        import("watchpack").ChangeKind,
      ][];
      remove(arg1: string | Iterable<string>): /*elided*/ any;
      remove(arg1: import("watchpack").WatchMethodOptions): /*elided*/ any;
      getWatched(): {
        files: string[];
        directories: string[];
        missing: string[];
      };
      _parseWatchArgs(
        arg1:
          string | Iterable<string> | import("watchpack").WatchMethodOptions,
        arg2?:
          | (Iterable<string> | import("watchpack").WatchPathsOptions)
          | undefined,
        arg3?: number | undefined,
        noDefaultStartTime?: boolean | undefined,
      ): {
        files: Iterable<string>;
        directories: Iterable<string>;
        missing: Iterable<string>;
        startTime: number | undefined;
      };
      _neededWatchers(
        files: Iterable<string>,
        directories: Iterable<string>,
        missing: Iterable<string>,
      ): {
        fileWatchersNeeded: Map<string, string | string[]>;
        directoryWatchersNeeded: Map<string, string | string[]>;
        missingFiles: Set<string>;
      };
      _createWatchers(
        fileWatchersNeeded: Map<string, string | string[]>,
        directoryWatchersNeeded: Map<string, string | string[]>,
        startTime: number | undefined,
        unneeded: (
          | {
              watchpack: /*elided*/ any;
              paths: string | string[];
              watcher: import("watchpack/types/DirectoryWatcher.js").Watcher<
                import("watchpack/types/DirectoryWatcher.js").FileWatcherEvents
              >;
              get files(): string[];
              set files(files: string | string[]);
              update(files: string | string[]): void;
              onError(err: unknown, seen: Set<unknown>): boolean;
              close(): void;
            }
          | {
              watchpack: /*elided*/ any;
              directories: string[];
              watcher: import("watchpack/types/DirectoryWatcher.js").Watcher<
                import("watchpack/types/DirectoryWatcher.js").DirectoryWatcherEvents
              >;
              update(directories: string | string[]): void;
              onError(err: unknown, seen: Set<unknown>): boolean;
              close(): void;
            }
        )[],
      ): void;
      _waitForReady(): void;
      _checkReady(): void;
      close(): void;
      pause(): void;
      getTimes(): Record<string, number>;
      getTimeInfoEntries(): import("watchpack").TimeInfoEntries;
      collectTimeInfoEntries(
        fileTimestamps: import("watchpack").TimeInfoEntries,
        directoryTimestamps: import("watchpack").TimeInfoEntries,
      ): void;
      getAggregated(): import("watchpack").Aggregated;
      _onError(err: unknown, seen: Set<unknown>): boolean;
      _onChange(
        item: string,
        mtime: number,
        file: string,
        type: import("watchpack").EventType,
        kind: import("watchpack").ChangeKind,
      ): void;
      _reportChange(
        item: string,
        mtime: number,
        file: string,
        type: import("watchpack").EventType,
        kind: import("watchpack").ChangeKind,
      ): void;
      _onRemove(
        item: string,
        file: string,
        type: import("watchpack").EventType,
        isFile?: boolean | undefined,
      ): void;
      _reportRemove(
        item: string,
        file: string,
        type: import("watchpack").EventType,
      ): void;
      _holdRemoval(item: string, file: string, report: () => void): boolean;
      _takeRemoval(
        item: string,
        file: string,
      ): import("watchpack").HeldRemoval | undefined;
      _isRemovalHeld(item: string, file: string): boolean;
      _releaseRemoval(item: string, file: string): boolean;
      _settleRemoval(item: string, file: string): void;
      _settleRemovalsOf(item: string): void;
      _dropUnwatchedRemovals(): void;
      _flushHeldRemovals(): void;
      _waitForWriteFinish(
        key: string,
        item: string,
        mtime: number,
        file: string,
        type: import("watchpack").EventType,
        kind: import("watchpack").ChangeKind,
      ): void;
      _checkPendingWriteLater(
        pending: import("watchpack").PendingWrite,
        check: () => void,
      ): void;
      _reportPendingWrite(pending: import("watchpack").PendingWrite): void;
      _dropPendingWrite(
        key: string,
        pending: import("watchpack").PendingWrite,
      ): void;
      _dropPendingWritesOf(item: string): void;
      _dropUnwatchedWrites(): void;
      _flushPendingWrites(): void;
      _scheduleAggregated(): void;
      _relative(file: string): string;
      addListener<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        listener: (
          ...args: E extends
            "error" | "remove" | "change" | "ready" | "aggregated"
            ? {
                change: [
                  file: string,
                  mtime: number,
                  type: import("watchpack").EventType,
                  kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                  stats?: fs.Stats | undefined,
                ];
                remove: [file: string, type: import("watchpack").EventType];
                aggregated: [
                  changes: import("watchpack").Changes,
                  removals: import("watchpack").Removals,
                ];
                ready: [];
                error: [err: unknown];
              }[E]
            : E extends keyof EventEmitter.EventEmitterEventMap
              ? EventEmitter.EventEmitterEventMap[E]
              : any[]
        ) => void,
      ): /*elided*/ any;
      emit<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        ...args: E extends
          "error" | "remove" | "change" | "ready" | "aggregated"
          ? {
              change: [
                file: string,
                mtime: number,
                type: import("watchpack").EventType,
                kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                stats?: fs.Stats | undefined,
              ];
              remove: [file: string, type: import("watchpack").EventType];
              aggregated: [
                changes: import("watchpack").Changes,
                removals: import("watchpack").Removals,
              ];
              ready: [];
              error: [err: unknown];
            }[E]
          : E extends keyof EventEmitter.EventEmitterEventMap
            ? EventEmitter.EventEmitterEventMap[E]
            : any[]
      ): boolean;
      eventNames(): (string | symbol)[];
      getMaxListeners(): number;
      listenerCount<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        listener?:
          | ((
              ...args: E extends
                "error" | "remove" | "change" | "ready" | "aggregated"
                ? {
                    change: [
                      file: string,
                      mtime: number,
                      type: import("watchpack").EventType,
                      kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                      stats?: fs.Stats | undefined,
                    ];
                    remove: [file: string, type: import("watchpack").EventType];
                    aggregated: [
                      changes: import("watchpack").Changes,
                      removals: import("watchpack").Removals,
                    ];
                    ready: [];
                    error: [err: unknown];
                  }[E]
                : E extends keyof EventEmitter.EventEmitterEventMap
                  ? EventEmitter.EventEmitterEventMap[E]
                  : any[]
            ) => void)
          | undefined,
      ): number;
      listeners<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
      ): ((
        ...args: E extends
          "error" | "remove" | "change" | "ready" | "aggregated"
          ? {
              change: [
                file: string,
                mtime: number,
                type: import("watchpack").EventType,
                kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                stats?: fs.Stats | undefined,
              ];
              remove: [file: string, type: import("watchpack").EventType];
              aggregated: [
                changes: import("watchpack").Changes,
                removals: import("watchpack").Removals,
              ];
              ready: [];
              error: [err: unknown];
            }[E]
          : E extends keyof EventEmitter.EventEmitterEventMap
            ? EventEmitter.EventEmitterEventMap[E]
            : any[]
      ) => void)[];
      off<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        listener: (
          ...args: E extends
            "error" | "remove" | "change" | "ready" | "aggregated"
            ? {
                change: [
                  file: string,
                  mtime: number,
                  type: import("watchpack").EventType,
                  kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                  stats?: fs.Stats | undefined,
                ];
                remove: [file: string, type: import("watchpack").EventType];
                aggregated: [
                  changes: import("watchpack").Changes,
                  removals: import("watchpack").Removals,
                ];
                ready: [];
                error: [err: unknown];
              }[E]
            : E extends keyof EventEmitter.EventEmitterEventMap
              ? EventEmitter.EventEmitterEventMap[E]
              : any[]
        ) => void,
      ): /*elided*/ any;
      on<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        listener: (
          ...args: E extends
            "error" | "remove" | "change" | "ready" | "aggregated"
            ? {
                change: [
                  file: string,
                  mtime: number,
                  type: import("watchpack").EventType,
                  kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                  stats?: fs.Stats | undefined,
                ];
                remove: [file: string, type: import("watchpack").EventType];
                aggregated: [
                  changes: import("watchpack").Changes,
                  removals: import("watchpack").Removals,
                ];
                ready: [];
                error: [err: unknown];
              }[E]
            : E extends keyof EventEmitter.EventEmitterEventMap
              ? EventEmitter.EventEmitterEventMap[E]
              : any[]
        ) => void,
      ): /*elided*/ any;
      once<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        listener: (
          ...args: E extends
            "error" | "remove" | "change" | "ready" | "aggregated"
            ? {
                change: [
                  file: string,
                  mtime: number,
                  type: import("watchpack").EventType,
                  kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                  stats?: fs.Stats | undefined,
                ];
                remove: [file: string, type: import("watchpack").EventType];
                aggregated: [
                  changes: import("watchpack").Changes,
                  removals: import("watchpack").Removals,
                ];
                ready: [];
                error: [err: unknown];
              }[E]
            : E extends keyof EventEmitter.EventEmitterEventMap
              ? EventEmitter.EventEmitterEventMap[E]
              : any[]
        ) => void,
      ): /*elided*/ any;
      prependListener<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        listener: (
          ...args: E extends
            "error" | "remove" | "change" | "ready" | "aggregated"
            ? {
                change: [
                  file: string,
                  mtime: number,
                  type: import("watchpack").EventType,
                  kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                  stats?: fs.Stats | undefined,
                ];
                remove: [file: string, type: import("watchpack").EventType];
                aggregated: [
                  changes: import("watchpack").Changes,
                  removals: import("watchpack").Removals,
                ];
                ready: [];
                error: [err: unknown];
              }[E]
            : E extends keyof EventEmitter.EventEmitterEventMap
              ? EventEmitter.EventEmitterEventMap[E]
              : any[]
        ) => void,
      ): /*elided*/ any;
      prependOnceListener<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        listener: (
          ...args: E extends
            "error" | "remove" | "change" | "ready" | "aggregated"
            ? {
                change: [
                  file: string,
                  mtime: number,
                  type: import("watchpack").EventType,
                  kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                  stats?: fs.Stats | undefined,
                ];
                remove: [file: string, type: import("watchpack").EventType];
                aggregated: [
                  changes: import("watchpack").Changes,
                  removals: import("watchpack").Removals,
                ];
                ready: [];
                error: [err: unknown];
              }[E]
            : E extends keyof EventEmitter.EventEmitterEventMap
              ? EventEmitter.EventEmitterEventMap[E]
              : any[]
        ) => void,
      ): /*elided*/ any;
      rawListeners<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
      ): ((
        ...args: E extends
          "error" | "remove" | "change" | "ready" | "aggregated"
          ? {
              change: [
                file: string,
                mtime: number,
                type: import("watchpack").EventType,
                kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                stats?: fs.Stats | undefined,
              ];
              remove: [file: string, type: import("watchpack").EventType];
              aggregated: [
                changes: import("watchpack").Changes,
                removals: import("watchpack").Removals,
              ];
              ready: [];
              error: [err: unknown];
            }[E]
          : E extends keyof EventEmitter.EventEmitterEventMap
            ? EventEmitter.EventEmitterEventMap[E]
            : any[]
      ) => void)[];
      removeAllListeners<E extends string | symbol>(
        eventName?:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E
          | undefined,
      ): /*elided*/ any;
      removeListener<E extends string | symbol>(
        eventName:
          | "error"
          | "remove"
          | "change"
          | "ready"
          | keyof EventEmitter.EventEmitterEventMap
          | "aggregated"
          | E,
        listener: (
          ...args: E extends
            "error" | "remove" | "change" | "ready" | "aggregated"
            ? {
                change: [
                  file: string,
                  mtime: number,
                  type: import("watchpack").EventType,
                  kind: import("watchpack/types/DirectoryWatcher.js").ChangeKind,
                  stats?: fs.Stats | undefined,
                ];
                remove: [file: string, type: import("watchpack").EventType];
                aggregated: [
                  changes: import("watchpack").Changes,
                  removals: import("watchpack").Removals,
                ];
                ready: [];
                error: [err: unknown];
              }[E]
            : E extends keyof EventEmitter.EventEmitterEventMap
              ? EventEmitter.EventEmitterEventMap[E]
              : any[]
        ) => void,
      ): /*elided*/ any;
      setMaxListeners(n: number): /*elided*/ any;
      [EventEmitter.captureRejectionSymbol]?(
        error: Error,
        event: string | symbol,
        ...args: any[]
      ): void;
    };
    EventEmitter: typeof EventEmitter;
    addAbortListener(
      signal: AbortSignal,
      resource: (event: Event) => void,
    ): Disposable;
    getEventListeners(
      emitter: EventEmitter,
      name: string | symbol,
    ): ((...args: any[]) => void)[];
    getEventListeners(
      emitter: EventTarget,
      name: string,
    ): ((...args: any[]) => void)[];
    getMaxListeners(emitter: EventEmitter | EventTarget): number;
    listenerCount(emitter: EventEmitter, eventName: string | symbol): number;
    listenerCount(emitter: EventTarget, eventName: string): number;
    on(
      emitter: EventEmitter,
      eventName: string | symbol,
      options?: EventEmitter.OnOptions,
    ): NodeJS.AsyncIterator<any[]>;
    on(
      emitter: EventTarget,
      eventName: string,
      options?: EventEmitter.OnOptions,
    ): NodeJS.AsyncIterator<any[]>;
    once(
      emitter: EventEmitter,
      eventName: string | symbol,
      options?: EventEmitter.OnceOptions,
    ): Promise<any[]>;
    once(
      emitter: EventTarget,
      eventName: string,
      options?: EventEmitter.OnceOptions,
    ): Promise<any[]>;
    setMaxListeners(
      n: number,
      ...eventTargets: ReadonlyArray<EventEmitter | EventTarget>
    ): void;
    readonly captureRejectionSymbol: typeof EventEmitter.captureRejectionSymbol;
    captureRejections: boolean;
    defaultMaxListeners: number;
    readonly errorMonitor: typeof EventEmitter.errorMonitor;
    EventEmitterAsyncResource: typeof EventEmitter.EventEmitterAsyncResource;
  } & {
    util: {
      readonly globToRegExp: typeof import("watchpack/types/util/globToRegExp.js");
    };
  }
>;
export type ConnectHistoryApiFallbackOptions =
  import("connect-history-api-fallback").Options;
export type Bonjour = import("bonjour-service").Bonjour;
export type BonjourOptions = import("bonjour-service").Service;
export type RequestHandler = import("http-proxy-middleware").RequestHandler;
export type HttpProxyMiddlewareOptions =
  import("http-proxy-middleware").Options;
export type HttpProxyMiddlewareOptionsFilter =
  import("http-proxy-middleware").Filter;
export type ServeIndexOptions = import("serve-index").Options;
export type ServeStaticOptions = import("serve-static").ServeStaticOptions;
export type IPv4 = import("ipaddr.js").IPv4;
export type IPv6 = import("ipaddr.js").IPv6;
export type Socket = import("net").Socket;
export type HTTPServer = import("http").Server;
export type IncomingMessage = import("http").IncomingMessage;
export type ServerResponse = import("http").ServerResponse;
export type OpenOptions = import("open").Options;
export type ExpressApplication = import("express").Application;
export type ExpressRequestHandler = import("express").RequestHandler;
export type ExpressErrorRequestHandler = import("express").ErrorRequestHandler;
export type ExpressRequest = import("express").Request;
export type ExpressResponse = import("express").Response;
export type EXPECTED_ANY = any;
export type NextFunction = (err?: EXPECTED_ANY) => void;
export type SimpleHandleFunction = (
  req: IncomingMessage,
  res: ServerResponse,
) => void;
export type NextHandleFunction = (
  req: IncomingMessage,
  res: ServerResponse,
  next: NextFunction,
) => void;
export type ErrorHandleFunction = (
  err: EXPECTED_ANY,
  req: IncomingMessage,
  res: ServerResponse,
  next: NextFunction,
) => void;
export type HandleFunction =
  SimpleHandleFunction | NextHandleFunction | ErrorHandleFunction;
export type ServerOptions = import("https").ServerOptions;
export type Request<
  T extends BasicApplication = import("express").Application,
> = T extends ExpressApplication ? ExpressRequest : IncomingMessage;
export type Response<
  T extends BasicApplication = import("express").Application,
> = T extends ExpressApplication ? ExpressResponse : ServerResponse;
export type DevMiddlewareOptions<
  T extends Request,
  U extends Response,
> = import("webpack-dev-middleware").Options<T, U>;
export type DevMiddlewareContext<
  T extends Request,
  U extends Response,
> = import("webpack-dev-middleware").Context<T, U>;
export type Host = "local-ip" | "local-ipv4" | "local-ipv6" | string;
export type Port = number | string | "auto";
export type WatchFiles = {
  /**
   * paths
   */
  paths: string | string[];
  /**
   * options
   */
  options?:
    | (WatchOptions & {
        aggregateTimeout?: number;
        ignored?: WatchOptions["ignored"];
        poll?: number | boolean;
      })
    | undefined;
};
export type Static = {
  /**
   * directory
   */
  directory?: string | undefined;
  /**
   * public path
   */
  publicPath?: (string | string[]) | undefined;
  /**
   * serve index
   */
  serveIndex?: (boolean | ServeIndexOptions) | undefined;
  /**
   * static options
   */
  staticOptions?: ServeStaticOptions | undefined;
  /**
   * watch and watch options
   */
  watch?:
    | (
        | boolean
        | (WatchOptions & {
            aggregateTimeout?: number;
            ignored?: WatchOptions["ignored"];
            poll?: number | boolean;
          })
      )
    | undefined;
  /**
   * files never to serve from the directory, matched against each segment of the path: `true` for the default list of secrets, or patterns of your own
   */
  deny?: (boolean | string[]) | undefined;
};
export type NormalizedStatic = {
  directory: string;
  publicPath: string[];
  serveIndex: false | ServeIndexOptions;
  staticOptions: ServeStaticOptions;
  watch: false | WatchOptions;
  deny?: string[] | undefined;
};
export type ServerType<
  A extends BasicApplication = import("express").Application,
  S extends BasicServer = import("node:http").Server<
    typeof import("node:http").IncomingMessage,
    typeof import("node:http").ServerResponse
  >,
> =
  | "http"
  | "https"
  | "http2"
  | string
  | ((serverOptions: ServerOptions, application: A) => S);
export type ServerConfiguration<
  A extends BasicApplication = import("express").Application,
  S extends BasicServer = import("node:http").Server<
    typeof import("node:http").IncomingMessage,
    typeof import("node:http").ServerResponse
  >,
> = {
  /**
   * type
   */
  type?: ServerType<A, S> | undefined;
  /**
   * options
   */
  options?: ServerOptions | undefined;
};
export type WebSocketServerConfiguration = {
  /**
   * type
   */
  type?:
    | ("ws" | string | typeof import("./servers/BaseServer.js").default)
    | undefined;
  /**
   * options
   */
  options?: Record<string, EXPECTED_ANY> | undefined;
};
export type ClientConnection = (import("ws").WebSocket & {
  send: import("ws").WebSocket["send"];
  terminate: import("ws").WebSocket["terminate"];
  ping: import("ws").WebSocket["ping"];
}) & {
  isAlive?: boolean;
};
export type WebSocketServer = import("ws").WebSocketServer & {
  close: import("ws").WebSocketServer["close"];
};
export type WebSocketServerImplementation = {
  implementation: WebSocketServer;
  clients: ClientConnection[];
};
/**
 * A client the hot endpoint handed over, of either transport: a WebSocket, or
 * the event stream's response. Neither one's write or close method exists on
 * the other, which is why anything handling both goes through the middleware
 * or asks before calling.
 */
export type HotClient = ClientConnection | ServerResponse;
export type ProxyConfigArrayItem = {
  path?: HttpProxyMiddlewareOptionsFilter | undefined;
  context?: HttpProxyMiddlewareOptionsFilter | undefined;
} & HttpProxyMiddlewareOptions;
export type ProxyConfigArray = (
  | ProxyConfigArrayItem
  | ((
      req?: Request | undefined,
      res?: Response | undefined,
      next?: NextFunction | undefined,
    ) => ProxyConfigArrayItem)
)[];
export type OpenApp = {
  name?: string | undefined;
  arguments?: string[] | undefined;
};
export type Open = {
  app?: (string | string[] | OpenApp) | undefined;
  /**
   * target
   */
  target?: (string | string[]) | undefined;
};
export type NormalizedOpen = {
  target: string;
  options: import("open").Options;
};
export type WebSocketURL = {
  /**
   * hostname
   */
  hostname?: string | undefined;
  /**
   * password
   */
  password?: string | undefined;
  /**
   * pathname
   */
  pathname?: string | undefined;
  /**
   * port
   */
  port?: (number | string) | undefined;
  /**
   * protocol
   */
  protocol?: string | undefined;
  /**
   * username
   */
  username?: string | undefined;
};
export type OverlayMessageOptions = boolean | ((error: Error) => void);
export type ClientConfiguration = {
  /**
   * logging
   */
  logging?:
    ("log" | "info" | "warn" | "error" | "none" | "verbose") | undefined;
  /**
   * overlay
   */
  overlay?:
    | (
        | boolean
        | {
            warnings?: OverlayMessageOptions;
            errors?: OverlayMessageOptions;
            runtimeErrors?: OverlayMessageOptions;
            trustedTypesPolicyName?: string;
          }
      )
    | undefined;
  /**
   * progress
   */
  progress?: (boolean | "linear" | "circular") | undefined;
  /**
   * reconnect
   */
  reconnect?: (boolean | number) | undefined;
  /**
   * web socket transport
   */
  webSocketTransport?: ("ws" | string) | undefined;
  /**
   * web socket URL
   */
  webSocketURL?: (string | WebSocketURL) | undefined;
};
export type Headers =
  | {
      key: string;
      value: string;
    }[]
  | Record<string, string | string[]>;
export type MiddlewareHandler<
  T extends BasicApplication = import("express").Application,
> = T extends ExpressApplication
  ? ExpressRequestHandler | ExpressErrorRequestHandler
  : HandleFunction;
export type MiddlewareObject = {
  name?: string;
  path?: string;
  middleware: MiddlewareHandler;
};
export type Middleware = MiddlewareObject | MiddlewareHandler;
export type BasicServer = import("net").Server | import("tls").Server;
export type Configuration<
  A extends BasicApplication = import("express").Application,
  S extends BasicServer = import("node:http").Server<
    typeof import("node:http").IncomingMessage,
    typeof import("node:http").ServerResponse
  >,
> = {
  ipc?: (boolean | string) | undefined;
  host?: Host | undefined;
  port?: Port | undefined;
  hot?: (boolean | "only") | undefined;
  liveReload?: boolean | undefined;
  devMiddleware?: DevMiddlewareOptions<Request, Response> | undefined;
  compress?: boolean | undefined;
  allowedHosts?: ("auto" | "all" | string | string[]) | undefined;
  allowedOrigins?: ("auto" | "all" | string | string[]) | undefined;
  historyApiFallback?: (boolean | ConnectHistoryApiFallbackOptions) | undefined;
  bonjour?: (boolean | Record<string, never> | BonjourOptions) | undefined;
  watchFiles?:
    (string | string[] | WatchFiles | (string | WatchFiles)[]) | undefined;
  static?: (boolean | string | Static | (string | Static)[]) | undefined;
  server?: (ServerType<A, S> | ServerConfiguration<A, S>) | undefined;
  app?: (() => Promise<A>) | undefined;
  webSocketServer?:
    (boolean | "ws" | string | WebSocketServerConfiguration) | undefined;
  proxy?: ProxyConfigArray | undefined;
  open?: (boolean | string | Open | (string | Open)[]) | undefined;
  setupExitSignals?: boolean | undefined;
  client?: (boolean | ClientConfiguration) | undefined;
  headers?:
    | (
        | Headers
        | ((
            req: Request,
            res: Response,
            context: DevMiddlewareContext<Request, Response> | undefined,
          ) => Headers)
      )
    | undefined;
  onListening?: ((devServer: Server<A, S>) => void) | undefined;
  setupMiddlewares?:
    | ((middlewares: Middleware[], devServer: Server<A, S>) => Middleware[])
    | undefined;
};
export type FunctionReturning<T> = () => T;
export type BasicApplication = {
  use: typeof useFn;
};
/**
 * @template {BasicApplication} [A=ExpressApplication]
 * @template {BasicServer} [S=HTTPServer]
 */
declare class Server<
  A extends BasicApplication = import("express").Application,
  S extends BasicServer = import("node:http").Server<
    typeof import("node:http").IncomingMessage,
    typeof import("node:http").ServerResponse
  >,
> {
  static get schema(): {
    title: string;
    type: string;
    definitions: {
      App: {
        instanceof: string;
        description: string;
        link: string;
      };
      AllowedHosts: {
        anyOf: (
          | {
              type: string;
              minItems: number;
              items: {
                $ref: string;
              };
              enum?: undefined;
              $ref?: undefined;
            }
          | {
              enum: string[];
              type?: undefined;
              minItems?: undefined;
              items?: undefined;
              $ref?: undefined;
            }
          | {
              $ref: string;
              type?: undefined;
              minItems?: undefined;
              items?: undefined;
              enum?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      AllowedHostsItem: {
        type: string;
        minLength: number;
      };
      AllowedOrigins: {
        anyOf: (
          | {
              type: string;
              items: {
                $ref: string;
              };
              $ref?: undefined;
            }
          | {
              $ref: string;
              type?: undefined;
              items?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      AllowedOriginsItem: {
        anyOf: (
          | {
              enum: string[];
              type?: undefined;
              pattern?: undefined;
            }
          | {
              type: string;
              pattern: string;
              enum?: undefined;
            }
        )[];
      };
      Bonjour: {
        anyOf: (
          | {
              type: string;
              cli: {
                negatedDescription: string;
              };
              description?: undefined;
              link?: undefined;
            }
          | {
              type: string;
              description: string;
              link: string;
              cli?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      Client: {
        description: string;
        link: string;
        anyOf: (
          | {
              enum: boolean[];
              cli: {
                negatedDescription: string;
              };
              type?: undefined;
              additionalProperties?: undefined;
              properties?: undefined;
            }
          | {
              type: string;
              additionalProperties: boolean;
              properties: {
                logging: {
                  $ref: string;
                };
                overlay: {
                  $ref: string;
                };
                progress: {
                  $ref: string;
                };
                reconnect: {
                  $ref: string;
                };
                webSocketTransport: {
                  $ref: string;
                };
                webSocketURL: {
                  $ref: string;
                };
              };
              enum?: undefined;
              cli?: undefined;
            }
        )[];
      };
      ClientLogging: {
        enum: string[];
        description: string;
        link: string;
      };
      ClientOverlay: {
        anyOf: (
          | {
              description: string;
              link: string;
              type: string;
              cli: {
                negatedDescription: string;
              };
              additionalProperties?: undefined;
              properties?: undefined;
            }
          | {
              type: string;
              additionalProperties: boolean;
              properties: {
                errors: {
                  anyOf: (
                    | {
                        description: string;
                        type: string;
                        cli: {
                          negatedDescription: string;
                        };
                        instanceof?: undefined;
                      }
                    | {
                        instanceof: string;
                        description: string;
                        type?: undefined;
                        cli?: undefined;
                      }
                  )[];
                };
                warnings: {
                  anyOf: (
                    | {
                        description: string;
                        type: string;
                        cli: {
                          negatedDescription: string;
                        };
                        instanceof?: undefined;
                      }
                    | {
                        instanceof: string;
                        description: string;
                        type?: undefined;
                        cli?: undefined;
                      }
                  )[];
                };
                runtimeErrors: {
                  anyOf: (
                    | {
                        description: string;
                        type: string;
                        cli: {
                          negatedDescription: string;
                        };
                        instanceof?: undefined;
                      }
                    | {
                        instanceof: string;
                        description: string;
                        type?: undefined;
                        cli?: undefined;
                      }
                  )[];
                };
                trustedTypesPolicyName: {
                  description: string;
                  type: string;
                };
              };
              description?: undefined;
              link?: undefined;
              cli?: undefined;
            }
        )[];
      };
      ClientProgress: {
        description: string;
        link: string;
        type: string[];
        enum: (string | boolean)[];
        cli: {
          negatedDescription: string;
        };
      };
      ClientReconnect: {
        description: string;
        link: string;
        anyOf: (
          | {
              type: string;
              cli: {
                negatedDescription: string;
              };
              minimum?: undefined;
            }
          | {
              type: string;
              minimum: number;
              cli?: undefined;
            }
        )[];
      };
      ClientWebSocketTransport: {
        anyOf: {
          $ref: string;
        }[];
        description: string;
        link: string;
      };
      ClientWebSocketTransportEnum: {
        enum: string[];
      };
      ClientWebSocketTransportString: {
        type: string;
        minLength: number;
      };
      ClientWebSocketURL: {
        description: string;
        link: string;
        anyOf: (
          | {
              type: string;
              minLength: number;
              additionalProperties?: undefined;
              properties?: undefined;
            }
          | {
              type: string;
              additionalProperties: boolean;
              properties: {
                hostname: {
                  description: string;
                  type: string;
                  minLength: number;
                };
                pathname: {
                  description: string;
                  type: string;
                };
                password: {
                  description: string;
                  type: string;
                };
                port: {
                  description: string;
                  anyOf: (
                    | {
                        type: string;
                        minLength?: undefined;
                      }
                    | {
                        type: string;
                        minLength: number;
                      }
                  )[];
                };
                protocol: {
                  description: string;
                  anyOf: (
                    | {
                        enum: string[];
                        type?: undefined;
                        minLength?: undefined;
                      }
                    | {
                        type: string;
                        minLength: number;
                        enum?: undefined;
                      }
                  )[];
                };
                username: {
                  description: string;
                  type: string;
                };
              };
              minLength?: undefined;
            }
        )[];
      };
      Compress: {
        type: string;
        description: string;
        link: string;
        cli: {
          negatedDescription: string;
        };
      };
      DevMiddleware: {
        description: string;
        link: string;
        type: string;
        additionalProperties: boolean;
      };
      HeaderObject: {
        type: string;
        additionalProperties: boolean;
        properties: {
          key: {
            description: string;
            type: string;
          };
          value: {
            description: string;
            type: string;
          };
        };
        cli: {
          exclude: boolean;
        };
      };
      Headers: {
        anyOf: (
          | {
              type: string;
              items: {
                $ref: string;
              };
              minItems: number;
              instanceof?: undefined;
            }
          | {
              type: string;
              items?: undefined;
              minItems?: undefined;
              instanceof?: undefined;
            }
          | {
              instanceof: string;
              type?: undefined;
              items?: undefined;
              minItems?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      HistoryApiFallback: {
        anyOf: (
          | {
              type: string;
              cli: {
                negatedDescription: string;
              };
              description?: undefined;
              link?: undefined;
            }
          | {
              type: string;
              description: string;
              link: string;
              cli?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      Host: {
        description: string;
        link: string;
        anyOf: (
          | {
              enum: string[];
              type?: undefined;
              minLength?: undefined;
            }
          | {
              type: string;
              minLength: number;
              enum?: undefined;
            }
        )[];
      };
      Hot: {
        anyOf: (
          | {
              type: string;
              cli: {
                negatedDescription: string;
              };
              enum?: undefined;
            }
          | {
              enum: string[];
              type?: undefined;
              cli?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      IPC: {
        anyOf: (
          | {
              type: string;
              minLength: number;
              enum?: undefined;
            }
          | {
              type: string;
              enum: boolean[];
              minLength?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      LiveReload: {
        type: string;
        description: string;
        cli: {
          negatedDescription: string;
        };
        link: string;
      };
      OnListening: {
        instanceof: string;
        description: string;
        link: string;
      };
      Open: {
        anyOf: (
          | {
              type: string;
              items: {
                anyOf: {
                  $ref: string;
                }[];
              };
              $ref?: undefined;
            }
          | {
              $ref: string;
              type?: undefined;
              items?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      OpenBoolean: {
        type: string;
        cli: {
          negatedDescription: string;
        };
      };
      OpenObject: {
        type: string;
        additionalProperties: boolean;
        properties: {
          target: {
            anyOf: (
              | {
                  type: string;
                  items: {
                    type: string;
                  };
                }
              | {
                  type: string;
                  items?: undefined;
                }
            )[];
            description: string;
          };
          app: {
            anyOf: (
              | {
                  type: string;
                  additionalProperties: boolean;
                  properties: {
                    name: {
                      anyOf: (
                        | {
                            type: string;
                            items: {
                              type: string;
                              minLength: number;
                            };
                            minItems: number;
                            minLength?: undefined;
                          }
                        | {
                            type: string;
                            minLength: number;
                            items?: undefined;
                            minItems?: undefined;
                          }
                      )[];
                    };
                    arguments: {
                      items: {
                        type: string;
                        minLength: number;
                      };
                    };
                  };
                  minLength?: undefined;
                  description?: undefined;
                  cli?: undefined;
                }
              | {
                  type: string;
                  minLength: number;
                  description: string;
                  cli: {
                    exclude: boolean;
                  };
                  additionalProperties?: undefined;
                  properties?: undefined;
                }
            )[];
            description: string;
          };
        };
      };
      OpenString: {
        type: string;
        minLength: number;
      };
      Port: {
        anyOf: (
          | {
              type: string;
              minimum: number;
              maximum: number;
              minLength?: undefined;
              enum?: undefined;
            }
          | {
              type: string;
              minLength: number;
              minimum?: undefined;
              maximum?: undefined;
              enum?: undefined;
            }
          | {
              enum: string[];
              type?: undefined;
              minimum?: undefined;
              maximum?: undefined;
              minLength?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      Proxy: {
        type: string;
        items: {
          anyOf: (
            | {
                type: string;
                instanceof?: undefined;
              }
            | {
                instanceof: string;
                type?: undefined;
              }
          )[];
        };
        description: string;
        link: string;
      };
      Server: {
        anyOf: {
          $ref: string;
        }[];
        link: string;
        description: string;
      };
      ServerType: {
        enum: string[];
      };
      ServerFn: {
        instanceof: string;
      };
      ServerEnum: {
        enum: string[];
        cli: {
          exclude: boolean;
        };
      };
      ServerString: {
        type: string;
        minLength: number;
        cli: {
          exclude: boolean;
        };
      };
      ServerObject: {
        type: string;
        properties: {
          type: {
            anyOf: {
              $ref: string;
            }[];
          };
          options: {
            $ref: string;
          };
        };
        additionalProperties: boolean;
      };
      ServerOptions: {
        type: string;
        additionalProperties: boolean;
        properties: {
          passphrase: {
            type: string;
            description: string;
          };
          requestCert: {
            type: string;
            description: string;
            cli: {
              negatedDescription: string;
            };
          };
          ca: {
            anyOf: (
              | {
                  type: string;
                  items: {
                    anyOf: (
                      | {
                          type: string;
                          instanceof?: undefined;
                        }
                      | {
                          instanceof: string;
                          type?: undefined;
                        }
                    )[];
                  };
                  instanceof?: undefined;
                }
              | {
                  type: string;
                  items?: undefined;
                  instanceof?: undefined;
                }
              | {
                  instanceof: string;
                  type?: undefined;
                  items?: undefined;
                }
            )[];
            description: string;
          };
          cert: {
            anyOf: (
              | {
                  type: string;
                  items: {
                    anyOf: (
                      | {
                          type: string;
                          instanceof?: undefined;
                        }
                      | {
                          instanceof: string;
                          type?: undefined;
                        }
                    )[];
                  };
                  instanceof?: undefined;
                }
              | {
                  type: string;
                  items?: undefined;
                  instanceof?: undefined;
                }
              | {
                  instanceof: string;
                  type?: undefined;
                  items?: undefined;
                }
            )[];
            description: string;
          };
          crl: {
            anyOf: (
              | {
                  type: string;
                  items: {
                    anyOf: (
                      | {
                          type: string;
                          instanceof?: undefined;
                        }
                      | {
                          instanceof: string;
                          type?: undefined;
                        }
                    )[];
                  };
                  instanceof?: undefined;
                }
              | {
                  type: string;
                  items?: undefined;
                  instanceof?: undefined;
                }
              | {
                  instanceof: string;
                  type?: undefined;
                  items?: undefined;
                }
            )[];
            description: string;
          };
          key: {
            anyOf: (
              | {
                  type: string;
                  items: {
                    anyOf: (
                      | {
                          type: string;
                          instanceof?: undefined;
                          additionalProperties?: undefined;
                        }
                      | {
                          instanceof: string;
                          type?: undefined;
                          additionalProperties?: undefined;
                        }
                      | {
                          type: string;
                          additionalProperties: boolean;
                          instanceof?: undefined;
                        }
                    )[];
                  };
                  instanceof?: undefined;
                }
              | {
                  type: string;
                  items?: undefined;
                  instanceof?: undefined;
                }
              | {
                  instanceof: string;
                  type?: undefined;
                  items?: undefined;
                }
            )[];
            description: string;
          };
          pfx: {
            anyOf: (
              | {
                  type: string;
                  items: {
                    anyOf: (
                      | {
                          type: string;
                          instanceof?: undefined;
                          additionalProperties?: undefined;
                        }
                      | {
                          instanceof: string;
                          type?: undefined;
                          additionalProperties?: undefined;
                        }
                      | {
                          type: string;
                          additionalProperties: boolean;
                          instanceof?: undefined;
                        }
                    )[];
                  };
                  instanceof?: undefined;
                }
              | {
                  type: string;
                  items?: undefined;
                  instanceof?: undefined;
                }
              | {
                  instanceof: string;
                  type?: undefined;
                  items?: undefined;
                }
            )[];
            description: string;
          };
        };
      };
      SetupExitSignals: {
        type: string;
        description: string;
        link: string;
        cli: {
          exclude: boolean;
        };
      };
      SetupMiddlewares: {
        instanceof: string;
        description: string;
        link: string;
      };
      Static: {
        anyOf: (
          | {
              type: string;
              items: {
                anyOf: {
                  $ref: string;
                }[];
              };
              cli?: undefined;
              $ref?: undefined;
            }
          | {
              type: string;
              cli: {
                negatedDescription: string;
              };
              items?: undefined;
              $ref?: undefined;
            }
          | {
              $ref: string;
              type?: undefined;
              items?: undefined;
              cli?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      StaticObject: {
        type: string;
        additionalProperties: boolean;
        properties: {
          directory: {
            type: string;
            minLength: number;
            description: string;
            link: string;
          };
          staticOptions: {
            type: string;
            link: string;
            additionalProperties: boolean;
          };
          publicPath: {
            anyOf: (
              | {
                  type: string;
                  items: {
                    type: string;
                  };
                  minItems: number;
                }
              | {
                  type: string;
                  items?: undefined;
                  minItems?: undefined;
                }
            )[];
            description: string;
            link: string;
          };
          serveIndex: {
            anyOf: (
              | {
                  type: string;
                  cli: {
                    negatedDescription: string;
                  };
                  additionalProperties?: undefined;
                }
              | {
                  type: string;
                  additionalProperties: boolean;
                  cli?: undefined;
                }
            )[];
            description: string;
            link: string;
          };
          watch: {
            anyOf: (
              | {
                  type: string;
                  cli: {
                    negatedDescription: string;
                  };
                  description?: undefined;
                  link?: undefined;
                }
              | {
                  type: string;
                  description: string;
                  link: string;
                  cli?: undefined;
                }
            )[];
            description: string;
            link: string;
          };
          deny: {
            anyOf: (
              | {
                  type: string;
                  cli: {
                    negatedDescription: string;
                  };
                  items?: undefined;
                }
              | {
                  type: string;
                  items: {
                    type: string;
                    minLength: number;
                    pattern: string;
                  };
                  cli?: undefined;
                }
            )[];
            description: string;
            link: string;
          };
        };
      };
      StaticString: {
        type: string;
        minLength: number;
      };
      WatchFiles: {
        anyOf: (
          | {
              type: string;
              items: {
                anyOf: {
                  $ref: string;
                }[];
              };
              $ref?: undefined;
            }
          | {
              $ref: string;
              type?: undefined;
              items?: undefined;
            }
        )[];
        description: string;
        link: string;
      };
      WatchFilesObject: {
        cli: {
          exclude: boolean;
        };
        type: string;
        properties: {
          paths: {
            anyOf: (
              | {
                  type: string;
                  items: {
                    type: string;
                    minLength: number;
                  };
                  minLength?: undefined;
                }
              | {
                  type: string;
                  minLength: number;
                  items?: undefined;
                }
            )[];
            description: string;
          };
          options: {
            type: string;
            description: string;
            link: string;
            additionalProperties: boolean;
          };
        };
        additionalProperties: boolean;
      };
      WatchFilesString: {
        type: string;
        minLength: number;
      };
      WebSocketServer: {
        anyOf: {
          $ref: string;
        }[];
        description: string;
        link: string;
      };
      WebSocketServerType: {
        enum: string[];
      };
      WebSocketServerEnum: {
        anyOf: (
          | {
              enum: boolean[];
              cli: {
                negatedDescription: string;
                exclude?: undefined;
              };
            }
          | {
              enum: string[];
              cli: {
                exclude: boolean;
                negatedDescription?: undefined;
              };
            }
        )[];
      };
      WebSocketServerFunction: {
        instanceof: string;
      };
      WebSocketServerObject: {
        type: string;
        properties: {
          type: {
            anyOf: {
              $ref: string;
            }[];
          };
          options: {
            type: string;
            additionalProperties: boolean;
            cli: {
              exclude: boolean;
            };
          };
        };
        additionalProperties: boolean;
      };
      WebSocketServerString: {
        type: string;
        minLength: number;
        cli: {
          exclude: boolean;
        };
      };
    };
    additionalProperties: boolean;
    properties: {
      allowedHosts: {
        $ref: string;
      };
      allowedOrigins: {
        $ref: string;
      };
      bonjour: {
        $ref: string;
      };
      client: {
        $ref: string;
      };
      compress: {
        $ref: string;
      };
      devMiddleware: {
        $ref: string;
      };
      headers: {
        $ref: string;
      };
      historyApiFallback: {
        $ref: string;
      };
      host: {
        $ref: string;
      };
      hot: {
        $ref: string;
      };
      ipc: {
        $ref: string;
      };
      liveReload: {
        $ref: string;
      };
      onListening: {
        $ref: string;
      };
      open: {
        $ref: string;
      };
      port: {
        $ref: string;
      };
      proxy: {
        $ref: string;
      };
      server: {
        $ref: string;
      };
      app: {
        $ref: string;
      };
      setupExitSignals: {
        $ref: string;
      };
      setupMiddlewares: {
        $ref: string;
      };
      static: {
        $ref: string;
      };
      watchFiles: {
        $ref: string;
      };
      webSocketServer: {
        $ref: string;
      };
    };
  };
  /**
   * @private
   * @returns {StatsOptions} default stats options
   */
  private static get DEFAULT_STATS();
  /**
   * @param {string} URL url
   * @returns {boolean} true when URL is absolute, otherwise false
   */
  static isAbsoluteURL(URL: string): boolean;
  /**
   * @param {string} gatewayOrFamily gateway or family
   * @param {boolean=} isInternal ip should be internal
   * @returns {string | undefined} resolved IP
   */
  static findIp(
    gatewayOrFamily: string,
    isInternal?: boolean | undefined,
  ): string | undefined;
  /**
   * @param {Host} hostname hostname
   * @returns {Promise<string>} resolved hostname
   */
  static getHostname(hostname: Host): Promise<string>;
  /**
   * @param {Port} port port
   * @param {string} host host
   * @returns {Promise<number | string>} free port
   */
  static getFreePort(port: Port, host: string): Promise<number | string>;
  /**
   * @returns {string} path to cache dir
   */
  static findCacheDir(): string;
  /**
   * The compiler whose configuration the dev server belongs to. For a
   * `MultiCompiler` that is the child naming `devServer`, else the one
   * targeting the web, else the first — anything else reads another child's
   * settings.
   * @private
   * @param {Compiler | MultiCompiler} compiler compiler
   * @returns {Compiler} the compiler that owns the dev server
   */
  private static findDevServerCompiler;
  /**
   * Throw unless the options match the schema.
   *
   * `compiler.hooks.validate` and `compiler.validate`'s lazy-schema and
   * precompiled-check parameters landed together in webpack 5.106, so the hook
   * doubles as the feature probe for them. Validating through the compiler that
   * owns the dev server matters: `compiler.validate` honours that compiler's
   * `validate` option, so asking any other child would read a policy that was
   * never about these options. Either way the schema is only read, and ajv only
   * compiled, once something is actually wrong — the precompiled validator
   * answers the common case in ~1ms, against the ~120ms `schema-utils` spends
   * compiling the schema on its first call.
   * @private
   * @param {Compiler | MultiCompiler} compiler compiler that owns the dev server
   * @param {EXPECTED_ANY} options options
   * @returns {void}
   */
  private static validateOptions;
  /**
   * @private
   * @param {Compiler} compiler compiler
   * @returns {boolean} true when target is `web` or `universal`, otherwise false
   */
  private static isWebTarget;
  /**
   * Keep a socket handed to an `upgrade` listener from taking the process
   * down: Node.js removes its own `error` listener before emitting `upgrade`,
   * and a socket no listener claims (a path that is not the hot endpoint's,
   * or a proxy's while it resolves) has none until something adds one. A
   * reset from the client would be an unhandled `error` event.
   * @param {import("node:stream").Duplex} socket the upgrade's socket
   */
  static #guardUpgradeSocket(socket: import("node:stream").Duplex): void;
  /**
   * Answer an upgrade with a plain HTTP status and close it.
   * @param {import("node:stream").Duplex} socket the upgrade's socket
   * @param {number} status status code
   * @param {string} message status message
   */
  static #refuseUpgrade(
    socket: import("node:stream").Duplex,
    status: number,
    message: string,
  ): void;
  /**
   * The modules a lazy compilation request names, as a developer reads them:
   * relative to the compiler's context.
   *
   * A request lists the backend's keys after its prefix, separated by `@`:
   * every module the page uses, those it already did among them, when a new
   * one makes it open another stream. Each is looked up in the last build,
   * which handed them out: the key replaces `@` before encoding, so the path
   * cannot be read back out of it. One that build already compiled is not
   * what the build starting now compiles, and one it does not know is not a
   * module the backend counts either, so both are left out.
   * @param {string} requestUrl the request's url
   * @param {Compiler} compiler the compiler the request started a build of
   * @returns {string[]} the modules
   */
  static #lazyCompilationModules(
    requestUrl: string,
    compiler: Compiler,
  ): string[];
  /**
   * @param {string} hostname a hostname, without brackets
   * @returns {boolean} true when it names this machine: `localhost`, a name under it, or a loopback address
   */
  static #isLoopbackHostname(hostname: string): boolean;
  /**
   * Add names to a `Vary` header, once each.
   * @param {number | string | string[] | undefined} value the header as it is
   * @param {string[]} names names to add
   * @returns {string} the header with them
   */
  static #mergeVary(
    value: number | string | string[] | undefined,
    names: string[],
  ): string;
  /**
   * Keep what `allowedOrigins` decided for a response once a handler further
   * down — a proxy, above all — has set headers of its own. Those are set
   * with `setHeader`, which replaces a header of the same name and leaves
   * the rest. A target's `Vary` would drop the request headers the answer
   * depends on, and a cache would hand one page's answer to another. A target
   * that leaves out `Access-Control-Allow-Origin` for an origin it refuses,
   * but still sends `Access-Control-Allow-Credentials`, would pair that with
   * the origin allowed here without credentials, and the browser would read
   * it as a credentialed grant.
   * @param {ServerResponse} response response
   * @param {boolean} withCredentials whether credentials were granted here
   */
  static #keepCrossOriginHeaders(
    response: ServerResponse,
    withCredentials: boolean,
  ): void;
  /**
   * @param {Configuration<A, S> | undefined} options options
   * @param {(Compiler | MultiCompiler)=} compiler compiler, omitted when the server is used as a plugin via `apply()`
   */
  constructor(
    options: Configuration<A, S> | undefined,
    compiler?: (Compiler | MultiCompiler) | undefined,
  );
  compiler:
    import("webpack").Compiler | import("webpack").MultiCompiler | undefined;
  /**
   * @type {ReturnType<Compiler["getInfrastructureLogger"]>}
   */
  logger: ReturnType<Compiler["getInfrastructureLogger"]>;
  options: Configuration<A, S>;
  /**
   * @type {FSWatcher[]}
   */
  staticWatchers: FSWatcher[];
  /**
   * @private
   * @type {{ name: string | symbol, listener: (...args: EXPECTED_ANY[]) => void }[]} }
   */
  private listeners;
  /**
   * @private
   * @type {(() => RequestHandler | undefined)[]}
   */
  private webSocketProxies;
  /**
   * @type {Socket[]}
   */
  sockets: Socket[];
  /**
   * @private
   * @type {string | undefined}
   */
  private currentHash;
  /**
   * @private
   * @type {boolean}
   */
  private isPlugin;
  /**
   * @private
   * @returns {Compiler["options"]} compiler options
   */
  private getCompilerOptions;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private normalizeOptions;
  /**
   * The client transport the page's runtime is handed, as
   * `__webpack_dev_server_client__`: the module `client.webSocketTransport`
   * names, or the built-in one for the endpoint this server serves. The
   * built-in one is handed over too, as it always was — what reads that
   * global is not only the runtime (React Refresh's overlay did, before it
   * read `client/socket`). It is resolved here so a name that resolves to
   * nothing is reported at startup, in the words it always was.
   * @private
   * @returns {string | undefined} the resolved module, or nothing when there is no client of this server's to hand it to
   */
  private resolveClientTransport;
  /**
   * @template T
   * @private
   * @returns {Promise<T>} server transport
   */
  private getServerTransport;
  /**
   * Whether a subclass names a client entry of its own.
   * @private
   * @returns {boolean} true when `getClientEntry()` is overridden
   */
  private hasOwnClientEntry;
  /**
   * Whether a subclass names a hot entry of its own.
   * @private
   * @returns {boolean} true when `getClientHotEntry()` is overridden
   */
  private hasOwnClientHotEntry;
  /**
   * @deprecated webpack-dev-middleware adds the client entry now; this still
   * returns the path it always did, and goes away in the next major release.
   * @returns {string} the client entry
   */
  getClientEntry(): string;
  /**
   * @deprecated webpack-dev-middleware applies updates itself now, without
   * `webpack/hot/dev-server`; this still returns the path it always did, and
   * goes away in the next major release.
   * @returns {string | void} the hot entry
   */
  getClientHotEntry(): string | void;
  /**
   * @private
   * @returns {void}
   */
  private setupProgressPlugin;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private initialize;
  webSocketServer: any;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private setupApp;
  /** @type {A | undefined} */
  app: A | undefined;
  /**
   * @private
   * @param {Stats | MultiStats} statsObj stats
   * @returns {StatsCompilation} stats of compilation
   */
  private getStats;
  /**
   * @private
   * @returns {void}
   */
  private setupHooks;
  /**
   * @private
   * @type {Stats | MultiStats}
   */
  private stats;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private setupWatchStaticFiles;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private setupWatchFiles;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private setupMiddlewares;
  /** @type {import("webpack-dev-middleware").API<Request, Response>} */
  middleware:
    | import("webpack-dev-middleware").API<
        import("express").Request<
          import("express-serve-static-core").ParamsDictionary,
          any,
          any,
          import("qs").ParsedQs,
          Record<string, any>
        >,
        import("express").Response<any, Record<string, any>>
      >
    | undefined;
  /** @type {import("webpack-dev-middleware").API<Request, Response>} */
  hotMiddleware:
    | import("webpack-dev-middleware").API<
        import("express").Request<
          import("express-serve-static-core").ParamsDictionary,
          any,
          any,
          import("qs").ParsedQs,
          Record<string, any>
        >,
        import("express").Response<any, Record<string, any>>
      >
    | undefined;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private createServer;
  /** @type {S | undefined} */
  server: S | undefined;
  isTlsServer: boolean | undefined;
  /**
   * Serves webpack's lazy compilation from this server, so it shares the host,
   * port and protocol, where the compiler's webpack has the hook for it.
   * @private
   * @returns {Promise<void>}
   */
  private setupLazyCompilation;
  /**
   * The hot options handed to webpack-dev-middleware.
   *
   * A `webSocketServer` naming an implementation of its own — a class, or a
   * module that exports one — or giving the socket a port or a server of its
   * own is wrapped into the shape the middleware asks a custom transport for.
   * The middleware does not offer those, and this server has documented them
   * since v4, so they keep working with one path from a build to a page
   * rather than two.
   * @private
   * @returns {Promise<EXPECTED_ANY>} the middleware's `hot` option
   */
  private getHotOptions;
  /**
   * Judge every client that reaches the hot endpoint.
   *
   * The middleware hands over each connection and the request it joined with,
   * and applies no policy of its own. This is that policy: the same
   * `allowedHosts`, `Origin` and same-origin rules this server has always
   * applied, in the same order, before anything is published to a client.
   * @private
   * @returns {void}
   */
  private guardHotEndpoint;
  /**
   * The hot endpoint's middleware: this server's own, or — when a
   * `setupMiddlewares` of the user's put a middleware of their own in its
   * place — the one this server keeps for the endpoint alone.
   * @private
   * @returns {import("webpack-dev-middleware").API<Request, Response> | undefined} the middleware
   */
  private getHotMiddleware;
  /**
   * A client the guard let through: tracked for `webSocketServer.clients`,
   * announced on `webSocketServer.implementation`, and sent what this
   * server's own client was sent on connecting.
   * @private
   * @param {HotClient} client the client
   * @param {IncomingMessage} request the request it joined with
   */
  private addHotClient;
  /**
   * This server's own message, in the shape it has always had —
   * `{ type, data, params }` — next to the middleware's for the same event.
   *
   * The runtime is the middleware's and reads its own messages; this is for
   * whatever reads the socket directly: React Refresh's overlay through
   * `webpack-dev-server/client/socket`, a client wired by hand, a test. The
   * runtime passes over a message without an `action`.
   *
   * TODO remove in the next major release, with `sendMessage`.
   * @private
   * @param {HotClient[] | undefined} clients the clients to send to, or everyone
   * @param {string} type type
   * @param {EXPECTED_ANY=} data data
   * @param {EXPECTED_ANY=} params params
   */
  private publishLegacy;
  /**
   * A build's stats as this server has always sent them: the hash, then
   * `still-ok` for a build that changed nothing, or `ok`, or its warnings
   * and errors.
   *
   * TODO remove in the next major release, with `publishLegacy` and
   * `sendMessage`.
   * @private
   * @param {HotClient[] | undefined} clients the clients to send to, or everyone
   * @param {StatsCompilation} stats stats
   * @param {boolean=} force send them even when nothing changed
   */
  private sendStats;
  /**
   * @private
   * @param {string} defaultOpenTarget default open target
   * @returns {Promise<void>}
   */
  private openBrowser;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private runBonjour;
  /**
   * @private
   * @type {Bonjour | undefined}
   */
  private bonjour;
  /**
   * @private
   * @param {() => void} callback callback
   * @returns {void}
   */
  private stopBonjour;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private logStatus;
  /**
   * @private
   * @param {Request} req request
   * @param {Response} res response
   * @param {NextFunction} next next function
   */
  private setHeaders;
  /**
   * @private
   * @param {string} value value
   * @returns {boolean} true when host allowed, otherwise false
   */
  private isHostAllowed;
  /**
   * TODO in the next major release remove: `headers` will only add headers,
   * and `allowedOrigins: "all"` is how every origin is allowed.
   * @private
   * @returns {boolean} true when the user has configured a wildcard
   * Access-Control-Allow-Origin header (opting into fully open cross-origin access)
   */
  private isUserCORSWildcardEnabled;
  /**
   * @private
   * @param {{ [key: string]: string | undefined }} headers headers
   * @param {string} headerToCheck header to check
   * @param {boolean} validateHost need to validate host
   * @returns {boolean} true when host is valid, otherwise false
   */
  private isValidHost;
  /**
   * The origin rule of `allowedOrigins: "auto"`.
   *
   * TODO in the next major release remove, with "auto": `#isListedOrSameOrigin`
   * is the rule then, and `allowedHosts` stops granting origins.
   * @private
   * @param {{ [key: string]: string | undefined }} headers headers
   * @returns {boolean} true when is same origin, otherwise false
   */
  private isSameOrigin;
  /**
   * Whether a request's origin may use this server, by `allowedOrigins` — or
   * by `allowedHosts`, as it always was, when that is "auto".
   * @private
   * @param {{ [key: string]: string | undefined }} headers request headers
   * @returns {boolean} true when allowed
   */
  private isOriginAllowed;
  /**
   * Send one of this server's messages to some clients, as
   * `devServer.sendMessage(devServer.webSocketServer.clients, type, data)`.
   *
   * The page's runtime is webpack-dev-middleware's, which reads its own
   * messages, so the two this server's client acted on are also said in its
   * words: `static-changed` (and `content-changed`, its older name) reload the
   * page, and `error` is shown. The message itself still goes out as it always
   * did, for anything reading the socket directly.
   * @deprecated use the middleware's `publish(payload)`, or `publish(payload, client)` for one client; this goes away in the next major release
   * @param {ClientConnection[]} clients clients
   * @param {string} type type
   * @param {EXPECTED_ANY=} data data
   * @param {EXPECTED_ANY=} params params
   */
  sendMessage(
    clients: ClientConnection[],
    type: string,
    data?: EXPECTED_ANY | undefined,
    params?: EXPECTED_ANY | undefined,
  ): void;
  /**
   * @param {string | string[]} watchPath watch path
   * @param {WatchOptions=} watchOptions watch options
   * @returns {Promise<void>}
   */
  watchFiles(
    watchPath: string | string[],
    watchOptions?: WatchOptions | undefined,
  ): Promise<void>;
  /**
   * @param {import("webpack-dev-middleware").Callback=} callback callback
   */
  invalidate(
    callback?: import("webpack-dev-middleware").Callback | undefined,
  ): void;
  /**
   * @returns {Promise<void>}
   */
  start(): Promise<void>;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private setup;
  /**
   * @private
   * @returns {Promise<void>}
   */
  private listen;
  /**
   * @param {((err?: Error) => void)=} callback callback
   */
  startCallback(callback?: ((err?: Error) => void) | undefined): void;
  /**
   * @returns {Promise<void>}
   */
  stop(): Promise<void>;
  /**
   * @param {((err?: Error) => void)=} callback callback
   */
  stopCallback(callback?: ((err?: Error) => void) | undefined): void;
  /**
   * @param {Compiler | MultiCompiler} compiler compiler
   * @returns {void}
   */
  apply(compiler: Compiler | MultiCompiler): void;
  #private;
}
import { EventEmitter } from "node:events";
import fs from "graceful-fs";
/**
 * @overload
 * @param {NextHandleFunction} fn function
 * @returns {BasicApplication} application
 */
declare function useFn(fn: NextHandleFunction): BasicApplication;
/**
 * @overload
 * @param {HandleFunction} fn function
 * @returns {BasicApplication} application
 */
declare function useFn(fn: HandleFunction): BasicApplication;
/**
 * @overload
 * @param {string} route route
 * @param {NextHandleFunction} fn function
 * @returns {BasicApplication} application
 */
declare function useFn(route: string, fn: NextHandleFunction): BasicApplication;

// DO NOT REMOVE THIS!
type DevServerConfiguration = Configuration;
declare module "webpack" {
  interface Configuration {
    /**
     * Can be used to configure the behaviour of webpack-dev-server when
     * the webpack config is passed to webpack-dev-server CLI.
     */
    devServer?: DevServerConfiguration | undefined;
  }
}
