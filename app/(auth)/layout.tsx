import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/auth-shell";

export const metadata: Metadata = {
  title: "অ্যাকাউন্ট লগইন ও রেজিস্ট্রেশন",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthShell>{children}</AuthShell>;
}
