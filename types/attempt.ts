import { FirestoreTimestamp } from "./common";

export type ExamMode = "practice" | "exam" | "live" | "daily";

export interface AttemptAnswer {
  questionId: string;
  subjectId?: string;
  selectedOptionId?: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  timeSpentSeconds: number;
  tags?: string[];
}

export interface Attempt {
  id: string;
  userId: string;
  examId?: string;
  subjectId?: string;
  mockTestId?: string;
  dailyDate?: string;
  mode: ExamMode;
  totalQuestions: number;
  answeredQuestions: number;
  correctAnswers: number;
  wrongAnswers: number;
  skippedQuestions: number;
  correctMark: number;
  wrongMark: number;
  score: number;
  percentage: number;
  accuracy: number;
  startedAt: FirestoreTimestamp;
  submittedAt: FirestoreTimestamp;
  durationSeconds: number;
  answers: AttemptAnswer[];
  createdAt: FirestoreTimestamp;
}
