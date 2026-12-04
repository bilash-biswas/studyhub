import { describe, it, expect, vi } from "vitest";
import { calculateExamTimer } from "../lib/calculations/timer";

describe("Exam auto-submit & background-tab sleep timer behavior", () => {
  it("keeps remaining time anchored to wall clock across background tab sleep", () => {
    const startedAtMs = 1_700_000_000_000;
    const durationSeconds = 120 * 60; // 120 minutes (official 200-mark BCS mock)

    // Tab sleeps for 45 minutes without firing 1s intervals
    const afterSleep = calculateExamTimer({
      startedAtMs,
      durationSeconds,
      nowMs: startedAtMs + 45 * 60 * 1000,
    });

    expect(afterSleep.elapsedSeconds).toBe(45 * 60);
    expect(afterSleep.remainingSeconds).toBe(75 * 60);
    expect(afterSleep.isExpired).toBe(false);
    expect(afterSleep.isWarning).toBe(false);
  });

  it("triggers expiration callback once and passes latest selection state", () => {
    const startedAtMs = 1_700_000_000_000;
    const durationSeconds = 60;
    const selectedAnswers: Record<string, string> = {};
    const onAutoSubmit = vi.fn((answers: Record<string, string>) => ({ ...answers }));
    let autoSubmitted = false;

    const tick = (nowMs: number) => {
      const status = calculateExamTimer({ startedAtMs, durationSeconds, nowMs });
      if (status.isExpired && !autoSubmitted) {
        autoSubmitted = true;
        onAutoSubmit(selectedAnswers);
      }
      return status;
    };

    // Candidate selects answers before expiry
    selectedAnswers["q1"] = "b";
    selectedAnswers["q2"] = "d";
    expect(tick(startedAtMs + 30_000).isExpired).toBe(false);
    expect(onAutoSubmit).not.toHaveBeenCalled();

    // Timer expires -> autoSubmit receives both answers, and second tick is guarded
    tick(startedAtMs + 60_000);
    tick(startedAtMs + 61_000);

    expect(onAutoSubmit).toHaveBeenCalledTimes(1);
    expect(onAutoSubmit).toHaveReturnedWith({ q1: "b", q2: "d" });
  });
});
