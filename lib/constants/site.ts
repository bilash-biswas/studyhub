export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://medhavi-nine.vercel.app";

export const SITE_NAME = "মেধাবী (Medhavi)";
export const DEFAULT_VERIFIED_QUESTION_COUNT = 5423;

export const DEFAULT_OG_IMAGE = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: "মেধাবী (Medhavi) — BCS, Bank & Govt Job Preparation Platform",
} as const;

export const APP_RELEASE_META = {
  latestVersion: "1.0.11",
  latestBuildNumber: 12,
  minSupportedBuildNumber: 1,
  minAndroidVersion: "Android 7.0+",
  apkUrl: `${SITE_URL}/downloads/medhavi-app.apk`,
  apkSize: "59.4 MB",
  apkFileSizeBytes: 62301781,
  apkSha256: "9b9c4b7cc1eea2fecbeb42e79d29bff671571ce55833d7f64ebafd1708da8a04",
  forceUpdate: false,
  githubReleaseUrl: "https://github.com/bilash-biswas/medhavi-mobile/releases",
  publishedAt: "2026-12-04T12:00:00.000Z",
  releaseNotesBn:
    "• প্রশ্ন ব্যাংক ও অফলাইন ক্যাশ পারফরম্যান্স উন্নয়ন (Offline-first Hive sync)\n• ডেইলি চ্যালেঞ্জ রিসাবমিশন ও স্কোর অডিট সুরক্ষা\n• অ্যানালিটিক্স, লাইভ কুইজ ও KaTeX রেন্ডারিং আরও উন্নত করা হয়েছে",
  releaseNotesEn:
    "• Added offline-first Hive question bank cache & instant system counter lookup\n• Hardened Daily Challenge resubmission & leaderboard integrity\n• Improved real analytics aggregation, live quiz parity & KaTeX math rendering",
} as const;

export const DESKTOP_RELEASE_META = {
  latestVersion: "1.1.0",
  minWindowsVersion: "Windows 10 / 11 (64-bit)",
  estimatedSize: "~88 MB",
  githubRepoUrl: "https://github.com/bilash-biswas/medhavi-desktop",
  githubReleaseUrl:
    "https://github.com/bilash-biswas/medhavi-desktop/releases/latest",
  windowsInstallerUrl:
    "https://github.com/bilash-biswas/medhavi-desktop/releases/latest/download/Medhavi-Setup-1.1.0.exe",
  windowsPortableUrl:
    "https://github.com/bilash-biswas/medhavi-desktop/releases/latest/download/Medhavi-Portable-1.1.0.exe",
  macosDmgUrl:
    "https://github.com/bilash-biswas/medhavi-desktop/releases/latest/download/Medhavi-1.1.0-arm64.dmg",
  linuxAppImageUrl:
    "https://github.com/bilash-biswas/medhavi-desktop/releases/latest/download/Medhavi-1.1.0.AppImage",
  publishedAt: "2026-12-08T00:00:00.000Z",
  releaseNotesBn:
    "• নতুন Scholarly Indigo & Obsidian ডেস্কটপ ডিজাইন ও আধুনিক ৪৪px ফ্রেমলেস টাইটেলবার (v1.1.0)\n• বাংলা ও গণিতের জন্য Comfort Study ফন্ট স্কেল (লাইভ A-/A+ টেক্সট সাইজ কন্ট্রোল)\n• সিস্টেম-ব্রাউজার Google সাইন-ইন, ফুলস্ক্রিন এক্সাম ফোকাস মোড ও A4 PDF স্কোরকার্ড এক্সপোর্ট",
  releaseNotesEn:
    "• All-new Scholarly Indigo & Obsidian desktop redesign with modern frameless 44px titlebar (v1.1.0)\n• Comfort Study typography scale for Bengali & KaTeX with live A-/A+ reading scale controls\n• System-browser Google Sign-In, Fullscreen Exam Focus Mode & A4 PDF scorecard export",
} as const;

export function formatCountPlusBn(count: number): string {
  const safe = count > 0 ? count : DEFAULT_VERIFIED_QUESTION_COUNT;
  return `${new Intl.NumberFormat("bn-BD").format(safe)}+`;
}

export function formatCountPlusEn(count: number): string {
  const safe = count > 0 ? count : DEFAULT_VERIFIED_QUESTION_COUNT;
  return `${new Intl.NumberFormat("en-US").format(safe)}+`;
}

/**
 * Escapes `<` in serialized JSON-LD so user/question strings containing `<`
 * cannot prematurely close the `<script type="application/ld+json">` tag.
 */
export function escapeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
