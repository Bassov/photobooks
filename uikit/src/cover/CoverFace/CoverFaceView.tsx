import { type CSSProperties, type ReactNode, useContext } from "react"
import { Icon } from "../../ui/Icon/Icon"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import { CoverPhotoSlot } from "../CoverPhoto/slot"
import { PAGE_MM } from "../CoverSet/layout"
import { ASPECT, setTitle, titleColour, titleCq, titleFace, weaveOf } from "../designs"
import { type Cover, type CoverFont, PLACES, type TextPlace } from "../types"
import "./CoverFace.css"

export type CoverFaceSide = "front" | "back"

/** The Cover screen's text places (C5): draws a place's text (and *Type only*'s lines) in the face's type. */
export type CoverTextSlot = (place: TextPlace, text: string, lines?: readonly string[]) => ReactNode

/** The safe frame in mm (rd-prod-w5 "KC2's hinge"): `side` from the top, the bottom and the outer edge; `hinge` from
 *  the spine's edge (the back's right, the front's left). */
export interface CoverSafe {
  side: number
  hinge: number
}

export interface CoverFaceProps {
  cover: Cover
  /** Which face: the front or the back (the spine is the Cover screen's, C2). */
  face: CoverFaceSide
  /** The faces a picked title font is looked up in (`titleFace`). */
  faces: readonly CoverFont[]
  /** The ground of the photo's area while its picture is on its way; none: the `Picture`'s own (`groundOf`). */
  tone?: string | undefined
  /** The text places of the Cover screen; elsewhere (the whole book's cells, the bar's designs) the type alone. */
  text?: CoverTextSlot | undefined
  /** A bare place says `Drop a photo` (the Cover screen only; hand-off rd-cover 4.2). */
  words?: boolean
  /** A missing file's triangle in the place's middle (off in the bar's designs, which are drawn bare). */
  mark?: boolean
  /** The shop's safe frame over the face, after the face and the photo's selection; none: no frame. */
  safe?: CoverSafe | undefined
  /** The page in mm the safe frame is measured on. */
  page?: { w: number; h: number }
  /** The caller's picture of the cover's photo, drawn in place of the own image (rd-prod-w2 K5's slot). */
  picture?: ReactNode
}

/** Where the bare place's words and mark stand: the middle of the photo's place (A the front, B the plate, D the part
 *  above the band); *Type only* has no place. */
const hasPlace = (cover: Cover) => cover.design !== "C"

/** The photo's place with nothing in it: `Drop a photo`, or the missing file's triangle (rd-book's, 18 px). */
function Bare({ cover, words, mark }: { cover: Cover; words: boolean; mark: boolean }) {
  if (!hasPlace(cover)) return null
  if (cover.photoState === "missing") {
    return mark ? (
      <span className="pk-cover-miss" data-mark="">
        <Icon name="tri" />
      </span>
    ) : null
  }
  return words ? <span className="pk-cover-drop">Drop a photo</span> : null
}

/** The type alone: an empty place draws nothing (its words are the Cover screen's). */
const plain: CoverTextSlot = (_place, text, lines) =>
  text === "" ? null : lines ? lines.map((line, i) => <span key={i}>{line}</span>) : text

const focusOf = (cover: Cover) =>
  `${String(cover.photo.focus.x * 100)}% ${String(cover.photo.focus.y * 100)}%`

const pct = (f: number) => `${(f * 100).toFixed(3)}%`

/** A quarter turn: the image sized as its place turned (the crop's box is a size container), so it covers it again. */
function turned(turn: number): CSSProperties | undefined {
  const q = turn % 4
  if (q === 0) return undefined
  const rotate = `${String(q * 90)}deg`
  if (q === 2) return { rotate }
  return { position: "absolute", left: "50%", top: "50%", width: "100cqh", height: "100cqw", translate: "-50% -50%", rotate }
}

/** The ground of the photograph's area while its picture is on its way (Designer Spec rd-demo-book-1 3): the photo's
 *  tone on the face (A), the plate (B) or the part above the band (D), never on the crop's own span; none on a bare
 *  place, which keeps its own look. */
const groundIn = (cover: Cover, tone: string | undefined): CSSProperties | undefined =>
  cover.photoState ? undefined : groundOf(tone)

const classes = (...names: (string | undefined)[]) => names.filter(Boolean).join(" ") || undefined

interface Look {
  cover: Cover
  faces: readonly CoverFont[]
  tone: string | undefined
  text: CoverTextSlot
  picture: ReactNode
}

/** The cover's photo as the front shows it: cropped to its place around its focus point; none on a bare place. A
 *  crop (C7) zooms, moves and turns it under its place, as rd-book's frame does. It waits on its place's ground and
 *  fades in when it arrives (`Picture`). A caller's picture stands in the image's box. */
function Photo({ cover, picture, className }: { cover: Cover; picture: ReactNode; className?: string }) {
  if (cover.photoState) return null
  const { crop } = cover
  const turn = crop ? turned(crop.turn) : undefined
  const img =
    picture === undefined ? (
      <Picture
        className={crop ? undefined : className}
        src={cover.photo.src}
        alt=""
        draggable={false}
        decoding="async"
        style={{ objectPosition: focusOf(cover), ...turn }}
      />
    ) : (
      <span className={classes("pk-cover-picture", crop ? undefined : className)} style={turn}>
        {picture}
      </span>
    )
  if (!crop) return img
  return (
    <span
      className={className ? `pk-cover-crop ${className}` : "pk-cover-crop"}
      style={{ transform: `translate(${pct(crop.x)}, ${pct(crop.y)}) scale(${String(crop.zoom / 100)})` }}
    >
      {img}
    </span>
  )
}

function Front({ cover, faces, tone, text, picture }: Look) {
  const color = titleColour(cover)
  // an empty title is sized as the words that say what goes there (seen on the Cover screen only)
  const sized = cover.title || PLACES.title.empty
  // B, C and D size their title by the engine's rule in cqw; A's rule is in the CSS (`max(3.5cqw, 3.3cqh)`)
  const size = titleCq(cover.design, sized, ASPECT)
  const title: CSSProperties = {
    color,
    ...(size > 0 ? { fontSize: `${size.toFixed(2)}cqw` } : {}),
    // the picked font: a built-in one or the book's added face (C16)
    ...titleFace(cover, faces),
  }
  switch (cover.design) {
    case "A":
      return (
        <>
          <Photo cover={cover} picture={picture} className="pk-cover-photo" />
          <div className="pk-cover-low">
            <div className="pk-cover-title" style={title}>
              {text("title", cover.title)}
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
              ...groundIn(cover, tone),
              aspectRatio: String(cover.photo.ratio),
              width: `min(${cover.photo.ratio < 1 ? "46" : "62"}cqw, ${(54 * cover.photo.ratio).toFixed(1)}cqh)`,
            }}
          >
            <Photo cover={cover} picture={picture} />
          </div>
          <div className="pk-cover-title" style={title}>
            {text("title", cover.title)}
          </div>
        </div>
      )
    case "C": {
      const { lines } = setTitle(sized, 81, 62 / ASPECT)
      return (
        <div className="pk-cover-in">
          <div className="pk-cover-title" style={title}>
            {text("title", cover.title, lines)}
          </div>
        </div>
      )
    }
    case "D":
      return (
        <>
          <div className="pk-cover-top" style={groundIn(cover, tone)}>
            <Photo cover={cover} picture={picture} className="pk-cover-photo" />
          </div>
          <div className="pk-cover-band">
            <div className="pk-cover-title" style={title}>
              {text("title", cover.title)}
            </div>
          </div>
        </>
      )
  }
}

function Back({ cover, text }: { cover: Cover; text: CoverTextSlot }) {
  return (
    <>
      {cover.design === "D" ? <div className="pk-cover-band" /> : null}
      <div className="pk-cover-mark">
        <i className="pk-cover-dot" />
      </div>
      <div className="pk-cover-backtext">{text("back", cover.back)}</div>
    </>
  )
}

/** The safe frame over a face, in % of its width and height: the spine's edge at the hinge, the other three at the
 *  safe margin (rd-prod-w5 "KC2's hinge"; the product's `bookCoverGeometry`). No hinge strip, no wrap band. */
function Safe({ face, safe, page }: { face: CoverFaceSide; safe: CoverSafe; page: { w: number; h: number } }) {
  const y = `${String((safe.side / page.h) * 100)}%`
  const outer = `${String((safe.side / page.w) * 100)}%`
  const hinge = `${String((safe.hinge / page.w) * 100)}%`
  const style: CSSProperties = { inset: face === "front" ? `${y} ${outer} ${y} ${hinge}` : `${y} ${hinge} ${y} ${outer}` }
  return <div className="pk-coverset-safe" aria-hidden="true" style={style} />
}

/** One face of the closed book (Studio engine.css `.pb-cover`, `.pb-cover-A`–`D`, `.pb-face-front`, `.pb-face-back`,
 *  `.pb-cloth`; kit.css `.k-backtext`), rule by rule: the cloth in the cover's colour, the photo where the design puts
 *  it, the title in the design's type and colour, the back's text in the book face. It fills its box; every size is
 *  in units of the face (cqw, cqh), so it draws the same at any size. With no photo or a missing file the photo's
 *  place is bare (C4, kit.css `.k-bare`): the empty frame's ground, its words or the triangle. The Cover screen draws
 *  the title and the back's text as text places (`text`, C5). Everything it reads is a prop (rd-prod-w5 KC2). */
export function CoverFaceView({
  cover,
  face,
  faces,
  tone,
  text = plain,
  words = false,
  mark = true,
  safe,
  page = PAGE_MM,
  picture,
}: CoverFaceProps) {
  const photo = useContext(CoverPhotoSlot)
  const wrap = cover.design === "A" || cover.design === "D"
  const vars = {
    "--cloth": cover.colour,
    "--stamp": cover.ink,
    "--weave": String(weaveOf(cover.colour)),
  } as CSSProperties
  const drawn = (
    <div
      className={`pk-cover pk-cover-${cover.design} pk-face-${face}`}
      data-design={cover.design}
      data-face={face}
      data-photo={cover.photoState}
      style={face === "front" && cover.design === "A" ? { ...vars, ...groundIn(cover, tone) } : vars}
    >
      {wrap ? null : <div className="pk-cover-cloth" />}
      {face === "front" ? (
        <Front cover={cover} faces={faces} tone={tone} text={text} picture={picture} />
      ) : (
        <Back cover={cover} text={text} />
      )}
      {face === "front" && cover.photoState ? <Bare cover={cover} words={words} mark={mark} /> : null}
    </div>
  )
  // the Cover screen's front: its photo's selection beside the face, so the ring outside the edge is not clipped (C7)
  const selection = face === "front" ? photo : null
  if (!selection && !safe) return drawn
  return (
    <>
      {drawn}
      {selection}
      {safe ? <Safe face={face} safe={safe} page={page} /> : null}
    </>
  )
}
