import { NextResponse } from "next/server";
import { APP_RELEASE_META, DESKTOP_RELEASE_META } from "@/lib/constants/site";

export async function GET() {
  return NextResponse.json(
    {
      latestVersion: APP_RELEASE_META.latestVersion,
      latestBuildNumber: APP_RELEASE_META.latestBuildNumber,
      minSupportedBuildNumber: APP_RELEASE_META.minSupportedBuildNumber,
      apkUrl: APP_RELEASE_META.apkUrl,
      apkSize: APP_RELEASE_META.apkSize,
      apkFileSizeBytes: APP_RELEASE_META.apkFileSizeBytes,
      apkSha256: APP_RELEASE_META.apkSha256,
      forceUpdate: APP_RELEASE_META.forceUpdate,
      releaseNotesBn: APP_RELEASE_META.releaseNotesBn,
      releaseNotesEn: APP_RELEASE_META.releaseNotesEn,
      publishedAt: APP_RELEASE_META.publishedAt,
      desktop: {
        latestVersion: DESKTOP_RELEASE_META.latestVersion,
        minWindowsVersion: DESKTOP_RELEASE_META.minWindowsVersion,
        estimatedSize: DESKTOP_RELEASE_META.estimatedSize,
        githubReleaseUrl: DESKTOP_RELEASE_META.githubReleaseUrl,
        windowsInstallerUrl: DESKTOP_RELEASE_META.windowsInstallerUrl,
        windowsPortableUrl: DESKTOP_RELEASE_META.windowsPortableUrl,
        macosDmgUrl: DESKTOP_RELEASE_META.macosDmgUrl,
        linuxAppImageUrl: DESKTOP_RELEASE_META.linuxAppImageUrl,
        releaseNotesBn: DESKTOP_RELEASE_META.releaseNotesBn,
        releaseNotesEn: DESKTOP_RELEASE_META.releaseNotesEn,
        publishedAt: DESKTOP_RELEASE_META.publishedAt,
      },
    },
    {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300",
      },
    }
  );
}
