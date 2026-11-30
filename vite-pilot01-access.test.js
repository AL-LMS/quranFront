import { describe, expect, it } from "vitest";
import { pilotAccessTarget, rewritePilotAccessPath } from "./vite-pilot01-access.mjs";

describe("Pilot-01 access proxy", () => {
  const env = {
    VITE_ENABLE_PILOT_ACCESS_PREVIEW: "true",
    VITE_ALLOW_M5_UUID_LOCAL_API: "true",
  };
  it("exists only for explicitly enabled Vite development serve", () => {
    expect(pilotAccessTarget({ command: "serve", mode: "development", env })).toBe("http://127.0.0.1:8004");
    expect(pilotAccessTarget({ command: "build", mode: "development", env })).toBeNull();
    expect(pilotAccessTarget({ command: "serve", mode: "production", env })).toBeNull();
    expect(pilotAccessTarget({ command: "serve", mode: "development", env: {} })).toBeNull();
  });
  it("rewrites only the scoped local pilot path", () => {
    expect(rewritePilotAccessPath("/__demo/pilot-access/student/grants"))
      .toBe("/api/v2/local-access/student/grants");
    expect(() => rewritePilotAccessPath("/api/v2/local-access/student/grants")).toThrow();
  });
});
