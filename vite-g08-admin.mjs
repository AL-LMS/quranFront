import { readFileSync } from "node:fs";
import { isAbsolute } from "node:path";

export const G08_ADMIN_BACKEND = "http://127.0.0.1:18009";
export const G08_ADMIN_PREFIXES = Object.freeze(["/api/v2/auth", "/api/v2/admin"]);

/** Fixed loopback proxy for the opt-in GREENFIELD-08 disposable preview. */
export function greenfield08AdminHttp({ command, mode, env, readFile = readFileSync }) {
  if (env.VITE_ENABLE_G08_ADMIN_HTTP !== "true") return null;
  if (command !== "serve" || mode !== "development") return null;
  if (env.VITE_ENABLE_G07_HTTP_AUTH === "true") {
    throw new Error("GREENFIELD-08 cannot share authentication routes with the GREENFIELD-07 proxy");
  }
  if (env.VITE_ENABLE_M3_AUTH_V2_PREVIEW === "true" || env.VITE_ENABLE_LOCAL_DEMO_AUTH === "true") {
    throw new Error("GREENFIELD-08 cannot share authentication routes with another preview transport");
  }
  const cert = env.AL_LMS_G08_TLS_CERT;
  const key = env.AL_LMS_G08_TLS_KEY;
  if (!cert || !key || !isAbsolute(cert) || !isAbsolute(key)) {
    throw new Error("GREENFIELD-08 requires absolute local HTTPS certificate and key paths");
  }
  const proxy = Object.fromEntries(G08_ADMIN_PREFIXES.map((prefix) => [prefix, {
    target: G08_ADMIN_BACKEND,
    changeOrigin: false,
    ws: false,
  }]));
  return { tls: { cert: readFile(cert), key: readFile(key) }, proxy };
}
