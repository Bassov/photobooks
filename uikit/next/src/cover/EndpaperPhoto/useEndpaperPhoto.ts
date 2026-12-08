import { useEffect, useRef, useState } from "react"
import { clampCrop } from "../../book/PhotoInFrame/PhotoInFrame"
import { type Crop, NO_CROP } from "../../book/SpreadPaper/SpreadPaper"
import type { SamplePhoto } from "../../frame/demo/sampleBook"
import type { PhotoBarToggle } from "../../frame/PhotoBar/PhotoBar"
import type { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { fullSizeOf } from "../CoverPhoto/fullSize"
import type { EndpaperSide } from "../EndpaperSheet/EndpaperSheet"

/** A photo laid across an endpaper (rd-cover C10): its file, its focus point and the sheet's one crop. */
export interface EndpaperPhoto {
  id: string
  src: string
  alt: string
  ratio: number
  focus: { x: number; y: number }
  crop: Crop
}

/** Both endpapers and the switch `Same on back endpaper` (spec rd-cover 4.5): each side keeps its own photo; while
 *  the switch is on the back shows the front's. */
export interface Endpapers {
  front: EndpaperPhoto | null
  back: EndpaperPhoto | null
  same: boolean
}

/** The photos' focus points the kit knows (Studio `assets/web/manifest.js`); any other is centred. */
const FOCUS: Readonly<Record<string, { x: number; y: number }>> = { "38": { x: 0.468, y: 0.522 } }

/** A tray photo as laid on an endpaper: its full-size file (M205), at its focus point, uncropped. */
export const endpaperPhotoOf = (tile: SamplePhoto): EndpaperPhoto => ({
  id: tile.id,
  src: fullSizeOf(tile.src),
  alt: tile.alt,
  ratio: tile.ratio,
  focus: FOCUS[tile.id] ?? { x: 0.5, y: 0.5 },
  crop: NO_CROP,
})

/** What a sheet shows: the back shows the front's while the switch is on. */
export const shownOn = (ends: Endpapers, side: EndpaperSide): EndpaperPhoto | null =>
  side === "back" && ends.same ? ends.front : ends[side]

/** A photo laid on (or taken off) the sheet of `side`: on both while the switch is on ("a photo dropped on either
 *  lands on both"), else on that side alone. */
export const laid = (ends: Endpapers, side: EndpaperSide, photo: EndpaperPhoto | null): Endpapers =>
  ends.same ? { ...ends, front: photo, back: photo } : { ...ends, [side]: photo }

/** The crop of the sheet `side` shows (the front's while the switch is on). */
function cropped(ends: Endpapers, side: EndpaperSide, crop: Crop): Endpapers {
  const at: EndpaperSide = ends.same ? "front" : side
  const p = ends[at]
  return p ? { ...ends, [at]: { ...p, crop } } : ends
}

/** A scenario's start for the endpaper's photo: selected (EP02), or just removed (EP06: the toast standing). */
export interface EndpaperPhotoStart {
  selected?: boolean
  removed?: boolean
}

export const ENDPAPER_REMOVED = "Photo removed from the endpaper"

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null)

interface Options {
  side: EndpaperSide
  ends: Endpapers
  onEnds: (ends: Endpapers) => void
  queue: ToastQueue
  start?: EndpaperPhotoStart
}

/** The endpaper's photo on an Endpaper screen (spec rd-cover 4.5; hand-off 4.5; Studio `34b`): a click on the sheet
 *  selects it, Esc or a pointer elsewhere on the table lets it go. Zoom, a drag and Rotate crop it, one crop per
 *  sheet, as on the cover; Replace takes a tray tile; Remove (or Del) gives the plain endpaper back with the toast
 *  `Photo removed from the endpaper` `Undo`, whose `Undo` lays the photo back. */
export function useEndpaperPhoto({ side, ends, onEnds, queue, start }: Options) {
  const photo = shownOn(ends, side)
  const [selected, setSelected] = useState(start?.selected === true)
  const [on, setOn] = useState<PhotoBarToggle | null>(null)
  const shown = selected && photo !== null
  const crop = photo?.crop ?? NO_CROP

  const select = () => {
    if (photo) setSelected(true)
  }
  const letGo = () => {
    setOn(null)
    setSelected(false)
  }
  const zoom = (value: number) => {
    onEnds(cropped(ends, side, clampCrop({ ...crop, zoom: value })))
  }
  /** The photo moves under the pointer (already kept inside the sheet). */
  const move = (next: Crop) => {
    onEnds(cropped(ends, side, next))
  }
  const rotate = () => {
    onEnds(cropped(ends, side, { ...crop, turn: (crop.turn + 1) % 4 }))
  }
  /** Replace on: the tile picked lies across the sheet; Replace goes off, the photo stays selected. */
  const replace = (tile: SamplePhoto) => {
    setOn(null)
    onEnds(laid(ends, side, endpaperPhotoOf(tile)))
  }
  const remove = () => {
    const before = ends
    onEnds(laid(ends, side, null))
    letGo()
    // the toast outlives this screen's render: its Undo lays the photos back on the latest endpapers
    queue.add({
      text: ENDPAPER_REMOVED,
      action: {
        label: "Undo",
        onAction: () => {
          latest.current.restore(before)
        },
      },
    })
  }
  const restore = (before: Endpapers) => {
    onEnds({ ...latest.current.ends, front: before.front, back: before.back })
  }

  const latest = useRef({ ends, remove, restore })
  useEffect(() => {
    latest.current = { ends, remove, restore }
  })

  // EP06: the scenario starts just after Remove (once, also under StrictMode's second effect)
  const removedAtStart = useRef(false)
  useEffect(() => {
    if (!start?.removed || removedAtStart.current) return
    removedAtStart.current = true
    latest.current.remove()
  }, [start?.removed])

  // Esc (the bar answers its own): Replace off, else let go; Del removes; a pointer on the table off the sheet and
  // its bar lets go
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
    const onDown = (e: PointerEvent) => {
      const t = e.target
      if (!(t instanceof Element) || !t.closest(".pk-endtable") || t.closest(".pk-endsheet")) return
      letGo()
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("pointerdown", onDown, true)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("pointerdown", onDown, true)
    }
  })

  return { photo, selected: shown, on, setOn, crop, select, letGo, zoom, move, rotate, replace, remove }
}

export type EndpaperPhotoState = ReturnType<typeof useEndpaperPhoto>
