/**
 * Hosting check time: `today at 22:40`, `11 Nov at 22:40`, and the year when
 * it is not the current one (local time).
 */
export function hostingCheckedWhen(checkedAtMs: number, now: Date): string {
  const at = new Date(checkedAtMs)
  const time = at.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })
  if (at.toDateString() === now.toDateString()) return `today at ${time}`
  const date = at.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
  return `${date} at ${time}`
}
