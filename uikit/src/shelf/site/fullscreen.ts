// Full screen (spec rd-shelf 4.4, hand-off 4.3): the browser's own, asked only from a press, of the site's root
// (`.pk-site`; on a real site the whole page). The word follows `fullscreenchange`. In full screen, 2000 ms without a
// pointer move or a key puts the reader at rest (`is-rest`: the bar and the strip fade over the bar's own 320 ms and
// take no pointer); any move or key brings them back, and that key does nothing else. A scenario cannot ask the
// browser without a press, so it shows the state (`show`); without `document.fullscreenEnabled` the command is absent.
import { PLAY_ICON } from "./play"

const REST = 2000

export interface FullscreenOptions {
  /** The element sent to full screen: the site's root. */
  root: HTMLElement
  /** Where `is-rest` is set: the reader's front. */
  front: HTMLElement
  /** The reader is open: only then does the rest apply and a key wake it. */
  active: () => boolean
  /** The page allows full screen (a scenario of a browser without it says false). */
  enabled: boolean
}

export interface Fullscreen {
  /** The command (`Full screen` / `Exit full screen`); the reader stands it in the bar while `enabled`. */
  readonly button: HTMLButtonElement
  readonly enabled: boolean
  readonly on: boolean
  /** A scenario's still: full screen shown (`on`, the bar held until the pointer first moves) or `rest`. */
  show: (state: "on" | "rest") => void
  exit: () => void
  /** The first real move over the site: a held rest timer runs. */
  release: () => void
  destroy: () => void
}

/** A pointer move that is a move: Chromium sends moves with no movement after layout changes. */
export const moved = (e: PointerEvent) => e.pointerType !== "mouse" || e.movementX !== 0 || e.movementY !== 0

export function createFullscreen({ root, front, active, enabled }: FullscreenOptions): Fullscreen {
  const button = document.createElement("button")
  button.type = "button"
  button.className = "ps-rd-btn ps-full"
  // shown without the browser (a scenario); real full screen is `document.fullscreenElement === root`
  let shown = false,
    held = false,
    timer: ReturnType<typeof setTimeout> | undefined
  const real = () => document.fullscreenElement === root
  const isOn = () => shown || real()

  function word() {
    const on = isOn()
    const w = on ? "Exit full screen" : "Full screen"
    button.innerHTML = `${on ? PLAY_ICON.unfull : PLAY_ICON.full}<span>${w}</span>`
    button.setAttribute("aria-label", w)
    if (button.hasAttribute("title")) button.title = w
  }
  function rest(on: boolean) {
    front.classList.toggle("is-rest", on)
  }
  function arm() {
    clearTimeout(timer)
    timer = undefined
    if (!isOn() || held) return
    timer = setTimeout(() => {
      if (isOn() && active()) rest(true)
    }, REST)
  }
  /** A move or a key: the bar comes back; true when it was away (a key then does nothing else). */
  function wake() {
    const was = front.classList.contains("is-rest")
    rest(false)
    arm()
    return was
  }
  function change() {
    if (!real()) shown = false
    held = false
    word()
    if (!isOn()) rest(false)
    arm()
  }
  function exit() {
    if (real()) void document.exitFullscreen().catch(() => {})
    shown = false
    change()
  }

  const onMove = (e: PointerEvent) => {
    if (isOn() && !held && moved(e)) wake()
  }
  const onKey = (e: KeyboardEvent) => {
    if (!isOn() || !active()) return
    if (wake()) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  }
  // capture, and before the reader's own listener: a key that wakes the bar goes no further
  root.addEventListener("keydown", onKey, true)
  root.addEventListener("pointermove", onMove)
  document.addEventListener("fullscreenchange", change)
  button.addEventListener("click", () => {
    if (isOn()) return exit()
    void root.requestFullscreen().catch(() => {})
  })
  word()

  return {
    button,
    enabled,
    get on() {
      return isOn()
    },
    show(state) {
      shown = true
      held = state === "on"
      word()
      rest(state === "rest")
      arm()
    },
    exit,
    release() {
      if (!held) return
      held = false
      arm()
    },
    destroy() {
      clearTimeout(timer)
      root.removeEventListener("keydown", onKey, true)
      root.removeEventListener("pointermove", onMove)
      document.removeEventListener("fullscreenchange", change)
      if (real()) void document.exitFullscreen().catch(() => {})
    },
  }
}
