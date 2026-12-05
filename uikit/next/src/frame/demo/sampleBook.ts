/* The sample book of the frame's demo: the Studio's book (kit.js BOOK, HEAD, PAGER; the mock-ups' top bar
   and tray). Sample copy; later stages put the real book on the table. */
export const SAMPLE_BOOK = {
  title: "Oahu, February 2026",
  /** The page size as the size button reads it. */
  size: "28 × 21 cm",
  pages: 26,
  folder: "2026-02 Oahu",
  /** The spread the frame opens on (Studio FOCUS 3: pages 7–8). */
  spread: "7–8",
} as const

export const pagesWord = (n: number) => (n === 1 ? "1 page" : `${String(n)} pages`)
export const pagerLabel = (spread: string, pages: number) => `${spread} / ${String(pages)}`
