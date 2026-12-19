// The keys and the wheel on the shelf (shelf.ts). Keys are heard on the root (spec rd-shelf 2), not on the document.
import { wheelPx } from "./row"
import { listen, sheetOpen, type ShelfCtx } from "./shelfCtx"
import { layout } from "./shelfLayout"
import { openBook, select } from "./shelfSelect"

// A ring is drawn round a book only while the keyboard is being used to move between them; taking the mouse
// or a finger to the page clears it.
const KEYS_MOVE = new Set(["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"])

// the pile stands up and down: ↓ is the next book, ↑ the one before (← → as everywhere); Home and End bring the first
// and the last book to hand (spec rd-shelf 4.2), a long row going to that end. Says whether the key moved.
function moveKey(c: ShelfCtx, key: string) {
  const pile = c.mode === "pile"
  if (key === (pile ? "ArrowDown" : "ArrowRight") || key === "ArrowRight") select(c, c.sel + 1)
  else if (key === (pile ? "ArrowUp" : "ArrowLeft") || key === "ArrowLeft") select(c, c.sel - 1)
  else if (key === "Home" || key === "End") {
    const end = key === "End"
    select(c, end ? c.books.length - 1 : 0, { edge: end ? "end" : "start" })
  } else return false
  return true
}

// Enter on the root or on a book's button: the book in hand opens, another comes to hand
function enter(c: ShelfCtx, e: KeyboardEvent, on: Element | null, onHit: boolean) {
  if (!(on === c.app || onHit || on === c.dom.handHit)) return
  const f = onHit ? +((on as HTMLElement).dataset.i ?? c.sel) : c.sel
  e.preventDefault()
  if (f === c.sel) openBook(c, 0)
  else select(c, f)
}

function keydown(c: ShelfCtx, e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (sheetOpen(c)) {
    if (e.key === "Escape") c.closeCredits()
    return
  }
  const on = document.activeElement
  const onHit = !!on && on.classList.contains("ps-hit") && on !== c.dom.handHit
  if (moveKey(c, e.key)) {
    if (onHit) c.dom.hitEls[c.sel]?.focus({ preventScroll: true })
    e.preventDefault()
  } else if (e.key === "Enter") enter(c, e, on, onHit)
}

// A long row: the wheel moves it at once, 1 px per px of the larger delta, and it stops at its ends; the book in
// hand stays in hand. Ctrl with the wheel is the browser's (spec rd-shelf 4.2, Designer decision).
function wheel(c: ShelfCtx, e: WheelEvent) {
  const r = c.geo?.row
  if (e.ctrlKey || !r || c.mode !== "row" || sheetOpen(c)) return
  e.preventDefault()
  const d = wheelPx(e, c.geo?.W ?? c.app.clientWidth)
  if (!d) return
  c.pin = { x: r.x - d }
  layout(c, { immediate: true })
}

export function hearKeys(c: ShelfCtx) {
  const app = c.app
  listen(c, app, "keydown", (e) => KEYS_MOVE.has(e.key) && app.classList.add("is-kbd"), { capture: true })
  listen(c, app, "pointerdown", () => app.classList.remove("is-kbd"), { capture: true })
  listen(c, app, "keydown", (e) => keydown(c, e))
  listen(c, app, "wheel", (e) => wheel(c, e), { passive: false })
}
