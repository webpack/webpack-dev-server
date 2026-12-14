import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import util from "node:util";
import fs from "graceful-fs";
import ipaddr from "ipaddr.js";
import { validate } from "schema-utils";
import hotOptions, { bridge, clientEntryQuery } from "./hotOptions.js";
import schemaCheck from "./options.check.js";
import schema from "./options.json" with { type: "json" };
import { createStaticDeny } from "./staticDeny.js";

// Named `cjsRequire` (not `require`) so it doesn't shadow the implicit CommonJS
// `require` in the transpiled `dist/cjs` build, which would collide with the
// `require("url")` that `babel-plugin-transform-import-meta` injects here.
const cjsRequire = createRequire(import.meta.url);

/** @type {Promise<typeof import("webpack") | undefined> | undefined} */
let webpackPeer;

/**
 * Lazily load the optional `webpack` peer dependency.
 * @returns {Promise<typeof import("webpack") | undefined>} resolved webpack module, or undefined when not installed
 */
function loadWebpackPeer() {
  webpackPeer ??= import("webpack")
    .then((m) => m.default)
    .catch(() => undefined);
  return webpackPeer;
}

// Published as part of `types/`, which an `@import` would leave out.
/* eslint-disable webpack/prefer-import-tag */
/** @typedef {import("schema-utils").Schema} Schema */
/** @typedef {import("webpack").Compiler} Compiler */
/** @typedef {import("webpack").MultiCompiler} MultiCompiler */
/** @typedef {import("webpack").Configuration} WebpackConfiguration */
/** @typedef {import("webpack").StatsOptions} StatsOptions */
/** @typedef {import("webpack").StatsCompilation} StatsCompilation */
/** @typedef {import("webpack").Stats} Stats */
/** @typedef {import("webpack").MultiStats} MultiStats */
/** @typedef {import("os").NetworkInterfaceInfo} NetworkInterfaceInfo */
/** @typedef {import("chokidar").ChokidarOptions} WatchOptions */
/** @typedef {import("events").EventEmitter & { options: import("watchpack").WatchOptions, close(): void }} FSWatcher */
/** @typedef {import("connect-history-api-fallback").Options} ConnectHistoryApiFallbackOptions */
/** @typedef {import("bonjour-service").Bonjour} Bonjour */
/** @typedef {import("bonjour-service").Service} BonjourOptions */
/** @typedef {import("http-proxy-middleware").RequestHandler} RequestHandler */
/** @typedef {import("http-proxy-middleware").Options} HttpProxyMiddlewareOptions */
/** @typedef {import("http-proxy-middleware").Filter} HttpProxyMiddlewareOptionsFilter */
/** @typedef {import("serve-index").Options} ServeIndexOptions */
/** @typedef {import("serve-static").ServeStaticOptions} ServeStaticOptions */
/** @typedef {import("ipaddr.js").IPv4} IPv4 */
/** @typedef {import("ipaddr.js").IPv6} IPv6 */
/** @typedef {import("net").Socket} Socket */
/** @typedef {import("http").Server} HTTPServer */
/** @typedef {import("http").IncomingMessage} IncomingMessage */
/** @typedef {import("http").ServerResponse} ServerResponse */
/** @typedef {import("open").Options} OpenOptions */
/** @typedef {import("express").Application} ExpressApplication */
/** @typedef {import("express").RequestHandler} ExpressRequestHandler */
/** @typedef {import("express").ErrorRequestHandler} ExpressErrorRequestHandler */
/** @typedef {import("express").Request} ExpressRequest */
/** @typedef {import("express").Response} ExpressResponse */
/* eslint-enable webpack/prefer-import-tag */

// eslint-disable-next-line jsdoc/reject-any-type
/** @typedef {any} EXPECTED_ANY */

/** @typedef {(err?: EXPECTED_ANY) => void} NextFunction */
/** @typedef {(req: IncomingMessage, res: ServerResponse) => void} SimpleHandleFunction */
/** @typedef {(req: IncomingMessage, res: ServerResponse, next: NextFunction) => void} NextHandleFunction */
/** @typedef {(err: EXPECTED_ANY, req: IncomingMessage, res: ServerResponse, next: NextFunction) => void} ErrorHandleFunction */
/** @typedef {SimpleHandleFunction | NextHandleFunction | ErrorHandleFunction} HandleFunction */

// Published as part of `types/`, which an `@import` would leave out.
// eslint-disable-next-line webpack/prefer-import-tag
/** @typedef {import("https").ServerOptions} ServerOptions */

/**
 * @template {BasicApplication} [T=ExpressApplication]
 * @typedef {T extends ExpressApplication ? ExpressRequest : IncomingMessage} Request
 */
/**
 * @template {BasicApplication} [T=ExpressApplication]
 * @typedef {T extends ExpressApplication ? ExpressResponse : ServerResponse} Response
 */

/**
 * @template {Request} T
 * @template {Response} U
 * @typedef {import("webpack-dev-middleware").Options<T, U>} DevMiddlewareOptions
 */

/**
 * @template {Request} T
 * @template {Response} U
 * @typedef {import("webpack-dev-middleware").Context<T, U>} DevMiddlewareContext
 */

/**
 * @typedef {"local-ip" | "local-ipv4" | "local-ipv6" | string} Host
 */

/**
 * @typedef {number | string | "auto"} Port
 */

/**
 * @typedef {object} WatchFiles
 * @property {string | string[]} paths paths
 * @property {(WatchOptions & { aggregateTimeout?: number, ignored?: WatchOptions["ignored"], poll?: number | boolean })=} options options
 */

/**
 * @typedef {object} Static
 * @property {string=} directory directory
 * @property {(string | string[])=} publicPath public path
 * @property {(boolean | ServeIndexOptions)=} serveIndex serve index
 * @property {ServeStaticOptions=} staticOptions static options
 * @property {(boolean | WatchOptions & { aggregateTimeout?: number, ignored?: WatchOptions["ignored"], poll?: number | boolean })=} watch watch and watch options
 * @property {(boolean | string[])=} deny files never to serve from the directory, matched against each segment of the path: `true` for the default list of secrets, or patterns of your own
 */

/**
 * @typedef {object} NormalizedStatic
 * @property {string} directory
 * @property {string[]} publicPath
 * @property {false | ServeIndexOptions} serveIndex
 * @property {ServeStaticOptions} staticOptions
 * @property {false | WatchOptions} watch
 * @property {string[]=} deny
 */

/**
 * @template {BasicApplication} [A=ExpressApplication]
 * @template {BasicServer} [S=import("http").Server]
 * @typedef {"http" | "https" | "http2" | string | ((serverOptions: ServerOptions, application: A) => S)} ServerType
 */

/**
 * @template {BasicApplication} [A=ExpressApplication]
 * @template {BasicServer} [S=import("http").Server]
 * @typedef {object} ServerConfiguration
 * @property {ServerType<A, S>=} type type
 * @property {ServerOptions=} options options
 */

/**
 * @typedef {object} WebSocketServerConfiguration
 * @property {("ws" | string | typeof import("./servers/BaseServer.js").default)=} type type
 * @property {Record<string, EXPECTED_ANY>=} options options
 */

/**
 * @typedef {(import("ws").WebSocket & { send: import("ws").WebSocket["send"], terminate: import("ws").WebSocket["terminate"], ping: import("ws").WebSocket["ping"] }) & { isAlive?: boolean }} ClientConnection
 */

/**
 * @typedef {import("ws").WebSocketServer & { close: import("ws").WebSocketServer["close"] }} WebSocketServer
 */

/**
 * @typedef {{ implementation: WebSocketServer, clients: ClientConnection[] }} WebSocketServerImplementation
 */

/**
 * A client the hot endpoint handed over, of either transport: a WebSocket, or
 * the event stream's response. Neither one's write or close method exists on
 * the other, which is why anything handling both goes through the middleware
 * or asks before calling.
 * @typedef {ClientConnection | ServerResponse} HotClient
 */

/**
 * @typedef {{ path?: HttpProxyMiddlewareOptionsFilter | undefined, context?: HttpProxyMiddlewareOptionsFilter | undefined } & HttpProxyMiddlewareOptions} ProxyConfigArrayItem
 */

/**
 * @typedef {(ProxyConfigArrayItem | ((req?: Request | undefined, res?: Response | undefined, next?: NextFunction | undefined) => ProxyConfigArrayItem))[]} ProxyConfigArray
 */

/**
 * @typedef {object} OpenApp
 * @property {string=} name
 * @property {string[]=} arguments
 */

/**
 * @typedef {object} Open
 * @property {(string | string[] | OpenApp)=} app
 * @property {(string | string[])=} target target
 */

/**
 * @typedef {object} NormalizedOpen
 * @property {string} target
 * @property {import("open").Options} options
 */

/**
 * @typedef {object} WebSocketURL
 * @property {string=} hostname hostname
 * @property {string=} password password
 * @property {string=} pathname pathname
 * @property {(number | string)=} port port
 * @property {string=} protocol protocol
 * @property {string=} username username
 */

/**
 * @typedef {boolean | ((error: Error) => void)} OverlayMessageOptions
 */

/**
 * @typedef {object} ClientConfiguration
 * @property {"log" | "info" | "warn" | "error" | "none" | "verbose"=} logging logging
 * @property {(boolean | { warnings?: OverlayMessageOptions, errors?: OverlayMessageOptions, runtimeErrors?: OverlayMessageOptions, trustedTypesPolicyName?: string })=} overlay overlay
 * @property {(boolean | "linear" | "circular")=} progress progress
 * @property {(boolean | number)=} reconnect reconnect
 * @property {("ws" | string)=} webSocketTransport web socket transport
 * @property {(string | WebSocketURL)=} webSocketURL web socket URL
 */

/**
 * @typedef {{ key: string, value: string }[] | Record<string, string | string[]>} Headers
 */

/**
 * @template {BasicApplication} [T=ExpressApplication]
 * @typedef {T extends ExpressApplication ? ExpressRequestHandler | ExpressErrorRequestHandler : HandleFunction} MiddlewareHandler
 */

/**
 * @typedef {{ name?: string, path?: string, middleware: MiddlewareHandler }} MiddlewareObject
 */

/**
 * @typedef {MiddlewareObject | MiddlewareHandler} Middleware
 */

/** @typedef {import("net").Server | import("tls").Server} BasicServer */

/**
 * @template {BasicApplication} [A=ExpressApplication]
 * @template {BasicServer} [S=import("http").Server]
 * @typedef {object} Configuration
 * @property {(boolean | string)=} ipc
 * @property {Host=} host
 * @property {Port=} port
 * @property {(boolean | "only")=} hot
 * @property {boolean=} liveReload
 * @property {DevMiddlewareOptions<Request, Response>=} devMiddleware
 * @property {boolean=} compress
 * @property {("auto" | "all" | string | string[])=} allowedHosts
 * @property {("auto" | "all" | string | string[])=} allowedOrigins
 * @property {(boolean | ConnectHistoryApiFallbackOptions)=} historyApiFallback
 * @property {(boolean | Record<string, never> | BonjourOptions)=} bonjour
 * @property {(string | string[] | WatchFiles | (string | WatchFiles)[])=} watchFiles
 * @property {(boolean | string | Static | (string | Static)[])=} static
 * @property {(ServerType<A, S> | ServerConfiguration<A, S>)=} server
 * @property {(() => Promise<A>)=} app
 * @property {(boolean | "ws" | string | WebSocketServerConfiguration)=} webSocketServer
 * @property {ProxyConfigArray=} proxy
 * @property {(boolean | string | Open | (string | Open)[])=} open
 * @property {boolean=} setupExitSignals
 * @property {(boolean | ClientConfiguration)=} client
 * @property {(Headers | ((req: Request, res: Response, context: DevMiddlewareContext<Request, Response> | undefined) => Headers))=} headers
 * @property {((devServer: Server<A, S>) => void)=} onListening
 * @property {((middlewares: Middleware[], devServer: Server<A, S>) => Middleware[])=} setupMiddlewares
 */

if (!process.env.WEBPACK_SERVE) {
  process.env.WEBPACK_SERVE = "true";
}

/**
 * @template T
 * @typedef {() => T} FunctionReturning
 */

/**
 * @template T
 * @param {FunctionReturning<T>} fn memorized function
 * @returns {FunctionReturning<T>} new function
 */
const memoize = (fn) => {
  let cache = false;
  /** @type {T | undefined} */
  let result;
  return () => {
    if (cache) {
      return /** @type {T} */ (result);
    }

    result = fn();
    cache = true;
    // Allow to clean up memory for fn
    // and all dependent resources
    /** @type {FunctionReturning<T> | undefined} */
    (fn) = undefined;
    return /** @type {T} */ (result);
  };
};

const getExpress = memoize(async () => (await import("express")).default);

/**
 * @param {OverlayMessageOptions=} setting overlay settings
 * @returns {undefined | string | boolean} encoded overlay settings
 */
const encodeOverlaySettings = (setting) =>
  typeof setting === "function"
    ? encodeURIComponent(setting.toString())
    : setting;

// TODO remove these three in the next major release, along with what they
// stand behind.
const deprecatedClientEntry = util.deprecate(
  () => cjsRequire.resolve("../client/index.js"),
  "'getClientEntry()' is deprecated and will be removed in the next major release. webpack-dev-middleware adds the client to the compilation itself; list 'webpack-dev-server/client/index.js' in 'entry' if you need it by hand.",
  "DEP_WEBPACK_DEV_SERVER_GET_CLIENT_ENTRY",
);

const deprecatedClientHotEntry = util.deprecate(
  /**
   * @param {boolean | "only" | undefined} hot the `hot` option
   * @returns {string | void} the hot entry
   */
  (hot) => {
    if (hot === "only") {
      return cjsRequire.resolve("webpack/hot/only-dev-server");
    } else if (hot) {
      return cjsRequire.resolve("webpack/hot/dev-server");
    }
  },
  "'getClientHotEntry()' is deprecated and will be removed in the next major release. webpack-dev-middleware applies updates itself, without a 'webpack/hot' entry.",
  "DEP_WEBPACK_DEV_SERVER_GET_CLIENT_HOT_ENTRY",
);

const warnSendMessageDeprecated = util.deprecate(
  () => {},
  "'sendMessage()' is deprecated and will be removed in the next major release. Use the middleware's 'publish(payload)', or 'publish(payload, client)' for one client, instead: 'devServer.middleware.publish({ action: \"reload\" })' reloads every page.",
  "DEP_WEBPACK_DEV_SERVER_SEND_MESSAGE",
);

// Working for overload, because typescript doesn't support this yes
/**
 * @overload
 * @param {NextHandleFunction} fn function
 * @returns {BasicApplication} application
 */
/**
 * @overload
 * @param {HandleFunction} fn function
 * @returns {BasicApplication} application
 */
/**
 * @overload
 * @param {string} route route
 * @param {NextHandleFunction} fn function
 * @returns {BasicApplication} application
 */
/**
 * @param {string} route route
 * @param {HandleFunction} fn function
 * @returns {BasicApplication} application
 */
// eslint-disable-next-line no-unused-vars
function useFn(route, fn) {
  return /** @type {BasicApplication} */ ({});
}

// A scheme alone: `.+` would also span `://`, and take a page at
// `http://name-extension:8000` for a browser extension.
const DEFAULT_ALLOWED_PROTOCOLS = /^(?:file|[a-z][a-z\d+.-]*-extension):/i;

const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1"]);

// What `static.deny: true` keeps out of reach: environment files, keys and
// certificates, package-manager credentials, and the repository. The dotfiles
// among them are already ignored by `serve-static` unless `staticOptions` says
// otherwise; listed anyway, so that saying otherwise does not expose them.
const DEFAULT_STATIC_DENY = [
  ".env",
  ".env.*",
  "*.{crt,pem,key,p12,pfx,cer,der}",
  ".npmrc",
  ".yarnrc.yml",
  ".git",
];

// TODO in the next major release remove both: `allowedHosts` will only check
// `Host`, and `headers` will only add headers, with `allowedOrigins` the one
// option that decides which origins may use the server.
const warnAllowedHostsAllOrigins = util.deprecate(
  () => {},
  "'allowedHosts: \"all\"' also lets every origin use this server, which is deprecated: in the next major release it will only stop checking the 'Host' header. Set 'allowedOrigins: \"all\"' to keep allowing every origin, or list the ones that need it.",
);

const warnCorsWildcardOrigins = util.deprecate(
  () => {},
  "An 'Access-Control-Allow-Origin: *' entry in 'headers' also turns off this server's 'Cross-Origin-Resource-Policy', which is deprecated: in the next major release 'headers' will only add headers. Set 'allowedOrigins: \"all\"' to keep allowing every origin, or list the ones that need it.",
);

/**
 * @typedef {object} BasicApplication
 * @property {typeof useFn} use
 */

const pluginName = "webpack-dev-server";

/**
 * The server each compiler's lazy compilation backend is served from; a
 * restart or another server for the same compiler takes over its one tap.
 * @type {WeakMap<Compiler, Server<EXPECTED_ANY, EXPECTED_ANY>>}
 */
const lazyCompilationServers = new WeakMap();

/**
 * The start of every url webpack's lazy compilation backend answers on a
 * server it shares.
 */
const LAZY_COMPILATION_PREFIX = "/lazy-compilation-using-";

/**
 * The module each key webpack's lazy compilation backend handed out stands
 * for, by compiler, as of its last build — the key replaces `@` before
 * encoding, so the path cannot be read back out of it — and whether that
 * build already compiled it.
 * @type {WeakMap<Compiler, Map<string, { resource: string, active: boolean }>>}
 */
const lazyCompilationResources = new WeakMap();

/**
 * The modules each compiler has been told to compile lazily since its last
 * build finished: a page shows one list per compilation and replaces it with
 * the next, so each message names every module still pending, not only the
 * newest.
 * @type {WeakMap<Compiler, Set<string>>}
 */
const lazyCompilationPending = new WeakMap();

/**
 * The request headers `allowedOrigins` judges a request by: `Origin`, or for a
 * request without one, its `Referer` and `Sec-Fetch-*` headers.
 */
const CROSS_ORIGIN_VARY = [
  "Origin",
  "Referer",
  "Sec-Fetch-Site",
  "Sec-Fetch-Mode",
];

/**
 * The responses whose cross-origin headers are checked again when written.
 * @type {WeakSet<ServerResponse>}
 */
const crossOriginResponses = new WeakSet();

/**
 * The upgrade sockets that have an `error` listener of this server's.
 * @type {WeakSet<import("node:stream").Duplex>}
 */
const guardedUpgradeSockets = new WeakSet();

/**
 * The hot middlewares `guardHotEndpoint` has subscribed to.
 * @type {WeakSet<import("webpack-dev-middleware").API<Request, Response>>}
 */
const guardedHotMiddlewares = new WeakSet();

/**
 * @template {BasicApplication} [A=ExpressApplication]
 * @template {BasicServer} [S=HTTPServer]
 */
class Server {
  /**
   * What `webSocketServer` is while the socket is the middleware's: the
   * clients the hot endpoint let through, and an emitter for each that joins.
   * @type {{ implementation: EventEmitter, clients: ClientConnection[] } | undefined}
   */
  #webSocketServerFacade;

  /**
   * Requests the stand-in passed back, as no backend answers their url.
   * @type {WeakSet<Request>}
   */
  #lazyCompilationUnmatched = new WeakSet();

  /**
   * What webpack's lazy compilation backend is handed as the server it
   * shares. Handed the real one, it would answer its urls before any
   * middleware runs — before the `Host` and `Origin` checks — so it gets this
   * stand-in, and the `lazy-compilation` middleware passes it only the
   * requests those checks let through. An `EventEmitter`, as webpack attaches
   * to it as to a Node.js server, by its `request` listeners.
   * @type {EventEmitter & { listen: () => void }}
   */
  // eslint-disable-next-line unicorn/prefer-event-target
  #lazyCompilationServer = Object.assign(new EventEmitter(), {
    listen() {
      throw new Error("The lazy compilation server is not listened on");
    },
  });

  /**
   * @param {Configuration<A, S> | undefined} options options
   * @param {(Compiler | MultiCompiler)=} compiler compiler, omitted when the server is used as a plugin via `apply()`
   */
  constructor(options, compiler) {
    options = options === undefined ? {} : options;

    if (compiler) {
      Server.validateOptions(compiler, options);

      this.compiler = compiler;

      /**
       * @type {ReturnType<Compiler["getInfrastructureLogger"]>}
       */
      this.logger = this.compiler.getInfrastructureLogger(pluginName);
    }
    this.options = options;
    /**
     * @type {FSWatcher[]}
     */
    this.staticWatchers = [];
    /**
     * @private
     * @type {{ name: string | symbol, listener: (...args: EXPECTED_ANY[]) => void }[]} }
     */
    this.listeners = [];
    // Keep track of websocket proxies for external websocket upgrade.
    /**
     * @private
     * @type {(() => RequestHandler | undefined)[]}
     */
    this.webSocketProxies = [];
    /**
     * @type {Socket[]}
     */
    this.sockets = [];
    /**
     * @private
     * @type {string | undefined}
     */

    this.currentHash = undefined;
    /**
     * @private
     * @type {boolean}
     */
    this.isPlugin = false;
  }

  static get schema() {
    return schema;
  }

  /**
   * @private
   * @returns {StatsOptions} default stats options
   */
  static get DEFAULT_STATS() {
    return {
      all: false,
      hash: true,
      warnings: true,
      errors: true,
      errorDetails: false,
    };
  }

  /**
   * @param {string} URL url
   * @returns {boolean} true when URL is absolute, otherwise false
   */
  static isAbsoluteURL(URL) {
    // Don't match Windows paths `c:\`
    if (/^[a-zA-Z]:\\/.test(URL)) {
      return false;
    }

    // Scheme: https://tools.ietf.org/html/rfc3986#section-3.1
    // Absolute URL: https://tools.ietf.org/html/rfc3986#section-4.3
    return /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(URL);
  }

  /**
   * @param {string} gatewayOrFamily gateway or family
   * @param {boolean=} isInternal ip should be internal
   * @returns {string | undefined} resolved IP
   */
  static findIp(gatewayOrFamily, isInternal) {
    if (gatewayOrFamily === "v4" || gatewayOrFamily === "v6") {
      for (const networks of Object.values(os.networkInterfaces())) {
        for (const network of networks ?? []) {
          if (!network || !network.address) {
            continue;
          }

          if (network.family !== `IP${gatewayOrFamily}`) {
            continue;
          }

          if (
            typeof isInternal !== "undefined" &&
            network.internal !== isInternal
          ) {
            continue;
          }

          if (gatewayOrFamily === "v6") {
            const range = ipaddr.parse(network.address).range();

            if (
              range !== "ipv4Mapped" &&
              range !== "uniqueLocal" &&
              range !== "loopback"
            ) {
              continue;
            }
          }

          return network.address.includes(":")
            ? `[${network.address}]`
            : network.address;
        }
      }

      return undefined;
    }

    const gatewayIp = ipaddr.parse(gatewayOrFamily);

    // Look for the matching interface in all local interfaces.
    for (const addresses of Object.values(os.networkInterfaces())) {
      for (const network of addresses ?? []) {
        if (!network?.cidr) {
          continue;
        }

        const net = ipaddr.parseCIDR(network.cidr);

        if (
          net[0] &&
          net[0].kind() === gatewayIp.kind() &&
          // eslint-disable-next-line unicorn/prefer-regexp-test
          gatewayIp.match(net)
        ) {
          return net[0].toString();
        }
      }
    }
  }

  /**
   * @param {Host} hostname hostname
   * @returns {Promise<string>} resolved hostname
   */
  static async getHostname(hostname) {
    if (hostname === "local-ip") {
      return (
        Server.findIp("v4", false) ||
        Server.findIp("v6", false)?.slice(1, -1) ||
        "0.0.0.0"
      );
    } else if (hostname === "local-ipv4") {
      return Server.findIp("v4", false) || "0.0.0.0";
    } else if (hostname === "local-ipv6") {
      return Server.findIp("v6", false)?.slice(1, -1) || "::";
    }

    return hostname;
  }

  /**
   * @param {Port} port port
   * @param {string} host host
   * @returns {Promise<number | string>} free port
   */
  static async getFreePort(port, host) {
    if (typeof port !== "undefined" && port !== null && port !== "auto") {
      return port;
    }

    const { default: pRetry } = await import("p-retry");
    const { default: getPort } = await import("./getPort.js");

    const basePort =
      typeof process.env.WEBPACK_DEV_SERVER_BASE_PORT !== "undefined"
        ? Number.parseInt(process.env.WEBPACK_DEV_SERVER_BASE_PORT, 10)
        : 8080;

    // Try to find unused port and listen on it for 3 times,
    // if port is not specified in options.
    const defaultPortRetry =
      typeof process.env.WEBPACK_DEV_SERVER_PORT_RETRY !== "undefined"
        ? Number.parseInt(process.env.WEBPACK_DEV_SERVER_PORT_RETRY, 10)
        : 3;

    return pRetry(() => getPort(basePort, host), {
      retries: defaultPortRetry,
    });
  }

  /**
   * @returns {string} path to cache dir
   */
  static findCacheDir() {
    const cwd = process.cwd();

    /**
     * @type {string | undefined}
     */
    let dir = cwd;

    for (;;) {
      try {
        if (fs.statSync(path.join(dir, "package.json")).isFile()) break;
        // eslint-disable-next-line no-empty
      } catch {}

      const parent = path.dirname(dir);

      if (dir === parent) {
        dir = undefined;
        break;
      }

      dir = parent;
    }

    if (!dir) {
      return path.resolve(cwd, `.cache/${pluginName}`);
    } else if (process.versions.pnp === "1") {
      return path.resolve(dir, `.pnp/.cache/${pluginName}`);
    } else if (process.versions.pnp === "3") {
      return path.resolve(dir, `.yarn/.cache/${pluginName}`);
    }

    return path.resolve(dir, `node_modules/.cache/${pluginName}`);
  }

  /**
   * The compiler whose configuration the dev server belongs to. For a
   * `MultiCompiler` that is the child naming `devServer`, else the one
   * targeting the web, else the first — anything else reads another child's
   * settings.
   * @private
   * @param {Compiler | MultiCompiler} compiler compiler
   * @returns {Compiler} the compiler that owns the dev server
   */
  static findDevServerCompiler(compiler) {
    const { compilers } = /** @type {MultiCompiler} */ (compiler);

    if (typeof compilers === "undefined") {
      return /** @type {Compiler} */ (compiler);
    }

    if (compilers.length === 1) {
      return compilers[0];
    }

    return (
      compilers.find((child) => child.options.devServer) ||
      compilers.find((child) => Server.isWebTarget(child)) ||
      compilers[0]
    );
  }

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
  static validateOptions(compiler, options) {
    // `validate` below is reached only once the precompiled check has failed,
    // for the message that says what is wrong.
    /* eslint-disable performance/require-precompiled-schema */
    const owner = Server.findDevServerCompiler(compiler);

    if (owner.hooks.validate) {
      /** @type {EXPECTED_ANY} */
      (owner).validate(
        () => schema,
        options,
        { name: "Dev Server", baseDataPath: "options" },
        schemaCheck,
      );

      return;
    }

    // TODO remove this fallback in the next major, once the minimum supported
    // webpack has `compiler.hooks.validate`, and validate through the compiler
    // alone.
    if (!schemaCheck(options)) {
      validate(/** @type {Schema} */ (schema), options, {
        name: "Dev Server",
        baseDataPath: "options",
      });
    }
  }
  /* eslint-enable performance/require-precompiled-schema */

  /**
   * @private
   * @param {Compiler} compiler compiler
   * @returns {boolean} true when target is `web` or `universal`, otherwise false
   */
  static isWebTarget(compiler) {
    const { platform } = compiler;

    // A `web` or universal target (`web` and `node` both `null`) injects the
    // client. `target: false` is `null` everywhere, so it is excluded.
    return Boolean(
      platform.web ||
      /** @type {{ universal?: boolean | null }} */ (platform).universal ||
      (compiler.options.target !== false &&
        platform.web === null &&
        platform.node === null),
    );
  }

  /**
   * @private
   * @returns {Compiler["options"]} compiler options
   */
  getCompilerOptions() {
    return Server.findDevServerCompiler(
      /** @type {Compiler | MultiCompiler} */ (this.compiler),
    ).options;
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async normalizeOptions() {
    const { options } = this;
    const compilerOptions = this.getCompilerOptions();
    const compilerWatchOptions = compilerOptions.watchOptions;
    /**
     * @param {WatchOptions & { aggregateTimeout?: number, ignored?: WatchOptions["ignored"], poll?: number | boolean }} watchOptions watch options
     * @returns {WatchOptions} normalized watch options
     */
    const getWatchOptions = (watchOptions = {}) => {
      const getPolling = () => {
        if (typeof watchOptions.usePolling !== "undefined") {
          return watchOptions.usePolling;
        }

        if (typeof watchOptions.poll !== "undefined") {
          return Boolean(watchOptions.poll);
        }

        if (typeof compilerWatchOptions.poll !== "undefined") {
          return Boolean(compilerWatchOptions.poll);
        }

        return false;
      };
      const getInterval = () => {
        if (typeof watchOptions.interval !== "undefined") {
          return watchOptions.interval;
        }

        if (typeof watchOptions.poll === "number") {
          return watchOptions.poll;
        }

        if (typeof compilerWatchOptions.poll === "number") {
          return compilerWatchOptions.poll;
        }
      };

      const usePolling = getPolling();
      const interval = getInterval();
      const { poll: _poll, interval: _interval, ...rest } = watchOptions;

      return {
        ignoreInitial: true,
        persistent: true,
        followSymlinks: false,
        atomic: false,
        alwaysStat: true,
        ignorePermissionErrors: true,
        // Respect options from compiler watchOptions
        usePolling,
        ...(interval !== undefined && { interval }),
        ...rest,
      };
    };
    /**
     * @param {(string | Static | undefined)=} optionsForStatic for static
     * @returns {NormalizedStatic} normalized options for static
     */
    const getStaticItem = (optionsForStatic) => {
      const getDefaultStaticOptions = () => ({
        directory: path.join(process.cwd(), "public"),
        staticOptions: {},
        publicPath: ["/"],
        // TODO in the next major release default to `false`: a listing names
        // every file in the directory, and `true` should be how one is asked for.
        serveIndex: { icons: true },
        watch: getWatchOptions(),
      });

      /** @type {NormalizedStatic} */
      let item;

      if (typeof optionsForStatic === "undefined") {
        item = getDefaultStaticOptions();
      } else if (typeof optionsForStatic === "string") {
        item = {
          ...getDefaultStaticOptions(),
          directory: optionsForStatic,
        };
      } else {
        const def = getDefaultStaticOptions();

        item = {
          directory:
            typeof optionsForStatic.directory !== "undefined"
              ? optionsForStatic.directory
              : def.directory,
          staticOptions:
            typeof optionsForStatic.staticOptions !== "undefined"
              ? { ...def.staticOptions, ...optionsForStatic.staticOptions }
              : def.staticOptions,
          publicPath:
            typeof optionsForStatic.publicPath !== "undefined"
              ? Array.isArray(optionsForStatic.publicPath)
                ? optionsForStatic.publicPath
                : [optionsForStatic.publicPath]
              : def.publicPath,
          serveIndex:
            // Not set or `true`: the default. An object: merged over the
            // default. Anything else, `false` included: as it is.
            typeof optionsForStatic.serveIndex === "undefined" ||
            optionsForStatic.serveIndex === true
              ? def.serveIndex
              : typeof optionsForStatic.serveIndex === "object"
                ? { ...def.serveIndex, ...optionsForStatic.serveIndex }
                : optionsForStatic.serveIndex,
          watch:
            typeof optionsForStatic.watch !== "undefined"
              ? typeof optionsForStatic.watch === "boolean"
                ? optionsForStatic.watch
                  ? def.watch
                  : false
                : getWatchOptions(optionsForStatic.watch)
              : def.watch,
          // TODO in the next major release default to `true`
          ...(optionsForStatic.deny && {
            deny:
              optionsForStatic.deny === true
                ? [...DEFAULT_STATIC_DENY]
                : optionsForStatic.deny,
          }),
        };
      }

      if (Server.isAbsoluteURL(item.directory)) {
        throw new Error("Using a URL as static.directory is not supported");
      }

      return item;
    };

    if (typeof options.allowedHosts === "undefined") {
      // AllowedHosts allows some default hosts picked from `options.host` or `webSocketURL.hostname` and `localhost`
      options.allowedHosts = "auto";
    }
    // We store allowedHosts as array when supplied as string
    else if (
      typeof options.allowedHosts === "string" &&
      options.allowedHosts !== "auto" &&
      options.allowedHosts !== "all"
    ) {
      options.allowedHosts = [options.allowedHosts];
    }
    // CLI pass options as array, we should normalize them
    else if (
      Array.isArray(options.allowedHosts) &&
      options.allowedHosts.includes("all")
    ) {
      options.allowedHosts = "all";
    }

    // "auto" is how origins have always been judged, derived from
    // `allowedHosts`. Anything else is a rule of its own: "all", or the
    // origins listed, on top of the page's own.
    //
    // TODO in the next major release remove "auto" and default to `[]`, the
    // page's own origin only, so `allowedHosts` never grants an origin.
    if (typeof options.allowedOrigins === "undefined") {
      options.allowedOrigins = "auto";
    } else {
      const origins = Array.isArray(options.allowedOrigins)
        ? options.allowedOrigins
        : [options.allowedOrigins];

      if (origins.includes("all")) {
        options.allowedOrigins = "all";
      } else if (
        origins.length > 0 &&
        origins.every((origin) => origin === "auto")
      ) {
        options.allowedOrigins = "auto";
      } else {
        options.allowedOrigins = origins
          .filter((origin) => origin !== "auto")
          // The schema has already refused anything but a bare HTTP(S)
          // origin; this is it serialized, as a browser sends it.
          .map((origin) => new URL(origin).origin);
      }
    }

    if (options.allowedOrigins === "auto") {
      if (options.allowedHosts === "all") {
        warnAllowedHostsAllOrigins();
      }

      if (this.isUserCORSWildcardEnabled()) {
        warnCorsWildcardOrigins();
      }
    }

    if (typeof options.bonjour === "undefined") {
      options.bonjour = false;
    } else if (typeof options.bonjour === "boolean") {
      options.bonjour = options.bonjour ? {} : false;
    }

    if (
      typeof options.client === "undefined" ||
      (typeof options.client === "object" && options.client !== null)
    ) {
      if (!options.client) {
        options.client = {};
      }

      if (typeof options.client.webSocketURL === "undefined") {
        options.client.webSocketURL = {};
      } else if (typeof options.client.webSocketURL === "string") {
        const parsedURL = new URL(options.client.webSocketURL);

        options.client.webSocketURL = {
          protocol: parsedURL.protocol,
          hostname: parsedURL.hostname,
          port: parsedURL.port.length > 0 ? Number(parsedURL.port) : "",
          pathname: parsedURL.pathname,
          username: parsedURL.username,
          password: parsedURL.password,
        };
      } else if (typeof options.client.webSocketURL.port === "string") {
        options.client.webSocketURL.port = Number(
          options.client.webSocketURL.port,
        );
      }

      // Enable client overlay by default
      if (typeof options.client.overlay === "undefined") {
        options.client.overlay = true;
      } else if (typeof options.client.overlay !== "boolean") {
        options.client.overlay = {
          errors: true,
          warnings: true,
          ...options.client.overlay,
        };
      }

      if (typeof options.client.reconnect === "undefined") {
        options.client.reconnect = 10;
      } else if (options.client.reconnect === true) {
        options.client.reconnect = Infinity;
      } else if (options.client.reconnect === false) {
        options.client.reconnect = 0;
      }

      // Respect infrastructureLogging.level
      if (typeof options.client.logging === "undefined") {
        options.client.logging = compilerOptions.infrastructureLogging
          ? compilerOptions.infrastructureLogging.level
          : "info";
      }
    }

    if (typeof options.compress === "undefined") {
      options.compress = true;
    }

    if (typeof options.devMiddleware === "undefined") {
      options.devMiddleware = {};
    }

    // No need to normalize `headers`

    if (typeof options.historyApiFallback === "undefined") {
      options.historyApiFallback = false;
    } else if (
      typeof options.historyApiFallback === "boolean" &&
      options.historyApiFallback
    ) {
      options.historyApiFallback = {};
    }

    // No need to normalize `host`

    options.hot =
      typeof options.hot === "boolean" || options.hot === "only"
        ? options.hot
        : true;

    if (
      typeof options.server === "function" ||
      typeof options.server === "string"
    ) {
      options.server = {
        type: options.server,
        options: {},
      };
    } else {
      const serverOptions =
        /** @type {ServerConfiguration<A, S>} */
        (options.server || {});

      options.server = {
        type: serverOptions.type || "http",
        options: { ...serverOptions.options },
      };
    }

    const serverOptions = /** @type {ServerOptions} */ (options.server.options);

    if (options.server.type === "https" || options.server.type === "http2") {
      if (typeof serverOptions.requestCert === "undefined") {
        serverOptions.requestCert = false;
      }

      const httpsProperties =
        /** @type {(keyof ServerOptions)[]} */
        (["ca", "cert", "crl", "key", "pfx"]);

      for (const property_ of httpsProperties) {
        const property = /** @type {keyof ServerOptions} */ (property_);

        if (typeof serverOptions[property] === "undefined") {
          continue;
        }

        const value = serverOptions[property];
        /**
         * @param {string | Buffer | undefined} item file to read
         * @returns {string | Buffer | undefined} content of file
         */
        const readFile = (item) => {
          if (
            Buffer.isBuffer(item) ||
            (typeof item === "object" && item !== null && !Array.isArray(item))
          ) {
            return item;
          }

          if (item) {
            let stats = null;

            try {
              stats = fs.lstatSync(fs.realpathSync(item)).isFile();
            } catch {
              // Ignore error
            }

            // It is a file
            return stats ? fs.readFileSync(item) : item;
          }
        };

        /** @type {EXPECTED_ANY} */
        (serverOptions)[property] = Array.isArray(value)
          ? value.map((item) =>
              readFile(
                /** @type {string | Buffer | undefined} */
                (item),
              ),
            )
          : readFile(
              /** @type {string | Buffer | undefined} */
              (value),
            );
      }

      let fakeCert;

      if (!serverOptions.key || !serverOptions.cert) {
        const certificateDir = Server.findCacheDir();
        const certificatePath = path.join(certificateDir, "server.pem");
        let certificateExists;

        try {
          const certificate = await fs.promises.stat(certificatePath);
          certificateExists = certificate.isFile();
        } catch {
          certificateExists = false;
        }

        if (certificateExists) {
          const certificateTtl = 1000 * 60 * 60 * 24;
          const certificateStat = await fs.promises.stat(certificatePath);
          const now = Date.now();

          // cert is more than 30 days old, kill it with fire
          if ((now - Number(certificateStat.ctime)) / certificateTtl > 30) {
            this.logger.info(
              "SSL certificate is more than 30 days old. Removing...",
            );

            await fs.promises.rm(certificatePath, { recursive: true });

            certificateExists = false;
          }
        }

        if (!certificateExists) {
          this.logger.info("Generating SSL certificate...");

          const { default: selfsigned } = await import("selfsigned");

          const attributes = [{ name: "commonName", value: "localhost" }];
          const notBeforeDate = new Date();
          const notAfterDate = new Date();
          notAfterDate.setDate(notAfterDate.getDate() + 30);
          const pems = await selfsigned.generate(attributes, {
            algorithm: "sha256",
            keySize: 2048,
            notBeforeDate,
            notAfterDate,
            extensions: [
              {
                name: "basicConstraints",
                cA: true,
              },
              {
                name: "keyUsage",
                keyCertSign: true,
                digitalSignature: true,
                nonRepudiation: true,
                keyEncipherment: true,
                dataEncipherment: true,
              },
              {
                name: "extKeyUsage",
                serverAuth: true,
                clientAuth: true,
                codeSigning: true,
                timeStamping: true,
              },
              {
                name: "subjectAltName",
                altNames: [
                  {
                    // type 2 is DNS
                    type: 2,
                    value: "localhost",
                  },
                  {
                    type: 2,
                    value: "localhost.localdomain",
                  },
                  {
                    type: 2,
                    value: "lvh.me",
                  },
                  {
                    type: 2,
                    value: "*.lvh.me",
                  },
                  {
                    type: 2,
                    value: "[::1]",
                  },
                  {
                    // type 7 is IP
                    type: 7,
                    ip: "127.0.0.1",
                  },
                  {
                    type: 7,
                    ip: "fe80::1",
                  },
                ],
              },
            ],
          });

          await fs.promises.mkdir(certificateDir, { recursive: true });

          await fs.promises.writeFile(
            certificatePath,
            pems.private + pems.cert,
            {
              encoding: "utf8",
            },
          );
        }

        fakeCert = await fs.promises.readFile(certificatePath);

        this.logger.info(`SSL certificate: ${certificatePath}`);
      }

      serverOptions.key ||= fakeCert;
      serverOptions.cert ||= fakeCert;
    }

    if (typeof options.ipc === "boolean") {
      const isWindows = process.platform === "win32";
      const pipePrefix = isWindows ? "\\\\.\\pipe\\" : os.tmpdir();
      const pipeName = `${pluginName}.sock`;

      options.ipc = path.join(pipePrefix, pipeName);
    }

    options.liveReload =
      typeof options.liveReload !== "undefined" ? options.liveReload : true;

    // https://github.com/webpack/webpack-dev-server/issues/1990
    const defaultOpenOptions = { wait: false };
    /**
     * @param {import("open").Options & { target?: string | string[] } & EXPECTED_ANY} target target
     * @returns {NormalizedOpen[]} normalized open options
     */
    const getOpenItemsFromObject = ({ target, ...rest }) => {
      const normalizedOptions = { ...defaultOpenOptions, ...rest };

      if (typeof normalizedOptions.app === "string") {
        normalizedOptions.app = {
          name: normalizedOptions.app,
        };
      }

      const normalizedTarget = typeof target === "undefined" ? "<url>" : target;

      if (Array.isArray(normalizedTarget)) {
        return normalizedTarget.map((singleTarget) => ({
          target: singleTarget,
          options: normalizedOptions,
        }));
      }

      return [{ target: normalizedTarget, options: normalizedOptions }];
    };

    if (typeof options.open === "undefined") {
      /** @type {NormalizedOpen[]} */
      (options.open) = [];
    } else if (typeof options.open === "boolean") {
      /** @type {NormalizedOpen[]} */
      (options.open) = options.open
        ? [
            {
              target: "<url>",
              options: /** @type {OpenOptions} */ (defaultOpenOptions),
            },
          ]
        : [];
    } else if (typeof options.open === "string") {
      /** @type {NormalizedOpen[]} */
      (options.open) = [{ target: options.open, options: defaultOpenOptions }];
    } else if (Array.isArray(options.open)) {
      /**
       * @type {NormalizedOpen[]}
       */
      const result = [];

      for (const item of options.open) {
        if (typeof item === "string") {
          result.push({ target: item, options: defaultOpenOptions });

          continue;
        }

        result.push(...getOpenItemsFromObject(item));
      }

      /** @type {NormalizedOpen[]} */
      (options.open) = result;
    } else {
      /** @type {NormalizedOpen[]} */
      (options.open) = [...getOpenItemsFromObject(options.open)];
    }

    if (typeof options.port === "string" && options.port !== "auto") {
      options.port = Number(options.port);
    }

    /**
     * Assume a proxy configuration specified as:
     * proxy: { 'context': { options } }
     * OR
     * proxy: { 'context': 'target' }
     */
    if (typeof options.proxy !== "undefined") {
      options.proxy = options.proxy.map((item) => {
        if (typeof item === "function") {
          return item;
        }

        if (typeof item.logger === "undefined") {
          item.logger = this.logger;
        }

        return item;
      });
    }

    if (typeof options.setupExitSignals === "undefined") {
      // In plugin mode, the host (e.g. `webpack-cli`) usually owns process
      // signal handling and calls `compiler.close()` on shutdown, which fires
      // our `shutdown` hook. Adding our own SIGINT/SIGTERM listeners on top of
      // that would race with the host's handler and call `compiler.close()`
      // twice.
      options.setupExitSignals = !this.isPlugin;
    }

    if (typeof options.static === "undefined") {
      options.static = [getStaticItem()];
    } else if (typeof options.static === "boolean") {
      options.static = options.static ? [getStaticItem()] : false;
    } else if (typeof options.static === "string") {
      options.static = [getStaticItem(options.static)];
    } else if (Array.isArray(options.static)) {
      options.static = options.static.map((item) => getStaticItem(item));
    } else {
      options.static = [getStaticItem(options.static)];
    }

    if (typeof options.watchFiles === "string") {
      options.watchFiles = [
        { paths: options.watchFiles, options: getWatchOptions() },
      ];
    } else if (
      typeof options.watchFiles === "object" &&
      options.watchFiles !== null &&
      !Array.isArray(options.watchFiles)
    ) {
      options.watchFiles = [
        {
          paths: options.watchFiles.paths,
          options: getWatchOptions(options.watchFiles.options || {}),
        },
      ];
    } else if (Array.isArray(options.watchFiles)) {
      options.watchFiles = options.watchFiles.map((item) => {
        if (typeof item === "string") {
          return { paths: item, options: getWatchOptions() };
        }

        return {
          paths: item.paths,
          options: getWatchOptions(item.options || {}),
        };
      });
    } else {
      options.watchFiles = [];
    }

    // Which transport was asked for before the default is filled in, so the
    // two halves can be one setting: naming `sse` as the client's transport
    // picks the endpoint that serves it, rather than leaving a stream client
    // pointed at a WebSocket server. An explicit `webSocketServer` still wins.
    const requestedWebSocketServerType =
      typeof options.webSocketServer === "string"
        ? options.webSocketServer
        : typeof options.webSocketServer === "object" &&
            options.webSocketServer !== null
          ? /** @type {WebSocketServerConfiguration} */ (
              options.webSocketServer
            ).type
          : undefined;
    const requestedClientTransport =
      options.client &&
      /** @type {ClientConfiguration} */ (options.client).webSocketTransport;
    const defaultWebSocketServerType =
      typeof requestedWebSocketServerType === "undefined" &&
      requestedClientTransport === "sse"
        ? "sse"
        : "ws";
    const defaultWebSocketServerOptions = { path: "/ws" };

    if (typeof options.webSocketServer === "undefined") {
      options.webSocketServer = {
        type: defaultWebSocketServerType,
        options: defaultWebSocketServerOptions,
      };
    } else if (
      typeof options.webSocketServer === "boolean" &&
      !options.webSocketServer
    ) {
      options.webSocketServer = false;
    } else if (
      typeof options.webSocketServer === "string" ||
      typeof options.webSocketServer === "function"
    ) {
      options.webSocketServer = {
        type: options.webSocketServer,
        options: defaultWebSocketServerOptions,
      };
    } else {
      options.webSocketServer = {
        type:
          /** @type {WebSocketServerConfiguration} */
          (options.webSocketServer).type || defaultWebSocketServerType,
        options: {
          ...defaultWebSocketServerOptions,
          .../** @type {WebSocketServerConfiguration} */
          (options.webSocketServer).options,
        },
      };

      const webSocketServer =
        /** @type {{ type: WebSocketServerConfiguration["type"], options: NonNullable<WebSocketServerConfiguration["options"]> }} */
        (options.webSocketServer);

      if (typeof webSocketServer.options.port === "string") {
        webSocketServer.options.port = Number(webSocketServer.options.port);
      }
    }
  }

  /**
   * @returns {{ isColorSupported: () => boolean, colors: import("webpack").Colors }} colors support
   */
  #getColors() {
    const compilerOptions =
      /** @type {MultiCompiler} */
      (this.compiler).compilers
        ? /** @type {MultiCompiler} */ (this.compiler).compilers[0].webpack
        : /** @type {Compiler} */ (this.compiler).webpack;

    const colors = compilerOptions.cli.createColors({
      useColor: compilerOptions.cli.isColorSupported(),
    });

    return { isColorSupported: compilerOptions.cli.isColorSupported, colors };
  }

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
  resolveClientTransport() {
    const client = /** @type {ClientConfiguration | false} */ (
      this.options.client
    );

    if (!client || !this.options.webSocketServer) {
      return undefined;
    }

    const { webSocketTransport: transport } = client;

    if (
      typeof transport === "undefined" ||
      transport === "ws" ||
      transport === "sse"
    ) {
      const { type } =
        /** @type {WebSocketServerConfiguration} */
        (this.options.webSocketServer);
      const wire = transport || (type === "sse" ? "sse" : "ws");

      return cjsRequire.resolve(`webpack-dev-middleware/client/${wire}`);
    }

    if (typeof transport === "string") {
      try {
        return cjsRequire.resolve(transport);
      } catch {
        // Reported below, the same way an unresolvable one always was.
      }
    }

    throw new Error(
      "client.webSocketTransport must be a string denoting a default implementation ('ws' or 'sse') or a resolvable module specifier or absolute file path which exports a class ",
    );
  }

  /**
   * @template T
   * @private
   * @returns {Promise<T>} server transport
   */
  async getServerTransport() {
    let implementation;
    let implementationFound = true;

    switch (
      typeof (
        /** @type {WebSocketServerConfiguration} */
        (this.options.webSocketServer).type
      )
    ) {
      case "string":
        // A module that exports an implementation. `ws` and `sse` are the
        // middleware's and never reach here.
        try {
          const mod = cjsRequire(
            /** @type {string} */ (
              /** @type {WebSocketServerConfiguration} */
              (this.options.webSocketServer).type
            ),
          );

          implementation = mod.default || mod;
        } catch {
          implementationFound = false;
        }
        break;
      case "function":
        implementation =
          /** @type {WebSocketServerConfiguration} */
          (this.options.webSocketServer).type;
        break;
      default:
        implementationFound = false;
    }

    if (!implementationFound) {
      throw new Error(
        "webSocketServer (webSocketServer.type) must be a string denoting a default implementation ('ws' or 'sse'), a resolvable module specifier or absolute file path " +
          "which exports a class extending BaseServer (webpack-dev-server/lib/servers/BaseServer.js), " +
          "or the class itself which extends BaseServer",
      );
    }

    return implementation;
  }

  /**
   * Whether a subclass names a client entry of its own.
   * @private
   * @returns {boolean} true when `getClientEntry()` is overridden
   */
  hasOwnClientEntry() {
    return this.getClientEntry !== Server.prototype.getClientEntry;
  }

  /**
   * Whether a subclass names a hot entry of its own.
   * @private
   * @returns {boolean} true when `getClientHotEntry()` is overridden
   */
  hasOwnClientHotEntry() {
    return this.getClientHotEntry !== Server.prototype.getClientHotEntry;
  }

  /**
   * @deprecated webpack-dev-middleware adds the client entry now; this still
   * returns the path it always did, and goes away in the next major release.
   * @returns {string} the client entry
   */
  getClientEntry() {
    return deprecatedClientEntry();
  }

  /**
   * @deprecated webpack-dev-middleware applies updates itself now, without
   * `webpack/hot/dev-server`; this still returns the path it always did, and
   * goes away in the next major release.
   * @returns {string | void} the hot entry
   */
  getClientHotEntry() {
    return deprecatedClientHotEntry(this.options.hot);
  }

  /**
   * @private
   * @returns {void}
   */
  setupProgressPlugin() {
    const { ProgressPlugin } =
      /** @type {MultiCompiler} */
      (this.compiler).compilers
        ? /** @type {MultiCompiler} */ (this.compiler).compilers[0].webpack
        : /** @type {Compiler} */ (this.compiler).webpack;

    new ProgressPlugin(
      /**
       * @param {number} percent percent
       * @param {string} msg message
       * @param {string} addInfo extra information
       * @param {string} pluginName plugin name
       */
      (percent, msg, addInfo, pluginName) => {
        percent = Math.floor(percent * 100);

        if (percent === 100) {
          msg = "Compilation completed";
        }

        if (addInfo) {
          msg = `${msg} (${addInfo})`;
        }

        // The plugin is this server's, so what it measures is this server's to
        // publish. The middleware's runtime already renders a progress
        // payload, so this is the whole of the wiring.
        const hot = this.getHotMiddleware();

        if (hot) {
          hot.publish({
            action: "progress",
            percent,
            message: msg,
            // What `webpackProgress` posted to the page as, before.
            msg,
            pluginName,
          });
          this.publishLegacy(undefined, "progress-update", {
            percent,
            msg,
            pluginName,
          });
        }

        if (this.server) {
          this.server.emit("progress-update", { percent, msg, pluginName });
        }
      },
    ).apply(/** @type {Compiler | MultiCompiler} */ (this.compiler));
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async initialize() {
    this.setupHooks();

    await this.setupApp();
    await this.createServer();
    await this.setupLazyCompilation();

    if (this.options.webSocketServer) {
      // The socket is the middleware's unless an implementation of this
      // server's own replaces it below; `webSocketServer` keeps meaning what
      // it always did either way.
      const { type } =
        /** @type {WebSocketServerConfiguration} */
        (this.options.webSocketServer);

      if (type === "ws" || type === "sse") {
        this.#webSocketServerFacade = {
          // An emitter, as `ws`'s server is, so `.on("connection")` written
          // against it keeps working.
          // eslint-disable-next-line unicorn/prefer-event-target
          implementation: new EventEmitter(),
          clients: [],
        };
        this.webSocketServer =
          /** @type {EXPECTED_ANY} */
          (this.#webSocketServerFacade);
      }

      const compilers =
        /** @type {MultiCompiler} */
        (this.compiler).compilers || [this.compiler];

      for (const compiler of compilers) {
        if (compiler.options.devServer === false) {
          continue;
        }

        const webpack =
          compiler.webpack ||
          /** @type {NonNullable<Awaited<ReturnType<typeof loadWebpackPeer>>>} */ (
            await loadWebpackPeer()
          );

        // The runtime entry, `HotModuleReplacementPlugin` and a client transport
        // of someone else's are webpack-dev-middleware's to add, driven by the
        // `hot` option it is handed — unless a subclass names entries of its
        // own, which are added here as they always were.
        // TODO in the next major release remove this, along with
        // `getClientEntry()` and `getClientHotEntry()`
        /** @type {string[]} */
        const ownEntries = [];

        if (
          this.hasOwnClientEntry() &&
          this.options.client &&
          Server.isWebTarget(compiler)
        ) {
          ownEntries.push(
            `${this.getClientEntry()}?${clientEntryQuery({
              devServerOptions: this.options,
              isTlsServer: Boolean(this.isTlsServer),
            })}`,
          );
        }

        if (this.hasOwnClientHotEntry()) {
          const hotEntry = this.getClientHotEntry();

          if (hotEntry) {
            ownEntries.push(hotEntry);
          }
        }

        for (const entry of ownEntries) {
          new webpack.EntryPlugin(compiler.context, entry, {
            name: undefined,
          }).apply(compiler);
        }

        // For universal targets `webpack/hot/emitter` uses Node's `events`,
        // which breaks in the browser. Swap it for webpack's `EventTarget`
        // emitter when available.
        if (
          compiler.options.output.module &&
          compiler.platform.web === null &&
          compiler.platform.node === null
        ) {
          let emitter;

          try {
            emitter = cjsRequire.resolve("webpack/hot/emitter-event-target.js");
          } catch {
            // older webpack versions do not ship the `EventTarget` emitter
          }

          if (emitter) {
            new webpack.NormalModuleReplacementPlugin(
              /emitter(\.js)?$/,
              (result) => {
                if (
                  /webpack[/\\]hot|webpack-dev-server[/\\]client/.test(
                    result.context,
                  )
                ) {
                  result.request = emitter;
                }
              },
            ).apply(compiler);
          }
        }
      }

      if (
        this.options.client &&
        /** @type {ClientConfiguration} */ (this.options.client).progress
      ) {
        this.setupProgressPlugin();
      }
    }

    await this.setupWatchFiles();
    await this.setupWatchStaticFiles();
    await this.setupMiddlewares();

    if (this.options.setupExitSignals) {
      const signals = ["SIGINT", "SIGTERM"];

      let needForceShutdown = false;

      for (const signal of signals) {
        // eslint-disable-next-line no-loop-func
        const listener = () => {
          if (needForceShutdown) {
            // eslint-disable-next-line n/no-process-exit
            process.exit();
          }

          this.logger.info(
            "Gracefully shutting down. To force exit, press ^C again. Please wait...",
          );

          needForceShutdown = true;

          this.stopCallback(() => {
            if (typeof this.compiler?.close === "function") {
              this.compiler.close(() => {
                // eslint-disable-next-line n/no-process-exit
                process.exit();
              });
            } else {
              // eslint-disable-next-line n/no-process-exit
              process.exit();
            }
          });
        };

        this.listeners.push({ name: signal, listener });

        process.on(signal, listener);
      }
    }

    // Proxy WebSocket without the initial http request
    // https://github.com/chimurai/http-proxy-middleware#external-websocket-upgrade
    const webSocketProxies =
      /** @type {(() => RequestHandler | undefined)[]} */
      (this.webSocketProxies);

    const hmrPath =
      this.options.webSocketServer &&
      /** @type {WebSocketServerConfiguration} */
      (this.options.webSocketServer).options &&
      /** @type {NonNullable<WebSocketServerConfiguration["options"]>} */
      (
        /** @type {WebSocketServerConfiguration} */
        (this.options.webSocketServer).options
      ).path;

    for (const getWebSocketProxy of webSocketProxies) {
      /** @type {S} */
      (this.server).on("upgrade", (req, socket, head) => {
        Server.#guardUpgradeSocket(socket);

        const webSocketProxy = getWebSocketProxy();

        if (!webSocketProxy) {
          return;
        }

        if (hmrPath && typeof req.url === "string") {
          // Match the configured HMR path exactly the same way the underlying
          // WebSocket server (`ws`) does in `WebSocketServer#shouldHandle`: a
          // raw, case-sensitive comparison of the request target with the query
          // string stripped. Any normalization here would classify URL variants
          // (`//ws`, `/WS`, …) as the HMR socket even though `ws` refuses them.
          // https://github.com/websockets/ws/blob/8.18.3/lib/websocket-server.js#L214
          const queryIndex = req.url.indexOf("?");
          const pathname =
            queryIndex !== -1 ? req.url.slice(0, queryIndex) : req.url;
          if (pathname === hmrPath) {
            return;
          }
        }
        // Upgrade requests are dispatched from the raw HTTP server and never
        // enter the middleware chain, so `allowedHosts` and the cross-origin
        // checks do not otherwise run for a proxied WebSocket. Mirror the same
        // host/origin validation the HMR socket performs (see the "connection"
        // handler) so a cross-origin page cannot open a WebSocket through a
        // `ws: true` proxy to a service the developer proxies.
        const headers =
          /** @type {{ [key: string]: string | undefined }} */
          (req.headers);

        if (
          !headers ||
          !this.isValidHost(headers, "host") ||
          !this.#isOriginAllowed(headers, "upgrade")
        ) {
          Server.#refuseUpgrade(socket, 403, "Forbidden");

          return;
        }

        webSocketProxy.upgrade(req, socket, head);
      });
    }
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async setupApp() {
    if (typeof this.options.app === "function") {
      /** @type {A | undefined} */
      this.app = /** @type {A} */ (await this.options.app());
      return;
    }

    const app = (await getExpress())();

    // Express renders `err.stack` in its final handler unless its `env` is
    // `production`, and it takes that from `NODE_ENV`, which is rarely set
    // while developing. A failed `fs.stat` in `serve-index` or a bad `Range`
    // on a static file would then show any client that reaches the server the
    // absolute paths of the project and of `node_modules`. The status text
    // says all a client needs; the error is still the developer's to read in
    // their own app, through `setupMiddlewares`.
    app.set("env", "production");

    /** @type {A | undefined} */
    this.app = /** @type {A} */ (/** @type {unknown} */ (app));
  }

  /**
   * @private
   * @param {Stats | MultiStats} statsObj stats
   * @returns {StatsCompilation} stats of compilation
   */
  getStats(statsObj) {
    const stats = Server.DEFAULT_STATS;
    const compilerOptions = this.getCompilerOptions();

    if (
      compilerOptions.stats &&
      /** @type {StatsOptions} */ (compilerOptions.stats).warningsFilter
    ) {
      stats.warningsFilter =
        /** @type {StatsOptions} */
        (compilerOptions.stats).warningsFilter;
    }

    return statsObj.toJson(stats);
  }

  /**
   * @private
   * @returns {void}
   */
  setupHooks() {
    const compiler = /** @type {Compiler | MultiCompiler} */ (this.compiler);

    // A build starting, finishing and what it reported are published by
    // webpack-dev-middleware, which taps the same hooks. This server's own
    // messages for the same events still go out next to them, for whatever
    // reads the socket directly rather than through the runtime.
    compiler.hooks.invalid.tap(pluginName, () => {
      this.publishLegacy(undefined, "invalid");
    });

    compiler.hooks.done.tap(
      pluginName,
      /**
       * @param {Stats | MultiStats} stats stats
       */
      (stats) => {
        /**
         * @private
         * @type {Stats | MultiStats}
         */
        this.stats = stats;

        if (this.getHotMiddleware()) {
          this.sendStats(undefined, this.getStats(stats));
        }
      },
    );
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async setupWatchStaticFiles() {
    const watchFiles = /** @type {NormalizedStatic[]} */ (this.options.static);

    if (watchFiles.length > 0) {
      for (const item of watchFiles) {
        if (!item.watch) {
          continue;
        }

        /** @type {WatchOptions} */
        let watchOptions = /** @type {WatchOptions} */ (item.watch);

        // A denied file is not watched: a change to it would otherwise be
        // announced, with its absolute path, to every hot client.
        if (item.deny) {
          const { isNameDenied } = createStaticDeny({
            directory: item.directory,
            patterns: item.deny,
          });
          const root = path.resolve(item.directory);

          watchOptions = {
            ...watchOptions,
            ignored: [
              ...[watchOptions.ignored ?? []].flat(),
              (/** @type {string} */ filePath) => {
                const relative = path.relative(root, path.resolve(filePath));

                return (
                  relative !== ".." &&
                  !relative.startsWith(`..${path.sep}`) &&
                  !path.isAbsolute(relative) &&
                  relative.split(path.sep).some(isNameDenied)
                );
              },
            ],
          };
        }

        await this.watchFiles(item.directory, watchOptions);
      }
    }
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async setupWatchFiles() {
    const watchFiles = /** @type {WatchFiles[]} */ (this.options.watchFiles);

    if (watchFiles.length > 0) {
      for (const item of watchFiles) {
        await this.watchFiles(item.paths, item.options);
      }
    }
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async setupMiddlewares() {
    if (this.compiler === undefined) return;
    /**
     * @type {Middleware[]}
     */
    let middlewares = [];

    // `static: false` leaves the option `false` rather than an empty list.
    const staticOptions = Array.isArray(this.options.static)
      ? /** @type {NormalizedStatic[]} */ (this.options.static)
      : [];
    /** @type {Map<NormalizedStatic, import("./staticDeny.js").StaticDeny>} */
    const staticDenies = new Map();

    for (const staticOption of staticOptions) {
      if (staticOption.deny) {
        staticDenies.set(
          staticOption,
          createStaticDeny({
            directory: staticOption.directory,
            patterns: staticOption.deny,
            staticOptions: staticOption.staticOptions,
          }),
        );
      }
    }

    /**
     * Refuse with `403` a request the check says is for a denied file. A
     * failed check refuses as well: it is not known what would be served.
     * @param {(req: Request) => Promise<boolean>} isDenied check
     * @returns {MiddlewareHandler} middleware
     */
    const denyGuard =
      (isDenied) =>
      /**
       * @param {Request} req request
       * @param {Response} res response
       * @param {NextFunction} next next function
       */
      (req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }

        isDenied(req).then(
          (denied) => {
            if (denied) {
              res.statusCode = 403;
              res.end("Forbidden");
              return;
            }

            next();
          },
          () => {
            res.statusCode = 403;
            res.end("Forbidden");
          },
        );
      };

    // `webpack-dev-middleware` serves whatever its output file system holds
    // under the output path. With `writeToDisk`, or a real file system of its
    // own, that is the disk, and a static directory inside the output path, or
    // holding it, has its denied files served from there unless they are
    // judged here too, by the file the middleware would send.
    const pushDevMiddleware = () => {
      if (staticDenies.size > 0) {
        middlewares.push({
          name: "static-deny",
          middleware: denyGuard(
            (req) =>
              new Promise((resolve, reject) => {
                const devMiddleware =
                  /** @type {import("webpack-dev-middleware").API<Request, Response> | undefined} */
                  (this.middleware);

                if (
                  !devMiddleware ||
                  typeof devMiddleware.getFilenameFromUrl !== "function"
                ) {
                  resolve(false);
                  return;
                }

                // The hot endpoint is answered at once, mid-build included,
                // and is no file: waiting for the build would hold it back.
                const hotPath = /** @type {EXPECTED_ANY} */ (devMiddleware)
                  .context?.hot?.path;
                let pathname;

                try {
                  ({ pathname } = new URL(req.url || "/", "http://localhost"));
                } catch {
                  // Left to the middleware, which refuses it itself.
                }

                if (typeof hotPath === "string" && pathname === hotPath) {
                  resolve(false);
                  return;
                }

                devMiddleware.waitUntilValid(async () => {
                  try {
                    /** @type {EXPECTED_ANY} */
                    let found;

                    try {
                      found = await devMiddleware.getFilenameFromUrl(
                        req.url || "/",
                      );
                    } catch {
                      // A path the middleware refuses itself.
                      resolve(false);
                      return;
                    }

                    const filename =
                      typeof found === "string" ? found : found?.filename;

                    if (typeof filename !== "string") {
                      resolve(false);
                      return;
                    }

                    for (const staticDeny of staticDenies.values()) {
                      if (await staticDeny.isFileDenied(filename)) {
                        resolve(true);
                        return;
                      }
                    }

                    resolve(false);
                  } catch (error) {
                    reject(error);
                  }
                });
              }),
          ),
        });
      }

      middlewares.push({
        name: "webpack-dev-middleware",
        middleware: /** @type {MiddlewareHandler} */ (this.middleware),
      });
    };

    /**
     * A static directory, mounted behind the check of its `deny` patterns.
     * The check reads the path the way `serve-static` does, with `parseurl`,
     * so that a `#`, whitespace or an absolute-form request target cannot
     * make the two see different files.
     * @param {NormalizedStatic} staticOption static option
     * @param {string} publicPath where it is mounted
     * @returns {Promise<void>}
     */
    const pushStatic = async (staticOption, publicPath) => {
      const staticDeny = staticDenies.get(staticOption);

      /** @type {WeakMap<Request, { index?: string, extension?: string }>} */
      const approved = new WeakMap();

      if (staticDeny) {
        const { default: parseUrl } = await import("parseurl");

        middlewares.push({
          name: "static-deny",
          path: publicPath,
          middleware: denyGuard(async (req) => {
            const parsed = parseUrl(
              /** @type {import("node:http").IncomingMessage} */ (req),
            );
            const { denied, index, extension } = await staticDeny.checkRequest(
              (parsed && parsed.pathname) || "/",
            );

            if (!denied) {
              approved.set(req, { index, extension });
            }

            return denied;
          }),
        });
      }

      const express = await getExpress();

      if (!staticDeny) {
        middlewares.push({
          name: "express-static",
          path: publicPath,
          middleware: express.static(
            staticOption.directory,
            staticOption.staticOptions,
          ),
        });

        return;
      }

      // `send` looks for an index or an extension file again when it serves.
      // Let it look for only the one the guard checked, so that one going
      // away cannot hand the request to a later one that was not checked;
      // the request itself is served as it came.
      /** @type {Map<string, NextHandleFunction>} */
      const handlers = new Map();
      /**
       * @param {{ index?: string, extension?: string }=} choice what the guard approved
       * @returns {NextHandleFunction} the static handler for it
       */
      const handlerFor = (choice = {}) => {
        const key = JSON.stringify([choice.index, choice.extension]);
        let handler = handlers.get(key);

        if (!handler) {
          handler = /** @type {NextHandleFunction} */ (
            express.static(staticOption.directory, {
              ...staticOption.staticOptions,
              index: choice.index ? [choice.index] : false,
              extensions:
                typeof choice.extension === "string"
                  ? [choice.extension]
                  : false,
            })
          );
          handlers.set(key, handler);
        }

        return handler;
      };

      middlewares.push({
        name: "express-static",
        path: publicPath,
        /**
         * @param {Request} req request
         * @param {Response} res response
         * @param {NextFunction} next next function
         */
        middleware: (req, res, next) => {
          const choice = approved.get(req);

          approved.delete(req);
          handlerFor(choice)(req, res, next);
        },
      });
    };

    // Register setup host header check for security
    middlewares.push({
      name: "host-header-check",
      /**
       * @param {Request} req request
       * @param {Response} res response
       * @param {NextFunction} next next function
       * @returns {void}
       */
      middleware: (req, res, next) => {
        const headers =
          /** @type {{ [key: string]: string | undefined }} */
          (req.headers);
        const headerName = headers[":authority"] ? ":authority" : "host";

        if (this.isValidHost(headers, headerName)) {
          next();
          return;
        }

        res.statusCode = 403;
        res.end("Invalid Host header");
      },
    });

    // Register setup cross origin request check for security
    middlewares.push({
      name: "cross-origin-header-check",
      /**
       * @param {Request} req request
       * @param {Response} res response
       * @param {NextFunction} next next function
       * @returns {void}
       */
      middleware: (req, res, next) => {
        const headers =
          /** @type {{ [key: string]: string | undefined }} */
          (req.headers);

        if (this.options.allowedOrigins !== "auto") {
          if (!this.#checkCrossOriginRequest(headers, res)) {
            res.statusCode = 403;
            res.end("Cross-Origin request blocked");
            return;
          }

          next();
          return;
        }

        // TODO in the next major release remove: `allowedOrigins` decides
        // this alone, and `allowedHosts` stops granting origins.
        const headerName = headers[":authority"] ? ":authority" : "host";

        if (this.isValidHost(headers, headerName, false)) {
          next();
          return;
        }

        if (
          headers["sec-fetch-mode"] === "no-cors" &&
          headers["sec-fetch-site"] === "cross-site"
        ) {
          res.statusCode = 403;
          res.end("Cross-Origin request blocked");
          return;
        }

        // Block cross-origin resource loading when Sec-Fetch-* headers are absent (HTTP origins)
        if (
          this.options.allowedHosts !== "all" &&
          !this.isUserCORSWildcardEnabled()
        ) {
          res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
        }

        next();
      },
    });

    // Webpack's lazy compilation backend, once the checks above have passed:
    // its stream marks modules as in use and rebuilds, so a page that may not
    // use this server may not open it either.
    middlewares.push({
      name: "lazy-compilation",
      /**
       * @param {Request} req request
       * @param {Response} res response
       * @param {NextFunction} next next function
       * @returns {void}
       */
      middleware: (req, res, next) => {
        if (
          typeof req.url !== "string" ||
          !req.url.startsWith(LAZY_COMPILATION_PREFIX)
        ) {
          next();
          return;
        }

        const headers =
          /** @type {{ [key: string]: string | undefined }} */
          (req.headers);

        if (!this.#isLazyCompilationRequestAllowed(headers)) {
          res.statusCode = 403;
          res.end("Cross-Origin request blocked");
          return;
        }

        // The backend allows every origin; allow only the one let through.
        const { origin } = headers;
        const writeHead = res.writeHead.bind(res);

        /** @type {EXPECTED_ANY} */
        (res).writeHead = (
          /** @type {number} */ statusCode,
          /** @type {EXPECTED_ANY[]} */ ...rest
        ) => {
          const responseHeaders =
            rest.length > 0 && typeof rest.at(-1) === "object"
              ? /** @type {Record<string, string>} */ (rest.pop())
              : {};
          /** @type {Record<string, string>} */
          const filtered = {};

          for (const [name, value] of Object.entries(responseHeaders)) {
            if (!/^access-control-/i.test(name)) {
              filtered[name] = value;
            }
          }

          if (typeof origin === "string") {
            filtered["Access-Control-Allow-Origin"] = origin;
          }

          res.setHeader("Vary", "Origin");

          return writeHead(statusCode, ...rest, filtered);
        };

        // The backend starts a build only for a module no page was using yet,
        // and says so by invalidating the compiler: then, and only then, the
        // page is told which modules that build compiles.
        const invalidated = this.#whileWatchingInvalidations(() => {
          this.#lazyCompilationServer.emit("request", req, res);
        });

        for (const compiler of invalidated) {
          const modules = Server.#lazyCompilationModules(req.url, compiler);
          const hot = this.getHotMiddleware();

          if (hot && modules.length > 0) {
            const pending = lazyCompilationPending.get(compiler) || new Set();

            for (const module of modules) {
              pending.add(module);
            }

            lazyCompilationPending.set(compiler, pending);
            hot.publish({
              action: "lazy-compiling",
              // So that compilation's `built` is what hides it.
              name: compiler.name,
              modules: [...pending],
            });
          }
        }

        // A url of a backend that is no longer attached: not the backend's.
        if (this.#lazyCompilationUnmatched.has(req)) {
          this.#lazyCompilationUnmatched.delete(req);
          res.writeHead = writeHead;
          next();
        }
      },
    });

    const isHTTP2 =
      /** @type {ServerConfiguration<A, S>} */ (this.options.server).type ===
      "http2";

    if (isHTTP2) {
      // TODO patch for https://github.com/pillarjs/finalhandler/pull/45, need remove then will be resolved
      middlewares.push({
        name: "http2-status-message-patch",
        middleware:
          /** @type {NextHandleFunction} */
          (_req, res, next) => {
            Object.defineProperty(res, "statusMessage", {
              get() {
                return "";
              },
              set() {},
            });

            next();
          },
      });
    }

    // compress is placed last and uses unshift so that it will be the first middleware used
    if (this.options.compress) {
      const { default: compression } = await import("compression");

      middlewares.push({ name: "compression", middleware: compression() });
    }

    if (typeof this.options.headers !== "undefined") {
      middlewares.push({
        name: "set-headers",
        middleware: this.setHeaders.bind(this),
      });
    }

    pushDevMiddleware();

    middlewares.push({
      name: "webpack-dev-server-invalidate",
      path: "/webpack-dev-server/invalidate",
      /**
       * @param {Request} req request
       * @param {Response} res response
       * @param {NextFunction} next next function
       * @returns {void}
       */
      middleware: (req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }

        // TODO in the next major release also require the per-run hot token
        // here and on open-editor, once it is handed to every client: both act
        // on the developer's machine, and `Sec-Fetch-*`/`Origin` are not sent
        // over plain `http` to anything but `localhost`. The overlay's request
        // to open-editor has to carry it, from webpack-dev-middleware's client.
        if (!this.#isSameOriginRequest(req)) {
          // Typed in, or opened from a bookmark, as the documentation has it:
          // a button, since `Sec-Fetch-Site: none` can also be a request
          // another site chose. Pressing it sends the same request again,
          // from this server's own page.
          if (
            req.headers["sec-fetch-site"] === "none" &&
            req.headers["sec-fetch-mode"] === "navigate" &&
            typeof req.headers.origin !== "string"
          ) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.setHeader("Cache-Control", "no-store");
            res.setHeader(
              "Content-Security-Policy",
              "default-src 'none'; form-action 'self'; frame-ancestors 'none'",
            );
            res.end(
              req.method === "HEAD"
                ? undefined
                : '<!doctype html><meta charset="utf-8"><title>webpack-dev-server</title><form method="get"><button>Recompile</button></form>',
            );
            return;
          }

          res.statusCode = 403;
          res.end("Cross-Origin request blocked");
          return;
        }

        this.invalidate();

        res.end();
      },
    });

    middlewares.push({
      name: "webpack-dev-server-open-editor",
      path: "/webpack-dev-server/open-editor",
      /**
       * @param {Request} req request
       * @param {Response} res response
       * @param {NextFunction} next next function
       * @returns {Promise<void>}
       */
      middleware: async (req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }

        if (!this.#isEditorRequestAllowed(req)) {
          res.statusCode = 403;
          res.end("Cross-Origin request blocked");
          return;
        }

        if (!req.url) {
          next();
          return;
        }

        let resolveUrl;

        try {
          // Only the query is needed; parsing must not depend on the Host header.
          resolveUrl = new URL(req.url, "http://localhost");
        } catch {
          res.statusCode = 400;
          res.end("Invalid URL");
          return;
        }

        const params = new URLSearchParams(resolveUrl.search);
        const fileName = params.get("fileName");

        if (typeof fileName === "string") {
          const { default: launchEditor } = await import("launch-editor");
          // The overlay names a file as webpack's stats do — relative to the
          // compilation's context, `./src/app.js:3:7` — which an editor opened
          // from this process would read against its working directory
          // instead. An absolute one is left as it is.
          const compilerOptions = this.getCompilerOptions();
          const target = /^\.\.?[/\\]/.test(fileName)
            ? path.resolve(
                /** @type {string} */ (compilerOptions.context),
                fileName,
              )
            : fileName;

          // `launch-editor` throws synchronously on a name it cannot read,
          // such as a `file:` URL with a host or an encoded `/`. Thrown from
          // this async handler that is a rejected promise, which Express 5
          // answers but `connect` leaves unhandled, and Node exits with it.
          try {
            launchEditor(target);
          } catch {
            res.statusCode = 400;
            res.end("Invalid fileName");
            return;
          }
        }

        res.end();
      },
    });

    middlewares.push({
      name: "webpack-dev-server-assets",
      path: "/webpack-dev-server",
      /**
       * @param {Request} req request
       * @param {Response} res response
       * @param {NextFunction} next next function
       * @returns {void}
       */
      middleware: (req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }

        if (!this.middleware) {
          next();
          return;
        }

        this.middleware.waitUntilValid((stats) => {
          res.setHeader("Content-Type", "text/html; charset=utf-8");

          // HEAD requests should not return body content
          if (req.method === "HEAD") {
            res.end();
            return;
          }

          res.write(
            '<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body>',
          );

          const isMultiStats =
            typeof (/** @type {MultiStats} */ (stats).stats) !== "undefined";
          const jsonStats = /** @type {Stats | MultiStats} */ (stats).toJson({
            all: false,
            children: isMultiStats,
            assets: true,
            publicPath: true,
          });

          /**
           * @type {StatsCompilation[]}
           */
          const statsForPrint = isMultiStats
            ? /** @type {NonNullable<StatsCompilation["children"]>} */
              (jsonStats.children)
            : [jsonStats];

          res.write("<h1>Assets Report:</h1>");

          for (const [index, item] of statsForPrint.entries()) {
            res.write("<div>");

            const name =
              typeof item.name !== "undefined"
                ? item.name
                : /** @type {MultiStats} */ (stats).stats
                  ? `unnamed[${index}]`
                  : "unnamed";

            res.write(`<h2>Compilation: ${name}</h2>`);
            res.write("<ul>");

            const publicPath =
              item.publicPath === "auto" ? "" : item.publicPath;
            const assets =
              /** @type {NonNullable<StatsCompilation["assets"]>} */
              (item.assets);

            for (const asset of assets) {
              const assetName = asset.name;
              const assetURL = `${publicPath}${assetName}`;

              res.write(
                `<li>
              <strong><a href="${assetURL}" target="_blank">${assetName}</a></strong>
            </li>`,
              );
            }

            res.write("</ul>");
            res.write("</div>");
          }

          res.end("</body></html>");
        });
      },
    });

    if (this.options.proxy) {
      const { createProxyMiddleware } = await import("http-proxy-middleware");

      /**
       * @param {ProxyConfigArrayItem} proxyConfig proxy config
       * @returns {RequestHandler | undefined} request handler
       */
      const getProxyMiddleware = (proxyConfig) => {
        const context =
          proxyConfig.context || proxyConfig.path || proxyConfig.pathFilter;

        return createProxyMiddleware({
          ...proxyConfig,
          pathFilter: /** @type {string} */ (context),
          // Handle upgrades ourselves so an HTTP request cannot register an
          // additional listener that bypasses our host/origin and HMR checks.
          ws: false,
        });
      };

      /**
       * @example
       * Assume a proxy configuration specified as:
       * proxy: [
       *   {
       *     context: "value",
       *     ...options,
       *   },
       *   // or:
       *   function() {
       *     return {
       *       context: "context",
       *       ...options,
       *     };
       *   }
       * ]
       */
      for (const proxyConfigOrCallback of this.options.proxy) {
        /**
         * @type {RequestHandler}
         */
        let proxyMiddleware;

        let proxyConfig =
          typeof proxyConfigOrCallback === "function"
            ? proxyConfigOrCallback()
            : proxyConfigOrCallback;

        proxyMiddleware =
          /** @type {RequestHandler} */
          (getProxyMiddleware(proxyConfig));

        if (proxyConfig.ws || typeof proxyConfigOrCallback === "function") {
          // Callbacks can replace the middleware or enable WebSockets after
          // an HTTP request. Resolve the current configuration on each upgrade.
          this.webSocketProxies.push(() =>
            proxyConfig.ws ? proxyMiddleware : undefined,
          );
        }

        /**
         * @param {Request} req request
         * @param {Response} res response
         * @param {NextFunction} next next function
         * @returns {Promise<void>}
         */
        const handler = async (req, res, next) => {
          if (typeof proxyConfigOrCallback === "function") {
            const newProxyConfig = proxyConfigOrCallback(req, res, next);

            if (newProxyConfig !== proxyConfig) {
              proxyConfig = newProxyConfig;

              const socket = req.socket || req.connection;
              const server = socket ? socket.server : null;

              if (server) {
                server.removeAllListeners("close");
              }

              proxyMiddleware =
                /** @type {RequestHandler} */
                (getProxyMiddleware(proxyConfig));
            }
          }

          return proxyMiddleware(req, res, next);
        };

        middlewares.push({
          name: "http-proxy-middleware",
          middleware: handler,
        });

        // Also forward error requests to the proxy so it can handle them.
        middlewares.push({
          name: "http-proxy-middleware-error-handler",
          middleware:
            /**
             * @param {Error} error error
             * @param {Request} req request
             * @param {Response} res response
             * @param {NextFunction} next next function
             * @returns {Promise<void>} nothing
             */
            (error, req, res, next) => handler(req, res, next),
        });
      }

      pushDevMiddleware();
    }

    for (const staticOption of staticOptions) {
      for (const publicPath of staticOption.publicPath) {
        await pushStatic(staticOption, publicPath);
      }
    }

    if (this.options.historyApiFallback) {
      const { default: connectHistoryApiFallback } =
        await import("connect-history-api-fallback");

      const { historyApiFallback } = this.options;

      if (
        typeof (
          /** @type {ConnectHistoryApiFallbackOptions} */
          (historyApiFallback).logger
        ) === "undefined" &&
        !(
          /** @type {ConnectHistoryApiFallbackOptions} */
          (historyApiFallback).verbose
        )
      ) {
        // @ts-expect-error -- an object by now, though its type still allows `true`
        historyApiFallback.logger = this.logger.log.bind(
          this.logger,
          "[connect-history-api-fallback]",
        );
      }

      // Fall back to /index.html if nothing else matches.
      middlewares.push({
        name: "connect-history-api-fallback",
        middleware: connectHistoryApiFallback(
          /** @type {ConnectHistoryApiFallbackOptions} */
          (historyApiFallback),
        ),
      });

      // include our middleware to ensure
      // it is able to handle '/index.html' request after redirect
      pushDevMiddleware();

      // Behind the same check as the first time: a rewrite can name any
      // path, a denied one included.
      for (const staticOption of staticOptions) {
        for (const publicPath of staticOption.publicPath) {
          await pushStatic(staticOption, publicPath);
        }
      }
    }

    if (staticOptions.length > 0) {
      const { default: serveIndex } = await import("serve-index");

      for (const staticOption of staticOptions) {
        for (const publicPath of staticOption.publicPath) {
          if (staticOption.serveIndex) {
            const staticDeny = staticDenies.get(staticOption);
            /** @type {ServeIndexOptions} */
            let indexOptions = staticOption.serveIndex;

            // Not listed either: a name in the listing is half of reading it.
            if (staticDeny) {
              const userFilter = indexOptions.filter;

              indexOptions = {
                ...indexOptions,
                filter: (filename, index, files, dir) =>
                  !staticDeny.isNameDenied(filename) &&
                  (!userFilter || userFilter(filename, index, files, dir)),
              };
            }

            const serveIndexMiddleware = serveIndex(
              staticOption.directory,
              indexOptions,
            );

            middlewares.push({
              name: "serve-index",
              path: publicPath,
              /**
               * @param {Request} req request
               * @param {Response} res response
               * @param {NextFunction} next next function
               * @returns {void}
               */
              middleware: (req, res, next) => {
                // serve-index doesn't fallthrough non-get/head request to next middleware
                if (req.method !== "GET" && req.method !== "HEAD") {
                  return next();
                }

                serveIndexMiddleware(req, res, next);
              },
            });
          }
        }
      }
    }

    // Register this middleware always as the last one so that it's only used as a
    // fallback when no other middleware responses.
    middlewares.push({
      name: "options-middleware",
      /**
       * @param {Request} req request
       * @param {Response} res response
       * @param {NextFunction} next next function
       * @returns {void}
       */
      middleware: (req, res, next) => {
        if (req.method === "OPTIONS") {
          res.statusCode = 204;
          res.setHeader("Content-Length", "0");
          res.end();
          return;
        }
        next();
      },
    });

    if (typeof this.options.setupMiddlewares === "function") {
      middlewares = this.options.setupMiddlewares(middlewares, this);
    }

    // Lazy init webpack dev middleware
    const lazyInitDevMiddleware = async () => {
      if (!this.middleware) {
        const { default: webpackDevMiddleware } =
          await import("webpack-dev-middleware");

        // middleware for serving webpack bundle
        /** @type {import("webpack-dev-middleware").API<Request, Response>} */
        this.middleware = webpackDevMiddleware(
          // @ts-expect-error -- set by the time the middleware is set up
          this.compiler,
          {
            ...this.options.devMiddleware,
            // The hot runtime is the middleware's. Everything this server
            // documents about it — `hot`, `liveReload`, `client` and
            // `webSocketServer` — is said here in its vocabulary, and
            // `devMiddleware.hot` set by hand still wins, for anyone who
            // would rather configure it directly.
            hot:
              /** @type {EXPECTED_ANY} */ (this.options.devMiddleware).hot ??
              (await this.getHotOptions()),
          },
          this.isPlugin,
        );

        // Guarded as soon as it exists: a hot socket on a port of its own
        // listens from here on, and in plugin mode `listen()` waits for the
        // first build, which a page could connect during.
        if (this.options.webSocketServer) {
          this.guardHotEndpoint();
        }
      }

      return this.middleware;
    };

    for (const i of middlewares) {
      if (i.name === "webpack-dev-middleware") {
        const item = /** @type {MiddlewareObject} */ (i);

        if (typeof item.middleware === "undefined") {
          item.middleware = await lazyInitDevMiddleware();
        }
      }
    }

    // A `setupMiddlewares` that put a middleware of the user's own in place
    // of this server's — the way a Hono app has to, with `honoWrapper` — left
    // nothing to serve the hot endpoint, which used to stand apart from the
    // middleware. One is kept for the endpoint alone: in plugin mode, since
    // the user's is the one watching, and over the file system it already
    // set, so the two do not compete for where the build is written.
    if (!this.middleware && this.options.webSocketServer && this.compiler) {
      const { default: webpackDevMiddleware } =
        await import("webpack-dev-middleware");
      const compiler = /** @type {Compiler | MultiCompiler} */ (this.compiler);
      const first =
        /** @type {MultiCompiler} */ (compiler).compilers?.[0] ||
        /** @type {Compiler} */ (compiler);

      /** @type {import("webpack-dev-middleware").API<Request, Response>} */
      this.hotMiddleware = webpackDevMiddleware(
        compiler,
        {
          outputFileSystem: /** @type {EXPECTED_ANY} */ (first)
            .outputFileSystem,
          hot:
            /** @type {EXPECTED_ANY} */ (this.options.devMiddleware).hot ??
            (await this.getHotOptions()),
        },
        true,
      );

      this.guardHotEndpoint();
    }

    // And one a `setupMiddlewares` of the user's assigned to
    // `devServer.middleware`, which neither of the above created.
    if (this.options.webSocketServer) {
      this.guardHotEndpoint();
    }

    for (const middleware of middlewares) {
      if (typeof middleware === "function") {
        /** @type {A} */
        (this.app).use(
          /** @type {NextHandleFunction | HandleFunction} */
          (middleware),
        );
      } else if (typeof middleware.path !== "undefined") {
        /** @type {A} */
        (this.app).use(
          middleware.path,
          /** @type {SimpleHandleFunction | NextHandleFunction} */
          (middleware.middleware),
        );
      } else {
        /** @type {A} */
        (this.app).use(
          /** @type {NextHandleFunction | HandleFunction} */
          (middleware.middleware),
        );
      }
    }
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async createServer() {
    const { type, options } =
      /** @type {ServerConfiguration<A, S>} */
      (this.options.server);

    if (typeof type === "function") {
      /** @type {S | undefined} */
      this.server = await type(
        /** @type {ServerOptions} */
        (options),
        /** @type {A} */
        (this.app),
      );
    } else {
      const mod = cjsRequire(/** @type {string} */ (type));

      const serverType = mod.default || mod;

      /** @type {S | undefined} */
      this.server =
        type === "http2"
          ? serverType.createSecureServer(
              { ...options, allowHTTP1: true },
              this.app,
            )
          : serverType.createServer(options, this.app);
    }

    this.isTlsServer =
      typeof (
        /** @type {import("tls").Server} */ (this.server).setSecureContext
      ) !== "undefined";

    /** @type {S} */
    (this.server).on(
      "connection",
      /**
       * @param {Socket} socket connected socket
       */
      (socket) => {
        // Add socket to list
        this.sockets.push(socket);

        socket.once("close", () => {
          // Remove socket from list
          this.sockets.splice(this.sockets.indexOf(socket), 1);
        });
      },
    );
  }

  /**
   * Serves webpack's lazy compilation from this server, so it shares the host,
   * port and protocol, where the compiler's webpack has the hook for it.
   * @private
   * @returns {Promise<void>}
   */
  async setupLazyCompilation() {
    // An IPC socket has no url a browser reaches.
    if (this.options.ipc) {
      return;
    }

    // What webpack falls back to for a url no backend of its answers.
    if (this.#lazyCompilationServer.listenerCount("request") === 0) {
      this.#lazyCompilationServer.on(
        "request",
        /**
         * @param {Request} req request
         */
        (req) => {
          this.#lazyCompilationUnmatched.add(req);
        },
      );
    }

    const compilers =
      /** @type {MultiCompiler} */
      (this.compiler).compilers || [this.compiler];

    for (const compiler of compilers) {
      if (compiler.options.devServer === false) {
        continue;
      }

      /** @type {EXPECTED_ANY} */
      const webpack = compiler.webpack || (await loadWebpackPeer());
      const LazyCompilationPlugin = webpack?.hmr?.LazyCompilationPlugin;

      if (!LazyCompilationPlugin) {
        continue;
      }

      const tapped = lazyCompilationServers.has(compiler);

      lazyCompilationServers.set(compiler, this);

      if (tapped) {
        continue;
      }

      // What each key stands for, from the proxy the plugin put in place of
      // its module, for the page to be told which modules it starts compiling.
      compiler.hooks.done.tap(pluginName, (stats) => {
        /** @type {Map<string, { resource: string, active: boolean }>} */
        const resources = new Map();

        for (const module of stats.compilation.modules) {
          /** @type {EXPECTED_ANY} */
          const proxy = module;

          if (
            proxy.type === "lazy-compilation-proxy" &&
            typeof proxy.data === "string" &&
            proxy.originalModule
          ) {
            const resource = proxy.originalModule.nameForCondition();

            if (typeof resource === "string") {
              resources.set(proxy.data, {
                resource,
                active: Boolean(proxy.active),
              });
            }
          }
        }

        lazyCompilationResources.set(compiler, resources);
        // The build that compiled them has finished, and its `built` hides
        // them on the page.
        lazyCompilationPending.delete(compiler);
      });

      LazyCompilationPlugin.getCompilerHooks(compiler).transport.tap(
        pluginName,
        /**
         * @param {EXPECTED_ANY} options the lazy compilation transport options
         * @returns {EXPECTED_ANY} the options, with this server's
         */
        (options) => {
          const devServer =
            /** @type {Server<EXPECTED_ANY, EXPECTED_ANY>} */
            (lazyCompilationServers.get(compiler));

          // A `listen` or `server` the configuration names stays its own, and
          // so does the backend's own server where the port is only known
          // once listening, which plugin mode does after the first build. A
          // custom `backend` gets this server's options too.
          if (
            options.listen !== undefined ||
            options.server !== undefined ||
            !devServer.server ||
            !devServer.options.port
          ) {
            return options;
          }

          const { host } = devServer.options;

          return {
            ...options,
            server: devServer.#lazyCompilationServer,
            // Plugin mode listens after the first build, which waits for the
            // backend, so it is handed the url rather than reading the address.
            urlBase: url.format({
              protocol: devServer.isTlsServer ? "https" : "http",
              hostname:
                !host || host === "0.0.0.0" || host === "::"
                  ? "localhost"
                  : host,
              port: /** @type {number} */ (devServer.options.port),
            }),
          };
        },
      );
    }
  }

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
  async getHotOptions() {
    if (!this.options.webSocketServer) {
      return false;
    }

    const webSocketServer =
      /** @type {WebSocketServerConfiguration} */
      (this.options.webSocketServer);
    // `"ws"` and `"sse"` are the middleware's own transports, a port or a
    // server of the socket's own included. Anything else is an implementation
    // of this server's own.
    const isOwnImplementation =
      webSocketServer.type !== "ws" && webSocketServer.type !== "sse";

    // Resolved before the factory below runs, since the middleware calls it
    // while it is being built and cannot wait on an import.
    const Implementation = isOwnImplementation
      ? /** @type {EXPECTED_ANY} */ (await this.getServerTransport())
      : undefined;

    const options = hotOptions({
      devServerOptions: this.options,
      isTlsServer: this.isTlsServer,
      clientTransport: this.resolveClientTransport(),
      transport: Implementation
        ? () => {
            // Constructed with this server, as it always was — an
            // implementation reads `server.options.webSocketServer.options`
            // and may reach anything else on it.
            this.webSocketServer = new Implementation(this);

            return bridge(this.webSocketServer);
          }
        : undefined,
    });

    // A subclass that names a client of its own has it added in place of the
    // middleware's, so the middleware adds none: the plugin when `hot` asks for
    // it, as `client: false` does, and nothing otherwise.
    if (options && options.client && this.hasOwnClientEntry()) {
      delete options.client;
      options.inject = this.options.hot ? "plugin" : "none";
    }

    return options;
  }

  /**
   * Keep a socket handed to an `upgrade` listener from taking the process
   * down: Node.js removes its own `error` listener before emitting `upgrade`,
   * and a socket no listener claims (a path that is not the hot endpoint's,
   * or a proxy's while it resolves) has none until something adds one. A
   * reset from the client would be an unhandled `error` event.
   * @param {import("node:stream").Duplex} socket the upgrade's socket
   */
  static #guardUpgradeSocket(socket) {
    if (guardedUpgradeSockets.has(socket)) {
      return;
    }

    guardedUpgradeSockets.add(socket);
    socket.on("error", () => {
      socket.destroy();
    });
  }

  /**
   * Answer an upgrade with a plain HTTP status and close it.
   * @param {import("node:stream").Duplex} socket the upgrade's socket
   * @param {number} status status code
   * @param {string} message status message
   */
  static #refuseUpgrade(socket, status, message) {
    // Already refused, by another listener: its answer is on its way.
    if (socket.destroyed || socket.writableEnded) {
      return;
    }

    // Destroyed once written: over https the response is encrypted
    // asynchronously, and destroying at once could drop it.
    socket.once("finish", () => socket.destroy());
    socket.end(
      `HTTP/1.1 ${status} ${message}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
    );
  }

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
  guardHotEndpoint() {
    const middleware = this.getHotMiddleware();

    // A middleware the user built and mounted themselves is theirs to
    // configure, and is not reachable from here: there is no hot endpoint
    // of this server's to guard.
    if (
      !middleware ||
      !middleware.onConnect ||
      guardedHotMiddlewares.has(middleware)
    ) {
      return;
    }

    guardedHotMiddlewares.add(middleware);
    middleware.onConnect(
      /**
       * @param {HotClient} client the client
       * @param {IncomingMessage} request the request it joined with
       */
      (client, request) => {
        /** @type {{ [key: string]: string | undefined } | undefined} */
        const headers =
          typeof request === "undefined"
            ? undefined
            : /** @type {{ [key: string]: string | undefined }} */
              (request.headers);

        if (!headers) {
          this.logger.warn(
            'webSocketServer implementation must pass headers for the "connection" event',
          );
        }

        // A WebSocket handshake carries an `Origin` whether or not it is
        // cross-origin, so one without it is not a page and is refused.
        // Server-Sent Events are an ordinary request, and a browser sends no
        // `Origin` on a same-origin one — refusing that would refuse every
        // page this server serves. A cross-origin stream still carries one
        // and is still checked, and the `Host` check below is what stands
        // between either transport and a rebound DNS name.
        const isStream =
          /** @type {WebSocketServerConfiguration} */
          (this.options.webSocketServer).type === "sse";
        const isSameOriginStream =
          isStream && headers && typeof headers.origin === "undefined";

        // The token the injected client was handed stands in for an origin
        // this server would not otherwise know — a proxy's, a tunnel's — as
        // it does in Vite. Only for the origin: `Host` is what stands between
        // a page and a rebound DNS name, and a rebound page is same-origin
        // and could read the token out of the bundle.
        if (
          !headers ||
          !this.isValidHost(headers, "host") ||
          (!isSameOriginStream &&
            !this.#isOriginAllowed(headers, "hot") &&
            !this.#isHotTokenValid(request))
        ) {
          // Said to the client before it is closed, so the reason reaches the
          // page rather than only this server's log — a refusal that closes
          // silently is one the developer has nowhere to read.
          //
          // Through the middleware rather than written here: the two
          // transports hand over different kinds of client, and neither
          // one's write method exists on the other. Writing directly reached
          // only the WebSocket, so a stream client was refused in silence —
          // and `close()`, which a `ServerResponse` does not have, threw
          // before it could be dropped, leaving it connected.
          middleware.publish(
            { action: "error", message: "Invalid Host/Origin header" },
            client,
          );
          this.publishLegacy([client], "error", "Invalid Host/Origin header");

          // A WebSocket closes; the event stream's response ends. Closing
          // rather than terminating so the message above still goes out —
          // over https it is encrypted asynchronously and not yet sent.
          if ("close" in client && typeof client.close === "function") {
            client.close();
          } else if ("end" in client) {
            client.end();
          }

          return;
        }

        this.addHotClient(client, request);
      },
    );
  }

  /**
   * The hot endpoint's middleware: this server's own, or — when a
   * `setupMiddlewares` of the user's put a middleware of their own in its
   * place — the one this server keeps for the endpoint alone.
   * @private
   * @returns {import("webpack-dev-middleware").API<Request, Response> | undefined} the middleware
   */
  getHotMiddleware() {
    return /** @type {import("webpack-dev-middleware").API<Request, Response> | undefined} */ (
      this.middleware || this.hotMiddleware
    );
  }

  /**
   * A client the guard let through: tracked for `webSocketServer.clients`,
   * announced on `webSocketServer.implementation`, and sent what this
   * server's own client was sent on connecting.
   * @private
   * @param {HotClient} client the client
   * @param {IncomingMessage} request the request it joined with
   */
  addHotClient(client, request) {
    const facade = this.#webSocketServerFacade;

    if (facade && this.webSocketServer === facade) {
      facade.clients.push(/** @type {ClientConnection} */ (client));

      const remove = () => {
        const index = facade.clients.indexOf(
          /** @type {ClientConnection} */ (client),
        );

        if (index !== -1) {
          facade.clients.splice(index, 1);
        }
      };

      /** @type {EXPECTED_ANY} */ (client).once("close", remove);
      facade.implementation.emit("connection", client, request);
    }

    const clients = [/** @type {ClientConnection} */ (client)];
    const devClient =
      /** @type {ClientConfiguration | false} */
      (this.options.client);

    if (this.options.hot === true || this.options.hot === "only") {
      this.publishLegacy(clients, "hot");
    }

    if (this.options.liveReload) {
      this.publishLegacy(clients, "liveReload");
    }

    if (devClient && devClient.progress) {
      this.publishLegacy(clients, "progress", devClient.progress);
    }

    if (devClient && devClient.reconnect) {
      this.publishLegacy(clients, "reconnect", devClient.reconnect);
    }

    if (devClient && devClient.overlay) {
      const overlayConfig = devClient.overlay;

      this.publishLegacy(
        clients,
        "overlay",
        typeof overlayConfig === "object"
          ? {
              ...overlayConfig,
              errors:
                overlayConfig.errors &&
                encodeOverlaySettings(overlayConfig.errors),
              warnings:
                overlayConfig.warnings &&
                encodeOverlaySettings(overlayConfig.warnings),
              runtimeErrors:
                overlayConfig.runtimeErrors &&
                encodeOverlaySettings(overlayConfig.runtimeErrors),
            }
          : overlayConfig,
      );
    }

    if (this.stats) {
      this.sendStats(clients, this.getStats(this.stats), true);
    }
  }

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
  publishLegacy(clients, type, data, params) {
    const middleware = this.getHotMiddleware();

    if (!middleware) {
      return;
    }

    const payload = /** @type {EXPECTED_ANY} */ ({ type, data, params });

    if (clients) {
      for (const client of clients) {
        middleware.publish(payload, client);
      }
    } else {
      middleware.publish(payload);
    }
  }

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
  sendStats(clients, stats, force) {
    const shouldEmit =
      !force &&
      stats &&
      (!stats.errors || stats.errors.length === 0) &&
      (!stats.warnings || stats.warnings.length === 0) &&
      this.currentHash === stats.hash;

    if (shouldEmit) {
      this.publishLegacy(clients, "still-ok");

      return;
    }

    this.currentHash = stats.hash;
    this.publishLegacy(clients, "hash", stats.hash);

    const errors =
      /** @type {NonNullable<StatsCompilation["errors"]>} */
      (stats.errors);
    const warnings =
      /** @type {NonNullable<StatsCompilation["warnings"]>} */
      (stats.warnings);

    if (errors.length > 0 || warnings.length > 0) {
      if (warnings.length > 0) {
        this.publishLegacy(
          clients,
          "warnings",
          warnings,
          errors.length > 0 ? { preventReloading: true } : undefined,
        );
      }

      if (errors.length > 0) {
        this.publishLegacy(clients, "errors", errors);
      }
    } else {
      this.publishLegacy(clients, "ok");
    }
  }

  /**
   * @private
   * @param {string} defaultOpenTarget default open target
   * @returns {Promise<void>}
   */
  async openBrowser(defaultOpenTarget) {
    const open = (await import("open")).default;

    Promise.all(
      /** @type {NormalizedOpen[]} */
      (this.options.open).map((item) => {
        /**
         * @type {string}
         */
        let openTarget;

        if (item.target === "<url>") {
          openTarget = defaultOpenTarget;
        } else {
          openTarget = Server.isAbsoluteURL(item.target)
            ? item.target
            : new URL(item.target, defaultOpenTarget).href;
        }

        return open(openTarget, item.options).catch(() => {
          this.logger.warn(
            `Unable to open "${openTarget}" page${
              item.options.app
                ? ` in "${
                    /** @type {import("open").App} */
                    (item.options.app).name
                  }" app${
                    /** @type {import("open").App} */
                    (item.options.app).arguments
                      ? ` with "${
                          /** @type {import("open").App} */
                          (item.options.app).arguments.join(" ")
                        }" arguments`
                      : ""
                  }`
                : ""
            }. If you are running in a headless environment, please do not use the "open" option or related flags like "--open", "--open-target", and "--open-app-name".`,
          );
        });
      }),
    );
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async runBonjour() {
    const { Bonjour } = await import("bonjour-service");

    const type = this.isTlsServer ? "https" : "http";

    /**
     * @private
     * @type {Bonjour | undefined}
     */
    this.bonjour = new Bonjour();
    this.bonjour.publish({
      name: `Webpack Dev Server ${os.hostname()}:${this.options.port}`,
      port: /** @type {number} */ (this.options.port),
      type,
      subtypes: ["webpack"],
      .../** @type {Partial<BonjourOptions>} */ (this.options.bonjour),
    });
  }

  /**
   * @private
   * @param {() => void} callback callback
   * @returns {void}
   */
  stopBonjour(callback = () => {}) {
    /** @type {Bonjour} */
    (this.bonjour).unpublishAll(() => {
      /** @type {Bonjour} */
      (this.bonjour).destroy();

      if (callback) {
        callback();
      }
    });
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async logStatus() {
    const {
      isColorSupported,
      colors: { cyan, red },
    } = this.#getColors();

    /**
     * @param {Compiler["options"]} compilerOptions compiler options
     * @returns {boolean} value of the color option
     */
    const getColorsOption = (compilerOptions) => {
      /**
       * @type {boolean}
       */
      let colorsEnabled;

      if (
        compilerOptions.stats &&
        typeof (/** @type {StatsOptions} */ (compilerOptions.stats).colors) !==
          "undefined"
      ) {
        colorsEnabled =
          /** @type {boolean} */
          (/** @type {StatsOptions} */ (compilerOptions.stats).colors);
      } else {
        colorsEnabled = isColorSupported();
      }

      return colorsEnabled;
    };

    const colors = {
      /**
       * @param {boolean} useColor need to use color?
       * @param {string} msg message
       * @returns {string} message with color
       */
      info(useColor, msg) {
        if (useColor) {
          return cyan(msg);
        }

        return msg;
      },
      /**
       * @param {boolean} useColor need to use color?
       * @param {string} msg message
       * @returns {string} message with colors
       */
      error(useColor, msg) {
        if (useColor) {
          return red(msg);
        }

        return msg;
      },
    };
    const useColor = getColorsOption(this.getCompilerOptions());

    const server = /** @type {S} */ (this.server);

    if (this.options.ipc) {
      this.logger.info(`Project is running at: "${server.address()}"`);
    } else {
      const protocol = this.isTlsServer ? "https" : "http";
      const { address, port } =
        /** @type {import("net").AddressInfo} */
        (server.address());
      /**
       * @param {string} newHostname new hostname
       * @returns {string} prettified URL
       */
      const prettyPrintURL = (newHostname) =>
        url.format({ protocol, hostname: newHostname, port, pathname: "/" });

      let host;
      let localhost;
      let loopbackIPv4;
      let loopbackIPv6;
      let networkUrlIPv4;
      let networkUrlIPv6;

      if (this.options.host) {
        if (this.options.host === "localhost") {
          localhost = prettyPrintURL("localhost");
        } else {
          let isIP;

          try {
            isIP = ipaddr.parse(this.options.host);
          } catch {
            // Ignore
          }

          if (!isIP) {
            host = prettyPrintURL(this.options.host);
          }
        }
      }

      const parsedIP = ipaddr.parse(address);

      if (parsedIP.range() === "unspecified") {
        localhost = prettyPrintURL("localhost");
        loopbackIPv6 = prettyPrintURL("::1");

        const networkIPv4 = Server.findIp("v4", false);

        if (networkIPv4) {
          networkUrlIPv4 = prettyPrintURL(networkIPv4);
        }

        const networkIPv6 = Server.findIp("v6", false);

        if (networkIPv6) {
          networkUrlIPv6 = prettyPrintURL(networkIPv6);
        }
      } else if (parsedIP.range() === "loopback") {
        if (parsedIP.kind() === "ipv4") {
          loopbackIPv4 = prettyPrintURL(parsedIP.toString());
        } else if (parsedIP.kind() === "ipv6") {
          loopbackIPv6 = prettyPrintURL(parsedIP.toString());
        }
      } else {
        networkUrlIPv4 = prettyPrintURL(
          parsedIP.kind() === "ipv6" &&
            /** @type {IPv6} */
            (parsedIP).isIPv4MappedAddress()
            ? /** @type {IPv6} */ (parsedIP).toIPv4Address().toString()
            : address,
        );

        if (parsedIP.kind() === "ipv6") {
          networkUrlIPv6 = prettyPrintURL(address);
        }
      }

      this.logger.info("Project is running at:");

      if (host) {
        this.logger.info(`Server: ${colors.info(useColor, host)}`);
      }

      if (localhost || loopbackIPv4 || loopbackIPv6) {
        const loopbacks = [];

        if (localhost) {
          loopbacks.push([colors.info(useColor, localhost)]);
        }

        if (loopbackIPv4) {
          loopbacks.push([colors.info(useColor, loopbackIPv4)]);
        }

        if (loopbackIPv6) {
          loopbacks.push([colors.info(useColor, loopbackIPv6)]);
        }

        this.logger.info(`Loopback: ${loopbacks.join(", ")}`);
      }

      if (networkUrlIPv4) {
        this.logger.info(
          `On Your Network (IPv4): ${colors.info(useColor, networkUrlIPv4)}`,
        );
      }

      if (networkUrlIPv6) {
        this.logger.info(
          `On Your Network (IPv6): ${colors.info(useColor, networkUrlIPv6)}`,
        );
      }

      if (/** @type {NormalizedOpen[]} */ (this.options.open).length > 0) {
        const openTarget = prettyPrintURL(
          !this.options.host ||
            this.options.host === "0.0.0.0" ||
            this.options.host === "::"
            ? "localhost"
            : this.options.host,
        );

        await this.openBrowser(openTarget);
      }
    }

    if (/** @type {NormalizedStatic[]} */ (this.options.static).length > 0) {
      this.logger.info(
        `Content not from webpack is served from '${colors.info(
          useColor,
          /** @type {NormalizedStatic[]} */
          (this.options.static)
            .map((staticOption) => staticOption.directory)
            .join(", "),
        )}' directory`,
      );
    }

    if (this.options.historyApiFallback) {
      this.logger.info(
        `404s will fallback to '${colors.info(
          useColor,
          /** @type {ConnectHistoryApiFallbackOptions} */ (
            this.options.historyApiFallback
          ).index || "/index.html",
        )}'`,
      );
    }

    if (this.options.bonjour) {
      const bonjourProtocol =
        /** @type {BonjourOptions} */
        (this.options.bonjour).type || (this.isTlsServer ? "https" : "http");

      this.logger.info(
        `Broadcasting "${bonjourProtocol}" with subtype of "webpack" via ZeroConf DNS (Bonjour)`,
      );
    }
  }

  /**
   * @private
   * @param {Request} req request
   * @param {Response} res response
   * @param {NextFunction} next next function
   */
  setHeaders(req, res, next) {
    let { headers } = this.options;

    if (headers) {
      if (typeof headers === "function") {
        headers = headers(
          req,
          res,

          this.middleware ? this.middleware.context : undefined,
        );
      }

      /**
       * @type {{ key: string, value: string }[]}
       */
      const allHeaders = [];

      if (!Array.isArray(headers)) {
        for (const name in headers) {
          allHeaders.push({
            key: name,
            value: /** @type {string} */ (headers[name]),
          });
        }

        headers = allHeaders;
      }

      for (const { key, value } of headers) {
        res.setHeader(key, value);
      }
    }

    next();
  }

  /**
   * Is the hostname one `allowedHosts` names? Unlike `isHostAllowed`, not
   * `client.webSocketURL.hostname`: that is a name a client connects to, which
   * makes it a `Host` to answer, not an origin to trust.
   * @param {string} value hostname
   * @returns {boolean} true when listed
   */
  #isHostListed(value) {
    const { allowedHosts } = this.options;

    // allow user to opt out of this security check, at their own risk
    // by explicitly enabling allowedHosts
    if (allowedHosts === "all") {
      return true;
    }

    // always allow localhost host, for convenience
    // allow if value is in allowedHosts
    if (Array.isArray(allowedHosts) && allowedHosts.length > 0) {
      for (const allowedHost of allowedHosts) {
        if (allowedHost === value) {
          return true;
        }

        // support "." as a subdomain wildcard
        // e.g. ".example.com" will allow "example.com", "www.example.com", "subdomain.example.com", etc
        if (
          allowedHost.startsWith(".") && // "example.com"  (value === allowedHost.substring(1))
          // "*.example.com"  (value.endsWith(allowedHost))
          (value === allowedHost.slice(1) ||
            /** @type {string} */
            (value).endsWith(allowedHost))
        ) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * @private
   * @param {string} value value
   * @returns {boolean} true when host allowed, otherwise false
   */
  isHostAllowed(value) {
    if (this.#isHostListed(value)) {
      return true;
    }

    // Also allow if `client.webSocketURL.hostname` provided
    // TODO in the next major release remove: the hostname a client connects
    // to says nothing about which hosts the server answers.
    if (
      this.options.client &&
      typeof (
        /** @type {ClientConfiguration} */
        (this.options.client).webSocketURL
      ) !== "undefined"
    ) {
      return (
        /** @type {WebSocketURL} */
        (/** @type {ClientConfiguration} */ (this.options.client).webSocketURL)
          .hostname === value
      );
    }

    return false;
  }

  /**
   * Extracts and normalizes the hostname from a header, removing brackets for IPv6.
   * @param {string} header header value
   * @returns {string | null} hostname or null
   */
  #parseHostnameFromHeader = function (header) {
    if (!header) return null;

    try {
      // If the header does not have a scheme, prepend // so URL can parse it
      const parseUrl = new URL(
        /^(.+:)?\/\//.test(header) ? header : `//${header}`,
        "http://localhost/",
      );

      let hostname = parseUrl.hostname;
      // Normalize IPv6: remove brackets if present
      if (hostname.startsWith("[") && hostname.endsWith("]")) {
        hostname = hostname.slice(1, -1);
      }

      return hostname;
    } catch {
      return null;
    }
  };

  /**
   * TODO in the next major release remove: `headers` will only add headers,
   * and `allowedOrigins: "all"` is how every origin is allowed.
   * @private
   * @returns {boolean} true when the user has configured a wildcard
   * Access-Control-Allow-Origin header (opting into fully open cross-origin access)
   */
  isUserCORSWildcardEnabled() {
    const { headers } = this.options;

    if (!headers) {
      return false;
    }

    if (typeof headers === "function") {
      return false;
    }

    /**
     * @param {string | string[]} value header value
     * @returns {boolean} true when value is the "*" wildcard
     */
    const isWildcard = (value) => {
      if (typeof value === "string") {
        return value.trim() === "*";
      }

      if (Array.isArray(value)) {
        return value.length === 1 && isWildcard(value[0]);
      }

      return false;
    };

    if (Array.isArray(headers)) {
      return headers.some(
        (header) =>
          header.key.toLowerCase() === "access-control-allow-origin" &&
          isWildcard(header.value),
      );
    }

    return Object.entries(headers).some(
      ([key, value]) =>
        key.toLowerCase() === "access-control-allow-origin" &&
        isWildcard(value),
    );
  }

  /**
   * @private
   * @param {{ [key: string]: string | undefined }} headers headers
   * @param {string} headerToCheck header to check
   * @param {boolean} validateHost need to validate host
   * @returns {boolean} true when host is valid, otherwise false
   */
  isValidHost(headers, headerToCheck, validateHost = true) {
    const isOrigin = headerToCheck === "origin";

    if (isOrigin && this.options.allowedHosts === "all") {
      return true;
    }

    // get the Host header and extract hostname
    // we don't care about port not matching
    const header = headers[headerToCheck];

    if (!header) {
      return false;
    }

    if (isOrigin && DEFAULT_ALLOWED_PROTOCOLS.test(header)) {
      return true;
    }

    // Host and :authority contain a hostname and optional port, never a URL.
    if (!isOrigin && /[/\\?#@\s]/.test(header)) {
      return false;
    }

    const hostname = this.#parseHostnameFromHeader(header);

    if (hostname === null) {
      return false;
    }

    // An origin, or a `Host` asked about for the origins it opens to, is
    // judged by `allowedHosts` alone: `client.webSocketURL.hostname` only
    // makes a name one this server answers to.
    if (
      this.options.allowedHosts === "all" ||
      (isOrigin || !validateHost
        ? this.#isHostListed(hostname)
        : this.isHostAllowed(hostname))
    ) {
      return true;
    }

    // always allow requests with explicit IPv4 or IPv6-address.
    // A note on IPv6 addresses:
    // header will always contain the brackets denoting
    // an IPv6-address in URLs,
    // these aren't removed from the hostname in new URL(),
    // For convenience, always allow localhost (hostname === 'localhost')
    // and its subdomains (hostname.endsWith(".localhost")).
    // allow hostname of listening address  (hostname === this.options.host)
    const isValidHostname = validateHost
      ? ipaddr.IPv4.isValid(hostname) ||
        ipaddr.IPv6.isValid(hostname) ||
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname === this.options.host
      : false;

    return isValidHostname;
  }

  /**
   * The origin rule of `allowedOrigins: "auto"`.
   *
   * TODO in the next major release remove, with "auto": `#isListedOrSameOrigin`
   * is the rule then, and `allowedHosts` stops granting origins.
   * @private
   * @param {{ [key: string]: string | undefined }} headers headers
   * @returns {boolean} true when is same origin, otherwise false
   */
  isSameOrigin(headers) {
    if (this.options.allowedHosts === "all") {
      return true;
    }

    const originHeader = headers.origin;

    if (!originHeader) {
      return this.options.allowedHosts === "all";
    }

    if (DEFAULT_ALLOWED_PROTOCOLS.test(originHeader)) {
      return true;
    }

    const origin = this.#parseHostnameFromHeader(originHeader);

    if (origin === null) {
      return false;
    }

    if (this.#isHostListed(origin)) {
      return true;
    }

    const hostHeader = headers.host;

    if (!hostHeader) {
      return this.options.allowedHosts === "all";
    }

    const host = this.#parseHostnameFromHeader(hostHeader);

    if (host === null) {
      return false;
    }

    // An allowed `Host` says which names this server answers to, not which
    // pages may use it: the origin is still compared with it below.

    // Treat all loopback aliases as equivalent: localhost may resolve to
    // 127.0.0.1 or ::1 depending on the OS, causing a false mismatch.
    // Only widen when allowedHosts is "auto" (default) or already permits a
    // loopback alias, so an explicit allow-list excluding loopback is honored.
    const loopbacks = new Set(["localhost", "127.0.0.1", "::1"]);
    const loopbackPermitted =
      this.options.allowedHosts === "auto" ||
      [...loopbacks].some((alias) => this.#isHostListed(alias));
    if (loopbacks.has(origin) && loopbacks.has(host) && loopbackPermitted) {
      return true;
    }

    return origin === host;
  }

  /**
   * Determines whether a request was initiated from the dev server's own
   * origin, to reject cross-site request forgery on state-changing endpoints.
   * @param {Request} req request
   * @returns {boolean} true when the request can be trusted as same-origin
   */
  #isSameOriginRequest(req) {
    const headers =
      /** @type {{ [key: string]: string | undefined }} */
      (req.headers);

    if (this.options.allowedOrigins !== "auto") {
      return this.#isOriginAllowed(headers, "endpoint");
    }

    // TODO in the next major release remove the rest, with "auto".

    const secFetchSite = headers["sec-fetch-site"];

    // Prefer `Sec-Fetch-Site`: browsers send it even for same-origin GET
    // `fetch`es (which omit `Origin`), and a cross-site page cannot forge it.
    // Not `none`: a browser also sends it on requests another site chooses
    // the url of (a speculation-rules prefetch, a certificate's issuer url, a
    // redirected navigation the user started elsewhere).
    if (typeof secFetchSite === "string") {
      return secFetchSite === "same-origin";
    }

    // Without `Sec-Fetch-*` metadata (non-browser/legacy clients): a request
    // with no `Origin` header was not initiated by another origin's script;
    // otherwise fall back to the `Origin`/`Host` comparison.
    if (typeof headers.origin !== "string") {
      return true;
    }

    return this.isSameOrigin(headers);
  }

  /**
   * May this request open a file in the developer's editor?
   *
   * Once `allowedOrigins` is set, only the server's own page may, by its exact
   * origin, or a request that carries the hot token, which the injected
   * client's overlay sends. An origin `allowedOrigins` lists, or every one
   * with "all", may use the server — read its bundles, receive hot updates —
   * but not, by that alone, act on the developer's machine; nor may a `file:`
   * or extension page.
   * @param {Request} req request
   * @returns {boolean} true when it may
   */
  #isEditorRequestAllowed(req) {
    if (this.options.allowedOrigins === "auto") {
      // TODO in the next major release remove, with "auto".
      return (
        this.#isSameOriginRequest(req) && this.#isEditorRequestFromThisPage(req)
      );
    }

    if (this.#isHotTokenValid(req)) {
      return true;
    }

    const headers =
      /** @type {{ [key: string]: string | undefined }} */
      (req.headers);
    const secFetchSite = headers["sec-fetch-site"];

    // A cross-site page cannot forge it, and a same-origin `fetch` sends no
    // `Origin`. Not `none`, which another site can choose the url of.
    if (typeof secFetchSite === "string") {
      return secFetchSite === "same-origin";
    }

    if (typeof headers.origin === "string") {
      const origin = this.#parseOrigin(headers.origin);

      return origin !== null && this.#isOwnOrigin(origin, headers);
    }

    // Neither header: through `localhost` a browser would have sent
    // `Sec-Fetch-Site`, so this is not a page; through a network address it
    // has to show it came from this server's page.
    const hostHeader = headers[":authority"] || headers.host;
    const hostname =
      typeof hostHeader === "string"
        ? this.#parseHostnameFromHeader(hostHeader)
        : null;

    if (hostname !== null && LOOPBACK_HOSTNAMES.has(hostname)) {
      return true;
    }

    const refererOrigin = this.#parseOrigin(headers.referer);

    return refererOrigin !== null && this.#isOwnOrigin(refererOrigin, headers);
  }

  /**
   * A request to open the editor that carries neither `Sec-Fetch-Site` nor
   * `Origin` says nothing of the page that sent it, and a browser sends
   * neither for a page that is not a secure context — any `http:` one but
   * `localhost`'s. So one the server is reached by another name for — an
   * address on the network — must show the page it came from: the overlay's
   * `fetch` sends its own `Referer`, and, once a hot token is handed over,
   * the token. Without this, any `http:` page could have the developer's
   * editor open a file of its choosing, by loading the endpoint as an image.
   *
   * Through `localhost` it is let in as before: browsers send `Sec-Fetch-Site`
   * there, so it comes from a client that is not a browser.
   *
   * TODO in the next major release require the token here, as on every
   * endpoint that acts on the developer's machine, and drop the rest.
   * @param {Request} req request
   * @returns {boolean} true when it can be trusted to come from this server's own page
   */
  #isEditorRequestFromThisPage(req) {
    const headers =
      /** @type {{ [key: string]: string | undefined }} */
      (req.headers);

    // Already judged by `#isSameOriginRequest`.
    if (
      typeof headers["sec-fetch-site"] === "string" ||
      typeof headers.origin === "string"
    ) {
      return true;
    }

    const hostHeader = headers[":authority"] || headers.host;
    const hostname =
      typeof hostHeader === "string"
        ? this.#parseHostnameFromHeader(hostHeader)
        : null;

    if (hostname !== null && LOOPBACK_HOSTNAMES.has(hostname)) {
      return true;
    }

    const refererOrigin = this.#parseOrigin(headers.referer);

    return (
      (refererOrigin !== null &&
        this.#isListedOrSameOrigin(refererOrigin, headers)) ||
      this.#isHotTokenValid(req)
    );
  }

  /**
   * Whether a request's origin may use this server, by `allowedOrigins` — or
   * by `allowedHosts`, as it always was, when that is "auto".
   * @private
   * @param {{ [key: string]: string | undefined }} headers request headers
   * @returns {boolean} true when allowed
   */
  isOriginAllowed(headers) {
    return this.#isOriginAllowed(headers, "upgrade");
  }

  /**
   * The one origin rule, for every way into this server: an ordinary request
   * (through `#checkCrossOriginRequest`), a proxied WebSocket upgrade, a hot
   * client, and the endpoints that act on the developer's machine.
   *
   * With `allowedOrigins: "auto"`, the rules this server has always applied,
   * derived from `allowedHosts`, unchanged. Otherwise `allowedOrigins` alone:
   * the page's own origin, plus the ones it lists.
   * @param {{ [key: string]: string | undefined }} headers request headers
   * @param {"upgrade" | "hot" | "endpoint"} kind what the request is for
   * @returns {boolean} true when the request's origin may use this server
   */
  #isOriginAllowed(headers, kind) {
    if (this.options.allowedOrigins === "auto") {
      // TODO in the next major release remove: `allowedHosts` will only check
      // `Host`, and `allowedOrigins` will decide this alone.
      // A `Host` this server answers to — `client.webSocketURL.hostname`
      // among them — also lets in its own page: `isSameOrigin` still
      // compares the origin with it.
      return (
        (this.isValidHost(headers, "origin") ||
          this.isValidHost(
            headers,
            headers[":authority"] ? ":authority" : "host",
          )) &&
        this.isSameOrigin(headers)
      );
    }

    if (kind === "endpoint") {
      const secFetchSite = headers["sec-fetch-site"];

      // As with "auto": a cross-site page cannot forge `Sec-Fetch-Site`,
      // and a same-origin `fetch` sends no `Origin` to compare. Not `none`,
      // which another site can choose the url of.
      if (secFetchSite === "same-origin") {
        return true;
      }

      if (typeof headers.origin !== "string") {
        return typeof secFetchSite !== "string";
      }
    }

    return this.#isListedOrSameOrigin(headers.origin, headers);
  }

  /**
   * Is the origin one `allowedOrigins` allows: every one with "all", else the
   * page's own — the host and port of `Host`, exactly — or one it lists?
   *
   * Not the hostname on any port, as "auto" counts it: every other server on
   * the machine shares `localhost`, and a page it serves must not read this
   * one's code, or its hot updates, unless it is listed.
   * @param {string | undefined} originHeader the origin to judge
   * @param {{ [key: string]: string | undefined }} headers request headers, for the `Host` it is compared with
   * @returns {boolean} true when allowed
   */
  #isListedOrSameOrigin(originHeader, headers) {
    const { allowedOrigins } = this.options;

    if (allowedOrigins === "all") {
      return true;
    }

    if (typeof originHeader !== "string") {
      return false;
    }

    // A page of an Electron app or a browser extension, as with "auto".
    if (DEFAULT_ALLOWED_PROTOCOLS.test(originHeader)) {
      return true;
    }

    const origin = this.#parseOrigin(originHeader);

    if (origin === null) {
      return false;
    }

    if (Array.isArray(allowedOrigins) && allowedOrigins.includes(origin)) {
      return true;
    }

    return this.#isOwnOrigin(origin, headers);
  }

  /**
   * Is the origin the page's own: the host and port of `Host`, exactly?
   * @param {string} origin a parsed origin, as `#parseOrigin` returns it
   * @param {{ [key: string]: string | undefined }} headers request headers, for the `Host` it is compared with
   * @returns {boolean} true when it is
   */
  #isOwnOrigin(origin, headers) {
    const hostHeader = headers[":authority"] || headers.host;

    // A bare `host[:port]`, not one a URL would read part of as a path or
    // credentials.
    if (typeof hostHeader !== "string" || !/^[^\s/\\?#@]+$/.test(hostHeader)) {
      return false;
    }

    const { protocol, host } = new URL(origin);

    try {
      // `Host` read as the origin's scheme reads it, so a default port given
      // or left out compares the same. The scheme itself is not compared: a
      // proxy that ends TLS in front of this server is still this server.
      return new URL(`${protocol}//${hostHeader}`).host === host;
    } catch {
      return false;
    }
  }

  /**
   * Run `callback`, and say which of this server's compilers it invalidated.
   * @param {() => void} callback what may invalidate them
   * @returns {Compiler[]} the compilers it invalidated
   */
  #whileWatchingInvalidations(callback) {
    const compilers =
      /** @type {MultiCompiler} */
      (this.compiler).compilers || [/** @type {Compiler} */ (this.compiler)];
    /** @type {Compiler[]} */
    const invalidated = [];
    /** @type {[EXPECTED_ANY, EXPECTED_ANY][]} */
    const wrapped = [];

    // Only a compiler that is watching is invalidated.
    const watched = compilers.filter((item) => item.watching);

    for (const compiler of watched) {
      /** @type {EXPECTED_ANY} */
      const { watching } = compiler;
      const original = watching.invalidate;

      wrapped.push([watching, original]);
      watching.invalidate = (/** @type {EXPECTED_ANY[]} */ ...args) => {
        invalidated.push(compiler);
        watching.invalidate = original;

        return original.apply(watching, args);
      };
    }

    try {
      callback();
    } finally {
      for (const [watching, original] of wrapped) {
        watching.invalidate = original;
      }
    }

    return invalidated;
  }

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
  static #lazyCompilationModules(requestUrl, compiler) {
    const keys = requestUrl
      .slice(LAZY_COMPILATION_PREFIX.length)
      // A backend on a shared server numbers its prefix.
      .replace(/^\d+-/, "")
      // As the backend splits it, query and all: `B?x` is not `B`.
      .split("@");
    const resources = lazyCompilationResources.get(compiler) || new Map();
    /** @type {Set<string>} */
    const modules = new Set();
    /** @type {string | undefined} */
    let realContext;

    for (const key of keys) {
      const known = resources.get(key);

      if (!known || known.active) {
        continue;
      }

      let relative = path.relative(compiler.context, known.resource);

      // Webpack resolves a module to its real path, which a context reached
      // through a symbolic link — macOS's `/var`, for one — is not.
      if (relative.startsWith("..")) {
        realContext ??= fs.realpathSync(compiler.context);

        const realRelative = path.relative(realContext, known.resource);

        if (!realRelative.startsWith("..")) {
          relative = realRelative;
        }
      }

      relative = relative.replaceAll("\\", "/");
      modules.add(
        relative.startsWith(".") || path.isAbsolute(relative)
          ? relative
          : `./${relative}`,
      );
    }

    return [...modules];
  }

  /**
   * Whether a request may open webpack's lazy compilation stream.
   *
   * Its url names this server by `localhost` (or the `host` it listens on),
   * whatever name the page was opened at, so a page at `app.localhost` or
   * `127.0.0.2` reaches it cross-origin: a page on a loopback name is the
   * developer's own, and is let through along with the origins the hot
   * client is. A request without `Origin` is a same-origin stream or not a
   * stream at all, and `Sec-Fetch-Site` says which, where a browser sends it.
   * @param {{ [key: string]: string | undefined }} headers request headers
   * @returns {boolean} true when allowed
   */
  #isLazyCompilationRequestAllowed(headers) {
    const { origin } = headers;

    if (typeof origin !== "string") {
      const secFetchSite = headers["sec-fetch-site"];

      // Not `none`, as for the endpoints: a stream is never typed in.
      return typeof secFetchSite !== "string" || secFetchSite === "same-origin";
    }

    const parsed = this.#parseOrigin(origin);
    const hostname = parsed ? this.#parseHostnameFromHeader(parsed) : null;

    if (hostname !== null && Server.#isLoopbackHostname(hostname)) {
      return true;
    }

    return this.#isOriginAllowed(headers, "hot");
  }

  /**
   * @param {string} hostname a hostname, without brackets
   * @returns {boolean} true when it names this machine: `localhost`, a name under it, or a loopback address
   */
  static #isLoopbackHostname(hostname) {
    if (hostname === "localhost" || hostname.endsWith(".localhost")) {
      return true;
    }

    try {
      return ipaddr.parse(hostname).range() === "loopback";
    } catch {
      return false;
    }
  }

  /**
   * @param {string | undefined} value an `Origin` header, or a `Referer`
   * @returns {string | null} its serialized HTTP(S) origin, or null when it has none
   */
  #parseOrigin(value) {
    if (typeof value !== "string") {
      return null;
    }

    try {
      const url = new URL(value);

      // An opaque origin ("null") identifies no page.
      return /^https?:$/.test(url.protocol) ? url.origin : null;
    } catch {
      return null;
    }
  }

  /**
   * Judge an ordinary request by `allowedOrigins`, and say so in the CORS and
   * resource-policy headers of its response.
   *
   * A request that carries `Origin` is judged by it. One that does not — a
   * `<script>` or `<img>` without `crossorigin` — is judged by the origin of
   * its `Referer`, which a page can withhold but not forge: a cross-site load
   * from a page that is not allowed is refused, and one from a page that is
   * gets `Cross-Origin-Resource-Policy: cross-origin` so the browser lets the
   * page use it. Everything else gets `same-origin`, which also covers the
   * browsers that send no `Sec-Fetch-*` headers.
   * @param {{ [key: string]: string | undefined }} headers request headers
   * @param {Response} res response
   * @returns {boolean} true when the request may go on, false to refuse it
   */
  #checkCrossOriginRequest(headers, res) {
    const { allowedOrigins } = this.options;
    const response = /** @type {ServerResponse} */ (
      /** @type {unknown} */ (res)
    );

    if (allowedOrigins === "all") {
      if (!response.hasHeader("Access-Control-Allow-Origin")) {
        response.setHeader("Access-Control-Allow-Origin", "*");
      }

      this.#answerPreflight(headers, response);

      return true;
    }

    // Which page a response is allowed for depends on the request's origin,
    // or without one on its `Referer` and `Sec-Fetch-*` headers, so a cache
    // must not hand one page's answer to another.
    response.setHeader(
      "Vary",
      Server.#mergeVary(response.getHeader("Vary"), CROSS_ORIGIN_VARY),
    );

    if (typeof headers.origin === "string") {
      if (!this.#isListedOrSameOrigin(headers.origin, headers)) {
        return false;
      }

      response.setHeader("Access-Control-Allow-Origin", headers.origin);
      // Credentials only for an origin the developer listed by name: the
      // page's own needs none, and a `file:` or extension page is not one.
      const origin = this.#parseOrigin(headers.origin);
      const withCredentials =
        Array.isArray(allowedOrigins) &&
        origin !== null &&
        allowedOrigins.includes(origin);

      if (withCredentials) {
        response.setHeader("Access-Control-Allow-Credentials", "true");
      }

      Server.#keepCrossOriginHeaders(response, withCredentials);
      response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      this.#answerPreflight(headers, response);

      return true;
    }

    const refererOrigin = this.#parseOrigin(headers.referer);
    const isRefererAllowed =
      refererOrigin !== null &&
      this.#isListedOrSameOrigin(refererOrigin, headers);

    if (
      headers["sec-fetch-mode"] === "no-cors" &&
      headers["sec-fetch-site"] === "cross-site" &&
      !isRefererAllowed
    ) {
      return false;
    }

    response.setHeader(
      "Cross-Origin-Resource-Policy",
      isRefererAllowed && headers["sec-fetch-site"] !== "same-origin"
        ? "cross-origin"
        : "same-origin",
    );

    Server.#keepCrossOriginHeaders(response, true);

    return true;
  }

  /**
   * Add names to a `Vary` header, once each.
   * @param {number | string | string[] | undefined} value the header as it is
   * @param {string[]} names names to add
   * @returns {string} the header with them
   */
  static #mergeVary(value, names) {
    const current =
      value === undefined
        ? []
        : String(Array.isArray(value) ? value.join(",") : value)
            .split(",")
            .map((name) => name.trim())
            .filter(Boolean);

    if (current.includes("*")) {
      return "*";
    }

    const seen = new Set(current.map((name) => name.toLowerCase()));

    for (const name of names) {
      if (!seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        current.push(name);
      }
    }

    return current.join(", ");
  }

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
  static #keepCrossOriginHeaders(response, withCredentials) {
    if (crossOriginResponses.has(response)) {
      return;
    }

    crossOriginResponses.add(response);

    // `Access-Control-Allow-Origin` is this server's until a handler sets
    // its own; a target that names the origin itself decides its credentials.
    let ownAllowOrigin = response.hasHeader("Access-Control-Allow-Origin");
    const { setHeader: originalSetHeader, writeHead: originalWriteHead } =
      response;

    /**
     * @this {ServerResponse}
     * @param {string} name header name
     * @param {number | string | readonly string[]} value header value
     * @returns {ServerResponse} the response
     */
    response.setHeader = function setHeader(name, value) {
      if (name.toLowerCase() === "access-control-allow-origin") {
        ownAllowOrigin = false;
      }

      return originalSetHeader.call(this, name, value);
    };

    /**
     * @this {ServerResponse}
     * @param {number} statusCode status code
     * @param {...EXPECTED_ANY} rest status message and headers
     * @returns {ServerResponse} the response
     */
    response.writeHead = function writeHead(statusCode, ...rest) {
      const last = rest.at(-1);

      // Headers handed to `writeHead` are applied here, the way Node would
      // apply them over those set before, so that they are seen like any
      // other before the checks below.
      if (last && typeof last === "object" && !Array.isArray(last)) {
        rest.pop();

        for (const [name, value] of Object.entries(last)) {
          if (value !== undefined) {
            this.setHeader(name, value);
          }
        }
      } else if (Array.isArray(last)) {
        // Raw `[name, value, ...]`, or with HTTP/2 also `[[name, value], ...]`:
        // each name replaces what was set before, and may repeat.
        /** @type {[string, EXPECTED_ANY][]} */
        const pairs = [];

        if (last.length > 0 && Array.isArray(last[0])) {
          for (const pair of last) {
            pairs.push([pair[0], pair[1]]);
          }
        } else if (last.length % 2 === 0) {
          for (let index = 0; index < last.length; index += 2) {
            pairs.push([last[index], last[index + 1]]);
          }
        }

        // Anything else is left to Node, which refuses it.
        if (pairs.length > 0) {
          rest.pop();

          for (const [name] of pairs) {
            this.removeHeader(name);
          }

          for (const [name, value] of pairs) {
            if (name) {
              if (name.toLowerCase() === "access-control-allow-origin") {
                ownAllowOrigin = false;
              }

              this.appendHeader(name, value);
            }
          }
        }
      }

      this.setHeader(
        "Vary",
        Server.#mergeVary(this.getHeader("Vary"), CROSS_ORIGIN_VARY),
      );

      if (!withCredentials && ownAllowOrigin) {
        this.removeHeader("Access-Control-Allow-Credentials");
      }

      return originalWriteHead.call(this, statusCode, ...rest);
    };
  }

  /**
   * For an allowed origin's preflight, allow what it asks for: the method, the
   * headers, and — Chrome's Private Network Access — reaching a server on the
   * developer's machine from a public page. The request itself is answered
   * further down the chain, as any `OPTIONS` is.
   * @param {{ [key: string]: string | undefined }} headers request headers
   * @param {ServerResponse} response response
   */
  #answerPreflight(headers, response) {
    const method = headers["access-control-request-method"];

    if (typeof method !== "string") {
      return;
    }

    response.setHeader("Access-Control-Allow-Methods", method);

    const requestHeaders = headers["access-control-request-headers"];

    if (typeof requestHeaders === "string") {
      response.setHeader("Access-Control-Allow-Headers", requestHeaders);
    }

    if (headers["access-control-request-private-network"] === "true") {
      response.setHeader("Access-Control-Allow-Private-Network", "true");
    }

    const vary = response.getHeader("Vary");
    const preflightVary =
      "Access-Control-Request-Method, Access-Control-Request-Headers";

    response.setHeader(
      "Vary",
      vary ? `${vary}, ${preflightVary}` : preflightVary,
    );
  }

  /**
   * Did a hot client carry the token the injected client was handed?
   * @param {IncomingMessage | undefined} request the request it joined with
   * @returns {boolean} true when it carried the right one
   */
  #isHotTokenValid(request) {
    const middleware = this.getHotMiddleware();
    const expected = middleware && middleware.token;

    if (typeof expected !== "string" || !request || !request.url) {
      return false;
    }

    const queryIndex = request.url.indexOf("?");
    const given =
      queryIndex === -1
        ? null
        : new URLSearchParams(request.url.slice(queryIndex + 1)).get("token");

    if (typeof given !== "string") {
      return false;
    }

    const a = Buffer.from(given);
    const b = Buffer.from(expected);

    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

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
  sendMessage(clients, type, data, params) {
    warnSendMessageDeprecated();

    const middleware = this.getHotMiddleware();

    if (!middleware) {
      return;
    }

    for (const client of clients) {
      if (type === "static-changed" || type === "content-changed") {
        middleware.publish(
          {
            action: "reload",
            ...(typeof data === "string" && { file: data }),
          },
          client,
        );
      } else if (type === "error") {
        middleware.publish({ action: "error", message: data }, client);
      }
    }

    this.publishLegacy(clients, type, data, params);
  }

  /**
   * @param {string | string[]} watchPath watch path
   * @param {WatchOptions=} watchOptions watch options
   * @returns {Promise<void>}
   */
  async watchFiles(watchPath, watchOptions = {}) {
    const { default: Watchpack } = await import("watchpack");
    const { globSync, isDynamicPattern } = await import("tinyglobby");

    const isWin = path.sep === "\\";
    const toPosix = (/** @type {string} */ filePath) =>
      isWin ? filePath.split(path.sep).join("/") : filePath;

    const cwd = watchOptions.cwd ? toPosix(watchOptions.cwd) : undefined;
    const toAbsolute = (/** @type {string} */ filePath) =>
      path.resolve(watchOptions.cwd || process.cwd(), filePath);

    // Globs are watched through their static parent directory, so files that
    // only appear later are seen too; events are then filtered by the globs.
    /** @type {string[]} */
    const roots = [];
    /** @type {string[]} */
    const patterns = [];
    /** @type {string[]} */
    const literals = [];

    for (const item of Array.isArray(watchPath) ? watchPath : [watchPath]) {
      const posix = toPosix(item);

      if (!isDynamicPattern(posix)) {
        roots.push(item);
        literals.push(toAbsolute(item));
        continue;
      }

      patterns.push(posix);

      if (!posix.startsWith("!")) {
        const segments = posix.split("/");
        const base = segments
          .slice(
            0,
            segments.findIndex((segment) => isDynamicPattern(segment)),
          )
          .join("/");

        roots.push(toAbsolute(base || (posix.startsWith("/") ? "/" : ".")));
      }
    }

    /** @type {string[]} */
    const ignoredPatterns = [];
    /** @type {import("chokidar").Matcher[]} */
    const ignoredRest = [];

    for (const item of /** @type {import("chokidar").Matcher[]} */ (
      [watchOptions.ignored ?? []].flat()
    )) {
      if (typeof item === "string" && isDynamicPattern(toPosix(item))) {
        ignoredPatterns.push(toPosix(item));
      } else {
        ignoredRest.push(item);
      }
    }

    /**
     * @param {string[]} globs globs
     * @returns {Set<string>} matched absolute paths
     */
    const expand = (globs) =>
      new Set(
        globs.length > 0
          ? globSync(globs, { cwd, absolute: true, onlyFiles: false }).map(
              (filePath) => path.resolve(filePath),
            )
          : [],
      );

    let matchedPaths = expand(patterns);
    let ignoredPaths = expand(ignoredPatterns);

    // Work on a copy, the passed options must stay as they are.
    const options =
      ignoredPatterns.length > 0
        ? {
            ...watchOptions,
            ignored: [
              ...ignoredRest,
              (/** @type {string} */ filePath) =>
                ignoredPaths.has(toAbsolute(filePath)),
            ],
          }
        : watchOptions;

    const isWatched = (/** @type {string} */ item) => {
      const filePath = toAbsolute(item);

      return (
        !ignoredPaths.has(filePath) &&
        (matchedPaths.has(filePath) ||
          literals.some(
            (literal) =>
              filePath === literal || filePath.startsWith(literal + path.sep),
          ))
      );
    };

    // chokidar takes files and directories alike, watchpack wants them apart
    /** @type {string[]} */
    const files = [];
    /** @type {string[]} */
    const directories = [];
    /** @type {string[]} */
    const missing = [];

    for (const root of new Set(roots)) {
      const absolute = toAbsolute(root);
      const stats = fs.statSync(absolute, { throwIfNoEntry: false });

      if (!stats) {
        missing.push(absolute);
      } else if (stats.isDirectory()) {
        directories.push(absolute);
      } else {
        files.push(absolute);
      }
    }

    // chokidar polls every 100ms unless told otherwise
    const { usePolling, interval = 100, ignored, ...rest } = options;
    const watcher = new Watchpack(
      /** @type {import("watchpack").WatchOptions} */ ({
        ...rest,
        poll: usePolling ? interval : false,
        // chokidar passes the stats as well to a function that takes them
        ...(ignored !== undefined && {
          ignored: [ignored]
            .flat()
            .map((item) =>
              typeof item === "function" && item.length > 1
                ? (/** @type {string} */ filePath) =>
                    item(
                      filePath,
                      fs.statSync(filePath, { throwIfNoEntry: false }),
                    )
                : item,
            ),
        }),
      }),
    );

    const hasGlobs = patterns.length > 0 || ignoredPatterns.length > 0;
    const refresh = () => {
      matchedPaths = expand(patterns);
      ignoredPaths = expand(ignoredPatterns);
    };

    if (hasGlobs) {
      let refreshScheduled = false;

      // New files are matched against the globs again, in one batch, so a
      // burst of new files costs a single rescan.
      watcher.on("change", (_item, _mtime, _type, kind) => {
        if (kind !== "add" || refreshScheduled) {
          return;
        }

        refreshScheduled = true;
        setImmediate(() => {
          refreshScheduled = false;
          refresh();
        });
      });
    }

    // disabling refreshing on changing the content
    if (this.options.liveReload) {
      watcher.on("change", (item, _mtime, _type, kind) => {
        // chokidar reported a new file as `add`, only content changes reload
        if (kind !== "change") {
          return;
        }

        // A file no glob matched before may have been created since.
        if (hasGlobs && !matchedPaths.has(toAbsolute(item))) {
          refresh();
        }

        if (!isWatched(item)) {
          return;
        }

        // A change no compilation knows about, which is what the middleware's
        // `reload` action is for — it loads the page again whatever the build
        // settings say, since there is no update to apply.
        const hot = this.getHotMiddleware();

        if (hot) {
          hot.publish({ action: "reload", file: item });
          this.publishLegacy(undefined, "static-changed", item);
        }
      });
    }

    watcher.watch({ files, directories, missing });

    this.staticWatchers.push(watcher);
  }

  /**
   * @param {import("webpack-dev-middleware").Callback=} callback callback
   */
  invalidate(callback = () => {}) {
    // In plugin mode the host owns `compiler.watch()`, so the middleware has no
    // `watching` of its own — invalidate the host's watching(s) directly to
    // trigger a rebuild (each child's own `watching` for a `MultiCompiler`).
    if (this.isPlugin) {
      const compilers =
        /** @type {MultiCompiler} */ (this.compiler).compilers ||
        /** @type {Compiler[]} */ ([this.compiler]);

      /** @type {NonNullable<Compiler["watching"]>[]} */
      const watchings = [];

      for (const compiler of compilers) {
        if (compiler.watching) {
          watchings.push(compiler.watching);
        }
      }

      if (watchings.length === 0) {
        callback();
        return;
      }

      let pending = watchings.length;

      const onInvalidated = () => {
        pending -= 1;

        if (pending === 0) {
          callback();
        }
      };

      for (const watching of watchings) {
        watching.invalidate(onInvalidated);
      }

      return;
    }

    if (this.middleware) {
      this.middleware.invalidate(callback);
    }
  }

  /**
   * @returns {Promise<void>}
   */
  async start() {
    try {
      await this.setup();
      await this.listen();
    } catch (error) {
      try {
        await this.stop();
      } catch {
        // Report the startup failure, not a follow-up cleanup failure.
      }

      throw error;
    }
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async setup() {
    await this.normalizeOptions();

    if (this.options.ipc) {
      const { default: net } = await import("node:net");

      await /** @type {Promise<void>} */ (
        new Promise((resolve, reject) => {
          const socket = new net.Socket();

          socket.on(
            "error",
            /**
             * @param {Error & { code?: string }} error error
             */
            (error) => {
              if (error.code === "ECONNREFUSED") {
                // No other server listening on this socket, so it can be safely removed
                fs.unlinkSync(/** @type {string} */ (this.options.ipc));

                resolve();

                return;
              } else if (error.code === "ENOENT") {
                resolve();

                return;
              }

              reject(error);
            },
          );

          socket.connect(
            { path: /** @type {string} */ (this.options.ipc) },
            () => {
              socket.destroy();
              reject(new Error(`IPC "${this.options.ipc}" is already used`));
            },
          );
        })
      );
    } else {
      this.options.host = await Server.getHostname(
        /** @type {Host} */ (this.options.host),
      );
      this.options.port = await Server.getFreePort(
        /** @type {Port} */ (this.options.port),
        this.options.host,
      );
    }

    await this.initialize();
  }

  /**
   * @private
   * @returns {Promise<void>}
   */
  async listen() {
    // TODO in the next major release default `host` to "localhost": with no
    // `host`, Node listens on every interface, so the server, the sources it
    // serves and the internal endpoints are reachable from the whole network
    // by default. Reaching it from another machine should take saying so,
    // with `host: "0.0.0.0"`, "local-ip" or an address.
    const listenOptions = this.options.ipc
      ? { path: this.options.ipc }
      : { host: this.options.host, port: this.options.port };

    await /** @type {Promise<void>} */ (
      new Promise((resolve, reject) => {
        const server = /** @type {S} */ (this.server);

        server.once("error", reject);
        server.listen(listenOptions, () => {
          server.removeListener("error", reject);
          // Keep an `error` listener so a late failure is reported instead of
          // crashing the process with an unhandled `error` event.
          server.on(
            "error",
            /**
             * @param {Error} error error
             */
            (error) => {
              this.logger.error(error);
            },
          );
          resolve();
        });
      })
    );

    if (this.options.ipc) {
      // chmod 666 (rw rw rw)
      const READ_WRITE = 438;

      await fs.promises.chmod(
        /** @type {string} */ (this.options.ipc),
        READ_WRITE,
      );
    }

    if (this.options.webSocketServer) {
      // The middleware answers the handshake, and this server decides whether
      // there is to be one: `handleUpgrade` reports whether the request was
      // the hot endpoint's, so a refusal happens before a socket exists rather
      // than after one is open. Handing the whole server over with `attach`
      // would skip this.
      /** @type {S} */
      (this.server).on("upgrade", (req, socket, head) => {
        Server.#guardUpgradeSocket(socket);

        const middleware = this.getHotMiddleware();

        if (!middleware || !middleware.handleUpgrade) {
          return;
        }

        // Answered rather than refused here, even for a client that will be
        // turned away: the handshake has to complete for the reason to reach
        // the page, which is where someone debugging a dev server reads it.
        // `guardHotEndpoint` closes it immediately afterwards, having said so.
        //
        // The server is not handed over with `attach` even so, because owning
        // this listener is what keeps an upgrade that was never ours — a
        // proxied one — with whoever it belongs to.
        const answered = middleware.handleUpgrade(req, socket, head);

        // Not the hot endpoint's, and no other listener to answer it: said,
        // rather than left open until this server stops.
        if (
          !answered &&
          /** @type {S} */ (this.server).listenerCount("upgrade") === 1
        ) {
          Server.#refuseUpgrade(socket, 404, "Not Found");
        }
      });
    }

    if (this.options.bonjour) {
      await this.runBonjour();
    }

    await this.logStatus();

    if (typeof this.options.onListening === "function") {
      this.options.onListening(this);
    }
  }

  /**
   * @param {((err?: Error) => void)=} callback callback
   */
  startCallback(callback = () => {}) {
    this.start()
      .then(() => callback(), callback)
      .catch(callback);
  }

  /**
   * @returns {Promise<void>}
   */
  async stop() {
    if (this.bonjour) {
      await /** @type {Promise<void>} */ (
        new Promise((resolve) => {
          this.stopBonjour(() => {
            resolve();
          });
        })
      );
    }

    this.webSocketProxies = [];

    await Promise.all(this.staticWatchers.map((watcher) => watcher.close()));

    this.staticWatchers = [];

    // The middleware closes the socket it owns, as part of closing itself
    // below. An implementation of this server's own is still this server's to
    // close, and its clients still have to be cut off rather than left to
    // hold the process open.
    if (
      this.webSocketServer &&
      this.webSocketServer !== this.#webSocketServerFacade
    ) {
      await /** @type {Promise<void>} */ (
        new Promise((resolve) => {
          const webSocketServer =
            /** @type {WebSocketServerImplementation} */
            (this.webSocketServer);

          webSocketServer.implementation.close(() => {
            this.webSocketServer = null;

            resolve();
          });

          for (const client of webSocketServer.clients) {
            client.terminate();
          }

          webSocketServer.clients = [];
        })
      );
    }

    if (this.server) {
      await /** @type {Promise<void>} */ (
        new Promise((resolve) => {
          /** @type {S} */
          (this.server).close(() => {
            this.server = undefined;
            resolve();
          });

          for (const socket of this.sockets) {
            socket.destroy();
          }

          this.sockets = [];

          // Force-close any remaining connections that aren't in `this.sockets`
          // (HTTP keep-alive idle connections from upstream clients,
          // long-poll requests, sockets that were upgraded out of `connection`
          // tracking, etc). Without this, `server.close()`'s callback can hang
          // indefinitely waiting for connections that never close on their own
          // — a problem that surfaces in test suites that rapidly start/stop
          // servers on the same port (next start hits EADDRINUSE).
          // `closeAllConnections` is available since Node.js 18.2.
          /** @type {S & { closeAllConnections?: () => void }} */
          (this.server).closeAllConnections?.();
        })
      );

      if (this.middleware) {
        // In plugin mode the middleware has no `watching` of its own to close
        // (the host's `compiler.close()` handles it).
        if (!this.isPlugin) {
          await /** @type {Promise<void>} */ (
            new Promise((resolve, reject) => {
              /** @type {import("webpack-dev-middleware").API<Request, Response>} */
              (this.middleware).close((error) => {
                if (error) {
                  reject(error);
                  return;
                }

                resolve();
              });
            })
          );
        }

        this.middleware = undefined;
      }

      if (this.hotMiddleware) {
        const { hotMiddleware } = this;

        await /** @type {Promise<void>} */ (
          new Promise((resolve) => {
            hotMiddleware.close(() => {
              resolve();
            });
          })
        );

        this.hotMiddleware = undefined;
      }
    }

    if (this.#webSocketServerFacade) {
      this.#webSocketServerFacade.clients = [];
      this.#webSocketServerFacade = undefined;
      this.webSocketServer = null;
    }

    // We add listeners to signals when creating a new Server instance
    // So ensure they are removed to prevent EventEmitter memory leak warnings
    for (const item of this.listeners) {
      process.removeListener(item.name, item.listener);
    }
  }

  /**
   * @param {((err?: Error) => void)=} callback callback
   */
  stopCallback(callback = () => {}) {
    this.stop()
      .then(() => callback(), callback)
      .catch(callback);
  }

  /**
   * @param {Compiler | MultiCompiler} compiler compiler
   * @returns {void}
   */
  apply(compiler) {
    // As a plugin the server is constructed without a compiler, so validation
    // waits for the one that will own it — otherwise that compiler's `validate`
    // option would have no say over the options it is about.
    Server.validateOptions(compiler, this.options);

    this.compiler = compiler;
    this.isPlugin = true;
    this.logger = this.compiler.getInfrastructureLogger(pluginName);

    /** @type {Promise<void> | undefined} */
    let setupPromise;
    /** @type {Promise<void> | undefined} */
    let listenPromise;
    /** @type {Promise<void> | undefined} */
    let pendingListenPromise;
    let inWatchMode = false;
    let listening = false;
    let stopped = false;

    // `setup()` boots webpack-dev-middleware, which replaces the compiler's
    // `outputFileSystem` with an in-memory one. That swap has to happen before
    // the first compilation writes its assets, otherwise the first build lands
    // on the real disk — so it runs on `watchRun`, at the start of a watch run,
    // before anything is emitted. Guarded so the async `setup()` runs at most
    // once across rebuilds.
    /**
     * @returns {Promise<void>} promise
     */
    const ensureSetup = () => {
      if (!setupPromise) {
        setupPromise = this.setup();
      }
      return setupPromise;
    };

    // `watchRun` and `done` are tapped on the compiler directly — no iteration
    // over `MultiCompiler.compilers`:
    // - `watchRun` is a `MultiHook` on a `MultiCompiler`, so the tap is forwarded
    //   to every child and awaited. It stays `tapPromise` so a failing `setup()`
    //   rejects the user's `watch()` callback. It only fires in watch mode, which
    //   is how we know a one-shot `compiler.run()` build is not in play.
    // - `done` on a `MultiCompiler` is the aggregate `SyncHook` that fires once
    //   after every child finishes, so the server starts exactly once. Being a
    //   `SyncHook`, it can only be `tap`ped, so `listen()` is awaited from the
    //   `done` hook of each `Compiler` below.
    const { hooks } = /** @type {Compiler} */ (compiler);

    hooks.watchRun.tapPromise(pluginName, () => {
      inWatchMode = true;
      return ensureSetup();
    });

    hooks.done.tap(pluginName, () => {
      // `done` also fires for a one-shot `compiler.run()` build, where no
      // `watchRun` ran; staying passive lets that build finish and exit.
      if (listening || !inWatchMode || stopped) return;
      listening = true;
      listenPromise = ensureSetup().then(() => {
        if (!stopped) return this.listen();
      });
      pendingListenPromise = listenPromise;
    });

    // A `Compiler`'s own `done` is an `AsyncSeriesHook`, so a `listen()` failure
    // (e.g. `EADDRINUSE`) rejects the user's `watch()` callback, as `start()`
    // does. On a `MultiCompiler` the aggregate `done` above fires from inside
    // the last child's `done` (its tap is added when the `MultiCompiler` is
    // created, before any plugin), so that child awaits the listen started there.
    // TODO in the next major release, require a webpack whose `MultiCompiler`
    // `done` is an `AsyncSeriesHook`, return the listen from a `tapPromise` on
    // `hooks.done` above and remove `pendingListenPromise` and `doneCompilers`.
    const doneCompilers = /** @type {MultiCompiler} */ (compiler).compilers || [
      compiler,
    ];

    /**
     * @param {Stats} stats stats
     * @param {(err?: Error) => void} callback callback
     */
    const awaitPendingListen = (stats, callback) => {
      if (!pendingListenPromise) {
        callback();
        return;
      }

      const promise = pendingListenPromise;

      pendingListenPromise = undefined;
      promise.then(() => callback(), callback);
    };

    for (const doneCompiler of doneCompilers) {
      /** @type {Compiler} */ (doneCompiler).hooks.done.tapAsync(
        pluginName,
        awaitPendingListen,
      );
    }

    /**
     * @returns {Promise<void>} promise
     */
    const onShutdown = async () => {
      if (stopped) return;
      stopped = true;
      // Startup errors are reported by watchRun or the done handler above.
      // Wait for pending startup before releasing the resources it creates.
      await Promise.allSettled([setupPromise, listenPromise]);
      await this.stop();
    };

    // `shutdown` survives `compiler.close()`, unlike the aggregate `watchClose`
    // (only `watching.close()` fires it). On a `MultiCompiler` it is a
    // `MultiHook` firing once per child, so `onShutdown` is guarded. Tapping it
    // with `tapPromise` also lets `compiler.close()` await the server actually
    // stopping, so the port is released before the next start.
    // TODO in the next major, bump the webpack peer dependency to `^5.112.0`
    // (`MultiCompiler.hooks.shutdown` since 5.110.0, top-level `plugins` of a
    // multi-configuration since 5.112.0), remove this fallback and tap
    // `compiler.hooks.shutdown` alone.
    const shutdownCompilers = /** @type {Compiler} */ (compiler).hooks.shutdown
      ? [compiler]
      : /** @type {MultiCompiler} */ (compiler).compilers;

    for (const shutdownCompiler of shutdownCompilers) {
      /** @type {Compiler} */ (shutdownCompiler).hooks.shutdown.tapPromise(
        pluginName,
        onShutdown,
      );
    }
  }
}

export default Server;
