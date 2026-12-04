import type { Metadata, Viewport } from "next";
import { Inter, Hind_Siliguri } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";
import { AuthProvider } from "@/lib/context/auth-context";
import { ThemeProvider } from "@/lib/context/theme-context";
import { LanguageProvider } from "@/lib/context/language-context";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  formatCountPlusBn,
  formatCountPlusEn,
} from "@/lib/constants/site";
import { getCachedTotalVerifiedQuestionCount } from "@/lib/server/public-data";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  variable: "--font-bengali",
  weight: ["400", "500", "600", "700"],
  subsets: ["bengali"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#4F46E5",
};

export async function generateMetadata(): Promise<Metadata> {
  const verifiedCount = await getCachedTotalVerifiedQuestionCount();
  const countBn = formatCountPlusBn(verifiedCount);
  const countEn = formatCountPlusEn(verifiedCount);

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${SITE_NAME} — বিসিএস প্রশ্ন ব্যাংক, মডেল টেস্ট ও চাকরি প্রস্তুতি`,
      template: `%s | ${SITE_NAME}`,
    },
    description: `১০ম থেকে ৫০তম বিসিএসের ${countBn} ভেরিফাইড প্রশ্ন ব্যাংক, বিস্তারিত ব্যাখ্যা, লাইভ কুইজ, ব্যাংক জব ও সরকারি চাকরির পূর্ণাঙ্গ অনলাইন প্রস্তুতি প্ল্যাটফর্ম। Complete BCS Preliminary (${countEn} Verified MCQs), Bank Job & Govt Career Preparation Platform in Bangladesh.`,
    keywords: [
      "মেধাবী",
      "Medhavi",
      "বিসিএস প্রশ্ন ব্যাংক",
      "১০ম থেকে ৫০তম বিসিএস প্রশ্ন ও সমাধান",
      "বিসিএস প্রিলিমিনারি প্রস্তুতি",
      "ব্যাংক জব প্রস্তুতি",
      "প্রাইমারি শিক্ষক নিয়োগ প্রস্তুতি",
      "সরকারি চাকরি প্রস্তুতি অ্যাপ",
      "BCS Question Bank",
      "10th to 50th BCS Questions with Solution",
      "BCS Preliminary Mock Test",
      "Bank Job MCQ Bangladesh",
      "BPSC Exam Preparation",
    ],
    authors: [{ name: "Medhavi Team", url: SITE_URL }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      title: `${SITE_NAME} — ১০ম–৫০তম বিসিএস প্রশ্ন ব্যাংক ও মডেল টেস্ট`,
      description: `${countBn} বিসিএস প্রিলিমিনারি প্রশ্ন ও সমাধান, কাস্টম অনুশীলন, লাইভ কুইজ এবং অ্যান্ড্রয়েড মোবাইল অ্যাপ — সম্পূর্ণ বিনামূল্যে।`,
      url: SITE_URL,
      siteName: SITE_NAME,
      locale: "bn_BD",
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${SITE_NAME} — ১০ম–৫০তম বিসিএস প্রশ্ন ব্যাংক ও মডেল টেস্ট`,
      description: `${countBn} বিসিএস প্রিলিমিনারি প্রশ্ন ও সমাধান, কাস্টম অনুশীলন, লাইভ কুইজ এবং অ্যান্ড্রয়েড অ্যাপ।`,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("medhavi_theme")||localStorage.getItem("studyhub_theme");var d=t==="dark"||((!t||t==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="bn"
      className={`${inter.variable} ${hindSiliguri.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground antialiased selection:bg-indigo-100 selection:text-indigo-900 dark:selection:bg-indigo-900 dark:selection:text-indigo-100">
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>{children}</AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
