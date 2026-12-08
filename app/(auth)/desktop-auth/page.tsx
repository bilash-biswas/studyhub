"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { AlertCircle, CheckCircle2, Monitor, ShieldCheck } from "lucide-react";
import {
  auth,
  googleProvider,
  getFriendlyAuthErrorMessage,
} from "@/lib/firebase/auth";
import { validateDesktopAuthParams } from "@/lib/desktop/bridge";
import { useLanguage } from "@/lib/context/language-context";
import { getErrorCode } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function submitCredentialToDesktop(
  port: number,
  state: string,
  payload: { idToken?: string; accessToken?: string; error?: string }
): void {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = `http://127.0.0.1:${port}/callback`;
  form.style.display = "none";

  const fields: Record<string, string> = {
    state,
    ...(payload.idToken ? { idToken: payload.idToken } : {}),
    ...(payload.accessToken ? { accessToken: payload.accessToken } : {}),
    ...(payload.error ? { error: payload.error } : {}),
  };

  for (const [key, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = value;
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
}

function DesktopAuthContent() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();

  const validation = useMemo(
    () =>
      validateDesktopAuthParams(
        searchParams.get("port"),
        searchParams.get("state")
      ),
    [searchParams]
  );

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handedOff, setHandedOff] = useState(false);

  const handleDesktopGoogleLogin = async () => {
    if (!validation.valid || !validation.port || !validation.state) return;

    setError(null);
    setIsLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);

      if (!credential?.idToken && !credential?.accessToken) {
        setError(
          t(
            "গুগল অথেনটিকেশন টোকেন পাওয়া যায়নি। আবার চেষ্টা করুন।",
            "Could not extract Google sign-in token. Please try again."
          )
        );
        setIsLoading(false);
        return;
      }

      setHandedOff(true);
      submitCredentialToDesktop(validation.port, validation.state, {
        idToken: credential.idToken,
        accessToken: credential.accessToken,
      });
    } catch (err: unknown) {
      setError(getFriendlyAuthErrorMessage(getErrorCode(err)));
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-200/40 dark:shadow-none">
      <CardHeader className="space-y-2 text-center pb-4">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center">
          <Monitor className="h-6 w-6" />
        </div>
        <CardTitle className="text-xl font-bold tracking-tight">
          {t("মেধাবী ডেস্কটপ অ্যাপে সাইন ইন", "Sign in to Medhavi Desktop")}
        </CardTitle>
        <CardDescription>
          {t(
            "নিরাপদ গুগল সাইন-ইন সম্পন্ন করে স্বয়ংক্রিয়ভাবে ডেস্কটপ অ্যাপে ফিরে যান।",
            "Complete secure Google authentication in your browser to sign in to Medhavi Desktop."
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!validation.valid ? (
          <div className="flex items-start gap-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-3.5 text-xs text-amber-800 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{validation.error}</span>
          </div>
        ) : handedOff ? (
          <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 p-3.5 text-xs text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              {t(
                "ডেস্কটপ অ্যাপে নিরাপদে লগইন তথ্য পাঠানো হচ্ছে...",
                "Returning you securely to Medhavi Desktop..."
              )}
            </span>
          </div>
        ) : (
          <>
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/50 p-3 text-xs text-red-600 dark:text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="button"
              className="w-full h-11 font-semibold gap-2.5 bg-indigo-600 hover:bg-indigo-700 text-white"
              onClick={handleDesktopGoogleLogin}
              isLoading={isLoading}
            >
              {!isLoading && (
                <svg className="h-4 w-4 bg-white rounded-full p-0.5" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
              )}
              {t("গুগল দিয়ে চালিয়ে যান", "Continue with Google")}
            </Button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {t(
                  "লোকাল লুপব্যাক (127.0.0.1) এবং এককালীন সিকিউরিটি টোকেন দ্বারা সুরক্ষিত",
                  "Protected via local loopback handoff and single-use security state"
                )}
              </span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function DesktopAuthPage() {
  return (
    <Suspense
      fallback={
        <div className="h-72 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
      }
    >
      <DesktopAuthContent />
    </Suspense>
  );
}
