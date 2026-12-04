import { FirestoreTimestamp } from "./common";

export interface DailyChallenge {
  date: string; // Format: YYYY-MM-DD
  title: string;
  questionIds: string[];
  totalQuestions: number;
  createdAt: FirestoreTimestamp;
}
