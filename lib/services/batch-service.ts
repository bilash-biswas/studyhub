import { getDocs, query, where, limit, QueryConstraint } from "firebase/firestore";
import { questionsCol } from "@/lib/firebase/firestore";
import { Question } from "@/types";
import { BCS_BATCHES, BcsBatchOption } from "@/lib/constants/bcs-batches";

/**
 * Normalizes batch slug variants (e.g. "45th-bcs-preliminary", "45thbcs", "45")
 * to canonical batch ID ("45th-bcs").
 */
export function normalizeBatchSlug(slug: string): string {
  if (!slug) return "";
  const cleaned = slug.toLowerCase().trim();
  const match = cleaned.match(/(\d+)/);
  if (!match) return cleaned;

  const num = match[1];
  let suffix = "th";
  if (num.endsWith("1") && num !== "11") suffix = "st";
  else if (num.endsWith("2") && num !== "12") suffix = "nd";
  else if (num.endsWith("3") && num !== "13") suffix = "rd";

  return `${num}${suffix}-bcs`;
}

/**
 * Returns canonical ordinal prefix (e.g. "45th", "21st", "22nd", "23rd").
 */
export function getOrdinalPrefix(numStr: string): string {
  const num = numStr.replace(/\D/g, "");
  if (!num) return "";
  let suffix = "th";
  if (num.endsWith("1") && num !== "11") suffix = "st";
  else if (num.endsWith("2") && num !== "12") suffix = "nd";
  else if (num.endsWith("3") && num !== "13") suffix = "rd";
  return `${num}${suffix}`;
}

/**
 * Returns tag search variants for a given batch ID or generic tag.
 */
export function getBatchTagVariants(rawTag: string): string[] {
  const cleaned = rawTag.toLowerCase().trim();
  const bcsMatch = cleaned.match(/^#?(\d+(?:st|nd|rd|th)?)-?bcs$/);
  if (bcsMatch) {
    const prefix = getOrdinalPrefix(bcsMatch[1]);
    return Array.from(
      new Set([
        `${prefix}-bcs`,
        `${prefix}bcs`,
        `${prefix}bcs-bcs`,
        `#${prefix}-bcs`,
        `#${prefix}bcs`,
        `#${prefix}bcs-bcs`,
      ])
    );
  }
  return Array.from(new Set([cleaned, `#${cleaned}`]));
}

/**
 * Extracts canonical BCS batch ID (e.g. "46th-bcs") from tags or source string if present.
 */
export function extractCanonicalBcsBatchTag(
  tags?: string[],
  source?: string
): string | null {
  const candidates = [...(tags || []), source || ""];
  for (const item of candidates) {
    const match = String(item).toLowerCase().match(/#?(\d+)(?:st|nd|rd|th)?(?:-|\s)?bcs/);
    if (match) {
      return `${getOrdinalPrefix(match[1])}-bcs`;
    }
  }
  return null;
}

/**
 * Retrieves the batch configuration from BCS_BATCHES.
 */
export function getBatchMeta(batchId: string): BcsBatchOption | null {
  const normalizedId = normalizeBatchSlug(batchId);
  return BCS_BATCHES.find((b) => b.id === normalizedId) || null;
}

/**
 * Fetches published and verified questions for a specific BCS batch.
 */
export async function getQuestionsForBatch(
  batchId: string,
  maxQuestions: number = 250
): Promise<Question[]> {
  try {
    const tagVariants = getBatchTagVariants(normalizeBatchSlug(batchId));
    const constraints: QueryConstraint[] = [
      where("status", "==", "published"),
      where("adminVerified", "==", true),
      where("tags", "array-contains-any", tagVariants),
      limit(maxQuestions),
    ];

    const q = query(questionsCol(), ...constraints);
    const snap = await getDocs(q);

    let questions = snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    })) as Question[];

    if (questions.length === 0) {
      const normalized = normalizeBatchSlug(batchId);
      const match = normalized.match(/(\d+)/);
      const batchNum = match ? match[1] : "";
      const ordinal = batchNum ? getOrdinalPrefix(batchNum) : "";

      if (batchNum && ordinal) {
        const fallbackQ = query(
          questionsCol(),
          where("status", "==", "published"),
          where("adminVerified", "==", true),
          limit(maxQuestions)
        );
        const fallbackSnap = await getDocs(fallbackQ);
        questions = fallbackSnap.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() } as Question))
          .filter((item) => {
            const src = (item.source || "").toLowerCase();
            const tags = (item.tags || []).map((t) => t.toLowerCase());
            return (
              src.includes(`${ordinal} bcs`) ||
              src.includes(`${batchNum}th bcs`) ||
              src.includes(`${batchNum}তম বিসিএস`) ||
              tags.some(
                (t) =>
                  t.includes(ordinal) ||
                  t.includes(`${batchNum}th`) ||
                  t.includes(`${batchNum}bcs`)
              )
            );
          });
      }
    }

    return questions;
  } catch (error) {
    console.error(`Error fetching questions for batch ${batchId}:`, error);
    return [];
  }
}
