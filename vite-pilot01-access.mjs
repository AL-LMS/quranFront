/** Strict, development-only proxy to the loopback Pilot-01 access adapter. */
export const PILOT_ACCESS_PREFIX = "/__demo/pilot-access";

export function pilotAccessTarget({ command, mode, env }) {
  if (command !== "serve" || mode !== "development" ||
      env.VITE_ENABLE_PILOT_ACCESS_PREVIEW !== "true" ||
      env.VITE_ALLOW_M5_UUID_LOCAL_API !== "true") return null;
  return "http://127.0.0.1:8004";
}

export function rewritePilotAccessPath(path) {
  if (path !== PILOT_ACCESS_PREFIX && !path.startsWith(PILOT_ACCESS_PREFIX + "/")) {
    throw new Error("Invalid Pilot-01 access proxy path");
  }
  return path.replace(/^\/__demo\/pilot-access(?=\/|$)/, "/api/v2/local-access");
}
