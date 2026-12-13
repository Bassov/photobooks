import type { Layout } from "./layouts"

/* The book's own templates on the Layouts sheet's second tab (hand-off 4.6, `04b`; Designer spec rd-book 4.6;
   rd-book B12): pure operations on the list, in its order. A template is a layout with a name the user gives. */

/** `name` given to the template `id`; an empty name (after trimming) keeps the old one. */
export function renameTemplate(list: readonly Layout[], id: string, name: string): readonly Layout[] {
  const next = name.trim()
  if (next === "") return list
  return list.map((t) => (t.id === id ? { ...t, name: next } : t))
}

/** A copy of `id` right after it, named `<name> copy` (Designer spec 4.6). `newId`: the copy's id. */
export function duplicateTemplate(list: readonly Layout[], id: string, newId: string): readonly Layout[] {
  const at = list.findIndex((t) => t.id === id)
  const t = list[at]
  if (!t) return list
  return [...list.slice(0, at + 1), { ...t, id: newId, name: `${t.name} copy` }, ...list.slice(at + 1)]
}

/** The template `id` taken out, with where it stood (for `Undo`). */
export function removeTemplate(
  list: readonly Layout[],
  id: string,
): { list: readonly Layout[]; removed: { template: Layout; at: number } | null } {
  const at = list.findIndex((t) => t.id === id)
  const t = list[at]
  if (!t) return { list, removed: null }
  return { list: list.filter((x) => x.id !== id), removed: { template: t, at } }
}

/** `template` put back at `at` (or at the end when the list got shorter). */
export function restoreTemplate(list: readonly Layout[], template: Layout, at: number): readonly Layout[] {
  if (list.some((t) => t.id === template.id)) return list
  return [...list.slice(0, at), template, ...list.slice(at)]
}

/** `Template N` for `Save as template`: N one more than the templates there are, past any name taken. */
export function nextTemplateName(list: readonly Layout[]): string {
  const taken = new Set(list.map((t) => t.name))
  let n = list.length + 1
  while (taken.has(`Template ${String(n)}`)) n++
  return `Template ${String(n)}`
}

/** The toast after `Delete` (hand-off 4.6). */
export const deletedWords = (name: string) => `“${name}” deleted`
