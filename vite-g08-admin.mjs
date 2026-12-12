import { readFileSync } from "node:fs";
import { isAbsolute } from "node:path";

export const G08_ADMIN_BACKEND = "http://127.0.0.1:18009";
export const G08_ADMIN_PREFIXES = Object.freeze([
  "/api/v2/auth", "/api/v2/admin", "/api/v2/teacher", "/api/v2/applications", "/api/v2/platform",
  "/api/v2/public",
  "/api/v2/enrollment", "/api/v2/student",
  "/api/v2/classes", "/api/v2/communication",
]);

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
  const backendPort = env.AL_LMS_G08_BACKEND_PORT || "18009";
  const frontendPort = env.AL_LMS_G08_FRONTEND_PORT || "15175";
  if (!new Set(["18009", "18010"]).has(backendPort)
      || !new Set(["15175", "15176"]).has(frontendPort)) {
    throw new Error("GREENFIELD-08 local preview ports are outside the approved loopback pairs");
  }
  const proxy = Object.fromEntries(G08_ADMIN_PREFIXES.map((prefix) => [prefix, {
    target: `http://127.0.0.1:${backendPort}`,
    changeOrigin: false,
    ws: false,
  }]));
  return { tls: { cert: readFile(cert), key: readFile(key) }, proxy, frontendPort: Number(frontendPort) };
}
