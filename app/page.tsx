import type { Metadata } from "next";
import { LandingView } from "@/components/marketing/landing-view";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  escapeJsonLd,
  formatCountPlusBn,
  formatCountPlusEn,
} from "@/lib/constants/site";
import { getCachedTotalVerifiedQuestionCount } from "@/lib/server/public-data";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const verifiedCount = await getCachedTotalVerifiedQuestionCount();
  const countBn = formatCountPlusBn(verifiedCount);
  const countEn = formatCountPlusEn(verifiedCount);

  return {
    title: `${SITE_NAME} — ১০ম–৫০তম বিসিএস প্রশ্ন ব্যাংক, মডেল টেস্ট ও চাকরি প্রস্তুতি`,
    description: `১০ম থেকে ৫০তম বিসিএসের ${countBn} ভেরিফাইড প্রশ্ন ব্যাংক, রিয়েল-টাইম মক টেস্ট, ভুল ব্যাংক ও অ্যান্ড্রয়েড অ্যাপ — ${countEn} verified BCS MCQs with detailed explanations.`,
    alternates: {
      canonical: SITE_URL,
    },
    openGraph: {
      title: `${SITE_NAME} — ১০ম–৫০তম বিসিএস প্রশ্ন ব্যাংক ও মডেল টেস্ট`,
      description: `${countBn} ভেরিফাইড বিসিএস প্রিলিমিনারি প্রশ্ন ও সমাধান, কাস্টম অনুশীলন, লাইভ কুইজ এবং অ্যান্ড্রয়েড অ্যাপ।`,
      url: SITE_URL,
      siteName: SITE_NAME,
      locale: "bn_BD",
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${SITE_NAME} — ১০ম–৫০তম বিসিএস প্রশ্ন ব্যাংক ও মডেল টেস্ট`,
      description: `${countBn} ভেরিফাইড বিসিএস প্রিলিমিনারি প্রশ্ন ও সমাধান, কাস্টম অনুশীলন ও লাইভ মক টেস্ট।`,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function LandingPage() {
  const verifiedCount = await getCachedTotalVerifiedQuestionCount();
  const countEn = formatCountPlusEn(verifiedCount);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "মেধাবী (Medhavi) — Smart BCS & Job Exam Preparation",
        url: SITE_URL,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web, Android",
        inLanguage: ["bn", "en"],
        description: `Bangladesh's Smart BCS (10th–50th BCS) & Government Job Exam Preparation Platform with ${countEn} verified questions, live mock tests, adaptive practice, and analytics.`,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "BDT",
        },
      },
      {
        "@type": "EducationalOrganization",
        name: SITE_NAME,
        url: SITE_URL,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/images/icon-512.png`,
        },
        sameAs: ["https://github.com/bilash-biswas/studyhub"],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonLd(jsonLd) }}
      />
      <LandingView verifiedCount={verifiedCount} />
    </>
  );
}
