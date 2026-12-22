// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { spawnSync } from "node:child_process";
import { copyFileSync, readFileSync } from "node:fs";
import { URL, fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { devtools } from "@tanstack/devtools-vite";
import tailwindcss from "@tailwindcss/vite";
import { Features } from "lightningcss";
import { VitePWA } from "vite-plugin-pwa";

import { tanstackRouter } from "@tanstack/router-plugin/vite";
import type { Plugin } from "vite";

const ReactCompilerConfig = {
  target: "19" as const, // React 19
};

/** Copies LICENSE and NOTICE to dist after build, serves them in dev */
function copyLicenseFiles(): Plugin {
  return {
    name: "copy-license-files",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === "/LICENSE.txt") {
          res.setHeader("Content-Type", "text/plain");
          res.end(readFileSync("LICENSE", "utf-8"));
          return;
        }
        if (req.url === "/NOTICE.txt") {
          res.setHeader("Content-Type", "text/plain");
          res.end(readFileSync("NOTICE", "utf-8"));
          return;
        }
        next();
      });
    },
    writeBundle(options) {
      const outDir = options.dir ?? "dist";
      copyFileSync("LICENSE", `${outDir}/LICENSE.txt`);
      copyFileSync("NOTICE", `${outDir}/NOTICE.txt`);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const isDev = mode === "development";
  const git = spawnSync("git", ["log", "-1", "--format=%H%n%cs"], {
    encoding: "utf8",
  });
  const [revision, commitDate = ""] = (
    git.status === 0 ? git.stdout.trim() : ""
  ).split(/\r?\n/);
  const commit = env.VITE_APP_COMMIT || env.CF_PAGES_COMMIT_SHA || revision;
  const date =
    env.VITE_APP_COMMIT_DATE || (revision.startsWith(commit) ? commitDate : "");
  const versionDate = date || new Date().toISOString().slice(0, 10);
  const version = `v${versionDate.replaceAll("-", ".")}${isDev ? "-dev" : ""}`;
  const buildLabel = commit ? `${version} [${commit.slice(0, 8)}]` : version;

  // Auto-suffix "(dev)" in development when using the default name.
  const resolvedAppName =
    env.VITE_APP_NAME && env.VITE_APP_NAME !== "hyAway"
      ? env.VITE_APP_NAME
      : isDev
        ? "hyAway (dev)"
        : "hyAway";
  // Make it available for Vite's %VITE_APP_NAME% HTML substitution
  process.env.VITE_APP_NAME = resolvedAppName;

  const resolvedIconVariant =
    env.VITE_APP_ICON_VARIANT || (isDev ? "dev" : undefined);
  const suffix = resolvedIconVariant ? `-${resolvedIconVariant}` : "";
  process.env.VITE_APP_ICON_SUFFIX = suffix;

  const allowedHosts: Array<string> = [];
  if (env.VITE_ALLOWED_HOST) {
    allowedHosts.push(env.VITE_ALLOWED_HOST);
  }

  return {
    define: {
      "import.meta.env.APP_BUILD": JSON.stringify(buildLabel),
      "import.meta.env.APP_VERSION": JSON.stringify(version),
    },
    plugins: [
      devtools({
        removeDevtoolsOnBuild: true,
      }),
      tanstackRouter({
        target: "react",
        autoCodeSplitting: true,
        quoteStyle: "double",
        semicolons: true,
      }),
      viteReact(),
      babel({
        presets: [reactCompilerPreset(ReactCompilerConfig)],
      }),
      tailwindcss(),
      copyLicenseFiles(),
      {
        name: "recovery-directory-index",
        configureServer(server) {
          // Vite serves public files by exact path before the SPA fallback.
          server.middlewares.use((req, _res, next) => {
            req.url = req.url?.replace(
              /^\/recovery\/?(?=\?|$)/,
              "/recovery/index.html",
            );
            next();
          });
        },
      },
      VitePWA({
        manifestFilename: "manifest.json",
        includeAssets: [`apple-touch-icon${suffix}.png`, "header-poster.jpg"],
        manifest: {
          id: "/?source=pwa",
          name: resolvedAppName,
          short_name: resolvedAppName,
          description:
            "Browse and review your hydrus network files while you're away.",
          theme_color: "#1c1c1c",
          background_color: "#1c1c1c",
          icons: [
            {
              src: `favicon${suffix}.svg`,
              sizes: "any",
              type: "image/svg+xml",
            },
            {
              src: `logo192${suffix}.png`,
              sizes: "192x192",
              type: "image/png",
            },
            {
              src: `logo512${suffix}.png`,
              sizes: "512x512",
              type: "image/png",
            },
            {
              src: `logo192-maskable${suffix}.png`,
              sizes: "192x192",
              type: "image/png",
              purpose: "maskable",
            },
            {
              src: `logo512-maskable${suffix}.png`,
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
          shortcuts: [
            {
              name: "Pages",
              short_name: "Pages",
              url: "/pages",
              icons: [{ src: `/shortcut-pages${suffix}.png`, sizes: "96x96" }],
            },
            {
              name: "Random inbox",
              short_name: "Random",
              url: "/random-inbox",
              icons: [{ src: `/shortcut-random${suffix}.png`, sizes: "96x96" }],
            },
            {
              name: "Review queue",
              short_name: "Review",
              url: "/review",
              icons: [{ src: `/shortcut-review${suffix}.png`, sizes: "96x96" }],
            },
          ],
        },
        // Serve the manifest in development without registering a worker.
        devOptions: { enabled: true },
        injectRegister: command === "serve" ? null : "auto",
        workbox: {
          globPatterns: [
            "**/*.{js,css,html,woff,woff2}",
            "LICENSE.txt",
            "NOTICE.txt",
          ],
          // Keep Cloudflare Pages' asset 404 and server-owned routes out of the app shell.
          globIgnores: ["assets/404.html", "external/**", "recovery/**"],
          navigateFallbackDenylist: [
            /^\/assets\//,
            /^\/(?:external|recovery)(?:[/?]|$)/,
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    build: {
      assetsInlineLimit: (filePath) => {
        // Never inline fonts as base64 to avoid CSP issues
        if (filePath.endsWith(".woff2") || filePath.endsWith(".woff")) {
          return false;
        }
        // Use default behavior for other assets
        return undefined;
      },
      css: {
        lightningcss: {
          exclude: Features.LightDark | Features.DirSelector,
        },
      },
    },
    server: {
      allowedHosts,
    },
  };
});
