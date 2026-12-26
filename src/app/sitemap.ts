import type { MetadataRoute } from "next";
import { SCAM_GUIDES } from "@/lib/guides";
import { LAST_UPDATED_ISO, SITE_URL } from "@/lib/seo";

const STATIC_PATHS = [
  { path: "", priority: 1.0, changeFrequency: "weekly" as const },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/privacy", priority: 0.7, changeFrequency: "monthly" as const },
  { path: "/terms", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/disclaimer", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/contact", priority: 0.7, changeFrequency: "monthly" as const },
  { path: "/grievance", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/data-rights", priority: 0.7, changeFrequency: "monthly" as const },
  { path: "/refund", priority: 0.5, changeFrequency: "monthly" as const },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const staticEntries: MetadataRoute.Sitemap = STATIC_PATHS.map((entry) => ({
    url: `${SITE_URL}${entry.path}`,
    lastModified: LAST_UPDATED_ISO,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  const guideEntries: MetadataRoute.Sitemap = SCAM_GUIDES.map((g) => ({
    url: `${SITE_URL}/guides/${g.slug}`,
    lastModified: LAST_UPDATED_ISO,
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  return [...staticEntries, ...guideEntries];
}
