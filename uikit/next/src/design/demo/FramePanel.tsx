import { useState } from "react"
import { CaptionSection } from "../Inspector/CaptionSection"
import { FrameSection } from "../Inspector/FrameSection"
import { Inspector, InspectorHeader } from "../Inspector/Inspector"
import { PhotoSection } from "../Inspector/PhotoSection"
import {
  type FrameKey,
  frameMm,
  LAYERS_7_8,
  layerWord,
  pageWord,
  photoFile,
  ppiOf,
  rangeOf,
  reorder,
} from "./inspector"
import type { DesignFrame, DesignSpread } from "./spreads"
import { chosenStyle, type FrameStyle, NONE, SAMPLE_OWN, withLook } from "./styles"

const KEYS: readonly FrameKey[] = ["x", "y", "w", "h"]

export interface FramePanelProps {
  spread: DesignSpread
  /** The spread's frames as they stand (the layers of `extra` frames follow the spread's own). */
  frames: readonly DesignFrame[]
  /** The one selected photo frame. */
  frame: DesignFrame
  /** Its angle as the state holds it: typed here or turned on the page (D23), the field runs with it. */
  angle: number
  onAngle: (deg: number) => void
  onMm: (key: FrameKey, mm: number) => void
  locked: boolean
  onLocked: (on: boolean) => void
}

/** The inspector of Design's demo for one selected photo frame (Designer spec rd-design 4.7; `05g`): Photo, Frame
 *  and Caption as the Inspector demo composes them. X, Y, W, H and Angle read the demo's state, so a move or a turn
 *  on the page runs in the fields; the style, the order and the caption are this panel's own. */
export function FramePanel({ spread, frames, frame, angle, onAngle, onMm, locked, onLocked }: FramePanelProps) {
  const [layers, setLayers] = useState<readonly string[]>(() =>
    spread.index === 3 ? [...LAYERS_7_8, ...frames.filter((f) => !LAYERS_7_8.includes(f.id)).map((f) => f.id)] : frames.map((f) => f.id),
  )
  const [styles, setStyles] = useState<Readonly<Record<string, FrameStyle>>>({})
  const [captions, setCaptions] = useState<Readonly<Record<string, string>>>({})
  if (!frame.photo) return null
  const mm = frameMm(frame)
  const file = photoFile(frame.photo)
  const ranges = Object.fromEntries(KEYS.map((k) => [k, rangeOf(frame, k)])) as Record<
    FrameKey,
    { min: number; max: number }
  >
  const at = layers.indexOf(frame.id)
  const style = styles[frame.id] ?? NONE
  return (
    <Inspector header={<InspectorHeader icon="image" title="Photo" sub={pageWord(spread.pages, frame)} />}>
      <PhotoSection key={frame.id} photo={frame.photo} file={file} ppi={ppiOf(file, mm.w)} />
      <FrameSection
        mm={mm}
        ranges={ranges}
        onMm={onMm}
        angle={angle}
        onAngle={onAngle}
        style={style.key}
        onStyle={(k) => {
          setStyles((s) => ({ ...s, [frame.id]: chosenStyle(k, SAMPLE_OWN) }))
        }}
        own={SAMPLE_OWN}
        look={style.look}
        onLook={(k, v) => {
          setStyles((s) => ({ ...s, [frame.id]: withLook(s[frame.id] ?? NONE, k, v) }))
        }}
        onSaveAs={() => {
          /* The dialog is D11's (its inspector demo); here the choice stays as it was. */
        }}
        layer={layerWord(layers, frame.id)}
        atBack={at === 0}
        atFront={at === layers.length - 1}
        onOrder={(move) => {
          setLayers((ls) => reorder(ls, frame.id, move))
        }}
        locked={locked}
        onLocked={onLocked}
      />
      <CaptionSection
        value={captions[frame.id] ?? ""}
        onChange={(v) => {
          setCaptions((c) => ({ ...c, [frame.id]: v }))
        }}
      />
    </Inspector>
  )
}
