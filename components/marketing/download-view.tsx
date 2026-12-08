"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  Download,
  Smartphone,
  Monitor,
  Share2,
  Check,
  ArrowLeft,
  ShieldCheck,
  Zap,
  BookOpen,
  Trophy,
  History,
  FileCheck,
  Maximize2,
  FileDown,
  RefreshCw,
  Laptop,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  APP_RELEASE_META,
  DESKTOP_RELEASE_META,
  SITE_URL,
  formatCountPlusBn,
} from "@/lib/constants/site";

interface DownloadViewProps {
  verifiedCount: number;
}

type PlatformTab = "android" | "desktop";

const subscribeNoop = () => () => {};
const getClientOrigin = () =>
  typeof window !== "undefined" ? window.location.origin : SITE_URL;
const getServerOrigin = () => SITE_URL;

const getDetectedPlatform = (): PlatformTab => {
  if (typeof navigator === "undefined") return "android";
  const ua = navigator.userAgent.toLowerCase();
  if (/android|iphone|ipad|ipod|mobile/.test(ua)) {
    return "android";
  }
  return "desktop";
};
const getServerPlatform = (): PlatformTab => "android";

export function DownloadView({ verifiedCount }: DownloadViewProps) {
  const [copied, setCopied] = useState(false);
  const [selectedTab, setSelectedTab] = useState<PlatformTab | null>(null);

  const origin = useSyncExternalStore(
    subscribeNoop,
    getClientOrigin,
    getServerOrigin
  );
  const detectedPlatform = useSyncExternalStore(
    subscribeNoop,
    getDetectedPlatform,
    getServerPlatform
  );

  const activeTab: PlatformTab = selectedTab ?? detectedPlatform;
  const countBn = formatCountPlusBn(verifiedCount);
  const apkUrl = `${origin}/downloads/medhavi-app.apk`;

  const handleShare = async () => {
    const url = `${origin}/download`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "মেধাবী (Medhavi) — মোবাইল ও ডেস্কটপ অ্যাপ",
          text: "১০ম থেকে ৫০তম বিসিএস প্রশ্ন ব্যাংক, লাইভ কুইজ ও এক্সাম ফোকাস মোড সহ মেধাবী অ্যাপ ডাউনলোড করুন:",
          url,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#111827]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>হোমে ফিরুন</span>
          </Link>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  <span>শেয়ার করুন</span>
                </>
              )}
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-10 md:py-16 space-y-12">
        {/* Hero Section */}
        <section className="text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            {activeTab === "desktop" ? (
              <>
                <Monitor className="h-3.5 w-3.5" />
                <span>
                  ডেস্কটপ অ্যাপ (Windows · macOS · Linux) • ভার্সন v
                  {DESKTOP_RELEASE_META.latestVersion}
                </span>
              </>
            ) : (
              <>
                <Smartphone className="h-3.5 w-3.5" />
                <span>
                  অ্যান্ড্রয়েড মোবাইল অ্যাপ • ভার্সন v{APP_RELEASE_META.latestVersion}
                </span>
              </>
            )}
          </div>

          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">
            {activeTab === "desktop"
              ? "মেধাবী (Medhavi) ডেস্কটপ অ্যাপ"
              : "মেধাবী (Medhavi) মোবাইল অ্যাপ"}
          </h1>
          <p className="text-base md:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
            {activeTab === "desktop"
              ? "বড় স্ক্রিনে মনোযোগী বিসিএস ও ব্যাংক জব প্রস্তুতি — এক্সাম ফোকাস মোড, এক-ক্লিক PDF স্কোরকার্ড ও স্বয়ংক্রিয় আপডেট সহ।"
              : "যেকোনো সময়, যেকোনো জায়গায় বিসিএস ও চাকরির সেরা প্রস্তুতির জন্য অফিসিয়াল মোবাইল অ্যাপ ডাউনলোড করুন।"}
          </p>

          {/* Platform Switcher */}
          <div
            role="tablist"
            aria-label="Choose app platform"
            className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "android"}
              onClick={() => setSelectedTab("android")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === "android"
                  ? "bg-white dark:bg-[#111827] text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Smartphone className="h-4 w-4" />
              <span>Android (APK)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "desktop"}
              onClick={() => setSelectedTab("desktop")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === "desktop"
                  ? "bg-white dark:bg-[#111827] text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Monitor className="h-4 w-4" />
              <span>Desktop (Win / Mac / Linux)</span>
            </button>
          </div>

          {activeTab === "android" ? (
            /* Android Download & QR Action Card */
            <div className="pt-4 max-w-xl mx-auto">
              <div className="p-6 md:p-8 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-lg space-y-6">
                <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                  {/* QR Code */}
                  <div className="p-3 bg-white rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs shrink-0 text-center">
                    <QRCodeSVG
                      value={apkUrl}
                      size={140}
                      level="H"
                      bgColor="#ffffff"
                      fgColor="#0f172a"
                    />
                    <span className="block text-[11px] font-medium text-slate-500 mt-2">
                      ক্যামেরা দিয়ে স্ক্যান করুন
                    </span>
                  </div>

                  {/* Direct Action */}
                  <div className="space-y-3 text-center sm:text-left flex-1">
                    <h2 className="font-bold text-lg text-slate-900 dark:text-slate-100">
                      সরাসরি APK ইনস্টল করুন
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      সাইজ: {APP_RELEASE_META.apkSize} • {APP_RELEASE_META.minAndroidVersion}
                    </p>
                    <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      <span
                        className="font-mono truncate max-w-[230px]"
                        title={APP_RELEASE_META.apkSha256}
                      >
                        SHA-256: {APP_RELEASE_META.apkSha256.slice(0, 14)}...
                      </span>
                    </div>

                    <div className="space-y-2 pt-2">
                      <a
                        href={apkUrl}
                        download="medhavi-app.apk"
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
                      >
                        <Download className="h-4 w-4" />
                        APK ডাউনলোড করুন ({APP_RELEASE_META.apkSize})
                      </a>

                      <a
                        href={APP_RELEASE_META.githubReleaseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:underline"
                      >
                        GitHub Release থেকে ডাউনলোড করুন →
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Desktop Download Card */
            <div className="pt-4 max-w-2xl mx-auto">
              <div className="p-6 md:p-8 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-lg space-y-6 text-left">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                  <div className="space-y-1">
                    <h2 className="font-bold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Laptop className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                      <span>Windows ইনস্টলার (Recommended)</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      ভার্সন v{DESKTOP_RELEASE_META.latestVersion} •{" "}
                      {DESKTOP_RELEASE_META.minWindowsVersion} •{" "}
                      {DESKTOP_RELEASE_META.estimatedSize}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>GitHub Releases (Verified)</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <a
                    href={DESKTOP_RELEASE_META.windowsInstallerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/25 transition-all hover:scale-[1.01] active:scale-[0.99]"
                  >
                    <Download className="h-4 w-4" />
                    Windows Setup (.exe)
                  </a>

                  <a
                    href={DESKTOP_RELEASE_META.windowsPortableUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    <Download className="h-4 w-4" />
                    Windows Portable (.exe)
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <a
                    href={DESKTOP_RELEASE_META.macosDmgUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
                  >
                    <span>macOS (.dmg — Apple Silicon / Intel)</span>
                    <Download className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  </a>

                  <a
                    href={DESKTOP_RELEASE_META.linuxAppImageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
                  >
                    <span>Linux (.AppImage / .deb)</span>
                    <Download className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  </a>
                </div>

                <div className="text-center pt-1">
                  <a
                    href={DESKTOP_RELEASE_META.githubReleaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline"
                  >
                    সব রিলিজ ও SHA-256 চেকসাম দেখুন (GitHub Releases) →
                  </a>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* App Highlights */}
        {activeTab === "android" ? (
          <section
            aria-label="Android App Highlights"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4"
          >
            <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <BookOpen className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-sm">১০ম-৫০তম বিসিএস</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {countBn} প্রিলিমিনারি প্রশ্ন ও নির্ভুল বিশদ ব্যাখ্যা।
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="h-10 w-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                <Trophy className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-sm">মডেল টেস্ট ও লিডারবোর্ড</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                সবার সাথে রিয়েল-টাইম স্পিড কুইজ ও র‍্যাংকিং।
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="h-10 w-10 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                <History className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-sm">স্মার্ট ভুল ব্যাংক</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ভুল হওয়া প্রশ্নগুলো আলাদা করে রিভিশন দেওয়ার সুবিধা।
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                <Zap className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-sm">অফলাইন প্রশ্ন ব্যাংক</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                গুরুত্বপূর্ণ প্রশ্ন ও বুকমার্ক ইন্টারনেট ছাড়াই পড়ার সুবিধা।
              </p>
            </div>
          </section>
        ) : (
          <section
            aria-label="Desktop App Highlights"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4"
          >
            <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <Maximize2 className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-sm">এক্সাম ফোকাস মোড</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ফুলস্ক্রিন মডেল টেস্ট ও ভুলবশত উইন্ডো বন্ধ হওয়া থেকে সুরক্ষা।
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                <FileDown className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-sm">এক-ক্লিক PDF এক্সপোর্ট</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                রেজাল্ট স্কোরকার্ড ও গাণিতিক সমাধান পরিচ্ছন্ন A4 PDF হিসেবে সেভ করুন।
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="h-10 w-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                <BookOpen className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-sm">সম্পূর্ণ ওয়েব ও অ্যাডমিন প্যানেল</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {countBn} ভেরিফাইড প্রশ্ন, লাইভ কুইজ, অ্যানালিটিক্স এবং শর্টকাট নেভিগেশন।
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="h-10 w-10 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold">
                <RefreshCw className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-sm">অটো-আপডেট ও সিস্টেম ট্রে</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                নতুন ভার্সন এলে স্বয়ংক্রিয়ভাবে আপডেট এবং ট্রে থেকে দ্রুত এক্সেস।
              </p>
            </div>
          </section>
        )}

        {/* 3 Step Installation Guide */}
        {activeTab === "android" ? (
          <section className="p-6 md:p-8 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-6">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <FileCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <span>মোবাইলে ইনস্টল করার ৩টি সহজ ধাপ</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                গুগল প্লে স্টোরের বাইরে সরাসরি APK ইনস্টল করতে নিচের নিয়ম অনুসরণ করুন:
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <span className="inline-flex h-6 w-6 rounded-full bg-indigo-600 text-white text-xs font-bold items-center justify-center">
                  ১
                </span>
                <h3 className="font-semibold text-sm">APK ডাউনলোড করুন</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  উপরের বাটনে ক্লিক করে <strong>medhavi-app.apk</strong> ফাইলটি ডাউনলোড করুন।
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <span className="inline-flex h-6 w-6 rounded-full bg-indigo-600 text-white text-xs font-bold items-center justify-center">
                  ২
                </span>
                <h3 className="font-semibold text-sm">&quot;Download anyway&quot; চাপুন</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ব্রাউজারে &quot;File might be harmful&quot; আসলে{" "}
                  <strong>Download anyway</strong> বা <strong>অনুমতি দিন</strong> সিলেক্ট করুন।
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <span className="inline-flex h-6 w-6 rounded-full bg-indigo-600 text-white text-xs font-bold items-center justify-center">
                  ৩
                </span>
                <h3 className="font-semibold text-sm">ইনস্টল ও ওপেন করুন</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ডাউনলোড শেষে ফাইলে ক্লিক করে <strong>Install</strong> চাপুন এবং মেধাবী অ্যাপে বিসিএস প্রস্তুতি শুরু করুন!
                </p>
              </div>
            </div>
          </section>
        ) : (
          <section className="p-6 md:p-8 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-6">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <FileCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <span>Windows কম্পিউটারে ইনস্টল করার ৩টি সহজ ধাপ</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                কোনো অ্যাডমিনিস্ট্রেটর পাসওয়ার্ড ছাড়াই সরাসরি আপনার Windows 10/11 পিসিতে ইনস্টল করুন:
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <span className="inline-flex h-6 w-6 rounded-full bg-indigo-600 text-white text-xs font-bold items-center justify-center">
                  ১
                </span>
                <h3 className="font-semibold text-sm">ইনস্টলার ডাউনলোড করুন</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  উপরের <strong>Windows Setup (.exe)</strong> বাটনে ক্লিক করে ইনস্টলার ফাইলটি নামিয়ে নিন।
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <span className="inline-flex h-6 w-6 rounded-full bg-indigo-600 text-white text-xs font-bold items-center justify-center">
                  ২
                </span>
                <h3 className="font-semibold text-sm">SmartScreen অনুমতি দিন</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Windows SmartScreen পপ-আপ এলে <strong>More info</strong> →{" "}
                  <strong>Run anyway</strong> ক্লিক করুন।
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
                <span className="inline-flex h-6 w-6 rounded-full bg-indigo-600 text-white text-xs font-bold items-center justify-center">
                  ৩
                </span>
                <h3 className="font-semibold text-sm">ইনস্টল ও লগইন করুন</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ইনস্টলেশন শেষে ডেস্কটপ শর্টকাট থেকে <strong>Medhavi</strong> চালু করুন এবং Google বা ইমেইল দিয়ে লগইন করুন।
                </p>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
