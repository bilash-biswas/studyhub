import React from "react";
import type { Metadata } from "next";
import {
  APP_RELEASE_META,
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  escapeJsonLd,
  formatCountPlusBn,
} from "@/lib/constants/site";
import { getCachedTotalVerifiedQuestionCount } from "@/lib/server/public-data";

export async function generateMetadata(): Promise<Metadata> {
  const verifiedCount = await getCachedTotalVerifiedQuestionCount();
  const countBn = formatCountPlusBn(verifiedCount);
  const title = `মেধাবী অ্যান্ড্রয়েড অ্যাপ ডাউনলোড (APK v${APP_RELEASE_META.latestVersion}) — বিসিএস প্রশ্ন ব্যাংক ও অফলাইন মডেল টেস্ট`;
  const description = `১০ম থেকে ৫০তম বিসিএসের ${countBn} প্রশ্ন ব্যাংক অফলাইনে অনুশীলন ও লাইভ মডেল টেস্ট দিতে মেধাবী (Medhavi) অ্যান্ড্রয়েড অ্যাপের লেটেস্ট রিলিজ APK ডাউনলোড করুন।`;

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/download`,
    },
    keywords: [
      "মেধাবী অ্যাপ ডাউনলোড",
      "Medhavi APK download",
      "বিসিএস প্রস্তুতি অ্যাপ",
      "BCS Question Bank APK",
      "BCS Android App Bangladesh",
      "সরকারি চাকরি প্রস্তুতি অ্যাপ",
    ],
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: `মেধাবী অ্যান্ড্রয়েড অ্যাপ ডাউনলোড (APK v${APP_RELEASE_META.latestVersion}) — বিসিএস প্রশ্ন ব্যাংক`,
      description: `${countBn} বিসিএস প্রশ্ন ব্যাংক, অফলাইন অনুশীলন এবং লাইভ মডেল টেস্ট — সরাসরি আপনার অ্যান্ড্রয়েড ফোনে।`,
      url: `${SITE_URL}/download`,
      siteName: SITE_NAME,
      locale: "bn_BD",
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `মেধাবী অ্যান্ড্রয়েড অ্যাপ ডাউনলোড (APK v${APP_RELEASE_META.latestVersion})`,
      description: `${countBn} বিসিএস প্রশ্ন ব্যাংক, অফলাইন অনুশীলন এবং লাইভ মডেল টেস্ট।`,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function DownloadLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const verifiedCount = await getCachedTotalVerifiedQuestionCount();
  const countBn = formatCountPlusBn(verifiedCount);

  const softwareApplicationSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "মেধাবী (Medhavi) — বিসিএস প্রশ্ন ব্যাংক ও প্রস্তুতি",
    operatingSystem: APP_RELEASE_META.minAndroidVersion,
    applicationCategory: "EducationalApplication",
    softwareVersion: APP_RELEASE_META.latestVersion,
    fileSize: APP_RELEASE_META.apkSize.replace(/\s+/g, ""),
    downloadUrl: APP_RELEASE_META.apkUrl,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "BDT",
    },
    description: `১০ম থেকে ৫০তম বিসিএসের ${countBn} ভেরিফাইড প্রশ্ন ব্যাংক, বিস্তারিত ব্যাখ্যা, লাইভ কুইজ এবং ব্যাংক ও সরকারি চাকরির প্রস্তুতি অ্যাপ।`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: escapeJsonLd(softwareApplicationSchema),
        }}
      />
      {children}
    </>
  );
}
