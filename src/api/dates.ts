// todayYmd() built from local calendar parts, never from an ISO timestamp
// slice (D-11). Slicing `.toISOString()` reads UTC components — east of UTC
// that yields tomorrow's date late in the evening, exactly the year-boundary
// corruption D-11 exists to prevent.
export function todayYmd(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
