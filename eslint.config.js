// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import storybook from "eslint-plugin-storybook";
import reactCompiler from "eslint-plugin-react-compiler";
import compat from "eslint-plugin-compat";
import localPlugin from "./eslint-plugin-local/index.js";

import pluginQuery from "@tanstack/eslint-plugin-query";
import { tanstackConfig } from "@tanstack/eslint-config";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  ...pluginQuery.configs["flat/recommended"],
  ...tanstackConfig,
  ...storybook.configs["flat/recommended"],
  compat.configs["flat/recommended"],
  {
    settings: {
      // APIs with manual fallbacks or polyfills in the codebase
      polyfills: ["requestIdleCallback", "cancelIdleCallback"],
    },
  },
  {
    plugins: {
      "react-compiler": reactCompiler,
      local: localPlugin,
    },
    rules: {
      "react-compiler/react-compiler": "warn",
    },
  },
  {
    files: [
      "src/components/file-actions/**/*.{ts,tsx}",
      "src/components/file-detail/**/*.{ts,tsx}",
    ],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "**/thumbnail-gallery/**",
                "**/thumbnail-interaction-settings-store",
              ],
              message:
                "File details and shared file actions must not depend on thumbnail modules. Extract shared behavior into a neutral module.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/components/file-actions/**/*.{ts,tsx}",
      "src/components/thumbnail/**/*.{ts,tsx}",
      "src/lib/file-commands.ts",
    ],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "**/thumbnail-gallery/**",
                "**/thumbnail-interaction-settings-store",
                "**/file-detail/**",
              ],
              message:
                "Shared file actions must not depend on their gallery or file-detail consumers.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx"],
    plugins: {
      local: localPlugin,
    },
    rules: {
      "local/license-header": "error",
    },
  },
  globalIgnores([
    // Config files
    "eslint.config.js",
    "prettier.config.js",
    // Local ESLint plugin (plain JS, not in tsconfig)
    "eslint-plugin-local/**",
    // From .gitignore
    "node_modules/**",
    "dist/**",
    "dist-ssr/**",
    "docs/.vitepress/cache/**",
    "docs/.vitepress/dist/**",
    ".nitro/**",
    ".tanstack/**",
    ".wrangler/**",
    // From .prettierignore
    "pnpm-lock.yaml",
    "routeTree.gen.ts",
    "public/**",
    "LICENSE",
  ]),
);
