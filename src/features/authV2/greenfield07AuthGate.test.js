import { describe, expect, it } from "vitest";
import { greenfield07HttpAuthEnabled } from "./greenfield07AuthGate";

describe("GREENFIELD-07 HTTP integration route gate", () => {
  it("requires development mode and an explicit flag", () => {
    expect(greenfield07HttpAuthEnabled({ dev: true, flag: "true" })).toBe(true);
    expect(greenfield07HttpAuthEnabled({ dev: false, flag: "true" })).toBe(false);
    expect(greenfield07HttpAuthEnabled({ dev: true, flag: "false" })).toBe(false);
  });
});
