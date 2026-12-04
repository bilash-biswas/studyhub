import { describe, it, expect } from "vitest";
import { sanitizeRedirectPath } from "../lib/utils/redirect";
import { escapeJsonLd } from "../lib/constants/site";
import { createSessionId } from "../lib/utils";

describe("sanitizeRedirectPath", () => {
  it("allows safe relative app routes with query parameters", () => {
    expect(sanitizeRedirectPath("/question-bank?subjectId=sub_bcs_math")).toBe(
      "/question-bank?subjectId=sub_bcs_math"
    );
    expect(sanitizeRedirectPath("/exams/mock_1")).toBe("/exams/mock_1");
  });

  it("blocks protocol-relative, backslash, and external redirect URLs", () => {
    expect(sanitizeRedirectPath("//evil.com/phish")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.com/login")).toBe("/dashboard");
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeRedirectPath("")).toBe("/dashboard");
    expect(sanitizeRedirectPath(null, "/question-bank")).toBe("/question-bank");
  });
});

describe("escapeJsonLd", () => {
  it("escapes opening angle brackets to prevent script tag breakout", () => {
    const payload = escapeJsonLd({ text: "Is $2 < 5$ and </script><script>alert(1)</script>?" });
    expect(payload).not.toContain("</script>");
    expect(payload).toContain("\\u003c/script>");
  });
});

describe("createSessionId", () => {
  it("prefixes session identifiers cleanly", () => {
    const id = createSessionId("prac");
    expect(id.startsWith("prac_")).toBe(true);
    expect(id.length).toBeGreaterThan(10);
  });
});
