/**
 * Computes a child's age in full years from a YYYY-MM birthdate string.
 * Clamps future dates or malformed values to 0.
 */
export function computeAge(birthdateYYYYMM: string, now: Date = new Date()): number {
  const match = /^(\d{4})-(\d{2})$/.exec((birthdateYYYYMM || '').trim());
  if (!match) return 0;

  const birthYear = Number(match[1]);
  const birthMonth = Number(match[2]); // 1-12
  if (birthMonth < 1 || birthMonth > 12) return 0;

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-12

  const monthsBetween = (currentYear - birthYear) * 12 + (currentMonth - birthMonth);
  if (monthsBetween <= 0) return 0;

  return Math.floor(monthsBetween / 12);
}
