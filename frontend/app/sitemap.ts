import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.SITE_URL;
  return origin
    ? [
        "/",
        "/app",
        "/vault",
        "/customers",
        "/integrations",
        "/authority",
        "/sales-lab",
        "/learning",
        "/learning/tracing-business-problems",
        "/learning/path-to-millionaire",
        "/learning/path-to-billionaire",
      ].map((path) => ({ url: new URL(path, origin).href }))
    : [];
}
