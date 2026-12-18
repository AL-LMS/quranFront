import { describe, expect, it } from "vitest";
import { publicIndexingAllowed, publicRobotsText, publicSeoFilesPlugin, publicSitemapProxy } from "./vite-public-seo.mjs";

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
    expect(text).toContain("Sitemap: https://lms.example.com/sitemap.xml");
    expect(text).not.toContain("/api/v2/public/sitemap.xml");
  });

  it("does not invent a sitemap origin when the configured URL is invalid", () => {
    expect(publicRobotsText({ publicSiteUrl: "http://localhost:15175", enabled: true }))
      .not.toContain("Sitemap:");
    expect(publicRobotsText({ publicSiteUrl: "https://10.0.0.3", enabled: true }))
      .toBe("User-agent: *\nDisallow: /\n");
  });
});

describe("canonical sitemap proxy", () => {
  it("routes the root sitemap to the standard backend target", () => {
    expect(publicSitemapProxy()).toMatchObject({
      target: "http://v2-api:8000",
      changeOrigin: true,
    });
    expect(publicSitemapProxy("https://backend.example").target).toBe("https://backend.example");
    expect(publicRobotsText({ publicSiteUrl: "https://lms.example.com", enabled: false }))
      .not.toContain("Sitemap:");
  });

  it("keeps dev robots noindex unless explicit indexing is allowed", () => {
    for (const enabled of [false, true]) {
      let middleware;
      publicSeoFilesPlugin({ publicSiteUrl: "https://lms.example.com", enabled })
        .configureServer({ middlewares: { use: (fn) => { middleware = fn; } } });
      const headers = {};
      let body;
      middleware({ url: "/robots.txt" }, {
        setHeader: (name, value) => { headers[name.toLowerCase()] = value; },
        end: (value) => { body = value; },
      }, () => { throw new Error("robots route should be handled"); });
      expect(body.includes("Sitemap:")).toBe(enabled);
      expect(headers["x-robots-tag"]).toBe(enabled ? undefined : "noindex");
    }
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
