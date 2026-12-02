import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.SITE_URL;
  return origin ? ["/", "/learning"].map((path) => ({ url: new URL(path, origin).href })) : [];
}
