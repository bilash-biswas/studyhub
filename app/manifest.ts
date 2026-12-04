import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "মেধাবী (Medhavi) — বিসিএস ও সরকারি চাকরি প্রস্তুতি",
    short_name: "মেধাবী",
    description:
      "১০ম–৫০তম বিসিএস প্রিলিমিনারি, ব্যাংক জব এবং সরকারি চাকরির পূর্ণাঙ্গ অনলাইন প্রস্তুতি প্ল্যাটফর্ম।",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0F172A",
    theme_color: "#4F46E5",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/images/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/images/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
