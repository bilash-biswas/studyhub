import { describe, it, expect } from "vitest";
import {
  calculateNextStreak,
  evaluateActiveStreak,
  getBangladeshDateKey,
} from "../lib/calculations/streak";

describe("calculateNextStreak", () => {
  it("initializes streak to 1 for new user with no previous practice", () => {
    const result = calculateNextStreak({
      currentStreak: 0,
      longestStreak: 0,
      lastPracticeDate: null,
      todayDate: "2026-10-01",
    });
    expect(result.currentStreak).toBe(1);
    expect(result.longestStreak).toBe(1);
    expect(result.lastPracticeDate).toBe("2026-10-01");
    expect(result.isNewStreakIncrement).toBe(true);
  });

  it("does not increment streak if already practiced today", () => {
    const result = calculateNextStreak({
      currentStreak: 5,
      longestStreak: 10,
      lastPracticeDate: "2026-10-01",
      todayDate: "2026-10-01",
    });
    expect(result.currentStreak).toBe(5);
    expect(result.longestStreak).toBe(10);
    expect(result.isNewStreakIncrement).toBe(false);
  });

  it("increments streak by 1 for consecutive day practice", () => {
    const result = calculateNextStreak({
      currentStreak: 5,
      longestStreak: 10,
      lastPracticeDate: "2026-09-30",
      todayDate: "2026-10-01",
    });
    expect(result.currentStreak).toBe(6);
    expect(result.longestStreak).toBe(10);
    expect(result.isNewStreakIncrement).toBe(true);
  });

  it("updates longest streak when current streak exceeds it", () => {
    const result = calculateNextStreak({
      currentStreak: 10,
      longestStreak: 10,
      lastPracticeDate: "2026-09-30",
      todayDate: "2026-10-01",
    });
    expect(result.currentStreak).toBe(11);
    expect(result.longestStreak).toBe(11);
  });

  it("resets streak to 1 if user missed a day (gap >= 2 days)", () => {
    const result = calculateNextStreak({
      currentStreak: 15,
      longestStreak: 20,
      lastPracticeDate: "2026-09-25",
      todayDate: "2026-10-01",
    });
    expect(result.currentStreak).toBe(1);
    expect(result.longestStreak).toBe(20);
    expect(result.isNewStreakIncrement).toBe(true);
  });
});

describe("getBangladeshDateKey (UTC+6)", () => {
  it("rolls date forward at 18:00 UTC (00:00 Dhaka)", () => {
    expect(getBangladeshDateKey(new Date("2026-12-04T17:59:59Z"))).toBe("2026-12-04");
    expect(getBangladeshDateKey(new Date("2026-12-04T18:00:00Z"))).toBe("2026-12-05");
  });
});

describe("evaluateActiveStreak", () => {
  it("returns broken 0 when user missed yesterday (diffDays >= 2)", () => {
    const res = evaluateActiveStreak({
      currentStreak: 12,
      lastPracticeDate: "2026-12-02",
      todayDate: "2026-12-04",
    });
    expect(res.effectiveStreak).toBe(0);
    expect(res.isExpired).toBe(true);
    expect(res.status).toBe("broken");
  });

  it("returns at_risk_today preserving streak when practiced yesterday", () => {
    const res = evaluateActiveStreak({
      currentStreak: 7,
      lastPracticeDate: "2026-12-03",
      todayDate: "2026-12-04",
    });
    expect(res.effectiveStreak).toBe(7);
    expect(res.isExpired).toBe(false);
    expect(res.status).toBe("at_risk_today");
  });

  it("returns practiced_today when practiced today", () => {
    const res = evaluateActiveStreak({
      currentStreak: 4,
      lastPracticeDate: "2026-12-04",
      todayDate: "2026-12-04",
    });
    expect(res.effectiveStreak).toBe(4);
    expect(res.status).toBe("practiced_today");
  });
});
