/** The US holiday season starts on the Friday after the fourth Thursday in November. */
export function isChristmasSeason(date: Date): boolean {
  const month = date.getMonth();
  if (month === 11) return date.getDate() <= 25;
  if (month !== 10) return false;
  const novemberFirst = new Date(date.getFullYear(), 10, 1).getDay();
  const thanksgiving = 1 + (4 - novemberFirst + 7) % 7 + 21;
  return date.getDate() > thanksgiving;
}
