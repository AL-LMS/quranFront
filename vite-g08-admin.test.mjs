import { describe, expect, it, vi } from "vitest";
import { G08_ADMIN_BACKEND, G08_ADMIN_PREFIXES, greenfield08AdminHttp } from "./vite-g08-admin.mjs";

const readFile = vi.fn((path) => path);
const base = { command: "serve", mode: "development", env: {
  VITE_ENABLE_G08_ADMIN_HTTP: "true",
  AL_LMS_G08_TLS_CERT: "/tmp/g08-cert.pem",
  AL_LMS_G08_TLS_KEY: "/tmp/g08-key.pem",
} };

describe("GREENFIELD-08 development-only loopback proxy", () => {
  it("routes authentication and administration only to the fixed API target", () => {
    const config = greenfield08AdminHttp({ ...base, readFile });
    expect(config.tls.cert).toBe(base.env.AL_LMS_G08_TLS_CERT);
    expect(Object.keys(config.proxy)).toEqual(G08_ADMIN_PREFIXES);
    for (const prefix of G08_ADMIN_PREFIXES) {
      expect(config.proxy[prefix]).toMatchObject({ target: G08_ADMIN_BACKEND, changeOrigin: false, ws: false });
    }
  });
  it("is absent unless explicitly enabled for development server mode", () => {
    expect(greenfield08AdminHttp({ ...base, command: "build", readFile })).toBeNull();
    expect(greenfield08AdminHttp({ ...base, env: { ...base.env, VITE_ENABLE_G08_ADMIN_HTTP: "false" }, readFile })).toBeNull();
  });
  it("rejects G07 or other authentication transports and requires absolute TLS paths", () => {
    expect(() => greenfield08AdminHttp({ ...base, env: { ...base.env, VITE_ENABLE_G07_HTTP_AUTH: "true" }, readFile })).toThrow();
    expect(() => greenfield08AdminHttp({ ...base, env: { ...base.env, VITE_ENABLE_LOCAL_DEMO_AUTH: "true" }, readFile })).toThrow();
    expect(() => greenfield08AdminHttp({ ...base, env: { ...base.env, AL_LMS_G08_TLS_KEY: "relative.key" }, readFile })).toThrow();
  });

  it("never forwards the G08 route to the G07 backend", () => {
    const config = greenfield08AdminHttp({ ...base, readFile });
    expect(config.proxy["/api/v2/auth"].target).toBe("http://127.0.0.1:18009");
    expect(config.proxy["/api/v2/admin"].target).not.toBe("http://127.0.0.1:18007");
  });

  it("supports the separately approved loopback pair without changing the existing defaults", () => {
    const config = greenfield08AdminHttp({
      ...base,
      env: { ...base.env, AL_LMS_G08_BACKEND_PORT: "18010", AL_LMS_G08_FRONTEND_PORT: "15176" },
      readFile,
    });
    expect(config.proxy["/api/v2/auth"].target).toBe("http://127.0.0.1:18010");
    expect(config.frontendPort).toBe(15176);
  });

  it("rejects ports outside the two approved local preview pairs", () => {
    expect(() => greenfield08AdminHttp({
      ...base, env: { ...base.env, AL_LMS_G08_BACKEND_PORT: "18011" }, readFile,
    })).toThrow(/approved loopback pairs/);
    expect(() => greenfield08AdminHttp({
      ...base, env: { ...base.env, AL_LMS_G08_FRONTEND_PORT: "0.0.0.0:15176" }, readFile,
    })).toThrow(/approved loopback pairs/);
  });
});
