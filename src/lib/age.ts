/**
 * Computes a child's age in full years from a YYYY-MM birthdate string,
 * ISO date string, or Google Sheets Date string.
 * Clamps future dates or malformed values to 0.
 */
export function computeAge(birthdateInput: string, now: Date = new Date()): number {
  const raw = (birthdateInput || '').trim();
  if (!raw) return 0;

  let birthYear: number;
  let birthMonth: number; // 1-12

  const ymMatch = /^(\d{4})-(\d{2})(?:-\d{2})?/.exec(raw);
  if (ymMatch) {
    birthYear = Number(ymMatch[1]);
    birthMonth = Number(ymMatch[2]);
  } else {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return 0;
    birthYear = parsed.getFullYear();
    birthMonth = parsed.getMonth() + 1;
  }

  if (birthMonth < 1 || birthMonth > 12) return 0;

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-12

  const monthsBetween = (currentYear - birthYear) * 12 + (currentMonth - birthMonth);
  if (monthsBetween <= 0) return 0;

  return Math.floor(monthsBetween / 12);
}
