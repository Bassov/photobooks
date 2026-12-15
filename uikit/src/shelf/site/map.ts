// The map of a long shelf (spec rd-shelf 3 and 4.3; the Studio's `shelfMap` in editor/full/screens/_shelf.js and
// `.sk-map*` in shelf-kit.css). Every book is a tick in its own colour, as tall as its format, standing on one line;
// a frame holds the ticks of the books that are whole in the box; the book in hand's tick stands higher, the one under
// the pointer a little higher, and is named. On a phone it is smaller, with no years and no name. This module only
// draws; shelf.ts says which books are framed, in hand and under the pointer, and hears the pointer and the keys.
// A year label nearer than 8 px to the name, along the map, fades out while the name is shown (spec rd-shelf-1 2.1).
// A name wider than the map ends at the map's right end and grows to the left, its stem on the tick (rd-shelf-1 2.2).
import "./map.css"
import type { Book } from "./engine"

/** One tick's column: the tick and the gap at its right (the gap belongs to the tick at its left, spec 4.3). */
export const MAP_GAP = 1
/** The frame stands this far clear of the ticks on every side. */
export const MAP_CLEAR = 3
/** The years: a fifth year is not written when it would start within this many px of the year before it. */
const YEAR_ROOM = 34
/** The oldest year stands at the map's end only when it clears the year before it by this many px. */
const OLDEST_CLEAR = 8
/** A year label nearer than this many px to the name, along the map, is not shown (hand-off rd-shelf-1 4.2). */
const NAME_CLEAR = 8

export interface MapForm {
  /** A tick's width. */
  tick: number
  /** The tallest format's tick. */
  tall: number
  /** A phone's map: no years, no name. */
  phone: boolean
}
export const WIDE_MAP: MapForm = { tick: 3, tall: 18, phone: false }
export const PHONE_MAP: MapForm = { tick: 2, tall: 12, phone: true }

export interface ShelfMap {
  readonly el: HTMLElement
  /** One column, in px. */
  readonly step: number
  /** The map's width, in px. */
  readonly width: number
  /** The books whole in the box (first..last); a negative `first` draws no frame. */
  frame: (first: number, last: number) => void
  /** The book in hand. */
  hand: (i: number) => void
  /** The book under the pointer, named on a wide map; -1 for none. */
  over: (i: number) => void
  /** The column under `x` px from the map's left edge. */
  indexAt: (x: number) => number
  /** Writes the years once the map is on the page and shown (they are measured). */
  years: () => void
}

const el = (tag: string, cls: string) => {
  const e = document.createElement(tag)
  e.className = cls
  return e
}

export function makeMap(books: readonly Book[], form: MapForm): ShelfMap {
  const step = form.tick + MAP_GAP
  const width = books.length * step - MAP_GAP
  const maxH = Math.max(...books.map((b) => b.page.h))
  const map = el("div", form.phone ? "ps-map is-phone" : "ps-map")
  map.style.setProperty("--ps-tick", form.tick + "px")
  map.style.width = width + "px"
  map.style.height = form.tall + 4 + "px"
  // one stop for the keyboard (spec 4.3, Designer decision): a slider over the books
  map.tabIndex = 0
  map.setAttribute("role", "slider")
  map.setAttribute("aria-label", "Books on the shelf")
  map.setAttribute("aria-orientation", "horizontal")
  map.setAttribute("aria-valuemin", "1")
  map.setAttribute("aria-valuemax", String(books.length))
  const row = el("div", "ps-map-row")
  row.setAttribute("aria-hidden", "true")
  const ticks = books.map((b) => {
    const t = document.createElement("i")
    t.style.height = Math.round((form.tall * b.page.h) / maxH) + "px"
    t.style.background = b.color
    row.append(t)
    return t
  })
  const win = el("div", "ps-map-win")
  map.append(row, win)
  const yearsEl = el("div", "ps-map-years")
  yearsEl.setAttribute("aria-hidden", "true")
  const tip = el("div", "ps-map-tip")
  tip.setAttribute("aria-hidden", "true")
  tip.hidden = true
  const tipTitle = document.createElement("b"),
    tipYear = document.createElement("span")
  tip.append(tipTitle, tipYear)
  if (!form.phone) map.append(yearsEl, tip)

  let atHand = -1,
    atOver = -1,
    yearsDone = false
  // the name's box in the map's own px while it is shown, and each written year's box (read once: they never move)
  let named: { left: number; right: number } | null = null
  let labels: { el: HTMLElement; left: number; right: number }[] = []
  const under = () => {
    for (const { el: s, left, right } of labels)
      s.classList.toggle("is-under", !!named && right > named.left - NAME_CLEAR && left < named.right + NAME_CLEAR)
  }
  const clampI = (i: number) => Math.max(0, Math.min(books.length - 1, i))

  return {
    el: map,
    step,
    width,
    frame(first, last) {
      win.hidden = first < 0
      if (first < 0) return
      win.style.left = first * step - MAP_CLEAR + "px"
      win.style.width = (last - first + 1) * step - MAP_GAP + 2 * MAP_CLEAR + "px"
    },
    hand(i) {
      if (atHand >= 0) ticks[atHand]?.classList.remove("is-hand")
      atHand = i
      const t = ticks[i],
        b = books[i]
      if (i < 0 || !t || !b) return
      t.classList.add("is-hand")
      map.setAttribute("aria-valuenow", String(i + 1))
      map.setAttribute("aria-valuetext", `${b.title}, ${b.year}`)
    },
    over(i) {
      if (i === atOver) return
      if (atOver >= 0) ticks[atOver]?.classList.remove("is-over")
      atOver = i
      if (i >= 0) ticks[i]?.classList.add("is-over")
      if (form.phone) return
      tip.hidden = i < 0
      if (i < 0) {
        named = null
        under()
        return
      }
      const b = books[i]
      if (!b) return
      tipTitle.textContent = b.title
      tipYear.textContent = String(b.year)
      // centred on its tick, never past the map's two ends; the stem stays on the tick (spec 4.3, mockup.png); a name
      // wider than the map ends at its right end and grows to the left (spec rd-shelf-1 2.2)
      const mid = i * step + form.tick / 2
      const w = tip.offsetWidth
      const left = w > width ? width - w : Math.max(0, Math.min(width - w, mid - w / 2))
      tip.style.left = left + "px"
      tip.style.setProperty("--ps-stem", (mid - left).toFixed(2) + "px")
      named = { left, right: left + w }
      under()
    },
    indexAt: (x) => clampI(Math.floor(x / step)),
    years() {
      if (yearsDone || form.phone || !map.isConnected || !map.offsetWidth) return
      yearsDone = true
      // the newest, then each fifth year under its first book unless it starts within 34 px of the year before;
      // the oldest at the map's end when it clears the year before it (spec 4.3)
      const last = books.at(-1)
      if (!last) return
      const oldest = +last.year
      const seen = new Set<number>()
      let lastX = -99,
        lastSpan: HTMLElement | null = null
      books.forEach((b, i) => {
        const y = +b.year
        if (seen.has(y)) return
        seen.add(y)
        const x = i * step
        if (y === oldest && i) {
          const s = el("span", "")
          s.textContent = String(y)
          s.style.right = "0"
          yearsEl.append(s)
          const before = lastSpan ? lastSpan.offsetLeft + lastSpan.offsetWidth : -Infinity
          if (width - s.offsetWidth - before < OLDEST_CLEAR) s.remove()
          return
        }
        if (i && (y % 5 || x - lastX < YEAR_ROOM)) return
        const s = el("span", "")
        s.textContent = String(y)
        s.style.left = x + "px"
        yearsEl.append(s)
        lastX = x
        lastSpan = s
      })
      // the spans that stayed (the oldest year's may have been removed)
      labels = [...yearsEl.children].map((c) => {
        const s = c as HTMLElement
        return { el: s, left: s.offsetLeft, right: s.offsetLeft + s.offsetWidth }
      })
      under()
    },
  }
}
