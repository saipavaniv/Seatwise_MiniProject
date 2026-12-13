import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/me", "/desk", "/admin", "/api", "/onboarding", "/guardian", "/signin", "/welcome"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
