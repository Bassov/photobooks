/** The whole book on the table: the kit's flatplan (`book/Flatplan`), found by its role and name. */
const PLAN = "section[aria-label='Whole book']"
/** A cell of it: a list item named by its pages first (`Pages 2–3`, `1`), its notes after a comma. */
const CELL = "[role='listitem'][aria-label]"
/** Frames `reveal` looks again for a plan still drawing: half a second at 60 fps. */
const TRIES = 30

/** Whether a cell's name (`Pages 2–3`, `1`, `Pages 2–3, 1 missing, 2 empty`) holds `page`. */
export function holds(name: string, page: number): boolean {
  const m = /^(?:Pages? )?(\d+)(?:–(\d+))?(?:,|$)/.exec(name)
  if (m === null) return false
  const from = Number(m[1])
  const to = m[2] === undefined ? from : Number(m[2])
  return page >= from && page <= to
}

/** The whole book's cell that holds `page`, or null (no whole book drawn, no such page). */
export function cellOf(root: ParentNode, page: number): HTMLElement | null {
  const plan = root.querySelector(PLAN)
  if (plan === null) return null
  for (const cell of plan.querySelectorAll<HTMLElement>(CELL)) {
    if (holds(cell.getAttribute('aria-label') ?? '', page)) return cell
  }
  return null
}

/**
 * `Show` of a row of several pages (Spec rd-prod-w6 §5 P39b): the cell of its first page scrolled to the middle of
 * the whole book. The whole book draws after the view changes, so a cell not there yet is looked for again on the
 * next animation frames, `tries` in all; no test id is added to a kit file.
 */
export function reveal(page: number, tries: number = TRIES): void {
  const cell = cellOf(document, page)
  if (cell !== null) {
    cell.scrollIntoView({ block: 'center', inline: 'nearest' })
    return
  }
  if (tries > 1) {
    requestAnimationFrame(() => {
      reveal(page, tries - 1)
    })
  }
}
