import {
  getDoc,
  setDoc,
  serverTimestamp,
  getDocs,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";
import {
  dailyChallengeDoc,
  attemptsCol,
  questionsCol,
} from "@/lib/firebase/firestore";
import { DailyChallenge, Question, Attempt } from "@/types";
import { getFormattedDate } from "@/lib/calculations/streak";
import { getQuestionsByIds } from "@/lib/services/question-service";
import { getCacheItem, setCacheItem } from "@/lib/cache/idb-cache";

const DAILY_CACHE_PREFIX = "daily_challenge_v2_";
const DAILY_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

/**
 * Full 200-mark modern BCS batches where all 10 BPSC subjects have verified
 * questions with authentic explanations (avoids the alphabetical ID trap where
 * `limit(25)` only ever fetched 10th-12th BCS documents).
 */
export const DAILY_VERIFIED_BCS_BATCHES = [
  "35th-bcs",
  "36th-bcs",
  "37th-bcs",
  "38th-bcs",
  "40th-bcs",
  "41st-bcs",
  "43rd-bcs",
  "44th-bcs",
  "45th-bcs",
  "46th-bcs",
  "47th-bcs",
  "50th-bcs",
] as const;

/**
 * Detects scraped third-party paywall/install placeholder explanations
 * (e.g. "এই প্রশ্ন সহ কয়েক লাখ প্রশ্নের অথেনটিক ব্যাখ্যা দেখতে Live MCQ অ্যাপ ইন্সটল করুন।").
 * Intentionally does NOT flag legitimate explanations that cite a source.
 */
const PLACEHOLDER_EXPLANATION_PATTERN =
  /অ্যাপ(?:টি)?\s*ইন্?স্?টল|live\s*mcq\s*অ্যাপ|ব্যাখ্যা\s*দেখতে[\s\S]{0,80}(?:live\s*mcq|অ্যাপ)|install[\s\S]{0,40}live\s*mcq/i;

export function isScrapedPlaceholderExplanation(explanation?: string | null): boolean {
  if (!explanation) return false;
  return PLACEHOLDER_EXPLANATION_PATTERN.test(explanation);
}

/**
 * Strict eligibility gate for Daily Challenge questions:
 * must be published, admin-verified, structurally valid, and have a real explanation.
 */
export function isDailyChallengeEligibleQuestion(
  q: Partial<Question> | null | undefined
): q is Question {
  if (!q || !q.id) return false;
  if (q.status !== "published") return false;
  if (q.adminVerified !== true) return false;
  if (typeof q.question !== "string" || q.question.trim().length < 3) return false;
  if (!Array.isArray(q.options) || q.options.length < 2) return false;
  if (typeof q.correctOptionId !== "string" || !q.correctOptionId.trim()) return false;
  const explanation = typeof q.explanation === "string" ? q.explanation.trim() : "";
  if (explanation.length < 10) return false;
  if (isScrapedPlaceholderExplanation(explanation)) return false;
  return true;
}

export interface DailyCompletionSummary {
  completed: boolean;
  score: number;
  totalQuestions: number;
  durationSeconds?: number;
}

/**
 * Deterministic hash from date string (e.g. "2026-11-05") matching Mobile.
 */
function getDateSeed(dateStr: string): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash << 5) - hash + dateStr.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * 5 Core BPSC Subject Pillars for daily balanced examination.
 */
export function getDailySubjectPillars(dateStr: string = getFormattedDate()): string[] {
  const seed = getDateSeed(dateStr);

  const p1 = seed % 2 === 0 ? "sub_bcs_bangla" : "sub_bcs_english";
  const p2 = "sub_bcs_bd_affairs";
  const p3 = (seed >> 2) % 2 === 0 ? "sub_bcs_intl_affairs" : "sub_bcs_geography";
  const p4 = (seed >> 4) % 2 === 0 ? "sub_bcs_math" : "sub_bcs_science";

  const appliedPool = ["sub_bcs_ict", "sub_bcs_mental_ability", "sub_bcs_ethics"];
  const p5 = appliedPool[(seed >> 6) % appliedPool.length];

  return [p1, p2, p3, p4, p5];
}

/**
 * Deterministically rotates across full 200-mark verified BCS batches per date & pillar
 * so every day draws genuinely diverse questions instead of locking onto the first 25 IDs.
 */
export function getDailyBatchTagForPillar(
  dateStr: string = getFormattedDate(),
  pillarIndex: number = 0
): string {
  const seed = getDateSeed(dateStr);
  const idx = (seed + pillarIndex * 7) % DAILY_VERIFIED_BCS_BATCHES.length;
  return DAILY_VERIFIED_BCS_BATCHES[idx];
}

const FALLBACK_DAILY_QUESTIONS: Question[] = [
  {
    id: "dc_fb_bn_1",
    examId: "exam_bcs",
    subjectId: "sub_bcs_bangla",
    question: "চর্যাপদ কত সালে আবিষ্কৃত হয়?",
    options: [
      { id: "a", text: "১৯০৭ সালে" },
      { id: "b", text: "১৯০৯ সালে" },
      { id: "c", text: "১৯১৬ সালে" },
      { id: "d", text: "১৯২৩ সালে" },
    ],
    correctOptionId: "a",
    explanation: "মহামহোপাধ্যায় হরপ্রসাদ শাস্ত্রী ১৯০৭ সালে নেপালের রাজদরবারের রয়েল লাইব্রেরি থেকে চর্যাপদের মূল পুঁথি আবিষ্কার করেন।",
    difficulty: "medium",
    status: "published",
    adminVerified: true,
    tags: ["46th-bcs", "bangla"],
    createdBy: "system",
    updatedBy: "system",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: "dc_fb_en_1",
    examId: "exam_bcs",
    subjectId: "sub_bcs_english",
    question: "Who wrote the play \"The Tempest\"?",
    options: [
      { id: "a", text: "William Shakespeare" },
      { id: "b", text: "Christopher Marlowe" },
      { id: "c", text: "Ben Jonson" },
      { id: "d", text: "John Webster" },
    ],
    correctOptionId: "a",
    explanation: "\"The Tempest\" is a renowned play written by William Shakespeare.",
    difficulty: "medium",
    status: "published",
    adminVerified: true,
    tags: ["45th-bcs", "english"],
    createdBy: "system",
    updatedBy: "system",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: "dc_fb_math_1",
    examId: "exam_bcs",
    subjectId: "sub_bcs_math",
    question: "যদি a + b = 7 এবং ab = 10 হয়, তবে a² + b² এর মান কত?",
    options: [
      { id: "a", text: "29" },
      { id: "b", text: "39" },
      { id: "c", text: "49" },
      { id: "d", text: "19" },
    ],
    correctOptionId: "a",
    explanation: "আমরা জানি, a² + b² = (a+b)² - 2ab = (7)² - 2(10) = 49 - 20 = 29",
    difficulty: "medium",
    status: "published",
    adminVerified: true,
    tags: ["45th-bcs", "math"],
    createdBy: "system",
    updatedBy: "system",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: "dc_fb_bd_1",
    examId: "exam_bcs",
    subjectId: "sub_bcs_bd_affairs",
    question: "ঐতিহাসিক ৭ই মার্চের ভাষণ সংবিধানের কোন তফসিলে অন্তর্ভুক্ত করা হয়েছে?",
    options: [
      { id: "a", text: "পঞ্চম তফসিলে" },
      { id: "b", text: "ষষ্ঠ তফসিলে" },
      { id: "c", text: "সপ্তম তফসিলে" },
      { id: "d", text: "চতুর্থ তফসিলে" },
    ],
    correctOptionId: "a",
    explanation: "বঙ্গবন্ধুর ঐতিহাসিক ৭ই মার্চের ভাষণ সংবিধানের ৫ম তফসিলে অন্তর্ভুক্ত।",
    difficulty: "medium",
    status: "published",
    adminVerified: true,
    tags: ["46th-bcs", "bangladesh"],
    createdBy: "system",
    updatedBy: "system",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: "dc_fb_gn_1",
    examId: "exam_bcs",
    subjectId: "sub_bcs_intl_affairs",
    question: "আন্তর্জাতিক আদালতের (ICJ) প্রধান কার্যালয় কোথায় অবস্থিত?",
    options: [
      { id: "a", text: "হেগ, নেদারল্যান্ডস" },
      { id: "b", text: "জেনেভা, সুইজারল্যান্ড" },
      { id: "c", text: "নিউইয়র্ক, যুক্তরাষ্ট্র" },
      { id: "d", text: "ভিয়েনা, অস্ট্রিয়া" },
    ],
    correctOptionId: "a",
    explanation: "জাতিসংঘের প্রধান বিচারিক অঙ্গ আন্তর্জাতিক বিচার আদালত (ICJ) নেদারল্যান্ডসের দ্য হেগ শহরে অবস্থিত।",
    difficulty: "medium",
    status: "published",
    adminVerified: true,
    tags: ["46th-bcs", "international"],
    createdBy: "system",
    updatedBy: "system",
    createdAt: null,
    updatedAt: null,
  },
];

/**
 * Deterministically selects 5 verified, clean-explanation questions for a date across the 5 core pillars.
 */
export async function generateDiverseDailyQuestions(dateStr: string = getFormattedDate()): Promise<Question[]> {
  const pillars = getDailySubjectPillars(dateStr);
  const seed = getDateSeed(dateStr);
  const selectedQuestions: Question[] = [];

  const promises = pillars.map(async (subjectId, pillarIndex) => {
    const batchTag = getDailyBatchTagForPillar(dateStr, pillarIndex);

    try {
      // Primary query: rotates across verified modern BCS batches using the existing
      // (status, subjectId, adminVerified, tags) composite index.
      const batchQ = query(
        questionsCol(),
        where("status", "==", "published"),
        where("subjectId", "==", subjectId),
        where("adminVerified", "==", true),
        where("tags", "array-contains", batchTag),
        limit(30)
      );
      const batchSnap = await getDocs(batchQ);
      let docs = batchSnap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Question))
        .filter(isDailyChallengeEligibleQuestion);

      // Secondary fallback if that batch has no eligible verified question for this subject
      if (docs.length === 0) {
        const broadQ = query(
          questionsCol(),
          where("status", "==", "published"),
          where("adminVerified", "==", true),
          where("subjectId", "==", subjectId),
          limit(60)
        );
        const broadSnap = await getDocs(broadQ);
        docs = broadSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Question))
          .filter(isDailyChallengeEligibleQuestion);
      }

      if (docs.length === 0) return null;

      const pickIndex = (seed + pillarIndex * 13) % docs.length;
      return docs[pickIndex];
    } catch (err) {
      console.error(`Error querying daily question for subject ${subjectId} (${batchTag}):`, err);
      return null;
    }
  });

  const results = await Promise.all(promises);
  for (const item of results) {
    if (item && !selectedQuestions.some((q) => q.id === item.id)) {
      selectedQuestions.push(item);
    }
  }

  if (selectedQuestions.length < 5) {
    try {
      const fallbackBatch = getDailyBatchTagForPillar(dateStr, 5);
      const fallbackQ = query(
        questionsCol(),
        where("status", "==", "published"),
        where("adminVerified", "==", true),
        where("tags", "array-contains", fallbackBatch),
        limit(25)
      );
      const fallbackSnap = await getDocs(fallbackQ);
      const existingIds = new Set(selectedQuestions.map((q) => q.id));
      for (const d of fallbackSnap.docs) {
        if (selectedQuestions.length >= 5) break;
        const candidate = { id: d.id, ...d.data() } as Question;
        if (!existingIds.has(d.id) && isDailyChallengeEligibleQuestion(candidate)) {
          selectedQuestions.push(candidate);
          existingIds.add(d.id);
        }
      }
    } catch (err) {
      console.error("Fallback query failed:", err);
    }
  }

  if (selectedQuestions.length < 5) {
    for (const fb of FALLBACK_DAILY_QUESTIONS) {
      if (selectedQuestions.length >= 5) break;
      if (!selectedQuestions.some((q) => q.id === fb.id)) {
        selectedQuestions.push(fb);
      }
    }
  }

  return selectedQuestions;
}

/**
 * Fetches today's curated 5-question Daily Challenge from Firestore if published by an admin,
 * otherwise computes the deterministic 5-pillar challenge read-only (no public write attempt).
 */
export async function getTodayDailyChallenge(
  dateStr: string = getFormattedDate(),
  allowAdminPersist: boolean = false
): Promise<{
  challenge: DailyChallenge;
  questions: Question[];
}> {
  const cacheKey = `${DAILY_CACHE_PREFIX}${dateStr}`;

  if (!allowAdminPersist) {
    try {
      const cached = await getCacheItem<{ challenge: DailyChallenge; questions: Question[] }>(cacheKey);
      if (
        cached &&
        Array.isArray(cached.questions) &&
        cached.questions.length === 5 &&
        cached.questions.every((q) => !q.id.startsWith("dc_fb_") && isDailyChallengeEligibleQuestion(q))
      ) {
        return cached;
      }
    } catch {
      // non-blocking
    }
  }

  const challengeRef = dailyChallengeDoc(dateStr);

  try {
    const snap = await getDoc(challengeRef);

    if (snap.exists()) {
      const challenge = snap.data() as DailyChallenge;
      const questions = (await getQuestionsByIds(challenge.questionIds)).filter(
        isDailyChallengeEligibleQuestion
      );
      const uniqueSubjects = new Set(questions.map((q) => q.subjectId));
      if (uniqueSubjects.size >= 4 && questions.length === 5) {
        const result = { challenge, questions };
        setCacheItem(cacheKey, result, DAILY_CACHE_TTL_MS).catch(() => {});
        return result;
      }
    }

    const selectedQuestions = await generateDiverseDailyQuestions(dateStr);
    const hasOnlyRealIds = selectedQuestions.every((q) => !q.id.startsWith("dc_fb_"));
    const questionIds = selectedQuestions.map((q) => q.id);

    const newChallenge: DailyChallenge = {
      date: dateStr,
      title: `Daily Challenge — ${dateStr}`,
      questionIds,
      totalQuestions: questionIds.length,
      createdAt: serverTimestamp(),
    };

    if (allowAdminPersist && hasOnlyRealIds && selectedQuestions.length === 5) {
      await setDoc(challengeRef, newChallenge).catch(() => {});
    }

    const result = { challenge: newChallenge, questions: selectedQuestions };
    if (hasOnlyRealIds && selectedQuestions.length === 5) {
      setCacheItem(cacheKey, result, DAILY_CACHE_TTL_MS).catch(() => {});
    }

    return result;
  } catch (error) {
    console.error("Error loading daily challenge:", error);
    const questions = await generateDiverseDailyQuestions(dateStr);
    return {
      challenge: {
        date: dateStr,
        title: `Daily Challenge — ${dateStr}`,
        questionIds: questions.map((q) => q.id),
        totalQuestions: questions.length,
        createdAt: null,
      },
      questions,
    };
  }
}

/**
 * Checks if the user has already completed today's daily challenge and returns their score summary.
 */
export async function getUserTodayDailyCompletion(
  userId: string,
  date: string = getFormattedDate()
): Promise<DailyCompletionSummary> {
  if (!userId) return { completed: false, score: 0, totalQuestions: 5 };
  try {
    const q = query(
      attemptsCol(),
      where("userId", "==", userId),
      where("mode", "==", "daily"),
      orderBy("createdAt", "desc"),
      limit(5)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const att = d.data() as Attempt;
      if (att.mockTestId === `daily_${date}` || att.dailyDate === date) {
        return {
          completed: true,
          score: typeof att.score === "number" ? att.score : att.correctAnswers || 0,
          totalQuestions: att.totalQuestions || 5,
          durationSeconds: att.durationSeconds,
        };
      }
    }
    return { completed: false, score: 0, totalQuestions: 5 };
  } catch (error) {
    console.error("Error checking user daily attempt:", error);
    return { completed: false, score: 0, totalQuestions: 5 };
  }
}

export async function hasUserCompletedDailyToday(
  userId: string,
  date: string = getFormattedDate()
): Promise<boolean> {
  const res = await getUserTodayDailyCompletion(userId, date);
  return res.completed;
}
