import { useEffect, useRef, useState } from "react"
import { clampCrop } from "../../book/PhotoInFrame/PhotoInFrame"
import { type Crop, NO_CROP } from "../../book/SpreadPaper/SpreadPaper"
import type { SamplePhoto } from "../../frame/demo/sampleBook"
import type { PhotoBarToggle } from "../../frame/PhotoBar/PhotoBar"
import type { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { type Cover, photoShot, withPhotoShot } from "../demo/cover"
import type { TextStep } from "../demo/text"
import { fullSizeOf } from "./fullSize"

/** A scenario's start for the cover's photo (C7): selected, with `Replace` on (CV06), or just removed (CV07: the
 *  toast standing). */
export interface PhotoStart {
  selected?: boolean
  replace?: boolean
  removed?: boolean
}

export const REMOVED = "Photo removed from the cover"

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null)

interface Options {
  cover: Cover
  onCover: (cover: Cover) => void
  /** A step of the top bar's history (the cover's one history, `useCoverText`). */
  record: (step: TextStep) => void
  /** The history's undo from outside the top bar (the toast's `Undo`). */
  undo: () => void
  queue: ToastQueue
  start?: PhotoStart
}

/** The cover's photo on the Cover screen (Designer spec rd-cover 3 `CoverPhoto`, 4.2, 4.3; hand-off rd-cover 4.3):
 *  selected by a click on the front, let go by Esc or a pointer on the back, the spine or the table. Zoom, a drag and
 *  Rotate crop it as in a frame; Replace takes a tray tile; Remove (or Del) leaves the front bare with the toast
 *  `Photo removed from the cover` `Undo`. Each change is one step of the top bar's history; a zoom being set changes
 *  its own step. A missing file can be selected: Replace and Remove only. *Type only* and a bare front have nothing
 *  to select. */
export function useCoverPhoto({ cover, onCover, record, undo, queue, start }: Options) {
  const [selected, setSelected] = useState(start?.selected === true)
  const [on, setOn] = useState<PhotoBarToggle | null>(start?.replace ? "replace" : null)
  const zooming = useRef<TextStep | null>(null)
  const can = cover.design !== "C" && cover.photoState !== "none"
  const shown = selected && can
  const missing = cover.photoState === "missing"
  const crop = cover.crop ?? NO_CROP

  const step = (name: string, after: Cover, before: Cover = cover): TextStep => {
    const s: TextStep = { name, photo: { before: photoShot(before), after: photoShot(after) } }
    record(s)
    return s
  }
  const commit = (name: string, after: Cover) => {
    zooming.current = null
    step(name, after)
    onCover(after)
  }

  const select = () => {
    if (can) setSelected(true)
  }
  const letGo = () => {
    zooming.current = null
    setOn(null)
    setSelected(false)
  }
  const zoom = (value: number) => {
    const after = { ...cover, crop: clampCrop({ ...crop, zoom: value }) }
    const s = zooming.current
    if (s?.photo) s.photo.after = photoShot(after)
    else zooming.current = step("Zoom the photo on the cover", after)
    onCover(after)
  }
  /** The photo moves under the pointer (already kept inside its place). */
  const move = (next: Crop) => {
    zooming.current = null
    onCover({ ...cover, crop: next })
  }
  /** The move ended: one step from where it started. */
  const moved = (from: Crop) => {
    step("Move the photo on the cover", cover, { ...cover, crop: from })
  }
  const rotate = () => {
    commit("Rotate the photo on the cover", { ...cover, crop: { ...crop, turn: (crop.turn + 1) % 4 } })
  }
  /** Replace on: the tile picked is the cover's photo, as placed; Replace goes off, the photo stays selected. */
  const replace = (tile: SamplePhoto) => {
    setOn(null)
    const photo = { id: tile.id, src: fullSizeOf(tile.src), alt: tile.alt, focus: { x: 0.5, y: 0.5 }, ratio: tile.ratio, onPhoto: "ink" as const }
    commit("Replace the photo on the cover", withPhotoShot(cover, { photo }))
  }
  const remove = () => {
    commit("Remove the photo from the cover", withPhotoShot(cover, { photo: cover.photo, photoState: "none" }))
    letGo()
    // the toast outlives this render: its Undo is the history's latest
    queue.add({ text: REMOVED, action: { label: "Undo", onAction: () => latest.current.undo() } })
  }

  const latest = useRef({ undo, remove })
  useEffect(() => {
    latest.current = { undo, remove }
  })

  // CV07: the scenario starts just after Remove (once, also under StrictMode's second effect)
  const removedAtStart = useRef(false)
  useEffect(() => {
    if (!start?.removed || removedAtStart.current) return
    removedAtStart.current = true
    latest.current.remove()
  }, [start?.removed])

  // Esc (the bar answers its own): Replace off, else let go; Del removes the selected photo
  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (on) setOn(null)
        else letGo()
      } else if ((e.key === "Delete" || e.key === "Backspace") && !isField(e.target)) {
        e.preventDefault()
        remove()
      }
    }
    // a pointer on the back, the spine or the table lets it go; the front, its bar and the Cover bar keep it
    const onDown = (e: PointerEvent) => {
      const t = e.target
      if (!(t instanceof Element) || !t.closest(".pk-coverset-table")) return
      if (t.closest('.pk-coverset-face[data-face="front"]')) return
      letGo()
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("pointerdown", onDown, true)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("pointerdown", onDown, true)
    }
  })

  return { can, selected: shown, missing, on, setOn, crop, select, letGo, zoom, move, moved, rotate, replace, remove }
}

export type CoverPhotoState = ReturnType<typeof useCoverPhoto>
