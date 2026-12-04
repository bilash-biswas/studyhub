import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, Download, Home, Layers } from "lucide-react";

export const metadata: Metadata = {
  title: "পৃষ্ঠা পাওয়া যায়নি (404)",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B0F19] px-4 py-16">
      <div className="max-w-lg w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center shadow-sm space-y-5">
        <div className="inline-flex items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 px-4 py-2 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
          404
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          দুঃখিত, এই পৃষ্ঠাটি পাওয়া যায়নি
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          আপনি যে লিংকটি খুঁজছেন সেটি সরানো হয়েছে অথবা ভুল ঠিকানা দিয়েছেন। নিচের জনপ্রিয় বিভাগগুলো থেকে প্রস্তুতি শুরু করুন।
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold transition-colors"
          >
            <Home className="h-4 w-4" />
            <span>হোমপেজ</span>
          </Link>
          <Link
            href="/question-bank"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 px-4 py-2.5 text-sm font-semibold transition-colors"
          >
            <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>প্রশ্ন ব্যাংক</span>
          </Link>
          <Link
            href="/bcs"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 px-4 py-2.5 text-sm font-semibold transition-colors"
          >
            <Layers className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>১০ম–৫০তম বিসিএস</span>
          </Link>
          <Link
            href="/download"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 px-4 py-2.5 text-sm font-semibold transition-colors"
          >
            <Download className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>অ্যান্ড্রয়েড APK</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
