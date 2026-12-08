import { describe, it, expect } from "vitest";
import {
  DAILY_VERIFIED_BCS_BATCHES,
  getDailyBatchTagForPillar,
  getDailySubjectPillars,
  isDailyChallengeEligibleQuestion,
  isScrapedPlaceholderExplanation,
} from "../lib/services/daily-challenge-service";
import { Question } from "../types";

function makeQuestion(overrides: Partial<Question> = {}): Question {
  return {
    id: "bcs_46thbcs_4601",
    examId: "exam_bcs",
    subjectId: "sub_bcs_bangla",
    question: "চর্যাপদ কত সালে আবিষ্কৃত হয়?",
    options: [
      { id: "a", text: "১৯০৭ সালে" },
      { id: "b", text: "১৯০৯ সালে" },
      { id: "c", text: "১৯১৬ সালে" },
      { id: "d", text: "১৯২৩ সালে" },
    ],
    correctOptionId: "a",
    explanation:
      "মহামহোপাধ্যায় হরপ্রসাদ শাস্ত্রী ১৯০৭ সালে নেপালের রাজদরবারের রয়েল লাইব্রেরি থেকে চর্যাপদের মূল পুঁথি আবিষ্কার করেন।",
    difficulty: "medium",
    status: "published",
    adminVerified: true,
    tags: ["46th-bcs", "bangla"],
    createdBy: "admin",
    updatedBy: "admin",
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

describe("Daily Challenge Eligibility & Placeholder Guard", () => {
  it("detects scraped Live MCQ app-install placeholder explanations (both spelling variants)", () => {
    expect(
      isScrapedPlaceholderExplanation(
        "এই প্রশ্ন সহ কয়েক লাখ প্রশ্নের অথেনটিক ব্যাখ্যা দেখতে Live MCQ অ্যাপ ইন্সটল করুন।"
      )
    ).toBe(true);
    expect(
      isScrapedPlaceholderExplanation(
        "এই প্রশ্ন সহ কয়েক লাখ প্রশ্নের অথেনটিক ব্যাখ্যা দেখতে Live MCQ অ্যাপ ইনস্টল করুন।"
      )
    ).toBe(true);
    expect(
      isScrapedPlaceholderExplanation("ব্যাখ্যা দেখতে অ্যাপটি ইনস্টল করুন")
    ).toBe(true);
    // Regression: UTF-8 garbled Bengali byte inside 'দেখতে' + 'ইন্সটল' (no virama on সট)
    expect(
      isScrapedPlaceholderExplanation(
        "এই প্রশ্ন সহ কয়েক লাখ প্রশ্নের অথেনটিক ব্যাখ্যা দেখত\uFFFD Live MCQ অ্যাপ ইন্সটল করুন।"
      )
    ).toBe(true);
  });

  it("does NOT falsely reject real explanations that merely cite Live MCQ as a source", () => {
    const realExplanation =
      "Smell a rat অর্থ কোনো কিছু ভুল বা সন্দেহজনক মনে হওয়া। সঠিক উত্তর: গ) suspect something wrong। Source: 1. Cambridge Dictionary. 2. Live MCQ Lecture.";
    expect(isScrapedPlaceholderExplanation(realExplanation)).toBe(false);
    expect(
      isDailyChallengeEligibleQuestion(makeQuestion({ explanation: realExplanation }))
    ).toBe(true);
  });

  it("rejects corrupted bcs_10thbcs_017-style placeholder docs even when adminVerified is true", () => {
    const corrupted = makeQuestion({
      id: "bcs_10thbcs_017",
      adminVerified: true,
      status: "published",
      question: "‘আনারস’ এবং ‘চাবি’ শব্দ দুটি বাংলা ভাষা গ্রহণ করেছে -",
      explanation:
        "এই প্রশ্ন সহ কয়েক লাখ প্রশ্নের অথেনটিক ব্যাখ্যা দেখতে Live MCQ অ্যাপ ইন্সটল করুন।",
    });
    expect(isDailyChallengeEligibleQuestion(corrupted)).toBe(false);
  });

  it("rejects unverified, draft, empty-explanation, or malformed questions", () => {
    expect(isDailyChallengeEligibleQuestion(makeQuestion({ adminVerified: false }))).toBe(false);
    expect(isDailyChallengeEligibleQuestion(makeQuestion({ status: "draft" }))).toBe(false);
    expect(isDailyChallengeEligibleQuestion(makeQuestion({ explanation: "" }))).toBe(false);
    expect(isDailyChallengeEligibleQuestion(makeQuestion({ explanation: "সঠিক: ক" }))).toBe(false);
    expect(isDailyChallengeEligibleQuestion(makeQuestion({ options: [{ id: "a", text: "Only one" }] }))).toBe(false);
    expect(isDailyChallengeEligibleQuestion(makeQuestion({ correctOptionId: "" }))).toBe(false);
  });

  it("accepts clean, published, admin-verified questions with authentic explanations", () => {
    expect(isDailyChallengeEligibleQuestion(makeQuestion())).toBe(true);
  });
});

describe("Daily Challenge Deterministic Batch & Pillar Rotation", () => {
  it("rotates across verified modern BCS batches instead of locking onto 10th-12th BCS", () => {
    const seen = new Set<string>();
    for (let day = 1; day <= 30; day++) {
      const dateStr = `2026-12-${String(day).padStart(2, "0")}`;
      const batchesForDay = new Set<string>();
      for (let pillar = 0; pillar < 5; pillar++) {
        const tag = getDailyBatchTagForPillar(dateStr, pillar);
        expect(DAILY_VERIFIED_BCS_BATCHES).toContain(tag);
        expect(tag).not.toMatch(/^(10th|11th|12th)-bcs$/);
        seen.add(tag);
        batchesForDay.add(tag);
      }
      // 5 pillars on the same day should span 5 distinct BCS batches (7 is coprime to 12)
      expect(batchesForDay.size).toBe(5);
    }
    expect(seen.size).toBe(DAILY_VERIFIED_BCS_BATCHES.length);
  });

  it("always selects 5 distinct BPSC subject pillars for a date", () => {
    const pillars = getDailySubjectPillars("2026-12-09");
    expect(pillars).toHaveLength(5);
    expect(new Set(pillars).size).toBe(5);
  });
});
