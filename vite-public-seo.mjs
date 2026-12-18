function validPublicOrigin(value) {
  try {
    const url = new URL(value || "");
    const host = url.hostname.toLowerCase();
    const localHost = host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".test") || host.endsWith(".invalid") || host.endsWith(".example") ||
      host.includes(":") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
    return url.protocol === "https:" && !localHost && !url.pathname.replace(/\/$/, "") && !url.search && !url.hash
      ? url.origin : "";
  } catch {
    return "";
  }
}

export function publicRobotsText({ publicSiteUrl, enabled }) {
  if (enabled !== true) return "User-agent: *\nDisallow: /\n";
  const origin = validPublicOrigin(publicSiteUrl);
  if (!origin) return "User-agent: *\nDisallow: /\n";
  const lines = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /account",
    "Disallow: /panel/",
    "Disallow: /dashboard/",
    "Disallow: /admin/",
    "Disallow: /teacher/",
    "Disallow: /student/",
    "Disallow: /institution/",
    "Disallow: /__integration/",
    "Disallow: /__preview/",
    "Disallow: /__pilot",
    "Disallow: /local-demo/",
    "Disallow: /api/",
    "Disallow: /login",
    "Disallow: /signup",
    "Disallow: /confirm-phone",
    "Disallow: /send-otp",
    "Disallow: /check-otp",
  ];
  if (origin) lines.push(`Sitemap: ${origin}/sitemap.xml`);
  return `${lines.join("\n")}\n`;
}

export function publicSeoFilesPlugin(options) {
  const content = publicRobotsText(options);
  return {
    name: "al-lms-public-seo-files",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?", 1)[0] !== "/robots.txt") return next();
        response.statusCode = 200;
        response.setHeader("Content-Type", "text/plain; charset=utf-8");
        if (content === "User-agent: *\nDisallow: /\n") {
          response.setHeader("X-Robots-Tag", "noindex");
        }
        response.end(content);
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "robots.txt", source: content });
    },
  };
}

export function publicIndexingAllowed({ command, mode, publicExperienceFlag, indexingFlag, publicSiteUrl }) {
  return command === "build" && mode === "production" && publicExperienceFlag === "true" &&
    indexingFlag === "true" && Boolean(validPublicOrigin(publicSiteUrl));
}

export function publicSitemapProxy(target) {
  return { target: target || "http://v2-api:8000", changeOrigin: true };
}
