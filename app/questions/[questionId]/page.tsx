import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  escapeJsonLd,
} from "@/lib/constants/site";
import {
  getCachedQuestionById,
  getCachedRelatedQuestions,
  getCachedSubjects,
} from "@/lib/server/public-data";
import { PublicQuestionView } from "@/components/questions/public-question-view";

export const revalidate = 86400; // ISR cache for 24 hours

interface PageProps {
  params: Promise<{ questionId: string }>;
}

function cleanTextForMeta(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/\\n/g, " ")
    .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1/$2")
    .replace(/\\sqrt\{([^}]+)\}/g, "√$1")
    .replace(/\\[a-zA-Z]+/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { questionId } = await props.params;
  const question = await getCachedQuestionById(questionId);

  if (!question || question.status !== "published") {
    return {
      title: "প্রশ্ন পাওয়া যায়নি",
      description: "অনুরোধকৃত বিসিএস প্রশ্নটি খুঁজে পাওয়া যায়নি।",
      robots: { index: false, follow: false },
    };
  }

  const cleanPrompt = cleanTextForMeta(question.question);
  const promptSnippet =
    cleanPrompt.length > 55 ? `${cleanPrompt.slice(0, 55)}...` : cleanPrompt;
  const title = `${promptSnippet} — বিসিএস প্রশ্ন ও সমাধান`;

  const sourcePart = question.source ? `${question.source}। ` : "";
  const description = `${sourcePart}${cleanPrompt.slice(0, 130)}... সঠিক উত্তর ও বিস্তারিত ব্যাখ্যা সহ অনুশীলন করুন মেধাবীতে।`;
  const canonicalUrl = `${SITE_URL}/questions/${question.id}`;
  const isVerified = question.adminVerified === true;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    keywords: [
      ...(question.tags || []),
      question.source || "",
      "বিসিএস প্রশ্ন ব্যাংক",
      "BCS Preliminary Question",
      "BCS Question and Solution",
      "মেধাবী",
    ].filter(Boolean),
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
    robots: isVerified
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

export default async function PublicQuestionPage(props: PageProps) {
  const { questionId } = await props.params;
  const question = await getCachedQuestionById(questionId);

  if (!question || question.status !== "published") {
    notFound();
  }

  const [allSubjects, relatedQuestions] = await Promise.all([
    getCachedSubjects(),
    getCachedRelatedQuestions(question, 6),
  ]);

  const subject = allSubjects.find((s) => s.id === question.subjectId) || null;
  const subjectName = subject?.name || "";

  const cleanPrompt = cleanTextForMeta(question.question);
  const correctOption = question.options.find(
    (o) => o.id === question.correctOptionId
  );
  const incorrectOptions = question.options.filter(
    (o) => o.id !== question.correctOptionId
  );

  const quizSchema = {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: question.source ? `${question.source} Question` : "BCS MCQ Question",
    description: cleanPrompt,
    educationalLevel: "Competitive Examination / BCS Preliminary",
    hasPart: {
      "@type": "Question",
      eduQuestionType: "Multiple choice",
      text: cleanPrompt,
      suggestedAnswer: incorrectOptions.map((opt) => ({
        "@type": "Answer",
        text: cleanTextForMeta(opt.text),
        encodingFormat: "text/plain",
      })),
      acceptedAnswer: {
        "@type": "Answer",
        text: cleanTextForMeta(correctOption?.text || ""),
        encodingFormat: "text/plain",
        ...(question.explanation
          ? {
              comment: {
                "@type": "Comment",
                text: cleanTextForMeta(question.explanation),
              },
            }
          : {}),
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
        item: `${SITE_URL}/question-bank`,
      },
      ...(subjectName
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: subjectName,
              item: `${SITE_URL}/question-bank?subjectId=${encodeURIComponent(question.subjectId)}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: subjectName ? 4 : 3,
        name: question.id,
        item: `${SITE_URL}/questions/${question.id}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonLd(quizSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonLd(breadcrumbSchema) }}
      />

      <PublicQuestionView
        question={question}
        subject={subject}
        relatedQuestions={relatedQuestions}
      />
    </>
  );
}
