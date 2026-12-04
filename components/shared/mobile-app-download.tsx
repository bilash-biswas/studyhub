"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  Smartphone,
  Download,
  Share2,
  Check,
  ExternalLink,
  Sparkles,
  QrCode,
} from "lucide-react";
import { useLanguage } from "@/lib/context/language-context";
import {
  APP_RELEASE_META,
  DEFAULT_VERIFIED_QUESTION_COUNT,
  SITE_URL,
  formatCountPlusBn,
  formatCountPlusEn,
} from "@/lib/constants/site";

interface MobileAppDownloadProps {
  variant?: "card" | "banner" | "compact";
  className?: string;
  verifiedCount?: number;
}

const subscribeNoop = () => () => {};
const getClientOrigin = () =>
  typeof window !== "undefined" ? window.location.origin : SITE_URL;
const getServerOrigin = () => SITE_URL;

export function MobileAppDownload({
  variant = "card",
  className = "",
  verifiedCount = DEFAULT_VERIFIED_QUESTION_COUNT,
}: MobileAppDownloadProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(
    subscribeNoop,
    getClientOrigin,
    getServerOrigin
  );

  const countBn = formatCountPlusBn(verifiedCount);
  const countEn = formatCountPlusEn(verifiedCount);
  const downloadLandingUrl = `${origin}/download`;
  const directApkUrl = `${origin}/downloads/medhavi-app.apk`;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(downloadLandingUrl);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = downloadLandingUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: t(
            "মেধাবী (Medhavi) - বিসিএস প্রস্তুতি মোবাইল অ্যাপ",
            "Medhavi - Smart BCS Exam Preparation App"
          ),
          text: t(
            "১০ম থেকে ৫০তম বিসিএস প্রশ্ন ব্যাংক, লাইভ কুইজ ও অনুশীলন সহ মেধাবী অ্যাপ ডাউনলোড করুন:",
            "Download the Medhavi Android App with 10th-50th BCS Question Bank, Live Mock Exams & Analytics:"
          ),
          url: downloadLandingUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported, fallback to copy link
      }
    }
    handleCopyLink();
  };

  if (variant === "banner") {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/80 via-white to-purple-50/60 dark:from-indigo-950/40 dark:via-[#111827] dark:to-purple-950/30 p-6 md:p-8 shadow-sm ${className}`}
      >
        <div className="absolute top-0 right-0 -mt-6 -mr-6 w-44 h-44 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row items-center justify-between gap-6 relative z-10">
          <div className="flex-1 space-y-3 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>
                {t(
                  `নতুন রিলিজ • অ্যান্ড্রয়েড APK v${APP_RELEASE_META.latestVersion}`,
                  `New Release • Android APK v${APP_RELEASE_META.latestVersion}`
                )}
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {t(
                "মেধাবী মোবাইল অ্যাপ দিয়ে যেকোনো সময় বিসিএস প্রস্তুতি নিন",
                "Prepare for BCS Anywhere with the Medhavi Mobile App"
              )}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">
              {t(
                `১০ম থেকে ৫০তম বিসিএসের ${countBn} ভেরিফাইড প্রশ্ন ব্যাংক, নির্ভুল ব্যাখ্যা, লাইভ মক টেস্ট, পুশ নোটিফিকেশন এবং ডার্ক মোড সহ সম্পূর্ণ বিনামূল্যে আপনার ফোনে ইন্সটল করুন।`,
                `Install on your Android phone for free — featuring ${countEn} verified 10th–50th BCS questions, detailed explanations, live mock tests, push alerts, and dark mode.`
              )}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-1">
              <span className="text-xs px-2.5 py-1 bg-white/80 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium">
                {t("✓ ১০ম-৫০তম বিসিএস", "✓ 10th–50th BCS")}
              </span>
              <span className="text-xs px-2.5 py-1 bg-white/80 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium">
                {t("✓ অফলাইন প্রশ্ন ব্যাংক", "✓ Offline Question Bank")}
              </span>
              <span className="text-xs px-2.5 py-1 bg-white/80 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium">
                {t("✓ ভুল ব্যাংক ও স্ট্রিক", "✓ Mistake Vault & Streak")}
              </span>
              <span className="text-xs px-2.5 py-1 bg-white/80 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium">
                {t(
                  `✓ সাইজ: ${APP_RELEASE_META.apkSize}`,
                  `✓ Size: ${APP_RELEASE_META.apkSize}`
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-3">
              <a
                href={directApkUrl}
                download="medhavi-app.apk"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                {t("APK সরাসরি ডাউনলোড করুন", "Download APK Directly")}
              </a>
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>{t("লিঙ্ক কপি হয়েছে!", "Link Copied!")}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4" />
                    <span>{t("অ্যাপ শেয়ার করুন", "Share App")}</span>
                  </>
                )}
              </button>
              <Link
                href="/download"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {t("ডাউনলোড পেইজ", "Download Page")}{" "}
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* QR Code Container */}
          <div className="flex flex-col items-center p-4 bg-white dark:bg-slate-900 rounded-2xl border border-indigo-100 dark:border-slate-800 shadow-sm shrink-0">
            <div className="p-2 bg-white rounded-xl shadow-xs border border-slate-100">
              <QRCodeSVG
                value={downloadLandingUrl}
                size={136}
                level="M"
                bgColor="#ffffff"
                fgColor="#0f172a"
              />
            </div>
            <div className="flex items-center gap-1.5 mt-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <QrCode className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>
                {t("মোবাইল ক্যামেরা দিয়ে স্ক্যান করুন", "Scan with Phone Camera")}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
              {t(
                "অ্যান্ড্রয়েড স্মার্টফোনে ইনস্টল করার জন্য",
                "For instant Android installation"
              )}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Card Variant for Login & Register pages
  return (
    <div
      className={`rounded-xl border border-indigo-100 dark:border-slate-800 bg-gradient-to-b from-indigo-50/50 to-white dark:from-slate-900/80 dark:to-[#0F172A] p-4 sm:p-5 shadow-xs ${className}`}
    >
      <div className="flex items-start gap-4">
        <div className="p-2 bg-white rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs shrink-0">
          <QRCodeSVG
            value={downloadLandingUrl}
            size={96}
            level="M"
            bgColor="#ffffff"
            fgColor="#0f172a"
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1">
            <Smartphone className="h-3.5 w-3.5" />
            <span>
              {t(
                `মোবাইল অ্যাপ • APK v${APP_RELEASE_META.latestVersion}`,
                `Mobile App • APK v${APP_RELEASE_META.latestVersion}`
              )}
            </span>
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-snug">
            {t("ফোনে ব্যবহার করতে স্ক্যান করুন", "Scan to Install on Android")}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
            {t(
              "১০ম-৫০তম বিসিএস প্রশ্ন ব্যাংক, লাইভ কুইজ ও পুশ নোটিফিকেশন।",
              "10th–50th BCS Question Bank, Live Mock Tests & Push Alerts."
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <a
              href={directApkUrl}
              download="medhavi-app.apk"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-xs"
            >
              <Download className="h-3.5 w-3.5" />
              {t(
                `ডাউনলোড APK (${APP_RELEASE_META.apkSize})`,
                `Download APK (${APP_RELEASE_META.apkSize})`
              )}
            </a>
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title={t("শেয়ার লিঙ্ক কপি করুন", "Copy share link")}
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" />
                  <span>{t("কপি হয়েছে", "Copied")}</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3 w-3" />
                  <span>{t("শেয়ার", "Share")}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
