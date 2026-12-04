import { describe, it, expect } from "vitest";
import { parseMixedContent } from "../components/ui/math-text";

describe("parseMixedContent", () => {
  it("returns empty array for empty input", () => {
    expect(parseMixedContent("")).toEqual([]);
  });

  it("parses mixed Bengali text and inline LaTeX math", () => {
    const segments = parseMixedContent("যদি $x + \\frac{1}{x} = 3$ হয়, তবে মান কত?");
    expect(segments).toEqual([
      { type: "text", content: "যদি " },
      { type: "inline-math", content: "x + \\frac{1}{x} = 3" },
      { type: "text", content: " হয়, তবে মান কত?" },
    ]);
  });

  it("parses block math $$...$$ and \\[...\\]", () => {
    const segments = parseMixedContent("উপপাদ্য:\n$$a^2 + b^2 = c^2$$");
    expect(segments).toEqual([
      { type: "text", content: "উপপাদ্য:\n" },
      { type: "block-math", content: "a^2 + b^2 = c^2" },
    ]);
  });

  it("does not swallow prose across currency markers with trailing/leading space", () => {
    const segments = parseMixedContent("দাম $ 50 থেকে $ 20 হয়েছে");
    expect(segments).toEqual([
      { type: "text", content: "দাম $ 50 থেকে $ 20 হয়েছে" },
    ]);
  });

  it("preserves LaTeX commands starting with n when normalizing escaped newlines", () => {
    const segments = parseMixedContent("যদি $x \\neq y$ হয়\\nতাহলে $x^2$");
    expect(segments).toEqual([
      { type: "text", content: "যদি " },
      { type: "inline-math", content: "x \\neq y" },
      { type: "text", content: " হয়\nতাহলে " },
      { type: "inline-math", content: "x^2" },
    ]);
  });

  it("extracts unwrapped LaTeX tokens into inline-math segments", () => {
    const segments = parseMixedContent("মান নির্ণয়: \\frac{3}{4} এবং x^2");
    expect(segments.some((s) => s.type === "inline-math" && s.content === "\\frac{3}{4}")).toBe(true);
    expect(segments.some((s) => s.type === "inline-math" && s.content === "x^2")).toBe(true);
  });
});
