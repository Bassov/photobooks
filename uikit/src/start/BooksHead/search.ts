/* The search on Start (spec rd-start 4.2): by the title, capitals and small letters alike, the trimmed
   text anywhere in it. The books keep the order they come in (the sort's). */

const fold = (s: string) => s.toLocaleLowerCase("en")

/** The books whose title holds `query`; all of them when the trimmed query is empty. */
export function matchBooks<T extends { title: string }>(books: readonly T[], query: string): readonly T[] {
  const q = fold(query.trim())
  if (q === "") return books
  return books.filter((b) => fold(b.title).includes(q))
}
