import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { PhotoBar, type PhotoBarForce, type PhotoBarToggle } from "./PhotoBar"
import { placePhotoBar, type Box, type PhotoBarPlace } from "./placePhotoBar"
import { photoSrc } from "../../sample/photos"
import { PHOTOS as SAMPLE } from "../../sample/thailand.data"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import { toneOf } from "../demo/sampleBook"
import "./PhotoPiece.css"

export interface PiecePhoto {
  src: string
  alt: string
}

const piece = (id: string): PiecePhoto => ({
  src: photoSrc(id, 640),
  alt: SAMPLE.find((p) => p.id === id)?.alt ?? "",
})

/** The sample photographs, from the book `Thailand, summer 2026` (Designer Spec rd-demo-book §2: only photos
 *  with nobody in them): 02 (a 4:3 landscape), 11 (a 2:3 portrait, the narrow one) and 08. The keys stay as
 *  the components page names them. */
export const PHOTOS = {
  coast: piece("02"),
  wave: piece("11"),
  bay: piece("08"),
} as const satisfies Record<string, PiecePhoto>

export interface PhotoPieceProps {
  photo: PiecePhoto
  /** The photo's size on the page (Studio `32`: 396 × 148; the narrow photo 190 wide). */
  width?: number
  height?: number
  /** The photo's top inside the piece; centred by default. */
  top?: number
  zoom?: number
  on?: PhotoBarToggle | null
  force?: PhotoBarForce
  /** The demo: a click on the photo selects it, Esc or a click beside it lets it go. A card cell stays selected. */
  live?: boolean
}

const rect = (el: Element): Box => el.getBoundingClientRect()

/** A piece of a page, 440 × 176 (Studio `.k-pbstage`), with one photo selected and its bar. The piece is the
 *  bar's table: the bar is placed in it by `placePhotoBar`, and a photo that runs past its lower edge is out of
 *  sight there. */
export function PhotoPiece({
  photo,
  width = 396,
  height = 148,
  top,
  zoom: zoom0 = 100,
  on: on0 = null,
  force,
  live = false,
}: PhotoPieceProps) {
  const [selected, setSelected] = useState(true)
  const [zoom, setZoom] = useState(zoom0)
  const [on, setOn] = useState<PhotoBarToggle | null>(on0)
  const [pos, setPos] = useState<{ x: number; y: number; place: PhotoBarPlace } | null>(null)
  const pieceRef = useRef<HTMLDivElement>(null)
  const photoRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)

  const place = useCallback(() => {
    const [piece, pic, bar] = [pieceRef.current, photoRef.current, barRef.current]
    if (piece && pic && bar)
      setPos(placePhotoBar(rect(pic), rect(piece), { width: bar.offsetWidth, height: bar.offsetHeight }, null))
  }, [])

  useLayoutEffect(() => {
    if (!selected) return
    place()
    const ro = new ResizeObserver(place)
    for (const el of [pieceRef.current, photoRef.current, barRef.current]) if (el) ro.observe(el)
    window.addEventListener("resize", place)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", place)
    }
  }, [selected, place])

  const letGo = useCallback(() => {
    if (!live) return
    setSelected(false)
    setOn(null)
  }, [live])

  // Esc with the focus anywhere but the bar (the bar answers its own): Caption or Replace off, else let go.
  useEffect(() => {
    if (!live || !selected) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (on === null) letGo()
      else setOn(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [live, selected, on, letGo])

  return (
    <div
      ref={pieceRef}
      className="pk-ppiece"
      onPointerDown={live ? (e) => e.target === e.currentTarget && letGo() : undefined}
    >
      <div
        ref={photoRef}
        className="pk-ppiece-photo"
        style={{ width, height, left: (440 - width) / 2, top: top ?? (176 - height) / 2 }}
        role="button"
        tabIndex={live ? 0 : -1}
        aria-label={photo.alt}
        aria-pressed={selected}
        onClick={live ? () => setSelected(true) : undefined}
        onKeyDown={live ? (e) => (e.key === "Enter" || e.key === " ") && setSelected(true) : undefined}
      >
        {/* the piece's box is its photo's colour until its picture is there (Designer Spec rd-demo-book-1 3) */}
        <span className="pk-ppiece-crop" style={groundOf(toneOf(photo.src))}>
          <Picture src={photo.src} alt="" style={{ transform: `scale(${String(zoom / 100)})` }} />
        </span>
        {selected ? <i className="pk-ppiece-sel" /> : null}
      </div>
      {selected ? (
        <PhotoBar
          ref={barRef}
          zoom={zoom}
          onZoomChange={setZoom}
          on={on}
          onOnChange={setOn}
          onLetGo={letGo}
          place={pos?.place ?? "lower"}
          style={pos ? { left: pos.x, top: pos.y } : { visibility: "hidden" }}
          force={force}
        />
      ) : null}
    </div>
  )
}

/** The page's demo: the piece centred on a `--paper` stage (spec rd-frame 5, `photo-bar`). */
export function PhotoStage({ children }: { children: ReactNode }) {
  return <div className="pk-pstage">{children}</div>
}
