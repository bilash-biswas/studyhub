import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/results/",
        "/api/",
        "/dashboard/",
        "/practice/",
        "/exams/",
        "/mistakes/",
        "/bookmarks/",
        "/analytics/",
        "/leaderboard/",
        "/live/",
        "/profile/",
        "/settings/",
        "/login",
        "/register",
        "/forgot-password",
      ],
    },
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/questions/sitemap.xml`,
    ],
  };
}
