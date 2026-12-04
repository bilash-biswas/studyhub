"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { MockTest, Question, AttemptAnswer, getErrorMessage } from "@/types";
import { getMockTestById } from "@/lib/services/mock-test-service";
import { getQuestionsByIds, getQuestions } from "@/lib/services/question-service";
import { recordAttempt } from "@/lib/services/attempt-service";
import { useAuth } from "@/hooks/useAuth";
import { ExamRunner } from "@/components/exams/exam-runner";
import { QuestionCardSkeleton } from "@/components/ui/skeletons";
import { Button } from "@/components/ui/button";
import { ArrowLeft, AlertCircle } from "lucide-react";

export default function TimedExamPage() {
  const params = useParams();
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const testId = params.examId as string;

  const [mockTest, setMockTest] = useState<MockTest | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    async function initExam() {
      if (!testId) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const test = await getMockTestById(testId);
        if (!test) {
          setErrorMsg("Mock examination not found.");
          return;
        }
        setMockTest(test);

        let qList: Question[] = [];
        if (test.questionIds && test.questionIds.length > 0) {
          const loaded = await getQuestionsByIds(test.questionIds);
          qList = loaded.filter((q) => q.adminVerified === true);
        }

        if (qList.length === 0) {
          const batchMatch = test.id.match(/^mock_bcs_(\d+(?:st|nd|rd|th))$/i);
          const batchTag = batchMatch ? `${batchMatch[1].toLowerCase()}-bcs` : undefined;
          const res = await getQuestions(
            { examId: test.examId, tag: batchTag, status: "published", adminVerified: true },
            Math.max(test.totalQuestions, 100)
          );
          qList = res.questions.slice(0, test.totalQuestions);
        }

        if (qList.length === 0) {
          setErrorMsg("No verified questions available for this mock examination yet.");
        } else {
          setQuestions(qList);
        }
      } catch (err: unknown) {
        console.error("Failed to load exam session:", err);
        setErrorMsg(getErrorMessage(err, "Error loading examination."));
      } finally {
        setLoading(false);
      }
    }

    initExam();
  }, [testId]);

  const handleComplete = async (answers: AttemptAnswer[], durationSeconds: number) => {
    if (!user || !mockTest) {
      router.push(`/login?redirect=${encodeURIComponent(`/exams/${testId}`)}`);
      return;
    }

    setSubmitError(null);
    try {
      const attemptId = await recordAttempt({
        userId: user.uid,
        displayName: profile?.name || user.displayName || "Candidate",
        photoURL: profile?.photoURL || user.photoURL || null,
        examId: mockTest.examId,
        mockTestId: mockTest.id,
        mode: "exam",
        answers,
        durationSeconds,
        correctMark: mockTest.correctMark,
        wrongMark: mockTest.wrongMark,
      });

      await refreshProfile();
      router.push(`/results/${attemptId}`);
    } catch (err: unknown) {
      console.error("Failed to record exam attempt:", err);
      setSubmitError(getErrorMessage(err, "Error submitting exam. Please try again."));
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4" role="status" aria-label="Preparing timed examination session">
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-5 w-48 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 shimmer-wave" />
            <div className="h-3.5 w-32 rounded-md bg-slate-200/80 dark:bg-slate-800/80 shimmer-wave" />
          </div>
          <div className="h-8 w-20 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 shimmer-wave" />
        </div>
        <QuestionCardSkeleton count={1} />
      </div>
    );
  }

  if (errorMsg || !mockTest || questions.length === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <div className="h-12 w-12 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 mx-auto flex items-center justify-center">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold">Exam Unavailable</h2>
        <p className="text-xs text-slate-500">{errorMsg || "Unable to start exam session."}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/exams")}
          className="text-xs gap-1.5"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Mock Tests
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {submitError && (
        <div className="max-w-4xl mx-auto p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}
      <ExamRunner
        test={mockTest}
        questions={questions}
        onComplete={handleComplete}
        onExit={() => router.push("/exams")}
      />
    </div>
  );
}
