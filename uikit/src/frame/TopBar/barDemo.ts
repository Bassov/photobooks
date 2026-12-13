import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react"
import { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { SAMPLE_BOOK } from "../demo/sampleBook"
import { useFrameToasts } from "../demo/toasts"
import {
  MAKING_MS,
  redone,
  redoStep,
  SAMPLE_PHOTOS,
  sampleHistory,
  SAVING_MS,
  undone,
  undoStep,
  UNSAVED_MS,
  withStep,
  type BarStart,
  type History,
  type SavingState,
} from "../demo/state"

/* The top bar's live demo (spec 5: "in every scenario the frame is live"): the saving word and its cycle,
   Undo and Redo over the sample history, the rename, the making of the book and the toasts they bring.
   Kit only. The frame's demo passes the bar the book; a scenario of A04–A09 gives its starting state
   through `BarStartContext`, the others start as A01 (Saved, five steps taken). */

export const BarStartContext = createContext<BarStart | null>(null)

interface Book {
  title: string
  size: string
  pages: number
}

/** rd-foundation's trouble toast (components page "Toast"), key `library-lost` (spec 4.3). */
const LIBRARY_LOST = {
  key: "library-lost",
  mark: "triangle",
  text: "Polka lost the library folder",
  more: "Your changes are kept in this window until you allow access again.",
} as const

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null)

/** `driven`: the making is the caller's (rd-book's `Making`: it ends with the timeline or `Skip`), not 6 s of
 *  the start's. */
export function useBarDemo(sample: Book, driven?: boolean) {
  const start = useContext(BarStartContext)
  const book = start?.book ?? sample
  const [title, setTitle] = useState(book.title)
  const [history, setHistory] = useState<History>(() => start?.history ?? sampleHistory(book.title))
  const [saving, setSaving] = useState<SavingState>(start?.saving ?? "saved")
  const [hold, setHold] = useState(start?.hold ?? false)
  const [own, setMaking] = useState(driven === undefined && (start?.making ?? false))
  const making = driven ?? own
  // inside the live frame the bar's toasts go on the frame's region, so they stand where the frame puts its
  // toasts (above the tray, rd-frame M188); a bar on its own keeps a region of its own
  const frameToasts = useFrameToasts()
  const mine = useMemo(() => new ToastQueue(), [])
  const toasts = frameToasts ?? mine

  // Unsaved changes → 1.5 s → Saving… → 1 s → Saved; a held word waits for the next change
  useEffect(() => {
    if (making || hold) return
    if (saving === "unsaved") {
      const t = setTimeout(() => setSaving("saving"), UNSAVED_MS)
      return () => clearTimeout(t)
    }
    if (saving === "saving") {
      const t = setTimeout(() => setSaving("saved"), SAVING_MS)
      return () => clearTimeout(t)
    }
  }, [saving, hold, making])

  // the folder is read and the book made (after 6 s, or when the caller says); then the frame is the whole book
  // at rest, and one toast
  useEffect(() => {
    if (!own) return
    const t = setTimeout(() => {
      setMaking(false)
    }, MAKING_MS)
    return () => clearTimeout(t)
  }, [own])
  const wasMaking = useRef(making)
  useEffect(() => {
    if (wasMaking.current && !making) {
      setSaving("saved")
      toasts.add({ text: `${String(SAMPLE_PHOTOS)} photos from ${SAMPLE_BOOK.folder}` })
    }
    wasMaking.current = making
  }, [making, toasts])

  // a change: the book waits to be saved (a lost library stays Not saved)
  const changed = () => {
    setHold(false)
    setSaving((s) => (s === "failed" ? s : "unsaved"))
  }

  const undo = () => {
    const step = undoStep(history)
    if (making || !step) return
    if (step.rename) setTitle(step.rename.from)
    setHistory(undone)
    changed()
  }
  const redo = () => {
    const step = redoStep(history)
    if (making || !step) return
    if (step.rename) setTitle(step.rename.to)
    setHistory(redone)
    changed()
  }
  const rename = (to: string) => {
    if (!making) {
      setHistory((h) => withStep(h, { name: "Rename the book", rename: { from: title, to } }))
      changed()
    }
    setTitle(to)
  }
  const showWhy = () => {
    toasts.add({
      ...LIBRARY_LOST,
      action: {
        label: "Allow access",
        onAction: () => {
          setHold(false)
          setSaving("saving")
        },
      },
    })
  }

  // the Shortcuts sheet (spec 4.6): `?` opens it, not while a field has focus; the opener gets the focus back
  const [shortcuts, setShortcuts] = useState(start?.shortcutsOpen ?? false)
  const opener = useRef<HTMLElement | null>(null)
  const openShortcuts = (from: HTMLElement | null) => {
    opener.current = from
    setShortcuts(true)
  }
  const closeShortcuts = () => {
    setShortcuts(false)
  }

  // Ctrl Z, Ctrl Shift Z (⌘ on macOS), not while a field has focus; `?` alone
  const keys = { undo, redo, shortcuts, openShortcuts }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "?" && !(e.ctrlKey || e.metaKey || e.altKey) && !isField(e.target)) {
        if (keys.shortcuts) return
        e.preventDefault()
        keys.openShortcuts(document.activeElement instanceof HTMLElement ? document.activeElement : null)
        return
      }
      if (keys.shortcuts || !(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "z" || isField(e.target))
        return
      e.preventDefault()
      if (e.shiftKey) keys.redo()
      else keys.undo()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  return {
    title,
    size: book.size,
    pages: book.pages,
    saving: making ? null : saving,
    making,
    renaming: start?.renaming ?? false,
    menuOpen: start?.menuOpen ?? false,
    shortcuts,
    opener,
    openShortcuts,
    closeShortcuts,
    undoStep: making ? null : (undoStep(history)?.name ?? null),
    redoStep: making ? null : (redoStep(history)?.name ?? null),
    undo,
    redo,
    rename,
    showWhy,
    toasts,
    /** No frame around the bar: it draws its toasts' region itself. */
    ownToasts: frameToasts === null,
  }
}
