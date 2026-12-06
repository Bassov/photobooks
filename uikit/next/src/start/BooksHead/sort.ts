/* The sort of Start's books (spec rd-start 4.2, Designer decision): `Last edited` and `Created` newest
   first, `Title` A to Z, case-blind, numbers by value. The choice holds while the screen lives. */

export type SortKey = "edited" | "title" | "created"

/** The list's rows, in their order: the key and its word. */
export const SORTS: readonly (readonly [SortKey, string])[] = [
  ["edited", "Last edited"],
  ["title", "Title"],
  ["created", "Created"],
]

export const sortWord = (key: SortKey) => SORTS.find(([k]) => k === key)?.[1] ?? "Last edited"

export interface Sortable {
  title: string
  edited: number
  created: number
}

const byTitle = new Intl.Collator("en", { sensitivity: "base", numeric: true })

/** A new list in the order of `key`; ties keep their order. */
export function sortBooks<T extends Sortable>(books: readonly T[], key: SortKey): T[] {
  const list = [...books]
  if (key === "title") return list.sort((a, b) => byTitle.compare(a.title, b.title))
  return list.sort((a, b) => b[key] - a[key])
}
