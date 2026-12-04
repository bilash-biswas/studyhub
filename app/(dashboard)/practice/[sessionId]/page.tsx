"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Question,
  Exam,
  Subject,
  AttemptAnswer,
  MockTest,
  QuestionDifficulty,
  getErrorMessage,
} from "@/types";
import { getQuestions, getQuestionsByIds, QuestionFilters } from "@/lib/services/question-service";
import { selectQuestions } from "@/lib/calculations/question-selection";
import { getExamById } from "@/lib/services/exam-service";
import { getSubjectById } from "@/lib/services/subject-service";
import { recordAttempt } from "@/lib/services/attempt-service";
import { useAuth } from "@/hooks/useAuth";
import { QuestionRunner } from "@/components/practice/question-runner";
import { ExamRunner } from "@/components/exams/exam-runner";
import { QuestionCardSkeleton } from "@/components/ui/skeletons";
import { Button } from "@/components/ui/button";
import { ArrowLeft, AlertCircle } from "lucide-react";

interface StoredSessionConfig {
  examId?: string;
  subjectId?: string;
  batchTag?: string;
  tag?: string;
  title?: string;
  difficulty?: QuestionDifficulty | "all";
  count: number;
  feedbackMode: "instant" | "exam";
  durationMinutes?: number;
  correctMark?: number;
  wrongMark?: number;
  questionIds?: string[];
}

export default function PracticeSessionPage() {
  const params = useParams();
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const sessionId = params.sessionId as string;

  const [questions, setQuestions] = useState<Question[]>([]);
  const [exam, setExam] = useState<Exam | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [sessionConfig, setSessionConfig] = useState<StoredSessionConfig>({
    examId: "exam_bcs",
    difficulty: "all",
    count: 10,
    feedbackMode: "instant",
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    async function initSession() {
      setLoading(true);
      setErrorMsg(null);
      try {
        let config: StoredSessionConfig = {
          examId: "exam_bcs",
          difficulty: "all",
          count: 10,
          feedbackMode: "instant",
        };

        if (typeof window !== "undefined") {
          const stored = sessionStorage.getItem(`session_${sessionId}`);
          if (stored) {
            try {
              config = { ...config, ...JSON.parse(stored) };
            } catch (e) {
              console.error("Failed to parse stored session config", e);
            }
          }
        }

        setSessionConfig(config);

        if (config.examId) {
          const ex = await getExamById(config.examId);
          setExam(ex);
        }
        if (config.subjectId) {
          const sub = await getSubjectById(config.subjectId);
          setSubject(sub);
        }

        if (Array.isArray(config.questionIds) && config.questionIds.length > 0) {
          const targeted = await getQuestionsByIds(config.questionIds);
          const verifiedTargeted = targeted.filter((q) => q.adminVerified === true);
          if (verifiedTargeted.length === 0) {
            setErrorMsg("Could not load the targeted practice questions.");
          } else {
            setQuestions(verifiedTargeted);
          }
        } else {
          const activeTag = config.tag || config.batchTag;
          const filters: QuestionFilters = { status: "published", adminVerified: true };
          if (config.examId) filters.examId = config.examId;
          if (config.subjectId) filters.subjectId = config.subjectId;
          if (activeTag) filters.tag = activeTag;
          if (config.difficulty && config.difficulty !== "all") {
            filters.difficulty = config.difficulty;
          }

          const res = await getQuestions(filters, Math.max(80, config.count * 2));

          const selected = selectQuestions(res.questions, {
            count: config.count,
            examId: config.examId,
            subjectId: config.subjectId,
            difficulty: config.difficulty,
            tags: activeTag ? [activeTag] : undefined,
          });

          if (selected.length === 0) {
            setErrorMsg("No verified questions found matching your selected criteria. Try another subject or filter.");
          } else {
            setQuestions(selected);
          }
        }
      } catch (err: unknown) {
        console.error("Session initialization failed:", err);
        setErrorMsg(getErrorMessage(err, "Failed to load practice questions."));
      } finally {
        setLoading(false);
      }
    }

    initSession();
  }, [sessionId]);

  const isTimedExamSession =
    sessionConfig.feedbackMode === "exam" &&
    typeof sessionConfig.durationMinutes === "number" &&
    sessionConfig.durationMinutes > 0;

  const syntheticMockTest = useMemo<MockTest | null>(() => {
    if (!isTimedExamSession) return null;
    return {
      id: sessionId,
      examId: sessionConfig.examId || "exam_bcs",
      title:
        sessionConfig.title ||
        exam?.name ||
        "Timed Official Model Examination",
      durationMinutes: sessionConfig.durationMinutes || 120,
      totalQuestions: questions.length,
      questionIds: questions.map((q) => q.id),
      correctMark: sessionConfig.correctMark ?? 1,
      wrongMark: sessionConfig.wrongMark ?? 0.5,
      passPercentage: 50,
      isPublished: true,
      createdAt: null,
      updatedAt: null,
    };
  }, [isTimedExamSession, sessionId, sessionConfig, exam?.name, questions]);

  const handleComplete = async (answers: AttemptAnswer[], durationSeconds: number) => {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/practice/${sessionId}`)}`);
      return;
    }

    setSubmitError(null);
    try {
      const attemptId = await recordAttempt({
        userId: user.uid,
        displayName: profile?.name || user.displayName || "Candidate",
        photoURL: profile?.photoURL || user.photoURL || null,
        examId: exam?.id || sessionConfig.examId,
        subjectId: subject?.id,
        mockTestId: isTimedExamSession ? sessionId : undefined,
        mode: isTimedExamSession ? "exam" : "practice",
        answers,
        durationSeconds,
        correctMark: sessionConfig.correctMark ?? 1,
        wrongMark: isTimedExamSession ? (sessionConfig.wrongMark ?? 0.5) : 0,
      });

      await refreshProfile();

      if (typeof window !== "undefined") {
        sessionStorage.removeItem(`session_${sessionId}`);
      }

      router.push(`/results/${attemptId}`);
    } catch (err: unknown) {
      console.error("Failed to record attempt:", err);
      setSubmitError(getErrorMessage(err, "Failed to save attempt. Please try again."));
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4" role="status" aria-label="Preparing practice questions">
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-5 w-44 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 shimmer-wave" />
            <div className="h-3.5 w-32 rounded-md bg-slate-200/80 dark:bg-slate-800/80 shimmer-wave" />
          </div>
          <div className="h-8 w-20 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 shimmer-wave" />
        </div>
        <QuestionCardSkeleton count={1} />
      </div>
    );
  }

  if (errorMsg || questions.length === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <div className="h-12 w-12 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 mx-auto flex items-center justify-center">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold">No Questions Available</h2>
        <p className="text-xs text-slate-500">{errorMsg || "Please adjust your practice filters."}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(isTimedExamSession ? "/exams" : "/practice")}
          className="text-xs gap-1.5"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isTimedExamSession ? "Back to Mock Exams" : "Back to Practice Setup"}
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

      {syntheticMockTest ? (
        <ExamRunner
          test={syntheticMockTest}
          questions={questions}
          onComplete={handleComplete}
          onExit={() => router.push("/exams")}
        />
      ) : (
        <QuestionRunner
          questions={questions}
          feedbackMode={sessionConfig.feedbackMode}
          onComplete={handleComplete}
          examTitle={exam?.name}
          subjectTitle={subject?.name}
          onExit={() => router.push("/practice")}
        />
      )}
    </div>
  );
}
