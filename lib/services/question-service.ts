import {
  getDocs,
  getDoc,
  getCountFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,
  addDoc,
  DocumentSnapshot,
  QueryConstraint,
  documentId,
} from "firebase/firestore";
import {
  db,
  questionsCol,
  questionDoc,
  systemCounterDoc,
} from "@/lib/firebase/firestore";
import { Question, QuestionDifficulty, QuestionStatus, FirestoreTimestamp, timestampToMillis } from "@/types";
import {
  getCacheItem,
  setCacheItem,
  deleteCacheItem,
  invalidateCachePrefix,
} from "@/lib/cache/idb-cache";
import {
  getBatchTagVariants,
  normalizeBatchSlug,
  extractCanonicalBcsBatchTag,
} from "@/lib/services/batch-service";

export interface QuestionFilters {
  examId?: string;
  subjectId?: string;
  difficulty?: QuestionDifficulty;
  status?: QuestionStatus;
  tag?: string;
  adminVerified?: boolean;
}

export interface PaginatedQuestionsResult {
  questions: Question[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}

export interface QuestionStatsCounterDoc {
  totalAll: number;
  totalPublished: number;
  totalVerified: number;
  totalUnverified: number;
  totalDraft: number;
  byExamVerified: Record<string, number>;
  bySubjectTotal: Record<string, number>;
  bySubjectVerified: Record<string, number>;
  byBatchVerified: Record<string, number>;
  byBatchSubjectVerified?: Record<string, Record<string, number>>;
  updatedAt?: FirestoreTimestamp;
}

const STATS_COUNTER_CACHE_KEY = "sys_counters_q_stats";
const STATS_COUNTER_TTL_MS = 10 * 60 * 1000;

/**
 * Invalidates client IDB caches after any Admin question mutation.
 */
export async function invalidateQuestionCaches(questionId?: string): Promise<void> {
  await Promise.all([
    questionId ? deleteCacheItem(`q_${questionId}`) : Promise.resolve(),
    deleteCacheItem(STATS_COUNTER_CACHE_KEY),
    invalidateCachePrefix("sub_counts_"),
    invalidateCachePrefix("batch_counts_"),
  ]);
}

/**
 * Reads the pre-computed `system_counters/question_stats` document (1 read)
 * with a short 10-minute client cache.
 */
export async function getSystemQuestionStatsCounter(
  forceRefresh: boolean = false
): Promise<QuestionStatsCounterDoc | null> {
  if (!forceRefresh) {
    try {
      const cached = await getCacheItem<QuestionStatsCounterDoc>(STATS_COUNTER_CACHE_KEY);
      if (cached) return cached;
    } catch {
      // non-blocking
    }
  }

  try {
    const snap = await getDoc(systemCounterDoc("question_stats"));
    if (!snap.exists()) return null;
    const data = snap.data() as QuestionStatsCounterDoc;
    setCacheItem(STATS_COUNTER_CACHE_KEY, data, STATS_COUNTER_TTL_MS).catch(() => {});
    return data;
  } catch (err) {
    console.warn("Could not read system_counters/question_stats:", err);
    return null;
  }
}

/**
 * Admin: Scans questions in batches and rebuilds `system_counters/question_stats`
 * so student Question Bank and Admin overview screens resolve all counts in 1 read.
 */
export async function rebuildQuestionStatsCounters(): Promise<QuestionStatsCounterDoc> {
  const stats: QuestionStatsCounterDoc = {
    totalAll: 0,
    totalPublished: 0,
    totalVerified: 0,
    totalUnverified: 0,
    totalDraft: 0,
    byExamVerified: {},
    bySubjectTotal: {},
    bySubjectVerified: {},
    byBatchVerified: {},
    byBatchSubjectVerified: {},
  };

  let lastSnap: DocumentSnapshot | null = null;
  const batchLimit = 1000;

  while (true) {
    const constraints: QueryConstraint[] = [orderBy(documentId()), limit(batchLimit)];
    if (lastSnap) {
      constraints.splice(1, 0, startAfter(lastSnap));
    }
    const snap = await getDocs(query(questionsCol(), ...constraints));
    if (snap.empty) break;

    for (const d of snap.docs) {
      const data = d.data() as Question;
      stats.totalAll += 1;

      const isPublished = data.status === "published";
      const isVerified = isPublished && data.adminVerified === true;

      if (data.status === "draft") {
        stats.totalDraft += 1;
      }

      if (isPublished) {
        stats.totalPublished += 1;
        if (isVerified) {
          stats.totalVerified += 1;
        } else {
          stats.totalUnverified += 1;
        }

        if (data.subjectId) {
          stats.bySubjectTotal[data.subjectId] = (stats.bySubjectTotal[data.subjectId] || 0) + 1;
        }
      }

      if (isVerified) {
        if (data.examId) {
          stats.byExamVerified[data.examId] = (stats.byExamVerified[data.examId] || 0) + 1;
        }
        if (data.subjectId) {
          stats.bySubjectVerified[data.subjectId] = (stats.bySubjectVerified[data.subjectId] || 0) + 1;
        }
        const batchId = extractCanonicalBcsBatchTag(data.tags, data.source);
        if (batchId) {
          stats.byBatchVerified[batchId] = (stats.byBatchVerified[batchId] || 0) + 1;
          if (data.subjectId) {
            if (!stats.byBatchSubjectVerified![batchId]) {
              stats.byBatchSubjectVerified![batchId] = {};
            }
            stats.byBatchSubjectVerified![batchId][data.subjectId] =
              (stats.byBatchSubjectVerified![batchId][data.subjectId] || 0) + 1;
          }
        }
      }
    }

    if (snap.docs.length < batchLimit) break;
    lastSnap = snap.docs[snap.docs.length - 1];
  }

  const payload = {
    ...stats,
    updatedAt: serverTimestamp(),
  };

  await setDoc(systemCounterDoc("question_stats"), payload);
  await invalidateQuestionCaches();
  await setCacheItem(STATS_COUNTER_CACHE_KEY, stats, STATS_COUNTER_TTL_MS).catch(() => {});

  return stats;
}

/**
 * Fetches questions with cursor-based pagination and flexible filters.
 */
export async function getQuestions(
  filters: QuestionFilters = {},
  pageSize: number = 20,
  lastDocSnap: DocumentSnapshot | null = null
): Promise<PaginatedQuestionsResult> {
  const buildConstraints = (includeOrderBy: boolean): QueryConstraint[] => {
    const c: QueryConstraint[] = [];
    if (filters.examId) c.push(where("examId", "==", filters.examId));
    if (filters.subjectId) c.push(where("subjectId", "==", filters.subjectId));
    if (filters.difficulty) c.push(where("difficulty", "==", filters.difficulty));
    c.push(where("status", "==", filters.status || "published"));

    if (filters.tag) {
      const variants = getBatchTagVariants(filters.tag);
      c.push(where("tags", "array-contains-any", variants));
    }
    if (typeof filters.adminVerified === "boolean") {
      c.push(where("adminVerified", "==", filters.adminVerified));
    }
    if (includeOrderBy) {
      c.push(orderBy("createdAt", "desc"));
      if (lastDocSnap) c.push(startAfter(lastDocSnap));
      c.push(limit(pageSize + 1));
    } else {
      c.push(limit(Math.max(pageSize * 3, 100)));
    }
    return c;
  };

  try {
    const q = query(questionsCol(), ...buildConstraints(true));
    const snapshot = await getDocs(q);

    const hasMore = snapshot.docs.length > pageSize;
    const docs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;
    const lastDoc = docs.length > 0 ? docs[docs.length - 1] : null;

    const questions = docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    })) as Question[];

    return { questions, lastDoc, hasMore };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    const code = typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";

    if (msg.includes("requires an index") || msg.includes("building") || code === "failed-precondition") {
      try {
        const fallbackQ = query(questionsCol(), ...buildConstraints(false));
        const snapshot = await getDocs(fallbackQ);

        const sorted = snapshot.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as Question)
          .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));

        return {
          questions: sorted.slice(0, pageSize),
          lastDoc: null,
          hasMore: sorted.length > pageSize,
        };
      } catch (fallbackError) {
        console.error("Fallback error fetching questions:", fallbackError);
        throw fallbackError;
      }
    }

    console.error("Error fetching questions:", error);
    throw error;
  }
}

/**
 * Fetches a single question by ID.
 */
export async function getQuestionById(id: string): Promise<Question | null> {
  const cacheKey = `q_${id}`;
  try {
    const cached = await getCacheItem<Question>(cacheKey);
    if (cached) return cached;
  } catch {
    // ignore
  }

  try {
    const snapshot = await getDoc(questionDoc(id));
    if (!snapshot.exists()) return null;

    const data = {
      id: snapshot.id,
      ...snapshot.data(),
    } as Question;

    setCacheItem(cacheKey, data).catch(() => {});
    return data;
  } catch (error) {
    console.error(`Error fetching question ${id}:`, error);
    return null;
  }
}

/**
 * Fetches multiple questions by their IDs efficiently using chunked Firestore 'in' queries,
 * falling back cleanly to per-doc reads if any single ID fails security rules.
 */
export async function getQuestionsByIds(ids: string[]): Promise<Question[]> {
  if (!ids || ids.length === 0) return [];
  const results: Question[] = [];
  const uniqueIds = Array.from(new Set(ids));
  const missingIds: string[] = [];

  await Promise.all(
    uniqueIds.map(async (id) => {
      try {
        const cached = await getCacheItem<Question>(`q_${id}`);
        if (cached) results.push(cached);
        else missingIds.push(id);
      } catch {
        missingIds.push(id);
      }
    })
  );

  if (missingIds.length > 0) {
    for (let i = 0; i < missingIds.length; i += 30) {
      const chunk = missingIds.slice(i, i + 30);
      try {
        const q = query(questionsCol(), where(documentId(), "in", chunk));
        const snap = await getDocs(q);
        snap.docs.forEach((d) => {
          const item = { id: d.id, ...d.data() } as Question;
          results.push(item);
          setCacheItem(`q_${item.id}`, item).catch(() => {});
        });
      } catch {
        // Fallback so 1 unpublished/draft question ID in a bookmark/mistake list never discards the remaining 29
        const settled = await Promise.all(
          chunk.map((id) =>
            getDoc(questionDoc(id))
              .then((d) => (d.exists() ? ({ id: d.id, ...d.data() } as Question) : null))
              .catch(() => null)
          )
        );
        for (const item of settled) {
          if (item) {
            results.push(item);
            setCacheItem(`q_${item.id}`, item).catch(() => {});
          }
        }
      }
    }
  }

  const questionMap = new Map(results.map((q) => [q.id, q]));
  return ids.map((id) => questionMap.get(id)).filter((item): item is Question => Boolean(item));
}

/**
 * Admin: Creates a new question in the Question Bank.
 */
export async function createQuestion(
  data: Omit<Question, "id" | "createdAt" | "updatedAt">,
  customId?: string
): Promise<string> {
  const timestamp = serverTimestamp();
  const payload = {
    ...data,
    tags: data.tags.map((t) => t.toLowerCase().trim()),
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  let createdId: string;
  if (customId) {
    await setDoc(questionDoc(customId), payload);
    createdId = customId;
  } else {
    const docRef = await addDoc(questionsCol(), payload);
    createdId = docRef.id;
  }

  await invalidateQuestionCaches(createdId);
  return createdId;
}

/**
 * Admin: Updates an existing question.
 */
export async function updateQuestion(
  id: string,
  data: Partial<Omit<Question, "id" | "createdAt">>
): Promise<void> {
  const payload: Record<string, unknown> = {
    ...data,
    updatedAt: serverTimestamp(),
  };

  if (data.tags) {
    payload.tags = data.tags.map((t) => t.toLowerCase().trim());
  }

  await updateDoc(questionDoc(id), payload);
  await invalidateQuestionCaches(id);
}

/**
 * Admin: Deletes a question.
 */
export async function deleteQuestion(id: string): Promise<void> {
  await deleteDoc(questionDoc(id));
  await invalidateQuestionCaches(id);
}

/**
 * Admin: Updates question publishing status.
 */
export async function updateQuestionStatus(
  id: string,
  status: QuestionStatus,
  adminUserId: string
): Promise<void> {
  await updateDoc(questionDoc(id), {
    status,
    updatedBy: adminUserId,
    updatedAt: serverTimestamp(),
  });
  await invalidateQuestionCaches(id);
}

export const SAMPLE_QUESTIONS: Omit<Question, "createdAt" | "updatedAt">[] = [
  {
    id: "q_bcs_ict_01",
    examId: "exam_bcs",
    subjectId: "sub_bcs_ict",
    question: "What is the broadcast address of the subnet `192.168.1.0/28`?",
    options: [
      { id: "a", text: "192.168.1.0" },
      { id: "b", text: "192.168.1.1" },
      { id: "c", text: "192.168.1.15" },
      { id: "d", text: "192.168.1.16" },
    ],
    correctOptionId: "c",
    explanation:
      "A `/28` subnet mask has 4 host bits ($32 - 28 = 4$). The block size is $2^4 = 16$ addresses ($192.168.1.0$ to $192.168.1.15$). The first address ($192.168.1.0$) is the network address and the last address ($192.168.1.15$) is the broadcast address.",
    difficulty: "medium",
    year: 2024,
    source: "45th BCS Preliminary",
    tags: ["networking", "subnetting", "ipv4", "bcs-ict"],
    status: "published",
    adminVerified: true,
    createdBy: "system",
    updatedBy: "system",
  },
  {
    id: "q_bcs_math_01",
    examId: "exam_bcs",
    subjectId: "sub_bcs_math",
    question: "যদি $x + \\frac{1}{x} = 3$ হয়, তবে $x^3 + \\frac{1}{x^3}$ এর মান কত?",
    options: [
      { id: "a", text: "$18$" },
      { id: "b", text: "$27$" },
      { id: "c", text: "$36$" },
      { id: "d", text: "$9$" },
    ],
    correctOptionId: "a",
    explanation:
      "আমরা জানি, $a^3 + b^3 = (a+b)^3 - 3ab(a+b)$। সুতরাং, $x^3 + \\frac{1}{x^3} = (x + \\frac{1}{x})^3 - 3(x)(\\frac{1}{x})(x + \\frac{1}{x}) = 3^3 - 3(3) = 27 - 9 = 18$।",
    difficulty: "medium",
    year: 2023,
    source: "44th BCS Preliminary",
    tags: ["algebra", "equations", "math-shortcut", "bcs-math"],
    status: "published",
    adminVerified: true,
    createdBy: "system",
    updatedBy: "system",
  },
  {
    id: "q_bank_math_01",
    examId: "exam_bank_job",
    subjectId: "sub_bank_math",
    question: "If the price of sugar is increased by $25\\%$, by what percentage must consumption be reduced so as not to increase the expenditure?",
    options: [
      { id: "a", text: "$20\\%$" },
      { id: "b", text: "$25\\%$" },
      { id: "c", text: "$16.67\\%$" },
      { id: "d", text: "$15\\%$" },
    ],
    correctOptionId: "a",
    explanation:
      "Reduction in consumption percentage $= \\left( \\frac{R}{100 + R} \\right) \\times 100\\% = \\left( \\frac{25}{100 + 25} \\right) \\times 100\\% = \\frac{25}{125} \\times 100\\% = 20\\%$।",
    difficulty: "easy",
    year: 2023,
    source: "Combined 8 Banks Officer 2023",
    tags: ["arithmetic", "percentage", "bank-math"],
    status: "published",
    adminVerified: true,
    createdBy: "system",
    updatedBy: "system",
  },
  {
    id: "q_bcs_bangla_01",
    examId: "exam_bcs",
    subjectId: "sub_bcs_bangla",
    question: "'চর্যাপদ' কত সালে এবং কোথা থেকে আবিষ্কৃত হয়?",
    options: [
      { id: "a", text: "১৯০৭ সালে, নেপালের রাজদরবারের রয়েল লাইব্রেরি থেকে" },
      { id: "b", text: "১৯১৬ সালে, বঙ্গীয় সাহিত্য পরিষদ থেকে" },
      { id: "c", text: "১৯২০ সালে, ঢাকা বিশ্ববিদ্যালয় থেকে" },
      { id: "d", text: "১৮০৭ সালে, তিব্বত থেকে" },
    ],
    correctOptionId: "a",
    explanation:
      "মহামহোপাধ্যায় হরপ্রসাদ শাস্ত্রী ১৯০৭ সালে নেপালের রাজদরবারের রয়েল লাইব্রেরি ('রয়েল লাইব্রেরি অব নেপাল') থেকে চর্যাপদের পুঁথি আবিষ্কার করেন। পরবর্তীতে ১৯১৬ সালে বঙ্গীয় সাহিত্য পরিষদ থেকে এটি 'হাজার বছরের পুরাণ বাঙ্গালা ভাষায় রচিত বৌদ্ধগান ও দোহা' নামে প্রকাশিত হয়।",
    difficulty: "easy",
    year: 2022,
    source: "43rd BCS Preliminary",
    tags: ["charyapada", "ancient-literature", "bcs-bangla"],
    status: "published",
    adminVerified: true,
    createdBy: "system",
    updatedBy: "system",
  },
  {
    id: "q_govt_ict_01",
    examId: "exam_govt_jobs",
    subjectId: "sub_govt_science_ict",
    question: "$(1101)_2$ বাইনারি সংখ্যার সমতুল্য দশমিক (Decimal) মান কত?",
    options: [
      { id: "a", text: "$11$" },
      { id: "b", text: "$12$" },
      { id: "c", text: "$13$" },
      { id: "d", text: "$14$" },
    ],
    correctOptionId: "c",
    explanation:
      "$(1101)_2 = 1 \\times 2^3 + 1 \\times 2^2 + 0 \\times 2^1 + 1 \\times 2^0 = 8 + 4 + 0 + 1 = 13$।",
    difficulty: "easy",
    year: 2023,
    source: "Primary Assistant Teacher Recruitment 2023",
    tags: ["number-system", "binary", "govt-ict"],
    status: "published",
    adminVerified: true,
    createdBy: "system",
    updatedBy: "system",
  },
];

export async function updateQuestionAdminVerified(
  questionId: string,
  adminVerified: boolean,
  updatedBy: string = "admin"
): Promise<void> {
  const ref = questionDoc(questionId);
  await updateDoc(ref, {
    adminVerified,
    updatedBy,
    updatedAt: serverTimestamp(),
  });
  await invalidateQuestionCaches(questionId);
}

export async function bulkUpdateQuestionAdminVerified(
  questionIds: string[],
  adminVerified: boolean,
  updatedBy: string = "admin"
): Promise<number> {
  if (!questionIds || questionIds.length === 0) return 0;
  const uniqueIds = Array.from(new Set(questionIds));
  let updated = 0;

  for (let i = 0; i < uniqueIds.length; i += 450) {
    const chunk = uniqueIds.slice(i, i + 450);
    const batch = writeBatch(db);
    const timestamp = serverTimestamp();

    for (const id of chunk) {
      batch.update(questionDoc(id), {
        adminVerified,
        updatedBy,
        updatedAt: timestamp,
      });
    }

    await batch.commit();
    updated += chunk.length;
  }

  await invalidateQuestionCaches();
  return updated;
}

export async function resetAllQuestionsVerification(
  adminVerified: boolean,
  updatedBy: string = "admin",
  onProgress?: (done: number, total: number) => void,
  filterSubjectId?: string
): Promise<number> {
  const constraints: QueryConstraint[] = [];
  if (filterSubjectId) {
    constraints.push(where("subjectId", "==", filterSubjectId));
  }
  const q = constraints.length > 0 ? query(questionsCol(), ...constraints) : query(questionsCol());
  const snapshot = await getDocs(q);
  const docs = snapshot.docs;
  const total = docs.length;

  if (total === 0) {
    onProgress?.(0, 0);
    return 0;
  }

  let done = 0;
  onProgress?.(0, total);

  for (let i = 0; i < docs.length; i += 450) {
    const chunk = docs.slice(i, i + 450);
    const batch = writeBatch(db);
    const timestamp = serverTimestamp();

    for (const d of chunk) {
      batch.update(d.ref, {
        adminVerified,
        updatedBy,
        updatedAt: timestamp,
      });
    }

    await batch.commit();
    done += chunk.length;
    onProgress?.(done, total);
  }

  await invalidateQuestionCaches();
  return done;
}

export async function updateQuestionSubject(
  questionId: string,
  subjectId: string,
  updatedBy: string = "admin"
): Promise<void> {
  const ref = questionDoc(questionId);
  await updateDoc(ref, {
    subjectId,
    updatedBy,
    updatedAt: serverTimestamp(),
  });
  await invalidateQuestionCaches(questionId);
}

/**
 * Fetches exact question counts using pre-computed counter doc (1 read),
 * falling back to Firestore server aggregation if counter doc hasn't been generated yet.
 */
export async function getQuestionStats(): Promise<{
  totalCount: number;
  verifiedCount: number;
  unverifiedCount: number;
}> {
  const counter = await getSystemQuestionStatsCounter();
  if (counter && counter.totalPublished > 0) {
    return {
      totalCount: counter.totalPublished,
      verifiedCount: counter.totalVerified,
      unverifiedCount: counter.totalUnverified,
    };
  }

  try {
    const [totalSnap, verifiedSnap] = await Promise.all([
      getCountFromServer(query(questionsCol(), where("status", "==", "published"))),
      getCountFromServer(
        query(
          questionsCol(),
          where("status", "==", "published"),
          where("adminVerified", "==", true)
        )
      ),
    ]);
    const totalCount = totalSnap.data().count;
    const verifiedCount = verifiedSnap.data().count;
    return {
      totalCount,
      verifiedCount,
      unverifiedCount: Math.max(0, totalCount - verifiedCount),
    };
  } catch (error) {
    console.error("Error fetching question stats:", error);
    return { totalCount: 0, verifiedCount: 0, unverifiedCount: 0 };
  }
}

export async function getSubjectQuestionCounts(
  subjectIds: string[],
  verifiedOnly: boolean = false,
  batchTag?: string
): Promise<Record<string, number>> {
  const normalizedBatch = batchTag ? normalizeBatchSlug(batchTag) : "all";
  const cacheKey = `sub_counts_${verifiedOnly ? "v3" : "v0"}_${normalizedBatch}_${subjectIds.slice().sort().join("_")}`;
  try {
    const cached = await getCacheItem<Record<string, number>>(cacheKey);
    if (cached && Object.keys(cached).length > 0) {
      return cached;
    }
  } catch {
    // ignore
  }

  // Fast-path via pre-computed counter doc (1 read)
  if (verifiedOnly) {
    const counter = await getSystemQuestionStatsCounter();
    if (counter) {
      const sourceMap = batchTag
        ? counter.byBatchSubjectVerified?.[normalizedBatch]
        : counter.bySubjectVerified;

      if (sourceMap) {
        const result: Record<string, number> = {};
        for (const subId of subjectIds) {
          result[subId] = sourceMap[subId] ?? 0;
        }
        if (Object.values(result).some((c) => c > 0)) {
          setCacheItem(cacheKey, result).catch(() => {});
          return result;
        }
      }
    }
  }

  const counts: Record<string, number> = {};
  for (const subId of subjectIds) {
    counts[subId] = 0;
  }

  let anyFailure = false;
  try {
    await Promise.all(
      subjectIds.map(async (subId) => {
        try {
          const constraints: QueryConstraint[] = [
            where("status", "==", "published"),
            where("subjectId", "==", subId),
          ];
          if (verifiedOnly) {
            constraints.push(where("adminVerified", "==", true));
          }
          if (batchTag && batchTag.trim().length > 0) {
            const variants = getBatchTagVariants(batchTag);
            constraints.push(where("tags", "array-contains-any", variants));
          }
          const snap = await getCountFromServer(query(questionsCol(), ...constraints));
          const c = snap.data().count;
          if (typeof c === "number") {
            counts[subId] = c;
          }
        } catch (subErr) {
          anyFailure = true;
          console.warn(`Subject count query failed for ${subId}:`, subErr);
        }
      })
    );

    if (!anyFailure && Object.values(counts).some((c) => c > 0)) {
      setCacheItem(cacheKey, counts).catch(() => {});
    }
  } catch (error) {
    console.error("Error fetching subject question counts:", error);
  }
  return counts;
}

export async function getBatchQuestionCounts(
  batchIds: string[],
  verifiedOnly: boolean = true
): Promise<Record<string, number>> {
  const cacheKey = `batch_counts_${verifiedOnly ? "v1" : "v0"}_${batchIds.slice().sort().join("_")}`;
  try {
    const cached = await getCacheItem<Record<string, number>>(cacheKey);
    if (cached && Object.keys(cached).length > 0) {
      return cached;
    }
  } catch {
    // ignore
  }

  if (verifiedOnly) {
    const counter = await getSystemQuestionStatsCounter();
    if (counter && counter.byBatchVerified && Object.keys(counter.byBatchVerified).length > 0) {
      const counts: Record<string, number> = {};
      for (const bId of batchIds) {
        const val = counter.byBatchVerified[bId] ?? 0;
        if (val > 0) counts[bId] = val;
      }
      if (Object.keys(counts).length > 0) {
        setCacheItem(cacheKey, counts).catch(() => {});
        return counts;
      }
    }
  }

  const counts: Record<string, number> = {};
  let anyFailure = false;
  try {
    await Promise.all(
      batchIds.map(async (bId) => {
        try {
          const variants = getBatchTagVariants(bId);
          const constraints: QueryConstraint[] = [
            where("status", "==", "published"),
            where("tags", "array-contains-any", variants),
          ];
          if (verifiedOnly) {
            constraints.push(where("adminVerified", "==", true));
          }
          const snap = await getCountFromServer(query(questionsCol(), ...constraints));
          const c = snap.data().count;
          if (typeof c === "number" && c > 0) {
            counts[bId] = c;
          }
        } catch (bErr) {
          anyFailure = true;
          console.warn(`Batch count query failed for ${bId}:`, bErr);
        }
      })
    );

    if (!anyFailure && Object.keys(counts).length > 0) {
      setCacheItem(cacheKey, counts).catch(() => {});
    }
  } catch (error) {
    console.error("Error fetching batch question counts:", error);
  }
  return counts;
}

export async function getTotalVerifiedQuestionCount(examId?: string): Promise<number> {
  const counter = await getSystemQuestionStatsCounter();
  if (counter && counter.totalVerified > 0) {
    return examId ? (counter.byExamVerified[examId] ?? counter.totalVerified) : counter.totalVerified;
  }

  try {
    const constraints: QueryConstraint[] = [
      where("status", "==", "published"),
      where("adminVerified", "==", true),
    ];
    if (examId) {
      constraints.push(where("examId", "==", examId));
    }
    const snap = await getCountFromServer(query(questionsCol(), ...constraints));
    return snap.data().count;
  } catch (error) {
    console.error("Error fetching total verified question count:", error);
    return 0;
  }
}

export async function getSubjectVerificationStats(
  subjectIds: string[]
): Promise<Record<string, { total: number; verified: number; unverified: number }>> {
  const counter = await getSystemQuestionStatsCounter();
  if (counter && Object.keys(counter.bySubjectTotal).length > 0) {
    const stats: Record<string, { total: number; verified: number; unverified: number }> = {};
    for (const subId of subjectIds) {
      const total = counter.bySubjectTotal[subId] ?? 0;
      const verified = counter.bySubjectVerified[subId] ?? 0;
      stats[subId] = {
        total,
        verified,
        unverified: Math.max(0, total - verified),
      };
    }
    return stats;
  }

  const stats: Record<string, { total: number; verified: number; unverified: number }> = {};
  try {
    await Promise.all(
      subjectIds.map(async (subId) => {
        const [totalSnap, verifiedSnap] = await Promise.all([
          getCountFromServer(
            query(
              questionsCol(),
              where("status", "==", "published"),
              where("subjectId", "==", subId)
            )
          ),
          getCountFromServer(
            query(
              questionsCol(),
              where("status", "==", "published"),
              where("subjectId", "==", subId),
              where("adminVerified", "==", true)
            )
          ),
        ]);
        const total = totalSnap.data().count;
        const verified = verifiedSnap.data().count;
        stats[subId] = {
          total,
          verified,
          unverified: Math.max(0, total - verified),
        };
      })
    );
  } catch (error) {
    console.error("Error fetching subject verification stats:", error);
  }
  return stats;
}

export async function seedSampleQuestions(adminUserId: string = "system"): Promise<number> {
  try {
    const checkSnapshot = await getDocs(query(questionsCol(), limit(1)));
    if (!checkSnapshot.empty) {
      return 0;
    }

    let count = 0;
    for (const q of SAMPLE_QUESTIONS) {
      await createQuestion(
        {
          ...q,
          createdBy: adminUserId,
          updatedBy: adminUserId,
        },
        q.id
      );
      count++;
    }
    return count;
  } catch (error) {
    console.error("Error seeding sample questions:", error);
    return 0;
  }
}

/**
 * Fetches related verified questions for SEO internal linking.
 */
export async function getRelatedQuestions(
  question: Question,
  limitCount: number = 6
): Promise<Question[]> {
  try {
    const constraints: QueryConstraint[] = [
      where("status", "==", "published"),
      where("adminVerified", "==", true),
    ];

    if (question.subjectId) {
      constraints.push(where("subjectId", "==", question.subjectId));
    } else if (question.examId) {
      constraints.push(where("examId", "==", question.examId));
    }

    constraints.push(limit(limitCount + 4));

    const q = query(questionsCol(), ...constraints);
    const snap = await getDocs(q);

    let related = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Question)
      .filter((item) => item.id !== question.id)
      .slice(0, limitCount);

    if (related.length < 2 && question.examId && question.subjectId) {
      const fallbackSnap = await getDocs(
        query(
          questionsCol(),
          where("status", "==", "published"),
          where("adminVerified", "==", true),
          where("examId", "==", question.examId),
          limit(limitCount + 2)
        )
      );
      const fallbackItems = fallbackSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Question)
        .filter((item) => item.id !== question.id && !related.some((r) => r.id === item.id));
      related = [...related, ...fallbackItems].slice(0, limitCount);
    }

    return related;
  } catch (error) {
    console.error("Error fetching related questions:", error);
    return [];
  }
}

/**
 * Fetches lightweight verified question metadata for dynamic sitemap generation.
 */
export async function getQuestionsForSitemap(): Promise<Array<{ id: string; lastModified: Date }>> {
  try {
    const q = query(
      questionsCol(),
      where("status", "==", "published"),
      where("adminVerified", "==", true),
      orderBy(documentId())
    );
    const snap = await getDocs(q);
    const now = new Date();
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      let lastModified = now;
      const updatedMs = timestampToMillis(data.updatedAt) || timestampToMillis(data.createdAt);
      if (updatedMs > 0) {
        lastModified = new Date(updatedMs);
      }
      return {
        id: docSnap.id,
        lastModified,
      };
    });
  } catch (error) {
    console.error("Error fetching questions for sitemap:", error);
    return [];
  }
}
