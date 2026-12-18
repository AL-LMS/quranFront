import { describe, expect, it } from "vitest";
import { publicIndexingAllowed, publicRobotsText } from "./vite-public-seo.mjs";

describe("public robots file", () => {
  it("keeps indexing disabled unless the separate production permission is passed", () => {
    expect(publicRobotsText({ publicSiteUrl: "https://example.test", enabled: false }))
      .toBe("User-agent: *\nDisallow: /\n");
  });

  it("allows approved public routes while excluding account and local paths", () => {
    const text = publicRobotsText({ publicSiteUrl: "https://lms.example.com", enabled: true });
    expect(text).toContain("Allow: /");
    expect(text).toContain("Disallow: /account");
    expect(text).toContain("Disallow: /__integration/");
    expect(text).toContain("Sitemap: https://lms.example.com/api/v2/public/sitemap.xml");
    expect(text).not.toContain("example.com/api/v2/public/sitemap.xml\nSitemap:");
  });

  it("does not invent a sitemap origin when the configured URL is invalid", () => {
    expect(publicRobotsText({ publicSiteUrl: "http://localhost:15175", enabled: true }))
      .not.toContain("Sitemap:");
    expect(publicRobotsText({ publicSiteUrl: "https://10.0.0.3", enabled: true }))
      .toBe("User-agent: *\nDisallow: /\n");
  });
});

describe("public indexing permission is independent from UI rollout", () => {
  const common = { publicExperienceFlag: "true", indexingFlag: "true", publicSiteUrl: "https://lms.example.com" };
  it("allows only an explicitly indexed production build with a public HTTPS origin", () => {
    expect(publicIndexingAllowed({ command: "build", mode: "production", ...common })).toBe(true);
  });
  it.each([
    { command: "serve", mode: "production", ...common },
    { command: "build", mode: "development", ...common },
    { command: "build", mode: "production", ...common, indexingFlag: "false" },
    { command: "build", mode: "production", ...common, publicExperienceFlag: "false" },
    { command: "build", mode: "production", ...common, publicSiteUrl: "https://127.0.0.1:15175" },
    { command: "build", mode: "production", ...common, publicSiteUrl: "https://192.168.1.10" },
    { command: "build", mode: "production", ...common, publicSiteUrl: "https://lms.example" },
    { command: "build", mode: "production", ...common, publicSiteUrl: "https://lms.example.test" },
  ])("rejects non-production or local indexing configuration", (configuration) => {
    expect(publicIndexingAllowed(configuration)).toBe(false);
  });
});
