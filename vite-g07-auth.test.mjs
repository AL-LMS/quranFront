import { describe, expect, it, vi } from "vitest";
import { G07_AUTH_BACKEND, greenfield07HttpAuth } from "./vite-g07-auth.mjs";

const readFile = vi.fn((path) => path);
const base = { command: "serve", mode: "development", env: {
  VITE_ENABLE_G07_HTTP_AUTH: "true", AL_LMS_G07_TLS_CERT: "/tmp/g07-cert.pem", AL_LMS_G07_TLS_KEY: "/tmp/g07-key.pem",
} };

describe("GREENFIELD-07 loopback HTTP proxy gate", () => {
  it("routes only to the fixed loopback API and requires local TLS material", () => {
    const config = greenfield07HttpAuth({ ...base, readFile });
    expect(config.proxy.target).toBe(G07_AUTH_BACKEND);
    expect(config.proxy.changeOrigin).toBe(false);
    expect(config.tls.cert).toBe(base.env.AL_LMS_G07_TLS_CERT);
  });
  it("is absent outside explicitly enabled development serving", () => {
    expect(greenfield07HttpAuth({ ...base, command: "build", readFile })).toBeNull();
    expect(greenfield07HttpAuth({ ...base, env: { ...base.env, VITE_ENABLE_G07_HTTP_AUTH: "false" }, readFile })).toBeNull();
  });
  it("rejects competing preview modes and missing TLS paths", () => {
    expect(() => greenfield07HttpAuth({ ...base, env: { ...base.env, VITE_ENABLE_M3_AUTH_V2_PREVIEW: "true" }, readFile })).toThrow();
    expect(() => greenfield07HttpAuth({ ...base, env: { ...base.env, AL_LMS_G07_TLS_KEY: "" }, readFile })).toThrow();
  });
});
