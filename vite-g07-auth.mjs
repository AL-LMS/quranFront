import { readFileSync } from "node:fs";
import { isAbsolute } from "node:path";

export const G07_AUTH_PREFIX = "/api/v2/auth";
export const G07_AUTH_BACKEND = "http://127.0.0.1:18007";

/** Local integration proxy only; the fixed upstream cannot be overridden. */
export function greenfield07HttpAuth({ command, mode, env, readFile = readFileSync }) {
  if (env.VITE_ENABLE_G07_HTTP_AUTH !== "true") return null;
  if (command !== "serve" || mode !== "development") return null;
  if (env.VITE_ENABLE_M3_AUTH_V2_PREVIEW === "true") {
    throw new Error("GREENFIELD-07 HTTP auth and the synthetic M3 route cannot share /api/v2/auth");
  }
  if (env.VITE_ENABLE_LOCAL_DEMO_AUTH === "true") {
    throw new Error("GREENFIELD-07 HTTP auth cannot share the legacy local-demo auth preview");
  }
  const cert = env.AL_LMS_G07_TLS_CERT;
  const key = env.AL_LMS_G07_TLS_KEY;
  if (!cert || !key || !isAbsolute(cert) || !isAbsolute(key)) {
    throw new Error("GREENFIELD-07 requires absolute local HTTPS certificate and key paths");
  }
  return {
    tls: { cert: readFile(cert), key: readFile(key) },
    proxy: {
      target: G07_AUTH_BACKEND,
      changeOrigin: false,
      ws: false,
    },
  };
}
