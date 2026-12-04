import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BCS_BATCHES } from "@/lib/constants/bcs-batches";
import { getBatchMeta, normalizeBatchSlug } from "@/lib/services/batch-service";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  escapeJsonLd,
} from "@/lib/constants/site";
import {
  getCachedQuestionsForBatch,
  getCachedSubjects,
} from "@/lib/server/public-data";
import { BatchQuestionsView } from "@/components/bcs/batch-questions-view";

export const revalidate = 86400; // 24 hours ISR caching

interface PageProps {
  params: Promise<{ batch: string }>;
}

export async function generateStaticParams() {
  return BCS_BATCHES.filter((b) => b.id !== "").map((b) => ({ batch: b.id }));
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { batch } = await props.params;
  const batchId = normalizeBatchSlug(batch);
  const meta = getBatchMeta(batchId);

  if (!meta) {
    return {
      title: "বিসিএস প্রশ্নপত্র পাওয়া যায়নি",
      description: "অনুরোধকৃত বিসিএস পরীক্ষার প্রশ্নপত্র খুঁজে পাওয়া যায়নি।",
      robots: { index: false, follow: false },
    };
  }

  const questions = await getCachedQuestionsForBatch(batchId);
  const hasQuestions = questions.length > 0;
  const countText = hasQuestions
    ? ` (${new Intl.NumberFormat("bn-BD").format(questions.length)}টি ভেরিফাইড প্রশ্ন)`
    : "";

  const title = `${meta.labelBn} প্রিলিমিনারি প্রশ্ন ও সম্পূর্ণ সমাধান (PDF)`;
  const description = `${meta.labelBn} (${meta.labelEn}) প্রিলিমিনারি পরীক্ষার প্রশ্ন${countText}, নির্ভুল উত্তর ও বিস্তারিত ব্যাখ্যা। অনলাইনে বিষয়ভিত্তিক অনুশীলন করুন অথবা অফলাইন স্টাডি শীট প্রিন্ট করুন।`;
  const canonicalUrl = `${SITE_URL}/bcs/${meta.id}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    keywords: [
      `${meta.labelBn} প্রশ্ন ও সমাধান`,
      `${meta.labelEn} Preliminary Question Solution`,
      `${meta.labelEn} Question Bank`,
      "বিসিএস প্রিলিমিনারি প্রশ্ন সমাধান",
      "BCS Question Solution PDF",
      "মেধাবী",
    ],
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      locale: "bn_BD",
      type: "article",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    robots: hasQuestions
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-snippet": -1,
            "max-image-preview": "large",
          },
        }
      : {
          index: false,
          follow: true,
        },
  };
}

export default async function BcsBatchDetailPage(props: PageProps) {
  const { batch } = await props.params;
  const batchId = normalizeBatchSlug(batch);
  const meta = getBatchMeta(batchId);

  if (!meta) {
    notFound();
  }

  const [questions, subjects] = await Promise.all([
    getCachedQuestionsForBatch(batchId),
    getCachedSubjects(),
  ]);

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${meta.labelBn} প্রিলিমিনারি প্রশ্ন ও সম্পূর্ণ সমাধান`,
    description: `${meta.labelBn} প্রিলিমিনারি পরীক্ষার সম্পূর্ণ প্রশ্নপত্র, সঠিক উত্তর ও সমাধান।`,
    url: `${SITE_URL}/bcs/${meta.id}`,
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/images/icon-512.png`,
      },
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "হোম",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "বিসিএস প্রশ্ন ব্যাংক",
        item: `${SITE_URL}/bcs`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${meta.labelBn} প্রিলিমিনারি`,
        item: `${SITE_URL}/bcs/${meta.id}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonLd(articleSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonLd(breadcrumbSchema) }}
      />

      <BatchQuestionsView
        batchId={meta.id}
        batchLabelBn={meta.labelBn}
        batchLabelEn={meta.labelEn}
        questions={questions}
        subjects={subjects}
      />
    </>
  );
}
