/* The line under a book's title (spec rd-start 4.2, Designer decision): `<n> pages, edited <when>`. */

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Whole calendar days from `a` to `b` (local time; a day of 23 or 25 hours is one day). */
function calendarDays(a: Date, b: Date): number {
  const da = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const db = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((db - da) / DAY)
}

/** `<when>`: under a minute `just now`; under an hour `<n> min ago`; earlier the same day `today`; the
 *  day before `yesterday`; under 14 days `<n> days ago`; under 8 weeks `<n> weeks ago`; earlier in this
 *  calendar year `in <Month>`; in the year before `last year`; older `in <year>`. */
export function editedWhen(edited: number, now: number): string {
  const ago = now - edited
  if (ago < MINUTE) return "just now"
  if (ago < HOUR) return `${String(Math.floor(ago / MINUTE))} min ago`
  const then = new Date(edited)
  const today = new Date(now)
  const days = calendarDays(then, today)
  if (days === 0) return "today"
  if (days === 1) return "yesterday"
  if (days < 14) return `${String(days)} days ago`
  if (days < 56) return `${String(Math.floor(days / 7))} weeks ago`
  const year = then.getFullYear()
  if (year === today.getFullYear()) return `in ${MONTHS[then.getMonth()] ?? ""}`
  if (year === today.getFullYear() - 1) return "last year"
  return `in ${String(year)}`
}

/** `110 pages, edited 2 days ago`; `1 page, …`. */
export function bookLine(pages: number, edited: number, now: number): string {
  return `${String(pages)} ${pages === 1 ? "page" : "pages"}, edited ${editedWhen(edited, now)}`
}
