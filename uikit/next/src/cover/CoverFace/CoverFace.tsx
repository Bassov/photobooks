import type { CSSProperties } from "react"
import { ASPECT, type Cover, FONTS, setTitle, titleColour, titleCq, weaveOf } from "../demo/cover"
import "./CoverFace.css"

export type CoverFaceSide = "front" | "back"

export interface CoverFaceProps {
  cover: Cover
  /** Which face: the front or the back (the spine is the Cover screen's, C2). */
  face: CoverFaceSide
}

const focusOf = (cover: Cover) =>
  `${String(cover.photo.focus.x * 100)}% ${String(cover.photo.focus.y * 100)}%`

/** The cover's photo as the front shows it: cropped to its place around its focus point. */
function Photo({ cover, className }: { cover: Cover; className?: string }) {
  return (
    <img
      className={className}
      src={cover.photo.src}
      alt=""
      draggable={false}
      decoding="async"
      style={{ objectPosition: focusOf(cover) }}
    />
  )
}

function Front({ cover }: { cover: Cover }) {
  const color = titleColour(cover)
  // B, C and D size their title by the engine's rule in cqw; A's rule is in the CSS (`max(3.5cqw, 3.3cqh)`)
  const size = titleCq(cover.design, cover.title, ASPECT)
  const picked = FONTS.find((f) => f.name === cover.font)
  const title: CSSProperties = {
    color,
    ...(size > 0 ? { fontSize: `${size.toFixed(2)}cqw` } : {}),
    ...(picked ? { fontFamily: picked.family, fontStyle: picked.italic ? "italic" : "normal" } : {}),
  }
  switch (cover.design) {
    case "A":
      return (
        <>
          <Photo cover={cover} className="pk-cover-photo" />
          <div className="pk-cover-low">
            <div className="pk-cover-title" style={title}>
              {cover.title}
            </div>
          </div>
        </>
      )
    case "B":
      return (
        <div className="pk-cover-in">
          <div
            className="pk-cover-plate"
            style={{
              aspectRatio: String(cover.photo.ratio),
              width: `min(${cover.photo.ratio < 1 ? "46" : "62"}cqw, ${(54 * cover.photo.ratio).toFixed(1)}cqh)`,
            }}
          >
            <Photo cover={cover} />
          </div>
          <div className="pk-cover-title" style={title}>
            {cover.title}
          </div>
        </div>
      )
    case "C": {
      const { lines } = setTitle(cover.title, 81, 62 / ASPECT)
      return (
        <div className="pk-cover-in">
          <div className="pk-cover-title" style={title}>
            {lines.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </div>
        </div>
      )
    }
    case "D":
      return (
        <>
          <div className="pk-cover-top">
            <Photo cover={cover} className="pk-cover-photo" />
          </div>
          <div className="pk-cover-band">
            <div className="pk-cover-title" style={title}>
              {cover.title}
            </div>
          </div>
        </>
      )
  }
}

function Back({ cover }: { cover: Cover }) {
  return (
    <>
      {cover.design === "D" ? <div className="pk-cover-band" /> : null}
      <div className="pk-cover-mark">
        <i className="pk-cover-dot" />
      </div>
      <div className="pk-cover-backtext">{cover.back}</div>
    </>
  )
}

/** One face of the closed book (Studio engine.css `.pb-cover`, `.pb-cover-A`–`D`, `.pb-face-front`, `.pb-face-back`,
 *  `.pb-cloth`; kit.css `.k-backtext`), rule by rule: the cloth in the cover's colour, the photo where the design puts
 *  it, the title in the design's type and colour, the back's text in the book face. It fills its box; every size is
 *  in units of the face (cqw, cqh), so it draws the same at any size. Later items add the bare and missing photo
 *  (C4), the text places' states (C5) and the spine (C2). */
export function CoverFace({ cover, face }: CoverFaceProps) {
  const wrap = cover.design === "A" || cover.design === "D"
  const vars = {
    "--cloth": cover.colour,
    "--stamp": cover.ink,
    "--weave": String(weaveOf(cover.colour)),
  } as CSSProperties
  return (
    <div
      className={`pk-cover pk-cover-${cover.design} pk-face-${face}`}
      data-design={cover.design}
      data-face={face}
      style={vars}
    >
      {wrap ? null : <div className="pk-cover-cloth" />}
      {face === "front" ? <Front cover={cover} /> : <Back cover={cover} />}
    </div>
  )
}
