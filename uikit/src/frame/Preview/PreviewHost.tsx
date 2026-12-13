import {
  createContext,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { Preview } from "./Preview"

type Phase = "closed" | "open" | "leaving"

export interface PreviewDoor {
  /** Opens the Preview; focus returns to `opener` (else the bar's Preview button, else More) when it closes. */
  open: (opener?: HTMLElement | null) => void
}

/** The hook a Preview button calls (`onPress={() => door?.open(e.target)}`): TopBar's button and the "…" menu's
 *  row are wired to it by a one-line follow-up in their own lane; until then the host listens for the bar's button. */
export const PreviewDoorContext = createContext<PreviewDoor | null>(null)
export const usePreviewDoor = () => useContext(PreviewDoorContext)

const PREVIEW_BUTTON = ".pk-topbar-preview"
const REDUCED = () => matchMedia("(prefers-reduced-motion: reduce)").matches

function shown(el: Element | null | undefined): el is HTMLElement {
  return el instanceof HTMLElement && el.isConnected && el.checkVisibility() && !el.matches(":disabled")
}

/** Holds the frame and its Preview layer (spec 4.9): while the layer is open the frame under it is `inert`; Esc and
 *  `Back to editing` close it and focus returns to the Preview button. A disabled button (while the book is made)
 *  opens nothing. `book` fills the slot and `onOpenBook` is the strip's `Open the book` (item R10). */
export function PreviewHost({
  title,
  book,
  onOpenBook,
  defaultOpen = false,
  children,
}: {
  title: string
  book: ReactNode
  onOpenBook?: () => void
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [phase, setPhase] = useState<Phase>(defaultOpen ? "open" : "closed")
  const [shownTitle, setShownTitle] = useState(title)
  const under = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const returning = useRef(false)

  const open = useCallback((from?: HTMLElement | null) => {
    opener.current = from ?? null
    // the title as the bar shows it now (renamed in the demo), else the book's
    setShownTitle(under.current?.querySelector(".pk-title")?.textContent || title)
    setPhase("open")
  }, [title])

  const close = useCallback(() => {
    returning.current = true
    setPhase((p) => (p === "open" ? (REDUCED() ? "closed" : "leaving") : p))
  }, [])

  // the frame is inert from the commit on; the close button takes focus on open
  useEffect(() => {
    if (phase !== "open") return
    layer.current?.querySelector<HTMLElement>(".pk-preview-close")?.focus({ preventScroll: true })
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      e.stopPropagation()
      close()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [phase, close])

  // focus returns once the frame is live again
  useEffect(() => {
    if (phase === "open" || !returning.current) return
    returning.current = false
    const root = under.current
    const to = [opener.current, root?.querySelector(PREVIEW_BUTTON), root?.querySelector('[aria-label="More"]')].find(shown)
    to?.focus({ preventScroll: true })
  }, [phase])

  // Interim: TopBar's Preview button has no hook yet (its lane); capture its press here. Capture, because React
  // Aria's press handling stops the event at the button.
  const fromBar = (e: MouseEvent | KeyboardEvent) => {
    if (phase !== "closed") return
    const b = (e.target as Element).closest(PREVIEW_BUTTON)
    if (!shown(b) || b.getAttribute("aria-disabled") === "true") return
    // hosts nest (a walk's host inside a place's): the one nearest the button opens, so one press is one Preview
    if (b.closest(".pk-preview-host") !== e.currentTarget) return
    open(b)
  }
  const door = useMemo(() => ({ open }), [open])

  return (
    <PreviewDoorContext.Provider value={door}>
      <div
        className="pk-preview-host"
        onClickCapture={fromBar}
        onKeyDownCapture={(e) => e.key === "Enter" && fromBar(e)}
        onKeyUpCapture={(e) => e.key === " " && fromBar(e)}
      >
        <div className="pk-preview-under" ref={under} inert={phase === "open"}>
          {children}
        </div>
        {phase === "closed" ? null : (
          <div ref={layer} style={{ display: "contents" }}>
            <Preview
              title={shownTitle}
              book={book}
              onOpenBook={onOpenBook}
              onClose={close}
              leaving={phase === "leaving"}
              onLeft={() => setPhase("closed")}
            />
          </div>
        )}
      </div>
    </PreviewDoorContext.Provider>
  )
}
