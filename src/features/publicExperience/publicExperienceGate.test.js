import { describe, expect, it } from "vitest";
import { publicExperienceEnabled } from "./publicExperienceGate";

describe("public experience route gate", () => {
  it("requires explicit development opt-in", () => {
    expect(publicExperienceEnabled({ dev: true, flag: "true" })).toBe(true);
    expect(publicExperienceEnabled({ dev: false, flag: "true" })).toBe(false);
    expect(publicExperienceEnabled({ dev: true, flag: "false" })).toBe(false);
  });
});
