import type { ReactNode } from "react"
import { Handles } from "../../design/Handles/Handles"
import { handleSet, SMALL } from "../../design/demo/selection"
import { TurnCursor } from "../../design/TurnCursor/TurnCursor"
import type { CardMeta } from "../sections"
import "./152-small-frame.css"

export const card: CardMeta = {
  id: "small-frame",
  title: "Small frame",
  group: "Foundations",
  row: "Small frame",
  span: 12,
  note: "Which handles a selected frame shows, by its size on the screen. Under 48 px a side is short",
}

/* The four figures of the Studio's `53` row 1 (Designer spec rd-masters-1 3.4; `53-small-frames.js` lines 16–74):
   the eight on a 48 px frame, on the line and outside it, the three sets at their real size with the real `Handles`,
   what the pointer meets on the smallest frame. Stages and captions as the `Turn cursor` card's (rd-design-1 3.3). */

const H = 230
const GROUND = "#eef0ec"
const n = (v: number) => String(v)

/** A handle drawn `z` times its size, centred on (cx, cy): 9 px of surface in a 1.5 px ring. */
function Hd({ cx, cy, z }: { cx: number; cy: number; z: number }) {
  return (
    <rect
      x={cx - 5.25 * z}
      y={cy - 5.25 * z}
      width={10.5 * z}
      height={10.5 * z}
      fill="var(--surface)"
      stroke="var(--ink)"
      strokeWidth={1.5 * z}
    />
  )
}

function Txt({ x, y, text, anchor = "middle" }: { x: number; y: number; text: string; anchor?: "middle" | "start" }) {
  return (
    <text x={x} y={y} textAnchor={anchor}>
      {text}
    </text>
  )
}

/** A measure along x at `y`, its words `dy` from the line. */
function TicksH({ x0, x1, y, text, dy = -6 }: { x0: number; x1: number; y: number; text: string; dy?: number }) {
  return (
    <>
      <path d={`M${n(x0)} ${n(y)}H${n(x1)}M${n(x0)} ${n(y - 4)}v8M${n(x1)} ${n(y - 4)}v8`} stroke="var(--ink-2)" />
      <Txt x={(x0 + x1) / 2} y={y + dy} text={text} />
    </>
  )
}

/** A measure along y at `x`, its words beside it. */
function TicksV({ x, y0, y1, text }: { x: number; y0: number; y1: number; text: string }) {
  return (
    <>
      <path d={`M${n(x)} ${n(y0)}V${n(y1)}M${n(x - 4)} ${n(y0)}h8M${n(x - 4)} ${n(y1)}h8`} stroke="var(--ink-2)" />
      <Txt x={x + 9} y={(y0 + y1) / 2 + 4} text={text} anchor="start" />
    </>
  )
}

function Dia({ w, children }: { w: number; children: ReactNode }) {
  return (
    <svg className="pk-sfdia" viewBox={`0 0 ${n(w)} ${n(H)}`} fill="none" aria-hidden="true">
      {children}
    </svg>
  )
}

/* 1 · both sides long: the accepted eight, on a frame of 48 × 48 px, three times its size */
function Eight() {
  const Z = 3
  const X = 46
  const Y = 54
  const S = SMALL.side * Z
  const mx = X + S + 6 * Z + 16 // beside the right column of handles
  const y0 = Y - 6 * Z
  return (
    <div className="pk-sfstage" style={{ width: 300 }}>
      <Dia w={300}>
        <rect x={X} y={Y} width={S} height={S} fill={GROUND} />
        <rect x={X - Z} y={Y - Z} width={S + 2 * Z} height={S + 2 * Z} stroke="var(--ink)" strokeWidth={2 * Z} />
        {handleSet(SMALL.side, SMALL.side).at.map((h) => (
          <Hd key={h.id} cx={X + h.fx * S} cy={Y + h.fy * S} z={Z} />
        ))}
        <TicksH x0={X} x1={X + S} y={20} text="48" />
        {[0, 1, 2, 3, 4].map((k) => (
          <TicksV key={k} x={mx} y0={y0 + k * 12 * Z} y1={y0 + (k + 1) * 12 * Z} text="12" />
        ))}
      </Dia>
    </div>
  )
}

/* 2 · on the line, and outside it: a piece of a top side, six times its size */
function Side({ x0, x1, cx, out, words }: { x0: number; x1: number; cx: number; out: number; words: string }) {
  const Z = 6
  const EY = 150
  const cy = EY - out * Z
  return (
    <>
      <rect x={x0} y={EY} width={x1 - x0} height={H - EY} fill={GROUND} />
      <path d={`M${n(x0)} ${n(EY - Z)}H${n(x1)}`} stroke="var(--ink)" strokeWidth={2 * Z} />
      <Hd cx={cx} cy={cy} z={Z} />
      <path d={`M${n(cx - 50)} ${n(cy)}H${n(cx + 50)}`} stroke="var(--ink-2)" strokeDasharray="3 3" />
      <Txt x={(x0 + x1) / 2} y={212} text={words} />
    </>
  )
}

function OnTheLine() {
  const W = 330
  const half = W / 2
  const EY = 150
  return (
    <div className="pk-sfstage" style={{ width: W }}>
      <Dia w={W}>
        <Side x0={0} x1={half - 1} cx={78} out={0} words="48 px or more: on the line" />
        <Side x0={half + 1} x1={W} cx={half + 70} out={SMALL.out} words="under 48 px: outside" />
        <path d={`M${n(half)} 0V${n(H)}`} stroke="var(--surface)" strokeWidth={2} />
        <TicksV x={half + 70 + 50} y0={EY - SMALL.out * 6} y1={EY} text="6.5" />
      </Dia>
    </div>
  )
}

/* 3 · the three sets, at their real size: each frame with its 2 px line and the real `Handles` */
const SIZES: readonly (readonly [number, number, string])[] = [
  [96, 60, "eight, on the line"],
  [48, 48, "eight, on the line"],
  [96, 24, "four, at the sides"],
  [24, 48, "four, at the sides"],
  [40, 40, "four, at the corners"],
  [9.4, 9.4, "four, at the corners"],
]
const WHOLE = { x: 0, y: 0, w: 1, h: 1 }

function Sizes() {
  return (
    <div className="pk-sfstage" style={{ width: 400 }}>
      <div className="pk-sfsizes">
        {SIZES.map(([w, h, words]) => (
          <div key={`${n(w)}x${n(h)}`} data-size={`${n(w)}x${n(h)}`}>
            <i style={{ width: w, height: h }}>
              <span className="pk-sfsel" />
              <Handles frame={WHOLE} screen={{ w, h }} />
            </i>
            <span>
              <b>
                {n(w)} × {n(h)}
              </b>
              {words}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* 4 · what the pointer meets on the smallest frame (9.43 px at fit), three times its size */
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const
const sq = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y - r)}h${n(2 * r)}v${n(2 * r)}h${n(-2 * r)}z`

function Meets() {
  const Z = 3
  const CX = 150
  const CY = 113
  const f = (9.43 * Z) / 2
  const c = f + SMALL.out * Z
  const hit = (SMALL.hit * Z) / 2
  const zone = c + 19.5 * Z
  const holes = CORNERS.map(([x, y]) => sq(CX + x * c, CY + y * c, hit)).join("")
  return (
    <div className="pk-sfstage" style={{ width: 300 }}>
      <Dia w={300}>
        <path
          fillRule="evenodd"
          fill="rgba(18, 19, 17, 0.09)"
          stroke="rgba(18, 19, 17, 0.5)"
          d={`${sq(CX, CY, zone)}${holes}${sq(CX, CY, f)}`}
        />
        <rect x={CX - f} y={CY - f} width={2 * f} height={2 * f} fill={GROUND} />
        <rect x={CX - f - Z} y={CY - f - Z} width={2 * f + 2 * Z} height={2 * f + 2 * Z} stroke="var(--ink)" strokeWidth={2 * Z} />
        {CORNERS.map(([x, y]) => (
          <g key={`${n(x)},${n(y)}`}>
            <Hd cx={CX + x * c} cy={CY + y * c} z={Z} />
            <path d={sq(CX + x * c, CY + y * c, hit)} stroke="var(--ink)" strokeDasharray="3 3" />
          </g>
        ))}
        <TicksH x0={CX - c - hit} x1={CX - c + hit} y={CY + c + hit + 12} text="15" dy={16} />
        <TicksH x0={CX + c + hit} x1={CX + zone} y={CY + c} text="12" dy={16} />
      </Dia>
      <TurnCursor deg={0} x={CX + c + 11 * Z} y={CY - c - 11 * Z} size={24 * Z} />
    </div>
  )
}

export default function SmallFrameCard() {
  return (
    <div className="pk-sfboard">
      <figure style={{ width: 300 }}>
        <Eight />
        <figcaption>
          <b>Both sides 48 px or more:</b> the accepted eight, centred on the line. At 48 px a side reads 12, 12, 12,
          12, 12: a handle, a handle’s width of line, a handle. Three times its size
        </figcaption>
      </figure>
      <figure style={{ width: 330 }}>
        <OnTheLine />
        <figcaption>
          <b>On the line, and outside it.</b> On a small frame a handle’s centre stands 6.5 px out from the frame’s
          edge: its surface begins where the 2 px line ends, and nothing of it lies on the frame. Six times its size
        </figcaption>
      </figure>
      <figure style={{ width: 400 }}>
        <Sizes />
        <figcaption>
          <b>Three sets, at their real size.</b> One short side: four handles, in the middles of the sides. Both
          short: four, at the corners. On a small frame every handle stands outside the line
        </figcaption>
      </figure>
      <figure style={{ width: 300 }}>
        <Meets />
        <figcaption>
          <b>What the pointer meets</b> on the smallest frame, 5 × 5 mm at fit (three times its size). Every hit is
          whole, 15 × 15, and no two meet; all of the frame moves it. The turn cursor shows around a corner handle, as
          before
        </figcaption>
      </figure>
    </div>
  )
}
