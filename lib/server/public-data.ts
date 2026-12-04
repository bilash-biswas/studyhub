import { cache } from "react";
import {
  getQuestionById,
  getRelatedQuestions,
  getTotalVerifiedQuestionCount,
  getBatchQuestionCounts,
} from "@/lib/services/question-service";
import { getQuestionsForBatch } from "@/lib/services/batch-service";
import { getSubjects } from "@/lib/services/subject-service";
import { DEFAULT_VERIFIED_QUESTION_COUNT } from "@/lib/constants/site";

export const getCachedQuestionById = cache(async (questionId: string) => {
  return getQuestionById(questionId);
});

export const getCachedRelatedQuestions = cache(
  async (question: Parameters<typeof getRelatedQuestions>[0], count = 6) => {
    return getRelatedQuestions(question, count);
  }
);

export const getCachedSubjects = cache(async () => {
  try {
    return await getSubjects();
  } catch {
    return [];
  }
});

export const getCachedQuestionsForBatch = cache(async (batchId: string) => {
  return getQuestionsForBatch(batchId);
});

export const getCachedBatchQuestionCounts = cache(async (batchIds: string[]) => {
  try {
    return await getBatchQuestionCounts(batchIds, true);
  } catch {
    return {};
  }
});

export const getCachedTotalVerifiedQuestionCount = cache(
  async (examId?: string): Promise<number> => {
    try {
      const count = await getTotalVerifiedQuestionCount(examId);
      return count > 0 ? count : DEFAULT_VERIFIED_QUESTION_COUNT;
    } catch {
      return DEFAULT_VERIFIED_QUESTION_COUNT;
    }
  }
);
