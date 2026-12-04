import {
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  doc,
  increment,
  WriteBatch,
} from "firebase/firestore";
import {
  attemptsCol,
  attemptDoc,
  userQuestionStatDoc,
  userQuestionStatsCol,
  userDoc,
  db,
} from "@/lib/firebase/firestore";
import { Attempt, AttemptAnswer, ExamMode, timestampToMillis } from "@/types";
import { calculateScore } from "@/lib/calculations/score";
import { calculateAccuracy } from "@/lib/calculations/accuracy";
import { calculateNextStreak, getFormattedDate } from "@/lib/calculations/streak";
import { recordLeaderboardScore } from "@/lib/services/leaderboard-service";

export interface CreateAttemptInput {
  userId: string;
  displayName?: string;
  photoURL?: string | null;
  examId?: string;
  subjectId?: string;
  mockTestId?: string;
  dailyDate?: string;
  mode: ExamMode;
  answers: AttemptAnswer[];
  durationSeconds: number;
  correctMark?: number;
  wrongMark?: number;
}

const MAX_OPS_PER_BATCH = 450;

/**
 * Commits queued batch mutations cleanly within Firestore's 500-op per batch limit.
 */
async function executeBatchedWrites(
  enqueueFns: Array<(batch: WriteBatch) => void>
): Promise<void> {
  for (let i = 0; i < enqueueFns.length; i += MAX_OPS_PER_BATCH) {
    const batch = writeBatch(db);
    const slice = enqueueFns.slice(i, i + MAX_OPS_PER_BATCH);
    for (const enqueue of slice) {
      enqueue(batch);
    }
    await batch.commit();
  }
}

/**
 * Saves a completed exam, practice, or challenge attempt to Firestore.
 * Persists subjectId/tags/correctOptionId for rich per-topic analytics and
 * writes unified questionStats metrics shared with the Android app.
 */
export async function recordAttempt(input: CreateAttemptInput): Promise<string> {
  const totalQuestions = input.answers.length;
  let answeredQuestions = 0;
  let correctAnswers = 0;
  let wrongAnswers = 0;
  let skippedQuestions = 0;

  for (const ans of input.answers) {
    if (ans.selectedOptionId) {
      answeredQuestions++;
      if (ans.isCorrect) {
        correctAnswers++;
      } else {
        wrongAnswers++;
      }
    } else {
      skippedQuestions++;
    }
  }

  const correctMark = input.correctMark ?? 1;
  const wrongMark = input.wrongMark ?? (input.mode === "exam" ? 0.5 : 0);

  const { score, percentage } = calculateScore({
    correctCount: correctAnswers,
    wrongCount: wrongAnswers,
    totalQuestions,
    correctMark,
    wrongMark,
    allowNegative: input.mode === "exam",
  });

  const accuracy = calculateAccuracy(correctAnswers, answeredQuestions);
  const timestamp = serverTimestamp();
  const newAttemptRef = doc(attemptsCol());
  const attemptId = newAttemptRef.id;

  const normalizedAnswers: AttemptAnswer[] = input.answers.map((ans) => ({
    questionId: ans.questionId,
    subjectId: ans.subjectId || input.subjectId || undefined,
    selectedOptionId: ans.selectedOptionId ?? null,
    correctOptionId: ans.correctOptionId,
    isCorrect: Boolean(ans.isCorrect),
    timeSpentSeconds: ans.timeSpentSeconds ?? 0,
    tags: Array.isArray(ans.tags) ? ans.tags : [],
  }));

  const attemptData: Record<string, unknown> = {
    userId: input.userId,
    mode: input.mode,
    totalQuestions,
    answeredQuestions,
    correctAnswers,
    wrongAnswers,
    skippedQuestions,
    correctMark,
    wrongMark,
    score,
    percentage,
    accuracy,
    startedAt: timestamp,
    submittedAt: timestamp,
    durationSeconds: input.durationSeconds,
    answers: normalizedAnswers.map((ans) => {
      const serialized: Record<string, unknown> = {
        questionId: ans.questionId,
        selectedOptionId: ans.selectedOptionId ?? null,
        correctOptionId: ans.correctOptionId,
        isCorrect: ans.isCorrect,
        timeSpentSeconds: ans.timeSpentSeconds,
        tags: ans.tags || [],
      };
      if (ans.subjectId) {
        serialized.subjectId = ans.subjectId;
      }
      return serialized;
    }),
    createdAt: timestamp,
  };

  if (input.examId) attemptData.examId = input.examId;
  if (input.subjectId) attemptData.subjectId = input.subjectId;
  if (input.mockTestId) attemptData.mockTestId = input.mockTestId;
  if (input.dailyDate) attemptData.dailyDate = input.dailyDate;

  const ops: Array<(batch: WriteBatch) => void> = [
    (batch) => batch.set(newAttemptRef, attemptData),
  ];

  // Update unified questionStats for answered questions
  for (const ans of normalizedAnswers) {
    if (ans.selectedOptionId) {
      const qStatRef = userQuestionStatDoc(input.userId, ans.questionId);
      const statPayload: Record<string, unknown> = {
        questionId: ans.questionId,
        selectedOptionId: ans.selectedOptionId,
        isCorrect: ans.isCorrect,
        attempts: increment(1),
        correctCount: increment(ans.isCorrect ? 1 : 0),
        wrongCount: increment(ans.isCorrect ? 0 : 1),
        incorrectCount: ans.isCorrect ? 0 : increment(1),
        lastAttemptAt: timestamp,
      };
      if (ans.subjectId) {
        statPayload.subjectId = ans.subjectId;
      }
      ops.push((batch) => batch.set(qStatRef, statPayload, { merge: true }));
    }
  }

  let userDisplayName = input.displayName;
  let userPhotoURL = input.photoURL || null;

  try {
    const userSnap = await getDoc(userDoc(input.userId));
    if (userSnap.exists()) {
      const userData = userSnap.data();
      if (!userDisplayName) {
        userDisplayName = userData.name || userData.displayName || "Candidate";
      }
      if (!userPhotoURL && userData.photoURL) {
        userPhotoURL = userData.photoURL;
      }

      const streakRes = calculateNextStreak({
        currentStreak: userData.currentStreak || 0,
        longestStreak: userData.longestStreak || 0,
        lastPracticeDate: userData.lastPracticeDate || null,
        todayDate: getFormattedDate(),
      });

      const userUpdatePayload: Record<string, unknown> = {
        totalAttempts: increment(1),
        totalQuestionsAnswered: increment(answeredQuestions),
        totalCorrect: increment(correctAnswers),
        currentStreak: streakRes.currentStreak,
        longestStreak: streakRes.longestStreak,
        updatedAt: timestamp,
      };

      if (streakRes.lastPracticeDate) {
        userUpdatePayload.lastPracticeDate = streakRes.lastPracticeDate;
      }

      ops.push((batch) => batch.update(userDoc(input.userId), userUpdatePayload));
    }
  } catch (err) {
    console.warn("Could not batch update user profile streak:", err);
  }

  await executeBatchedWrites(ops);

  recordLeaderboardScore({
    userId: input.userId,
    displayName: userDisplayName || "Candidate",
    photoURL: userPhotoURL,
    scoreToAdd: Math.max(0, score),
    questionsAttempted: answeredQuestions,
    correctAnswers,
  }).catch((err) => {
    console.warn("Could not record leaderboard points:", err);
  });

  return attemptId;
}

/**
 * Fetches an attempt record by ID
 */
export async function getAttemptById(attemptId: string): Promise<Attempt | null> {
  try {
    const snap = await getDoc(attemptDoc(attemptId));
    if (!snap.exists()) return null;

    return {
      id: snap.id,
      ...snap.data(),
    } as Attempt;
  } catch (error) {
    console.error(`Error fetching attempt ${attemptId}:`, error);
    return null;
  }
}

/**
 * Fetches recent attempts for a user
 */
export async function getUserRecentAttempts(
  userId: string,
  maxCount: number = 10
): Promise<Attempt[]> {
  try {
    const q = query(
      attemptsCol(),
      where("userId", "==", userId),
      orderBy("createdAt", "desc"),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as Attempt[];
  } catch {
    try {
      const fallbackQ = query(
        attemptsCol(),
        where("userId", "==", userId),
        limit(maxCount * 2)
      );
      const snap = await getDocs(fallbackQ);
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Attempt[];
      return list
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt))
        .slice(0, maxCount);
    } catch (err) {
      console.error("Error fetching user attempts:", err);
      return [];
    }
  }
}

/**
 * Gets map of questionId -> user's latest recorded answer option ID and correctness
 */
export async function getUserRecordedAnswers(
  userId: string
): Promise<Record<string, { selectedOptionId: string; isCorrect: boolean }>> {
  const result: Record<string, { selectedOptionId: string; isCorrect: boolean }> = {};
  try {
    const statsSnap = await getDocs(userQuestionStatsCol(userId));
    statsSnap.docs.forEach((d) => {
      const data = d.data();
      if (data.selectedOptionId) {
        result[d.id] = {
          selectedOptionId: data.selectedOptionId,
          isCorrect: Boolean(data.isCorrect),
        };
      }
    });

    const recentAttempts = await getUserRecentAttempts(userId, 10);
    for (const att of recentAttempts) {
      if (att.answers && Array.isArray(att.answers)) {
        for (const ans of att.answers) {
          if (ans.questionId && ans.selectedOptionId && !result[ans.questionId]) {
            result[ans.questionId] = {
              selectedOptionId: ans.selectedOptionId,
              isCorrect: Boolean(ans.isCorrect),
            };
          }
        }
      }
    }
  } catch (error) {
    console.error("Error fetching user recorded answers:", error);
  }
  return result;
}
