import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { loadEnv, transformWithEsbuild } from "vite";
import { fileURLToPath } from "node:url";
import { legacyJsxEsbuildOptions } from "./vite-legacy-jsx-options.mjs";
import { m5TeacherPreviewProxyTarget } from "./vite-m5-teacher-preview.mjs";
import { LOCAL_UUID_PREFIX, m5UuidCatalogTarget, rewriteM5UuidCatalogPath } from "./vite-m5-uuid-catalog.mjs";
import { M6_LOCAL_PREFIX, M6_REVIEW_PREFIX, m6ManagementTarget, rewriteM6ManagementPath, rewriteM6ReviewPath } from "./vite-m6-management.mjs";
import {
  discoverLocalDemoAuthTarget,
  LOCAL_DEMO_AUTH_PREFIX,
  isLocalDemoAuthEnabled,
  localDemoInboxBlockerPlugin,
} from "./vite-local-demo-auth.mjs";
import { M3_AUTH_V2_PREFIX, m3SyntheticAuthPreview } from "./vite-m3-auth-preview.mjs";
import { PILOT_ACCESS_PREFIX, pilotAccessTarget, rewritePilotAccessPath } from "./vite-pilot01-access.mjs";
import { greenfield07HttpAuth } from "./vite-g07-auth.mjs";
import { greenfield08AdminHttp } from "./vite-g08-admin.mjs";
import { publicIndexingAllowed, publicSeoFilesPlugin, publicSitemapProxy } from "./vite-public-seo.mjs";

const sourceDirectory = fileURLToPath(new URL("./src/", import.meta.url));

const legacyJsxInJs = {
  name: "legacy-jsx-in-js",
  enforce: "pre",
  async transform(code, id) {
    if (id.includes("@persian-tools/persian-mobile-datepicker")) {
      const compatibleCode = code.replace(
        /from(["'])rmc-picker\/assets\/index\.css\1/,
        (_match, quote) => `from${quote}rmc-picker/assets/index.css?inline${quote}`
      );
      if (compatibleCode !== code) return { code: compatibleCode, map: null };
    }
    const sourceId = id.split("?")[0];
    if (!sourceId.startsWith(sourceDirectory) || !sourceId.endsWith(".js")) {
      return null;
    }
    // CRA used the automatic JSX runtime; match it for files without React imports.
    return transformWithEsbuild(code, id, { loader: "jsx", jsx: "automatic" });
  },
};

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), [
    "VITE_", "AL_LMS_LOCAL_DEMO_COMPOSE_PROJECT", "AL_LMS_M3_AUTH_V2_", "AL_LMS_G07_", "AL_LMS_G08_",
  ]);
  const m5DemoTarget = m5TeacherPreviewProxyTarget({ command, mode, env });
  const m5UuidTarget = m5UuidCatalogTarget({ command, mode, env });
  const m6Target = m6ManagementTarget({ command, mode, env });
  const localDemoAuthEnabled = isLocalDemoAuthEnabled(
    mode,
    env.VITE_ENABLE_LOCAL_DEMO_AUTH
  );
  const localDemoAuthTarget = localDemoAuthEnabled
    ? discoverLocalDemoAuthTarget(env.AL_LMS_LOCAL_DEMO_COMPOSE_PROJECT)
    : null;
  const m3AuthPreview = m3SyntheticAuthPreview({ command, mode, env });
  const g07HttpAuth = greenfield07HttpAuth({ command, mode, env });
  const g08AdminHttp = greenfield08AdminHttp({ command, mode, env });
  const publicSiteUrl = env.VITE_PUBLIC_SITE_URL || (g08AdminHttp
    ? `https://127.0.0.1:${g08AdminHttp.frontendPort}`
    : "");
  const publicIndexing = publicIndexingAllowed({
    command,
    mode,
    publicExperienceFlag: env.VITE_ENABLE_PUBLIC_EXPERIENCE,
    indexingFlag: env.VITE_ENABLE_PUBLIC_INDEXING,
    publicSiteUrl: env.VITE_PUBLIC_SITE_URL,
  });
  const pilotTarget = pilotAccessTarget({ command, mode, env });
  const pilot04AuthEnabled = command === "serve" && mode === "development" && env.VITE_ENABLE_PILOT04_AUTH === "true";

  const proxy = {
    ...(pilot04AuthEnabled ? {
      "/api/pilot04": { target: "http://127.0.0.1:8004", changeOrigin: false },
    } : {}),
    // This route must precede the broad /api proxy: never reach a real API.
    ...(m3AuthPreview ? { [M3_AUTH_V2_PREFIX]: m3AuthPreview.proxy } : {}),
    ...(g07HttpAuth ? { "/api/v2/auth": g07HttpAuth.proxy } : {}),
    ...(g08AdminHttp ? g08AdminHttp.proxy : {}),
    ...(pilotTarget ? { [PILOT_ACCESS_PREFIX]: {
      target: pilotTarget, changeOrigin: false, rewrite: rewritePilotAccessPath,
    } } : {}),
    ...(m6Target && env.VITE_ENABLE_M6_REVIEW_PREVIEW === "true" ? {
      [M6_REVIEW_PREFIX]: {
        target: m6Target,
        changeOrigin: false,
        rewrite: rewriteM6ReviewPath,
      },
    } : {}),
    ...(m6Target ? {
      [M6_LOCAL_PREFIX]: {
        target: m6Target,
        changeOrigin: false,
        rewrite: rewriteM6ManagementPath,
      },
    } : {}),
    ...(m5UuidTarget ? {
      [LOCAL_UUID_PREFIX]: {
        target: m5UuidTarget,
        changeOrigin: false,
        rewrite: rewriteM5UuidCatalogPath,
      },
    } : {}),
    ...(m5DemoTarget ? {
      "/__demo/m5-02": { target: m5DemoTarget, changeOrigin: false },
    } : {}),
    ...(localDemoAuthEnabled
      ? {
          [LOCAL_DEMO_AUTH_PREFIX]: {
            target: localDemoAuthTarget,
            changeOrigin: false,
          },
        }
      : {}),
    "/legacy": {
      target:
        process.env.VITE_LEGACY_API_TARGET ||
        env.VITE_LEGACY_API_TARGET ||
        "http://legacy-api:8000",
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/legacy/, ""),
      ws: true,
    },
    // Keep the advertised canonical sitemap reachable at the site root.
    "/sitemap.xml": publicSitemapProxy(
      process.env.VITE_V2_API_TARGET || env.VITE_V2_API_TARGET || "http://v2-api:8000",
    ),
    "/api": {
      target:
        process.env.VITE_V2_API_TARGET ||
        env.VITE_V2_API_TARGET ||
        "http://v2-api:8000",
      changeOrigin: true,
    },
  };

  return {
    // CRA allowed JSX in .js files throughout this application.
    plugins: [
      legacyJsxInJs,
      react(),
      publicSeoFilesPlugin({
        publicSiteUrl: env.VITE_PUBLIC_SITE_URL,
        enabled: publicIndexing,
      }),
      ...(localDemoAuthEnabled ? [localDemoInboxBlockerPlugin()] : []),
    ],
    define: {
      "import.meta.env.VITE_PUBLIC_SITE_URL": JSON.stringify(publicSiteUrl),
      "import.meta.env.VITE_ENABLE_PUBLIC_INDEXING": JSON.stringify(publicIndexing ? "true" : "false"),
    },
    optimizeDeps: { esbuildOptions: legacyJsxEsbuildOptions },
    server: {
      host: pilot04AuthEnabled || m3AuthPreview || g07HttpAuth || g08AdminHttp || localDemoAuthEnabled || m5DemoTarget || m5UuidTarget || m6Target
        || pilotTarget
        ? "127.0.0.1"
        : process.env.VITE_SERVER_HOST || "localhost",
      ...(g08AdminHttp ? { port: g08AdminHttp.frontendPort, strictPort: true, https: g08AdminHttp.tls } : {}),
      ...(m3AuthPreview || g07HttpAuth || localDemoAuthEnabled ? { port: 15173, strictPort: true } : {}),
      ...(m3AuthPreview || g07HttpAuth ? { https: (g07HttpAuth || m3AuthPreview).tls } : {}),
      proxy,
    },
    // Keep the deployment artifact directory compatible with the CRA hosting setup.
    build: { outDir: "build" },
    cacheDir: process.env.AL_LMS_VITE_CACHE_DIR || "node_modules/.vite",
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./src/testSetup.js",
    },
  };
});
