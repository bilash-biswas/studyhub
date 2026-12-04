"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  HelpCircle,
  FolderTree,
  BookOpen,
  Users,
  FileCheck2,
  TrendingUp,
  PlusCircle,
  Sparkles,
  Bell,
  BarChart,
} from "lucide-react";
import { getErrorMessage } from "@/types";
import { getExams } from "@/lib/services/exam-service";
import { getQuestionStats, seedSampleQuestions } from "@/lib/services/question-service";
import { seedDefaultCatalogs } from "@/lib/services/seed-catalogs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [examCount, setExamCount] = useState(0);
  const [questionCount, setQuestionCount] = useState(0);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [unverifiedCount, setUnverifiedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const [exams, qStats] = await Promise.all([
        getExams(true),
        getQuestionStats(),
      ]);
      setExamCount(exams.length);
      setQuestionCount(qStats.totalCount);
      setVerifiedCount(qStats.verifiedCount);
      setUnverifiedCount(qStats.unverifiedCount);
    } catch (err) {
      console.error("Failed to fetch admin dashboard stats:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchStats();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchStats]);

  const handleSeedDefaults = async () => {
    setIsSeeding(true);
    setSeedMessage(null);
    try {
      const catRes = await seedDefaultCatalogs();
      const qRes = await seedSampleQuestions(user?.uid || "admin");
      if (catRes.examCount === 0 && catRes.subjectCount === 0 && qRes === 0) {
        setSeedMessage("All default exams, subjects, and sample questions already exist — nothing new seeded.");
      } else {
        setSeedMessage(`Seeded ${catRes.examCount} exams, ${catRes.subjectCount} subjects, and ${qRes} sample questions!`);
      }
      await fetchStats();
    } catch (err: unknown) {
      setSeedMessage(`Seeding error: ${getErrorMessage(err, "Failed")}`);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            System Administration
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage question banks, exams, curricula, and system parameters.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSeedDefaults}
            isLoading={isSeeding}
            className="text-xs gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            Seed Default Curricula & Questions
          </Button>

          <Link href="/admin/questions/new">
            <Button variant="primary" size="sm" className="text-xs gap-1.5">
              <PlusCircle className="h-3.5 w-3.5" />
              Add Question
            </Button>
          </Link>
        </div>
      </div>

      {seedMessage && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs">
          {seedMessage}
        </div>
      )}

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Questions</p>
              <h3 className="text-2xl font-bold mt-1 text-slate-900 dark:text-slate-100">
                {loading ? "..." : questionCount.toLocaleString()}
              </h3>
              {!loading && (
                <div className="mt-1 space-y-0.5">
                  <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    {verifiedCount.toLocaleString()} Admin Verified
                  </p>
                  {unverifiedCount > 0 && (
                    <Link
                      href="/admin/questions?verified=false"
                      className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline block"
                    >
                      {unverifiedCount.toLocaleString()} Pending Manual Review →
                    </Link>
                  )}
                </div>
              )}
            </div>
            <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <HelpCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Exam Tracks</p>
              <h3 className="text-2xl font-bold mt-1 text-slate-900 dark:text-slate-100">
                {loading ? "..." : examCount}
              </h3>
            </div>
            <div className="h-10 w-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <FolderTree className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Infrastructure</p>
              <h3 className="text-sm font-bold mt-2 text-emerald-600 dark:text-emerald-400">
                Firebase Spark Plan
              </h3>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">User Mode</p>
              <h3 className="text-sm font-bold mt-2 text-indigo-600 dark:text-indigo-400 capitalize">
                Administrator
              </h3>
            </div>
            <div className="h-10 w-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Navigation Panels covering all Admin Modules */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <Link href="/admin/questions" className="group">
          <Card className="h-full hover:border-indigo-400/60 dark:hover:border-indigo-600/60 transition-all">
            <CardHeader className="pb-3">
              <div className="h-9 w-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-2">
                <HelpCircle className="h-5 w-5" />
              </div>
              <CardTitle className="text-base font-semibold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Question Management
              </CardTitle>
              <CardDescription className="text-xs">
                Create, filter, publish, and verify MCQs with Bengali Unicode and KaTeX equations.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/admin/exams" className="group">
          <Card className="h-full hover:border-sky-400/60 dark:hover:border-sky-600/60 transition-all">
            <CardHeader className="pb-3">
              <div className="h-9 w-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-2">
                <FolderTree className="h-5 w-5" />
              </div>
              <CardTitle className="text-base font-semibold group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                Exam Categories
              </CardTitle>
              <CardDescription className="text-xs">
                Configure BCS, Bank Job, Primary & Govt Jobs, and recruitment tracks.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/admin/subjects" className="group">
          <Card className="h-full hover:border-emerald-400/60 dark:hover:border-emerald-600/60 transition-all">
            <CardHeader className="pb-3">
              <div className="h-9 w-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2">
                <BookOpen className="h-5 w-5" />
              </div>
              <CardTitle className="text-base font-semibold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Subject Curricula
              </CardTitle>
              <CardDescription className="text-xs">
                Manage syllabus subjects, descriptions, and sequence ordering.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/admin/mock-tests" className="group">
          <Card className="h-full hover:border-indigo-400/60 dark:hover:border-indigo-600/60 transition-all">
            <CardHeader className="pb-3">
              <div className="h-9 w-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-2">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <CardTitle className="text-base font-semibold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Mock Tests
              </CardTitle>
              <CardDescription className="text-xs">
                Publish or draft timed model examinations with custom negative marking rules.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/admin/notifications" className="group">
          <Card className="h-full hover:border-orange-400/60 dark:hover:border-orange-600/60 transition-all">
            <CardHeader className="pb-3">
              <div className="h-9 w-9 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center mb-2">
                <Bell className="h-5 w-5" />
              </div>
              <CardTitle className="text-base font-semibold group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                Push Notifications & Streak Targeting
              </CardTitle>
              <CardDescription className="text-xs">
                Send push alerts to mobile & web apps and target candidates by streak cohorts.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/admin/users" className="group">
          <Card className="h-full hover:border-purple-400/60 dark:hover:border-purple-600/60 transition-all">
            <CardHeader className="pb-3">
              <div className="h-9 w-9 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-2">
                <Users className="h-5 w-5" />
              </div>
              <CardTitle className="text-base font-semibold group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                Users & Roles
              </CardTitle>
              <CardDescription className="text-xs">
                Review registered candidates, inspect streaks, and manage administrator roles.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/admin/reports" className="group">
          <Card className="h-full hover:border-teal-400/60 dark:hover:border-teal-600/60 transition-all">
            <CardHeader className="pb-3">
              <div className="h-9 w-9 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-2">
                <BarChart className="h-5 w-5" />
              </div>
              <CardTitle className="text-base font-semibold group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                Reports & Syllabus Coverage
              </CardTitle>
              <CardDescription className="text-xs">
                Monitor verification progress per subject and jump directly into review queues.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  );
}
