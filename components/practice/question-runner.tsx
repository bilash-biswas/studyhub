"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  RotateCcw,
  Send,
  Check,
  X,
  Copy,
  LogOut,
} from "lucide-react";
import { Question, AttemptAnswer } from "@/types";
import { MathText } from "@/components/ui/math-text";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { toggleBookmark, isQuestionBookmarked } from "@/lib/services/bookmark-service";
import {
  getOptionContainerStyles,
  getOptionBadgeStyles,
  getPaletteButtonStyles,
  OptionState,
  PaletteState,
} from "@/lib/mcq-styles";

interface QuestionRunnerProps {
  questions: Question[];
  feedbackMode: "instant" | "exam";
  onComplete: (answers: AttemptAnswer[], durationSeconds: number) => Promise<void>;
  examTitle?: string;
  subjectTitle?: string;
  onExit?: () => void;
}

export function QuestionRunner({
  questions,
  feedbackMode,
  onComplete,
  examTitle,
  subjectTitle,
  onExit,
}: QuestionRunnerProps) {
  const { user } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [markedQuestions, setMarkedQuestions] = useState<Record<string, boolean>>({});
  const [bookmarkedMap, setBookmarkedMap] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [copiedExplanation, setCopiedExplanation] = useState(false);

  const startTimeRef = useRef<number>(0);
  const questionStartTimeRef = useRef<number>(0);
  const timePerQuestionRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const now = Date.now();
    startTimeRef.current = now;
    questionStartTimeRef.current = now;
  }, []);

  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;

  const handleIndexChange = useCallback(
    (newIndex: number) => {
      if (newIndex < 0 || newIndex >= totalQuestions || newIndex === currentIndex || !currentQuestion) return;

      const now = Date.now();
      const timeSpent = questionStartTimeRef.current > 0
        ? Math.max(1, Math.round((now - questionStartTimeRef.current) / 1000))
        : 1;
      timePerQuestionRef.current[currentQuestion.id] =
        (timePerQuestionRef.current[currentQuestion.id] || 0) + timeSpent;

      questionStartTimeRef.current = now;
      setCurrentIndex(newIndex);
    },
    [totalQuestions, currentIndex, currentQuestion]
  );

  const handleOptionSelect = useCallback(
    (optionId: string) => {
      if (!currentQuestion || isSubmitting) return;
      if (feedbackMode === "instant" && selectedAnswers[currentQuestion.id]) {
        return;
      }

      setSelectedAnswers((prev) => ({
        ...prev,
        [currentQuestion.id]: optionId,
      }));
    },
    [currentQuestion, isSubmitting, feedbackMode, selectedAnswers]
  );

  const handleClearSelection = useCallback(() => {
    if (feedbackMode === "instant" || !currentQuestion) return;
    setSelectedAnswers((prev) => {
      const copy = { ...prev };
      delete copy[currentQuestion.id];
      return copy;
    });
  }, [feedbackMode, currentQuestion]);

  const handleToggleMark = useCallback(() => {
    if (!currentQuestion) return;
    setMarkedQuestions((prev) => ({
      ...prev,
      [currentQuestion.id]: !prev[currentQuestion.id],
    }));
  }, [currentQuestion]);

  const handleToggleBookmark = useCallback(async () => {
    if (!user || !currentQuestion) return;
    try {
      const newStatus = await toggleBookmark(user.uid, currentQuestion.id);
      setBookmarkedMap((prev) => ({
        ...prev,
        [currentQuestion.id]: newStatus,
      }));
    } catch (err) {
      console.error("Bookmark toggle failed:", err);
    }
  }, [user, currentQuestion]);

  // Keyboard Navigation & Escape modal close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showConfirmModal && !isSubmitting) {
          setShowConfirmModal(false);
        }
        return;
      }

      const target = e.target as HTMLElement;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable ||
        showConfirmModal ||
        isSubmitting
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      const keyMap: Record<string, number> = {
        "1": 0, a: 0,
        "2": 1, b: 1,
        "3": 2, c: 2,
        "4": 3, d: 3,
        "5": 4, e: 4,
      };

      if (key in keyMap) {
        const optIdx = keyMap[key];
        if (currentQuestion && currentQuestion.options[optIdx]) {
          e.preventDefault();
          handleOptionSelect(currentQuestion.options[optIdx].id);
        }
        return;
      }

      if (e.key === "ArrowRight" || key === "n") {
        if (currentIndex < totalQuestions - 1) {
          e.preventDefault();
          handleIndexChange(currentIndex + 1);
        }
        return;
      }

      if (e.key === "ArrowLeft" || key === "p") {
        if (currentIndex > 0) {
          e.preventDefault();
          handleIndexChange(currentIndex - 1);
        }
        return;
      }

      if (key === "f") {
        e.preventDefault();
        handleToggleMark();
        return;
      }

      if (key === "m") {
        e.preventDefault();
        handleToggleBookmark();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentIndex,
    totalQuestions,
    currentQuestion,
    showConfirmModal,
    isSubmitting,
    handleOptionSelect,
    handleIndexChange,
    handleToggleMark,
    handleToggleBookmark,
  ]);

  // Check bookmark status for current question
  useEffect(() => {
    let active = true;
    async function checkCurrentBookmark() {
      if (!user || !currentQuestion) return;
      if (bookmarkedMap[currentQuestion.id] === undefined) {
        const isBm = await isQuestionBookmarked(user.uid, currentQuestion.id);
        if (active) {
          setBookmarkedMap((prev) => ({ ...prev, [currentQuestion.id]: isBm }));
        }
      }
    }
    checkCurrentBookmark();
    return () => {
      active = false;
    };
  }, [currentQuestion, user, bookmarkedMap]);

  const handleSubmitSession = async () => {
    if (!currentQuestion || isSubmitting) return;
    setIsSubmitting(true);
    const now = Date.now();
    const timeSpent = questionStartTimeRef.current > 0
      ? Math.max(1, Math.round((now - questionStartTimeRef.current) / 1000))
      : 1;
    timePerQuestionRef.current[currentQuestion.id] =
      (timePerQuestionRef.current[currentQuestion.id] || 0) + timeSpent;

    const totalDurationSeconds = startTimeRef.current > 0
      ? Math.max(1, Math.round((now - startTimeRef.current) / 1000))
      : 1;

    const attemptAnswers: AttemptAnswer[] = questions.map((q) => {
      const chosen = selectedAnswers[q.id] || null;
      const isCorrect = chosen === q.correctOptionId;
      return {
        questionId: q.id,
        subjectId: q.subjectId,
        selectedOptionId: chosen,
        correctOptionId: q.correctOptionId,
        isCorrect,
        timeSpentSeconds: timePerQuestionRef.current[q.id] || 0,
        tags: q.tags,
      };
    });

    try {
      await onComplete(attemptAnswers, totalDurationSeconds);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!currentQuestion) {
    return (
      <div className="p-8 text-center text-xs text-slate-500">
        No questions available for this practice session.
      </div>
    );
  }

  const currentSelectedOptionId = selectedAnswers[currentQuestion.id];
  const isCurrentAnswered = Boolean(currentSelectedOptionId);
  const isCurrentMarked = Boolean(markedQuestions[currentQuestion.id]);
  const isCurrentBookmarked = Boolean(bookmarkedMap[currentQuestion.id]);
  const answeredCount = Object.keys(selectedAnswers).length;
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            {onExit && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onExit}
                aria-label="Exit practice"
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 h-8 px-2"
              >
                <LogOut className="h-3.5 w-3.5 mr-1" />
                Exit
              </Button>
            )}
            <div>
              <div className="flex items-center gap-2">
                {examTitle && (
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {examTitle}
                  </span>
                )}
                {subjectTitle && (
                  <>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <span className="text-slate-500 dark:text-slate-400">{subjectTitle}</span>
                  </>
                )}
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-[#818CF8] font-medium capitalize">
                  {feedbackMode === "instant" ? "Instant Feedback" : "Exam Mode"}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Question {currentIndex + 1} of {totalQuestions} ({answeredCount} answered)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleBookmark}
              aria-label={isCurrentBookmarked ? "Remove Bookmark" : "Bookmark Question"}
              className={`p-2 rounded-lg border text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
                isCurrentBookmarked
                  ? "bg-[#EEF2FF] border-[#4F46E5] text-[#4F46E5] dark:bg-[#312E81] dark:border-[#818CF8] dark:text-[#A5B4FC]"
                  : "border-slate-200 dark:border-slate-800 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
              title={isCurrentBookmarked ? "Remove Bookmark" : "Bookmark Question"}
            >
              <Bookmark className={`h-4 w-4 ${isCurrentBookmarked ? "fill-current" : ""}`} />
              <span className="hidden sm:inline">
                {isCurrentBookmarked ? "Bookmarked" : "Bookmark"}
              </span>
            </button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowConfirmModal(true)}
              className="text-xs gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              Submit Practice
            </Button>
          </div>
        </div>

        <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
          <div
            className="bg-[#4F46E5] dark:bg-[#818CF8] h-full transition-all duration-300 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Main Runner Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Question {currentIndex + 1}
              </span>
              <div className="flex items-center gap-2">
                <span className="capitalize">{currentQuestion.difficulty}</span>
                {currentQuestion.year && <span>({currentQuestion.year})</span>}
              </div>
            </div>

            <div className="text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
              <MathText text={currentQuestion.question} />
            </div>

            {currentQuestion.imageUrl && (
              <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 max-h-64 flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-2">
                <Image
                  src={currentQuestion.imageUrl}
                  alt="Question diagram"
                  width={640}
                  height={360}
                  unoptimized
                  className="w-auto h-auto max-h-60 object-contain"
                />
              </div>
            )}

            <div className="space-y-3 pt-2">
              {currentQuestion.options.map((option) => {
                const isSelected = currentSelectedOptionId === option.id;
                let optionState: OptionState = "normal";

                if (feedbackMode === "instant" && isCurrentAnswered) {
                  if (option.id === currentQuestion.correctOptionId) {
                    optionState = "correct";
                  } else if (isSelected) {
                    optionState = "wrong";
                  }
                } else if (isSelected) {
                  optionState = "selected";
                }

                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleOptionSelect(option.id)}
                    className={`w-full text-left p-3.5 sm:p-4 rounded-xl border flex items-center gap-3 transition-all cursor-pointer ${getOptionContainerStyles(
                      optionState
                    )}`}
                  >
                    <span
                      className={`h-7 w-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 uppercase transition-colors ${getOptionBadgeStyles(
                        optionState
                      )}`}
                    >
                      {option.id}
                    </span>

                    <div className="flex-1 text-xs sm:text-sm leading-relaxed">
                      <MathText text={option.text} />
                    </div>

                    {feedbackMode === "instant" && isCurrentAnswered && (
                      <>
                        {option.id === currentQuestion.correctOptionId && (
                          <div className="h-6 w-6 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <Check className="h-4 w-4" />
                          </div>
                        )}
                        {isSelected && option.id !== currentQuestion.correctOptionId && (
                          <div className="h-6 w-6 rounded-full bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                            <X className="h-4 w-4" />
                          </div>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {feedbackMode === "instant" && isCurrentAnswered && (
              <div className="p-4 rounded-r-xl border-l-3 border-indigo-500 bg-slate-50/90 dark:bg-slate-900/40 border-y border-r border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-800 dark:text-slate-200 space-y-2 mt-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between gap-2 font-bold text-indigo-700 dark:text-indigo-400">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {currentSelectedOptionId === currentQuestion.correctOptionId
                        ? "Correct Answer! চমৎকার!"
                        : "Incorrect. সঠিক উত্তর পর্যালোচনা করুন:"}
                    </span>
                  </div>
                  {currentQuestion.explanation && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(currentQuestion.explanation || "");
                        setCopiedExplanation(true);
                        setTimeout(() => setCopiedExplanation(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="সমাধান কপি করুন"
                    >
                      {copiedExplanation ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">কপি হয়েছে</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>কপি</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                {currentQuestion.explanation ? (
                  <div className="leading-relaxed pt-1">
                    <MathText text={currentQuestion.explanation} />
                  </div>
                ) : (
                  <p className="text-slate-500 italic">No explanation provided for this question.</p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleIndexChange(currentIndex - 1)}
                disabled={currentIndex === 0}
                className="text-xs gap-1"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleToggleMark}
                className={`text-xs gap-1 ${
                  isCurrentMarked
                    ? "border-[#F59E0B] text-[#B45309] bg-[#FFFBEB] dark:bg-[#451A03] dark:text-[#FCD34D]"
                    : ""
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {isCurrentMarked ? "Marked" : "Mark for Review"}
              </Button>

              {isCurrentAnswered && feedbackMode === "exam" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearSelection}
                  className="text-xs text-slate-500 gap-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
            </div>

            <div>
              {currentIndex < totalQuestions - 1 ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleIndexChange(currentIndex + 1)}
                  className="text-xs gap-1"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setShowConfirmModal(true)}
                  className="text-xs gap-1"
                >
                  Submit Practice
                  <Send className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Question Palette Sidebar */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 shadow-xs space-y-4 sticky top-6">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
              <span>Question Palette</span>
              <span className="text-[11px] font-normal text-slate-500">
                {answeredCount}/{totalQuestions}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 max-h-72 overflow-y-auto p-1">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = Boolean(selectedAnswers[q.id]);
                const isMarked = Boolean(markedQuestions[q.id]);

                let paletteState: PaletteState = "unanswered";
                if (isCurrent) {
                  paletteState = "current";
                } else if (isMarked) {
                  paletteState = "marked";
                } else if (isAnswered) {
                  paletteState = "answered";
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleIndexChange(idx)}
                    className={`h-8 rounded-lg text-xs border flex items-center justify-center transition-colors cursor-pointer ${getPaletteButtonStyles(
                      paletteState
                    )}`}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] space-y-1.5 text-slate-500">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm bg-[#4F46E5] dark:bg-[#818CF8]" />
                <span>Current Question</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm bg-[#EEF2FF] border border-[#4F46E5] dark:bg-[#312E81] dark:border-[#818CF8]" />
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm bg-[#FFFBEB] border border-[#F59E0B] dark:bg-[#451A03] dark:border-[#FBBF24]" />
                <span>Marked for Review</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm border border-slate-300 dark:border-slate-700" />
                <span>Unanswered</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Submit Modal */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="practice-submit-modal-title"
        >
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <h3 id="practice-submit-modal-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
              Submit Practice Session?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Are you sure you want to finish this practice session and view your performance analytics?
            </p>

            <div className="grid grid-cols-3 gap-2 py-2 text-center text-xs">
              <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60">
                <span className="text-[10px] text-slate-500 block">Answered</span>
                <span className="text-sm font-bold text-indigo-700 dark:text-indigo-400">{answeredCount}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/60">
                <span className="text-[10px] text-slate-500 block">Marked</span>
                <span className="text-sm font-bold text-amber-700 dark:text-amber-400">
                  {Object.values(markedQuestions).filter(Boolean).length}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-500 block">Skipped</span>
                <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  {totalQuestions - answeredCount}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowConfirmModal(false)}
                disabled={isSubmitting}
                className="text-xs"
              >
                Continue Practice
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSubmitSession}
                isLoading={isSubmitting}
                className="text-xs"
              >
                Yes, Submit Now
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
