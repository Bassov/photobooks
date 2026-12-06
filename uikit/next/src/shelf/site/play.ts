// Play (spec rd-shelf 4.4, hand-off 4.3): the book turns itself. After a turn has ended the spread waits 4000 ms
// while a line under its picture in the strip fills evenly, then the next view comes (on a phone the next page). It
// stops at the end card, on any key, on a press or drag anywhere but Pause, when All pages opens, on zoom and when
// the tab is hidden; the reader says when (`stop`). Play on the end card starts again from the cover. The clock is
// the page's own (`requestAnimationFrame`, `performance.now`), so a test drives it with the page clock.
const WAIT = 4000

const I = (d: string) =>
  `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
/** The Studio's icons (`editor/full/screens/_shelf.js` `ICON`), 16 box, stroke 1.5, round. */
export const PLAY_ICON = {
  play: I("M5.2 3.4v9.2L12.6 8z"),
  pause: I("M5.4 3.6v8.8M10.6 3.6v8.8"),
  full: I("M2.8 6V2.8H6M10 2.8h3.2V6M13.2 10v3.2H10M6 13.2H2.8V10"),
  unfull: I("M6 2.8V6H2.8M13.2 6H10V2.8M10 13.2V10h3.2M2.8 10H6v3.2"),
}

export interface PlayOptions {
  /** The reader shows a view and nothing moves: no turn, no jump, no hand on a leaf, All pages closed. */
  atRest: () => boolean
  /** The view shown is the end card. */
  atEnd: () => boolean
  /** The next view (a phone: the next page). */
  next: () => void
  /** Back to the cover (Play pressed on the end card). */
  restart: () => void
  /** The current spread's picture in the strip, where the line is drawn. */
  tab: () => HTMLElement | null
}

export interface Play {
  /** The command: `Play` / `Pause`, wherever the reader stands it. */
  readonly button: HTMLButtonElement
  readonly on: boolean
  /** Play from here; `hold`: the line stands at that part of the wait until `release` (a scenario's still). */
  start: (hold?: number) => void
  stop: () => void
  /** The first real move of the pointer over the site lets a held clock run on from where it stands. */
  release: () => void
  destroy: () => void
}

export function createPlay({ atRest, atEnd, next, restart, tab }: PlayOptions): Play {
  const button = document.createElement("button")
  button.type = "button"
  button.className = "ps-rd-btn ps-play"
  let on = false,
    raf = 0,
    // when the wait began (`performance.now()`), null while a turn is under way
    from: number | null = null,
    held: number | null = null,
    lined: HTMLElement | null = null

  function word() {
    const w = on ? "Pause" : "Play"
    button.innerHTML = `${on ? PLAY_ICON.pause : PLAY_ICON.play}<span>${w}</span>`
    button.setAttribute("aria-label", w)
    button.classList.toggle("is-on", on)
    if (button.hasAttribute("title")) button.title = w
  }
  function line(part: number | null) {
    const t = part == null ? null : tab()
    if (lined && lined !== t) {
      lined.classList.remove("ps-dwell")
      lined.style.removeProperty("--ps-part")
    }
    lined = t
    if (!t || part == null) return
    t.classList.add("ps-dwell")
    t.style.setProperty("--ps-part", Math.min(1, Math.max(0, part)).toFixed(4))
  }
  function frame() {
    raf = 0
    if (!on) return
    const now = performance.now()
    if (!atRest()) {
      from = null
      line(null)
    } else if (atEnd()) {
      stop()
      return
    } else {
      if (from == null) from = held == null ? now : now - held * WAIT
      const part = held ?? (now - from) / WAIT
      line(part)
      if (part >= 1) {
        from = null
        line(null)
        next()
      }
    }
    raf = requestAnimationFrame(frame)
  }
  function start(hold?: number) {
    if (on) return
    on = true
    held = hold ?? null
    from = null
    if (atEnd()) restart()
    word()
    raf = requestAnimationFrame(frame)
  }
  function stop() {
    if (!on) return
    on = false
    held = null
    from = null
    cancelAnimationFrame(raf)
    raf = 0
    line(null)
    word()
  }
  const hidden = () => {
    if (document.visibilityState === "hidden") stop()
  }
  document.addEventListener("visibilitychange", hidden)
  button.addEventListener("click", () => (on ? stop() : start()))
  word()

  return {
    button,
    get on() {
      return on
    },
    start,
    stop,
    release() {
      if (held == null) return
      if (from != null) from = performance.now() - held * WAIT
      held = null
    },
    destroy() {
      stop()
      document.removeEventListener("visibilitychange", hidden)
    },
  }
}
