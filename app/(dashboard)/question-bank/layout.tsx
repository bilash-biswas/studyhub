import type { Metadata } from "next";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  formatCountPlusBn,
  formatCountPlusEn,
} from "@/lib/constants/site";
import { getCachedTotalVerifiedQuestionCount } from "@/lib/server/public-data";

export async function generateMetadata(): Promise<Metadata> {
  const verifiedCount = await getCachedTotalVerifiedQuestionCount();
  const countBn = formatCountPlusBn(verifiedCount);
  const countEn = formatCountPlusEn(verifiedCount);

  return {
    title: `বিসিএস প্রশ্ন ব্যাংক ও ব্যাখ্যাসহ সমাধান (${countBn} MCQ)`,
    description: `১০ম থেকে ৫০তম বিসিএস প্রিলিমিনারি পরীক্ষার ${countBn} অ্যাডমিন-ভেরিফাইড প্রশ্ন, বিষয়ভিত্তিক ফিল্টার ও বিস্তারিত ব্যাখ্যা (${countEn} Verified MCQs)।`,
    alternates: {
      canonical: `${SITE_URL}/question-bank`,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: `বিসিএস প্রশ্ন ব্যাংক (${countBn} ভেরিফাইড MCQ) | ${SITE_NAME}`,
      description: `১০ম–৫০তম বিসিএস ও সরকারি চাকরির ${countBn} ভেরিফাইড প্রশ্ন ব্যাংক, সহজ অনুসন্ধান ও তাৎক্ষণিক ব্যাখ্যা।`,
      url: `${SITE_URL}/question-bank`,
      siteName: SITE_NAME,
      locale: "bn_BD",
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `বিসিএস প্রশ্ন ব্যাংক (${countBn} ভেরিফাইড MCQ) | ${SITE_NAME}`,
      description: `১০ম–৫০তম বিসিএসের ${countBn} ভেরিফাইড প্রশ্ন ও সমাধান।`,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default function QuestionBankLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
