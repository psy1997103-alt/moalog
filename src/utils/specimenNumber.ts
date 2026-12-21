/**
 * Extracts clean numeric digits from any raw or corrupted specimen number
 * (e.g. "NO.NO.016", "No.No.016", "No.016", "#016", "SPECIMEN #16", "16")
 * and zero-pads to at least 3 characters ("016").
 */
export function extractSpecimenDigits(raw?: string | number | null, fallbackIndex = 1): string {
  const str = raw !== undefined && raw !== null ? String(raw).trim() : '';
  const stripped = str.replace(/^(?:\s*(?:no\.?|specimen\s*#?|#)\s*)+/gi, '').trim();
  const digitMatch = stripped.match(/\d+/) || str.match(/\d+/);
  const parsed = digitMatch ? parseInt(digitMatch[0], 10) : fallbackIndex;
  const safeNum = Number.isFinite(parsed) && parsed > 0 ? parsed : Math.max(1, fallbackIndex);
  return String(safeNum).padStart(3, '0');
}

/** Canonical uppercase badge format: "NO.016" */
export function formatSpecimenNoUpper(raw?: string | number | null, fallbackIndex = 1): string {
  return `NO.${extractSpecimenDigits(raw, fallbackIndex)}`;
}

/** Canonical stored/card label format: "No.016" */
export function formatSpecimenNoLabel(raw?: string | number | null, fallbackIndex = 1): string {
  return `No.${extractSpecimenDigits(raw, fallbackIndex)}`;
}
