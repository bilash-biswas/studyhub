import { describe, it, expect } from "vitest";
import {
  normalizeBatchSlug,
  getOrdinalPrefix,
  getBatchTagVariants,
  extractCanonicalBcsBatchTag,
} from "../lib/services/batch-service";

describe("batch-service helpers", () => {
  it("normalizes slugs across numeric and ordinal forms", () => {
    expect(normalizeBatchSlug("45")).toBe("45th-bcs");
    expect(normalizeBatchSlug("46th-bcs-preliminary")).toBe("46th-bcs");
    expect(normalizeBatchSlug("21st-bcs")).toBe("21st-bcs");
    expect(normalizeBatchSlug("22nd-bcs")).toBe("22nd-bcs");
    expect(normalizeBatchSlug("23rd-bcs")).toBe("23rd-bcs");
    expect(normalizeBatchSlug("11")).toBe("11th-bcs");
  });

  it("computes ordinal prefixes properly including teens", () => {
    expect(getOrdinalPrefix("11")).toBe("11th");
    expect(getOrdinalPrefix("12")).toBe("12th");
    expect(getOrdinalPrefix("13")).toBe("13th");
    expect(getOrdinalPrefix("21")).toBe("21st");
    expect(getOrdinalPrefix("32")).toBe("32nd");
    expect(getOrdinalPrefix("43")).toBe("43rd");
    expect(getOrdinalPrefix("50")).toBe("50th");
  });

  it("generates all BCS Firestore query tag variants", () => {
    const variants = getBatchTagVariants("45th-bcs");
    expect(variants).toContain("45th-bcs");
    expect(variants).toContain("45thbcs");
    expect(variants).toContain("#45th-bcs");
    expect(variants).toContain("#45thbcs");
  });

  it("extracts canonical BCS batch tag from question tags or source", () => {
    expect(extractCanonicalBcsBatchTag(["bcs", "46thbcs"], undefined)).toBe("46th-bcs");
    expect(extractCanonicalBcsBatchTag([], "35th BCS Preliminary")).toBe("35th-bcs");
    expect(extractCanonicalBcsBatchTag(["banking"], "Bangladesh Bank AD")).toBeNull();
  });
});
