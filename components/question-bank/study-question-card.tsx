"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Question } from "@/types";
import { MathText } from "@/components/ui/math-text";
import { useLanguage } from "@/lib/context/language-context";
import {
  Bookmark,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Lightbulb,
  Trash2,
  Sparkles,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";

export interface StudyQuestionCardProps {
  index: number;
  question: Question;
  isBookmarked: boolean;
  onToggleBookmark: (questionId: string) => Promise<void>;
  subjectName?: string;
  defaultRevealed?: boolean;
  initialSelectedOptionId?: string | null;
  onAnswerSelect?: (optionId: string) => void;
  onRemove?: () => void;
  removeTooltip?: string;
  showPracticeSingle?: boolean;
  onPracticeSingle?: (question: Question) => void;
  density?: "detailed" | "compact";
}

export function StudyQuestionCard({
  index,
  question,
  isBookmarked,
  onToggleBookmark,
  subjectName,
  defaultRevealed = false,
  initialSelectedOptionId = null,
  onAnswerSelect,
  onRemove,
  removeTooltip = "তালিকা থেকে সরান",
  showPracticeSingle = false,
  onPracticeSingle,
  density = "detailed",
}: StudyQuestionCardProps) {
  const { lang, t, n } = useLanguage();
  const [selectedOverride, setSelectedOverride] = useState<{
    base: string | null;
    value: string | null;
  } | null>(null);
  const [revealOverride, setRevealOverride] = useState<{
    base: boolean;
    value: boolean;
  } | null>(null);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [isCompactExpanded, setIsCompactExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const selectedOptionId =
    selectedOverride && selectedOverride.base === initialSelectedOptionId
      ? selectedOverride.value
      : initialSelectedOptionId;

  const isRevealed =
    revealOverride && revealOverride.base === defaultRevealed
      ? revealOverride.value
      : defaultRevealed || Boolean(selectedOptionId);

  const toggleReveal = () => {
    setRevealOverride({
      base: defaultRevealed,
      value: !isRevealed,
    });
  };

  const handleOptionClick = (optionId: string) => {
    setSelectedOverride({
      base: initialSelectedOptionId,
      value: optionId,
    });
    setRevealOverride({
      base: defaultRevealed,
      value: true,
    });
    onAnswerSelect?.(optionId);
  };

  const handleBookmark = async () => {
    setBookmarkLoading(true);
    try {
      await onToggleBookmark(question.id);
    } finally {
      setBookmarkLoading(false);
    }
  };

  // Dynamic Option Labels: Bangla (ক, খ, গ, ঘ) vs English (A, B, C, D)
  const optionLabels =
    lang === "bn" ? ["ক", "খ", "গ", "ঘ", "ঙ"] : ["A", "B", "C", "D", "E"];

  // Source / Batch label
  const sourceLabel =
    question.source ||
    (question.tags?.find((tag) => tag.includes("bcs"))?.toUpperCase() ?? "");

  // Compact Row View (Accessible button row + non-nested bookmark button)
  if (density === "compact" && !isCompactExpanded) {
    return (
      <div className="group bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 p-3 sm:px-4 sm:py-3 shadow-2xs hover:border-indigo-300 dark:hover:border-indigo-700/60 transition-all flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsCompactExpanded(true)}
          aria-expanded={false}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
            {t(`প্রশ্ন ${n(index + 1)}`, `Q. ${index + 1}`)}
          </span>
          {sourceLabel && (
            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 shrink-0 hidden sm:inline">
              {sourceLabel}
            </span>
          )}
          <div className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
            <MathText text={question.question} />
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleBookmark}
            disabled={bookmarkLoading}
            aria-label={
              isBookmarked
                ? t("সংরক্ষণ তালিকা থেকে সরান", "Remove bookmark")
                : t("বুকমার্ক করুন", "Bookmark question")
            }
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isBookmarked
                ? "text-amber-500 bg-amber-50 dark:bg-amber-950/40"
                : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsCompactExpanded(true)}
            className="flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            <span className="hidden sm:inline">{t("উত্তর দেখুন", "View")}</span>
            <ChevronDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all break-inside-avoid">
      {/* 1. Quiet Header (Metadata + Actions) */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {t(`প্রশ্ন ${n(index + 1)}`, `Q. ${index + 1}`)}
          </span>

          {sourceLabel && (
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-50/80 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-[#818CF8] border border-indigo-100/80 dark:border-indigo-900/50">
              {sourceLabel}
            </span>
          )}

          {subjectName && (
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-purple-50/80 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-100/80 dark:border-purple-900/50">
              {subjectName}
            </span>
          )}

          {question.difficulty && (
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                question.difficulty === "easy"
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-900/60"
                  : question.difficulty === "hard"
                  ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/60 dark:border-rose-900/60"
                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/60 dark:border-amber-900/60"
              }`}
            >
              {question.difficulty === "easy"
                ? t("সহজ", "Easy")
                : question.difficulty === "medium"
                ? t("মাঝারি", "Medium")
                : t("কঠিন", "Hard")}
            </span>
          )}

          {question.adminVerified && (
            <span
              title={t("বিসিএস বিশেষজ্ঞ প্যানেল দ্বারা পরীক্ষিত ও নির্ভুল", "Verified by Admin Panel")}
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/60"
            >
              <ShieldCheck className="h-3 w-3" />
              <span>{t("ভেরিফাইড", "Verified")}</span>
            </span>
          )}
        </div>

        {/* Quiet Top-Right Actions */}
        <div className="flex items-center gap-1 shrink-0 print:hidden">
          {density === "compact" && (
            <button
              type="button"
              onClick={() => setIsCompactExpanded(false)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors mr-1 cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("সংক্ষেপ", "Collapse")}</span>
            </button>
          )}

          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              title={removeTooltip}
              aria-label={removeTooltip}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleBookmark}
            disabled={bookmarkLoading}
            title={
              isBookmarked
                ? t("সংরক্ষণ তালিকা থেকে সরান", "Remove bookmark")
                : t("বুকমার্ক করুন", "Bookmark question")
            }
            aria-label={
              isBookmarked
                ? t("সংরক্ষণ তালিকা থেকে সরান", "Remove bookmark")
                : t("বুকমার্ক করুন", "Bookmark question")
            }
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              isBookmarked
                ? "text-amber-500 bg-amber-50 dark:bg-amber-950/40"
                : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-amber-500" : ""}`} />
          </button>

          <Link
            href={`/questions/${question.id}`}
            target="_blank"
            title={t("প্রশ্নের একক পৃষ্ঠা দেখুন ও শেয়ার করুন", "View individual question page")}
            aria-label={t("প্রশ্নের একক পৃষ্ঠা দেখুন", "Open standalone question page")}
            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* 2. Question Prompt */}
      <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 leading-relaxed mb-3">
        <MathText text={question.question} />
      </div>

      {/* Optional Question Image */}
      {question.imageUrl && (
        <div className="mb-3 relative max-w-sm rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
          <Image
            src={question.imageUrl}
            alt={t("প্রশ্নের চিত্র", "Question illustration")}
            width={640}
            height={360}
            unoptimized
            className="w-auto h-auto max-h-56 object-contain"
          />
        </div>
      )}

      {/* 3. Clean Option Tiles */}
      <div className="space-y-2 mb-3">
        {question.options.map((option, optIdx) => {
          const letter = optionLabels[optIdx] || option.id.toUpperCase();
          const isCorrect = option.id === question.correctOptionId;
          const isSelected = selectedOptionId === option.id;

          let optionStyle =
            "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 text-slate-800 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-600/70 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/30";
          let badgeStyle =
            "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold";

          if (isRevealed) {
            if (isCorrect) {
              optionStyle =
                "border-emerald-500 dark:border-emerald-500/80 bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 font-medium";
              badgeStyle = "bg-emerald-600 text-white font-bold border-transparent";
            } else if (isSelected && !isCorrect) {
              optionStyle =
                "border-rose-400 dark:border-rose-700 bg-rose-50/90 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100";
              badgeStyle = "bg-rose-600 text-white font-bold border-transparent";
            } else {
              optionStyle =
                "opacity-60 border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/20 text-slate-600 dark:text-slate-400";
              badgeStyle =
                "bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800";
            }
          }

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => handleOptionClick(option.id)}
              className={`w-full text-left p-3 sm:p-3.5 rounded-xl border text-xs sm:text-sm flex items-start gap-3 transition-all cursor-pointer ${optionStyle}`}
            >
              <span
                className={`h-6 w-6 rounded-lg flex items-center justify-center text-xs shrink-0 transition-colors mt-0.5 ${badgeStyle}`}
              >
                {isRevealed && isCorrect ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : isRevealed && isSelected && !isCorrect ? (
                  <XCircle className="h-4 w-4" />
                ) : (
                  letter
                )}
              </span>

              <div className="flex-1 leading-relaxed">
                <MathText text={option.text} />
              </div>

              {isRevealed && isCorrect && (
                <span className="text-emerald-600 dark:text-emerald-400 text-xs font-bold shrink-0 self-center">
                  ✓
                </span>
              )}
              {isRevealed && isSelected && !isCorrect && (
                <span className="text-rose-600 dark:text-rose-400 text-xs font-bold shrink-0 self-center">
                  ✗
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 4. Seamless Inline Reveal & Explanation */}
      <div className="pt-1">
        {!isRevealed ? (
          <div className="flex items-center justify-between print:hidden">
            <button
              type="button"
              onClick={toggleReveal}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 py-1 transition-colors cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{t("উত্তর ও ব্যাখ্যা দেখুন", "Reveal Answer & Explanation")}</span>
            </button>

            {showPracticeSingle && onPracticeSingle && (
              <button
                type="button"
                onClick={() => onPracticeSingle(question)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-colors cursor-pointer"
              >
                <Sparkles className="h-3 w-3 text-indigo-600" />
                <span>{t("একক অনুশীলন", "Practice Single")}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between print:hidden">
              <button
                type="button"
                onClick={toggleReveal}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>{t("লুকান", "Hide")}</span>
              </button>

              {selectedOptionId && (
                <span
                  className={`text-xs font-semibold inline-flex items-center gap-1 ${
                    selectedOptionId === question.correctOptionId
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {selectedOptionId === question.correctOptionId ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t("আপনার উত্তর সঠিক!", "Correct Answer!")}</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{t("ভুল উত্তর", "Incorrect")}</span>
                    </>
                  )}
                </span>
              )}
            </div>

            {question.explanation && (
              <div className="rounded-r-xl border-l-3 border-indigo-500 bg-slate-50/90 dark:bg-slate-900/40 border-y border-r border-slate-200/60 dark:border-slate-800/60 p-3.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed mt-3">
                <div className="flex items-center justify-between gap-2 font-bold text-indigo-700 dark:text-indigo-400 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <Lightbulb className="h-3.5 w-3.5" />
                    <span>{t("ব্যাখ্যা ও সমাধান", "Explanation & Solution")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(question.explanation || "");
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="print:hidden inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-2 py-0.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title={t("সমাধান কপি করুন", "Copy Solution")}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {t("কপি হয়েছে", "Copied")}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>{t("কপি", "Copy")}</span>
                      </>
                    )}
                  </button>
                </div>
                <MathText text={question.explanation} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
