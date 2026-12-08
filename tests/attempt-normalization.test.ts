import { describe, it, expect } from "vitest";
import { normalizeAttempt } from "../lib/services/attempt-service";

describe("normalizeAttempt (Web & Mobile attempt parity)", () => {
  it("computes accuracy, percentage, mode, and counts for Mobile Daily Challenge docs", () => {
    const mobileDoc = {
      userId: "uid_123",
      type: "daily",
      date: "2026-12-08",
      score: 4,
      totalQuestions: 5,
      durationSeconds: 42,
      answers: [
        { questionId: "q1", selectedOptionId: "a", correctOptionId: "a", isCorrect: true },
        { questionId: "q2", selectedOptionId: "b", correctOptionId: "b", isCorrect: true },
        { questionId: "q3", selectedOptionId: "c", correctOptionId: "c", isCorrect: true },
        { questionId: "q4", selectedOptionId: "d", correctOptionId: "d", isCorrect: true },
        { questionId: "q5", selectedOptionId: "a", correctOptionId: "b", isCorrect: false },
      ],
    };

    const normalized = normalizeAttempt("att_mobile_1", mobileDoc);

    expect(normalized.mode).toBe("daily");
    expect(normalized.dailyDate).toBe("2026-12-08");
    expect(normalized.correctAnswers).toBe(4);
    expect(normalized.wrongAnswers).toBe(1);
    expect(normalized.skippedQuestions).toBe(0);
    expect(normalized.answeredQuestions).toBe(5);
    expect(normalized.accuracy).toBe(80);
    expect(normalized.percentage).toBe(80);
  });

  it("derives valid accuracy and percentage even when answers array is empty", () => {
    const minimalDoc = {
      userId: "uid_123",
      type: "daily",
      date: "2026-12-07",
      score: 3,
      totalQuestions: 5,
      durationSeconds: 30,
      answers: [],
    };

    const normalized = normalizeAttempt("att_mobile_2", minimalDoc);
    expect(normalized.accuracy).toBe(60);
    expect(normalized.percentage).toBe(60);
    expect(normalized.correctAnswers).toBe(3);
    expect(normalized.wrongAnswers).toBe(2);
  });
});
