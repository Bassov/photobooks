// The site's message (the Studio's `.toast` in shelf/index.html and shelf.css): one line on ink at the foot of the
// box; while a book is read it takes the title's place in the reader's bar, on paper (reader.css), and the title
// steps aside (`.ps-has-toast`, the Studio's `.has-toast`: a state class that is not `is-*` keeps the site prefix).
import "./toast.css"

export interface Toast {
  /** Say `text` for 1800 ms, or until the next message when `held` (a scenario's still). */
  say: (text: string, o?: { held?: boolean }) => void
  /** The reader is open: the message stands in its bar. */
  reading: (on: boolean) => void
  destroy: () => void
}

/** The message, in the site's root `host` (`.pk-site`); `front` is told while a message stands. */
export function createToast(host: HTMLElement, front?: () => HTMLElement | null): Toast {
  const el = document.createElement("div")
  el.className = "ps-toast"
  el.setAttribute("role", "status")
  el.hidden = true
  host.append(el)
  let timer: ReturnType<typeof setTimeout> | undefined
  const shown = (on: boolean) => {
    el.hidden = !on
    front?.()?.classList.toggle("ps-has-toast", on)
  }
  return {
    say(text, { held = false } = {}) {
      el.textContent = text
      shown(true)
      clearTimeout(timer)
      if (!held) timer = setTimeout(() => shown(false), 1800)
    },
    reading(on) {
      el.classList.toggle("is-reading", on)
    },
    destroy() {
      clearTimeout(timer)
      el.remove()
    },
  }
}
