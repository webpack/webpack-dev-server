import { defineConfig, globalIgnores } from "eslint/config";
import config from "eslint-config-webpack";
import configs from "eslint-config-webpack/configs.js";

export default defineConfig([
  globalIgnores([
    "client/**/*",
    "dist/**/*",
    "examples/**/*",
    "lib/options.check.js",
    // Written by changesets, release by release.
    "CHANGELOG.md",
  ]),
  {
    extends: [config],
    rules: {
      // Its fix drops a `.length > 0` guard as if the value were always an
      // array, and some are not: `static` is `false` once normalized when
      // turned off, and `for…of` over `false` throws.
      "unicorn/no-useless-length-check": "off",
      // `import.meta.dirname` arrived in Node.js 22.16; `engines` allows 22.15.
      "unicorn/prefer-import-meta-properties": "off",
      // TODO fix me
      "prefer-destructuring": "off",
      "jsdoc/require-property-description": "off",
    },
  },
  {
    files: ["test/**/*"],
    extends: [configs["universal-recommended"]],
    rules: {
      // Test callbacks (it/test/subtest arrow functions) don't need JSDoc.
      "jsdoc/require-jsdoc": "off",
      // Tests legitimately log diagnostics (retry attempts, etc.).
      "no-console": "off",
      // node:test callbacks receive `t` (TestContext) as a parameter.
      "id-length": "off",
      // As above: the value guarded is not always an array.
      "unicorn/no-useless-length-check": "off",
      // Origins and hosts over plain HTTP are what much of this tests.
      "unicorn/prefer-https": "off",
      // As above: `import.meta.dirname` arrived in Node.js 22.16.
      "unicorn/prefer-import-meta-properties": "off",
      // The tests assert with `expect`, which this rule does not count, and
      // `assert.rejects()` would be a second assertion style beside it.
      "node-test/require-assertion": "off",
      "node-test/prefer-assert-throws": "off",
      // Everything under `test/` reads as a test file to these, the helpers,
      // fixtures and the ports map among them.
      "node-test/no-import-test-files": "off",
      "node-test/no-export": "off",
      // How the suite is built rather than slips: tests skipped or registered
      // per platform and webpack version, e2e tests that wait on a timer,
      // set an environment variable or mock a module for the whole file.
      // TODO move these over to the rules one suite at a time.
      "node-test/no-skip-test": "off",
      "node-test/no-conditional-tests": "off",
      "node-test/no-nested-tests": "off",
      "node-test/no-sleep-in-test": "off",
      "node-test/no-process-env-mutation": "off",
      "node-test/prefer-context-mock": "off",
    },
  },
  {
    files: ["scripts/node-test-setup.mjs", "scripts/run-tests.mjs"],
    rules: {
      "n/no-unsupported-features/node-builtins": "off",
    },
  },
  {
    // Loaded with `--import` before every test file, so its hooks are meant
    // to be global rather than inside a suite.
    files: ["scripts/node-test-setup.mjs"],
    rules: {
      "node-test/require-top-level-describe": "off",
    },
  },
  {
    // TypeScript reads its configuration as JSON with comments.
    files: ["tsconfig*.json"],
    language: "json/jsonc",
  },
  {
    files: ["**/*.md"],
    rules: {
      // GitHub's alerts, `> [!NOTE]` and the like, read as label references.
      "markdown/no-missing-label-refs": [
        "error",
        {
          allowLabels: ["!NOTE", "!TIP", "!IMPORTANT", "!WARNING", "!CAUTION"],
        },
      ],
    },
  },
  {
    // `@changesets/get-github-info` is ESM-only and exposes itself through an
    // `exports` map with no `main`, which the import resolver cannot follow.
    files: [".changeset/changelog-generator.mjs"],
    rules: {
      "import/no-unresolved": "off",
    },
  },
  {
    // `webpack-dev-middleware/client/ws` and its neighbours are subpaths of
    // that package's `exports` map, which the import resolver cannot follow
    // either. TypeScript does resolve them, so `lint:types-client` still
    // covers the imports.
    files: [
      "client-src/clients/EventSourceClient.js",
      "client-src/clients/WebSocketClient.js",
      "client-src/index.js",
    ],
    rules: {
      "import/no-unresolved": "off",
    },
  },
]);
