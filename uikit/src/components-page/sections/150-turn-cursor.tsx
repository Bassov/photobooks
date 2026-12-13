import { SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { spreadAt } from "../../design/demo/spreads"
import { TURN } from "../../design/demo/turn"
import { TurnCursor } from "../../design/TurnCursor/TurnCursor"
import type { CardMeta } from "../sections"
import "./150-turn-cursor.css"

export const card: CardMeta = {
  id: "turn-cursor",
  title: "Turn cursor",
  group: "Foundations",
  row: "Turn cursor",
  span: 12,
  note: "Beside a corner of a selected frame. Ink 1.5 px on an edge of the surface colour",
}

/* The three figures of the Studio's `43` row 1 (Designer spec rd-design-1 3.3; `43-turn-states.js`): the drawing
   eight times its size, the place beside a corner four times its size, the picture on four grounds. */

const pages78 = spreadAt(3)
const photoOf = (id: string) => {
  const p = pages78.frames.find((f) => f.id === id)?.photo
  const sample = SAMPLE_PHOTOS.find((s) => s.src === p?.src)
  return p && sample ? { src: p.src, ratio: sample.ratio } : null
}
/** The wave (the frame `s1`) and the photo under the place (the frame `tall`, the first of the spread). */
const WAVE = photoOf("s1")
const UNDER = photoOf("tall")

/* 1 · the drawing, eight times its size, on its 24 × 24 pixels; four ticks point at the hot spot */
const S = 8
const O = 19
const B = TURN.box * S
const GRID = Array.from({ length: TURN.box + 1 }, (_, k) => `M${String(O + k * S)} ${String(O)}v${String(B)}M${String(O)} ${String(O + k * S)}h${String(B)}`).join("")
const M = O + B / 2

function Drawing() {
  return (
    <div className="pk-tstage" style={{ width: 230 }}>
      <svg className="pk-tdia" viewBox="0 0 230 230" fill="none" aria-hidden="true">
        <path d={GRID} stroke="rgba(18, 19, 17, 0.07)" />
        <rect x={O} y={O} width={B} height={B} stroke="rgba(18, 19, 17, 0.3)" />
        <path
          d={`M${String(M)} ${String(O - 9)}v7M${String(M)} ${String(O + B + 2)}v7M${String(O - 9)} ${String(M)}h7M${String(O + B + 2)} ${String(M)}h7`}
          stroke="var(--ink-2)"
        />
      </svg>
      <TurnCursor deg={0} x={M} y={M} size={B} />
    </div>
  )
}

/* 2 · where it shows: the upper right corner of a selected frame, four times its size */
const Z = 4
const CX = 150
const CY = 124
const H = 230
const ZONE = [
  [-19.5, -19.5],
  [19.5, -19.5],
  [19.5, 19.5],
  [0, 19.5],
  [0, 7.5],
  [7.5, 7.5],
  [7.5, -7.5],
  [-7.5, -7.5],
  [-7.5, 0],
  [-19.5, 0],
]
  .map(([x, y]) => `${String(CX + x * Z)},${String(CY + y * Z)}`)
  .join(" ")

function Measure({ x0, x1, y, text }: { x0: number; x1: number; y: number; text: string }) {
  return (
    <>
      <path d={`M${String(x0)} ${String(y)}H${String(x1)}M${String(x0)} ${String(y - 4)}v8M${String(x1)} ${String(y - 4)}v8`} stroke="var(--ink-2)" />
      <text x={(x0 + x1) / 2} y={y - 6} textAnchor="middle">
        {text}
      </text>
    </>
  )
}

function Place() {
  return (
    <div className="pk-tstage" style={{ width: 330 }}>
      {UNDER ? (
        <div className="pk-tunder" style={{ top: CY, width: CX, height: H - CY }}>
          <img src={UNDER.src} alt="" />
        </div>
      ) : null}
      <svg className="pk-tdia" viewBox={`0 0 330 ${String(H)}`} fill="none" aria-hidden="true">
        <polygon points={ZONE} fill="rgba(18, 19, 17, 0.09)" stroke="rgba(18, 19, 17, 0.5)" />
        <path d={`M0 ${String(CY - 4)}H${String(CX + 4)}V${String(H)}`} stroke="var(--ink)" strokeWidth={8} />
        <rect x={CX - 30} y={CY - 30} width={60} height={60} stroke="var(--ink)" strokeDasharray="3 3" />
        <rect x={CX - 21} y={CY - 21} width={42} height={42} fill="var(--surface)" stroke="var(--ink)" strokeWidth={6} />
        <Measure x0={CX - 78} x1={CX + 78} y={CY - 92} text="39" />
        <Measure x0={CX + 30} x1={CX + 78} y={CY + 62} text="12" />
        <Measure x0={CX - 30} x1={CX + 30} y={CY - 40} text="15" />
      </svg>
      <TurnCursor deg={0} x={CX + 52} y={CY - 50} size={96} />
    </div>
  )
}

/* 3 · the grounds it meets, at its real size: the table, a page, a light and a dark part of the wave */
const GH = 200
const IMG_W = 640

function Spot({ fx, fy }: { fx: number; fy: number }) {
  if (!WAVE) return null
  const hh = IMG_W / WAVE.ratio
  const top = Math.round(Math.min(0, Math.max(GH - hh, GH / 2 - fy * hh)))
  return <img src={WAVE.src} alt="" style={{ width: IMG_W, left: Math.round(41 - fx * IMG_W), top }} />
}

function Grounds() {
  return (
    <div className="pk-tstage" style={{ width: 340 }}>
      <div className="pk-tgrounds">
        <div data-ground="table">
          <TurnCursor deg={0} />
        </div>
        <div data-ground="page">
          <TurnCursor deg={0} />
        </div>
        <div data-ground="light">
          <Spot fx={0.72} fy={0.2} />
          <TurnCursor deg={0} />
        </div>
        <div data-ground="dark">
          <Spot fx={0.42} fy={0.52} />
          <TurnCursor deg={0} />
        </div>
      </div>
      <div className="pk-tlabels">
        <span>the table</span>
        <span>a page</span>
        <span>a light photo</span>
        <span>a dark photo</span>
      </div>
    </div>
  )
}

export default function TurnCursorCard() {
  return (
    <div className="pk-tboard">
      <figure style={{ width: 230 }}>
        <Drawing />
        <figcaption>
          <b>The turn cursor,</b> eight times its size: a quarter of a circle with a head at each end. The image is
          24 × 24, its hot spot in the middle, where the four ticks point. Ink 1.5 px on an edge of the surface colour
        </figcaption>
      </figure>
      <figure style={{ width: 330 }}>
        <Place />
        <figcaption>
          <b>Where it shows</b> (a corner, four times its size): from the handle’s hit, 15 × 15, out to 12 px more,
          outside the frame only. On the handle the pointer sizes the frame, inside the frame it moves it
        </figcaption>
      </figure>
      <figure style={{ width: 340 }}>
        <Grounds />
        <figcaption>
          <b>On every ground,</b> at its real size. The light edge carries it over a dark photograph, the ink over a
          page and the table, as the handles are carried
        </figcaption>
      </figure>
    </div>
  )
}
