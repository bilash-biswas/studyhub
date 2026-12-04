import type { FieldValue, Timestamp } from "firebase/firestore";

/**
 * Shared representation of Firestore timestamp fields across client reads,
 * ServerTimestamp writes, serialized strings, and local fallback Dates.
 */
export type FirestoreTimestamp =
  | Timestamp
  | FieldValue
  | Date
  | string
  | number
  | { toDate?: () => Date; toMillis?: () => number; seconds?: number }
  | null
  | undefined;

/**
 * Safely converts a FirestoreTimestamp value into epoch milliseconds.
 */
export function timestampToMillis(value: FirestoreTimestamp): number {
  if (!value) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === "object") {
    if ("toMillis" in value && typeof value.toMillis === "function") {
      return value.toMillis();
    }
    if ("toDate" in value && typeof value.toDate === "function") {
      return value.toDate().getTime();
    }
    if ("seconds" in value && typeof value.seconds === "number") {
      return value.seconds * 1000;
    }
  }
  return 0;
}

/**
 * Safely extracts an Error message without using explicit `any`.
 */
export function getErrorMessage(err: unknown, fallback: string = "An unexpected error occurred."): string {
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === "object" && err !== null && "message" in err && typeof (err as { message: unknown }).message === "string") {
    return (err as { message: string }).message || fallback;
  }
  if (typeof err === "string" && err.trim().length > 0) return err;
  return fallback;
}

/**
 * Safely extracts a Firebase error code if present.
 */
export function getErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err && typeof (err as { code: unknown }).code === "string") {
    return (err as { code: string }).code;
  }
  return "";
}
