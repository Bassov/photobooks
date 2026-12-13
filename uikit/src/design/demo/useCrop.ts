import { useCallback, useEffect, useState } from "react"
import { MOVING } from "../../book/demo/BookDemo"
import { clampCrop } from "../../book/PhotoInFrame/PhotoInFrame"
import type { Crop } from "../../book/SpreadPaper/SpreadPaper"
import type { TableStatus } from "../../frame/Table/Table"
import { ARROWS } from "./selection"
import { CROP_SHIFT_STEP, CROP_STEP, cropOf, croppable, nudged } from "./crop"
import type { DesignFrame } from "./spreads"
import type { DesignStart } from "./state"
import { onSpread } from "./useSelection"

export interface CropDeps {
  start: DesignStart
  frames: readonly DesignFrame[]
  selected: readonly string[]
}

/** What the surface paints and hands to the photo in crop. */
export interface CropState {
  /** Each photo frame's crop by id (a frame not named: as it was placed). */
  crops: Readonly<Record<string, Crop>>
  /** The frame in crop: its handles leave and its photo takes the drag and the wheel. */
  cropping: string | null
  /** The photo of a frame (its id) moves or zooms: the change is given the crop as it stands. */
  move: (id: string, change: (c: Crop) => Crop) => void
  /** The status line in crop: rd-book's sentence. */
  status: TableStatus | null
}

const STATUS: TableStatus = { text: MOVING }
const MODIFIERS: ReadonlySet<string> = new Set(["Shift", "Control", "Alt", "Meta"])

/** The photo moved inside its frame in Design (hand-off rd-design 4.5 *Crop*; Designer spec rd-design 4.5; D20):
 *  Enter or a double click on the one selected photo frame starts it; Esc, Enter, a press elsewhere on the table or
 *  any other key end it, the frame still selected. In crop the arrows move the photo 1 % of the frame, Shift 10 %,
 *  and nothing else hears them; the drag and the wheel are `CropBox`'s. The start's `crops` (the walk's book) are
 *  the photos' crops; the scenario's `crop` is live. */
export function useCrop({ start, frames, selected }: CropDeps): CropState {
  const [crops, setCrops] = useState<Readonly<Record<string, Crop>>>(() => {
    // the book's crops (the walk: what Design gave the photos before), then the scenario's frame in crop
    const c = start.crop
    const kept = start.crops ?? {}
    return c ? { ...kept, [c.id]: clampCrop({ zoom: c.zoom, x: c.x, y: c.y, turn: 0 }) } : kept
  })
  const [held, setCropping] = useState<string | null>(() => start.crop?.id ?? null)
  // a frame no longer the one selected (taken away, Undo) is out of crop
  const cropping = held !== null && croppable(frames, selected) === held ? held : null

  const move = useCallback((id: string, change: (c: Crop) => Crop) => {
    setCrops((all) => ({ ...all, [id]: change(cropOf(all, id)) }))
  }, [])

  useEffect(() => {
    const stop = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !onSpread(e.target)) return
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey
      if (cropping === null) {
        const id = croppable(frames, selected)
        if (e.key !== "Enter" || !plain || e.shiftKey || id === null) return
        stop(e)
        setCropping(id)
        return
      }
      // a modifier alone waits for its key (Shift before an arrow)
      if (MODIFIERS.has(e.key)) return
      const dir = ARROWS[e.key]
      if (plain && dir) {
        stop(e)
        const step = e.shiftKey ? CROP_SHIFT_STEP : CROP_STEP
        move(cropping, (c) => nudged(c, dir[0] * step, dir[1] * step))
        return
      }
      setCropping(null)
      if (plain && (e.key === "Escape" || e.key === "Enter")) stop(e)
    }
    // a press on the table outside the photo ends crop and does nothing else: the frame stays selected
    const press = (e: PointerEvent) => {
      const t = e.target
      if (cropping === null || !(t instanceof Element)) return
      if (!t.closest(".pk-design-table .pk-table-view:not([data-hand])") || t.closest("[data-crop]")) return
      stop(e)
      setCropping(null)
    }
    // a double click on the selected photo frame starts it
    const twice = (e: MouseEvent) => {
      const t = e.target
      if (cropping !== null || !(t instanceof Element) || !t.closest(".pk-design-table")) return
      const id = t.closest<HTMLElement>("[data-frame]")?.dataset.frame
      if (id !== undefined && croppable(frames, selected) === id) setCropping(id)
    }
    window.addEventListener("keydown", key, { capture: true })
    window.addEventListener("pointerdown", press, { capture: true })
    window.addEventListener("dblclick", twice)
    return () => {
      window.removeEventListener("keydown", key, { capture: true })
      window.removeEventListener("pointerdown", press, { capture: true })
      window.removeEventListener("dblclick", twice)
    }
  }, [cropping, frames, selected, move])

  return { crops, cropping, move, status: cropping === null ? null : STATUS }
}
