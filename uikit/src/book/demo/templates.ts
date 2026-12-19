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

/** How far two frames' edges may be apart and still be the same arrangement: half a percent of the page, as prod's
 *  `findSameSavedTemplate` (rd-prod-w2 P16b, `user-templates` UT2). */
const SAME_FRAME = 0.005

/** The template that already has these frames (each box in the same order, within `SAME_FRAME`), or null: a second
 *  `Save as template` of it adds nothing (rd-prod-w2 P16b). */
export function sameTemplate(list: readonly Layout[], frames: Layout["frames"]): Layout | null {
  const flat = (fs: Layout["frames"]) => fs.flatMap((f) => [f.x, f.y, f.w, f.h])
  const wanted = flat(frames)
  return (
    list.find((t) => {
      const have = flat(t.frames)
      return have.length === wanted.length && have.every((v, i) => Math.abs(v - (wanted[i] ?? Infinity)) <= SAME_FRAME)
    }) ?? null
  )
}

/** The status line after `Save as template` of an arrangement saved before (rd-prod-w2 P16b). */
export const alreadyWords = (name: string) => `Already in My templates as “${name}”`

/** The toast after `Delete` (hand-off 4.6). */
export const deletedWords = (name: string) => `“${name}” deleted`
