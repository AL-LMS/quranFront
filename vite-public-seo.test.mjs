import { describe, expect, it } from "vitest";
import { publicRobotsText } from "./vite-public-seo.mjs";

describe("public robots file", () => {
  it("keeps indexing disabled without the explicit public rollout", () => {
    expect(publicRobotsText({ publicSiteUrl: "https://example.test", enabled: false }))
      .toBe("User-agent: *\nDisallow: /\n");
  });

  it("allows approved public routes while excluding account and local paths", () => {
    const text = publicRobotsText({ publicSiteUrl: "https://lms.example.test", enabled: true });
    expect(text).toContain("Allow: /");
    expect(text).toContain("Disallow: /account");
    expect(text).toContain("Disallow: /__integration/");
    expect(text).toContain("Sitemap: https://lms.example.test/api/v2/public/sitemap.xml");
    expect(text).not.toContain("example.test/api/v2/public/sitemap.xml\nSitemap:");
  });

  it("does not invent a sitemap origin when the configured URL is invalid", () => {
    expect(publicRobotsText({ publicSiteUrl: "http://localhost:15175", enabled: true }))
      .not.toContain("Sitemap:");
  });
});
