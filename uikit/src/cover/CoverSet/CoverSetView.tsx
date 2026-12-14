import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { type CoverSafe, type CoverTextSlot, CoverFaceView } from "../CoverFace/CoverFaceView"
import { spineText, titleFace } from "../designs"
import { Spine, type SpinePlace } from "../SpineField/Spine"
import { TableNote } from "../TableNote/TableNote"
import type { Cover, CoverFont } from "../types"
import { coverLayout, fitSpineType, GAP, PAGE_MM, spineType } from "./layout"
import "./CoverSet.css"

export interface CoverSetProps {
  cover: Cover
  /** The spine's width in mm (the shop's rule on the book's pages). */
  spineMm: number
  /** The spine's note under it: `Spine 30 mm for 110 pages`. */
  note: string
  /** The faces a picked title font is looked up in (the front's title, the spine's text). */
  faces: readonly CoverFont[]
  /** The ground of the front's photo while its picture is on its way. */
  tone?: string | undefined
  /** The shop's safe frame on the back and the front, in mm; none: no frames. */
  safe?: CoverSafe | undefined
  page?: { w: number; h: number }
  /** The caller's picture of the front's photo (`CoverFaceView`'s slot). */
  picture?: ReactNode
  /** The spine's note, for the Title font list that keeps clear of it (C3). */
  noteRef?: Ref<HTMLSpanElement> | undefined
  /** The title and the back's text as text places (C5). */
  text?: CoverTextSlot | undefined
  /** The spine as a text place, typed in its field (C6). */
  spine?: SpinePlace | undefined
}

/** The spine's type fitted to its run (Studio switch-accept C1): from `start`, measured on the spine's text itself
 *  with its cut lifted, against 90 % of the spine's height (both on screen, so any zoom of the table cancels out);
 *  again whenever `deps` change or a font finishes loading. Until measured, `start`. */
function useSpineFit(spineRef: RefObject<HTMLDivElement | null>, start: number, deps: readonly unknown[]): number {
  const [fonts, setFonts] = useState(0)
  useEffect(() => {
    const set = document.fonts
    const loaded = () => {
      setFonts((n) => n + 1)
    }
    set.addEventListener("loadingdone", loaded)
    return () => {
      set.removeEventListener("loadingdone", loaded)
    }
  }, [])
  const key = JSON.stringify([start, fonts, ...deps])
  const [fit, setFit] = useState<{ key: string; size: number } | null>(null)
  useLayoutEffect(() => {
    const el = spineRef.current?.querySelector<HTMLElement>(".pk-coverset-spinetext")
    if (!el || !spineRef.current || !start) return
    const room = 0.9 * spineRef.current.getBoundingClientRect().height
    el.style.maxHeight = "none"
    const size = fitSpineType(start, room, (s) => {
      el.style.fontSize = `${String(s)}px`
      return el.getBoundingClientRect().height
    })
    el.style.maxHeight = ""
    el.style.fontSize = `${String(size)}px`
    setFit((f) => (f?.key === key && f.size === size ? f : { key, size }))
  }, [spineRef, start, key])
  return fit?.key === key ? fit.size : start
}

/** The closed cover on the table (Studio kit.css `.k-coverset`, `.k-safe`, `.k-spinetext`; `_cover.js` `coverSet`):
 *  back, spine and front 10 px apart, each lifted, as large as the table allows by the rule of spec 4.1; the safe
 *  frames; the spine's text; the spine's note under it. It fills the table and measures it. The three faces are a
 *  group named `Cover`; the note is plain text after it. The text places (C5) and the spine typed in its field (C6)
 *  are the Cover screen's, as are the photo's selection (C7) and the front as a target (C8: `data-target` on the
 *  front's face, set by rd-book's carry). Everything it reads is a prop (rd-prod-w5 KC2). */
export function CoverSetView({
  cover,
  spineMm,
  note,
  faces,
  tone,
  safe,
  page = PAGE_MM,
  picture,
  noteRef,
  text,
  spine,
}: CoverSetProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [table, setTable] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      setTable((t) => (t && t.w === el.clientWidth && t.h === el.clientHeight ? t : { w: el.clientWidth, h: el.clientHeight }))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  const at = table ? coverLayout(table.w, table.h, page.w, page.h, spineMm) : null
  // the spine's text follows the Title font (hand-off rd-cover-1 7)
  const face = titleFace(cover, faces)
  const words = spineText(cover)
  const spineRef = useRef<HTMLDivElement>(null)
  const size = useSpineFit(spineRef, at ? spineType(at.spine, at.face, at.height) : 0, [
    words,
    face?.fontFamily,
    face?.fontStyle,
    at?.height,
  ])
  const type: CSSProperties = at ? { fontSize: `${String(size)}px`, ...face } : {}
  return (
    <div className="pk-coverset-table" ref={ref}>
      {at ? (
        <div
          className="pk-coverset"
          style={
            {
              left: at.left,
              top: at.top,
              height: at.height,
              "--pk-cover-back-size": "16px",
            } as CSSProperties
          }
        >
          <div className="pk-coverset-faces" role="group" aria-label="Cover">
            <div className="pk-coverset-face" data-face="back" style={{ width: at.face }}>
              <CoverFaceView cover={cover} face="back" faces={faces} tone={tone} text={text} safe={safe} page={page} />
            </div>
            <div
              className="pk-coverset-face"
              data-face="spine"
              ref={spineRef}
              style={{ width: at.spine, background: cover.colour }}
            >
              {spine ? (
                <Spine
                  place={spine}
                  text={words}
                  ink={cover.ink}
                  type={type}
                  front={{ left: at.spine + GAP, width: at.face }}
                  height={at.height}
                />
              ) : (
                <div className="pk-coverset-spinetext" style={{ color: cover.ink, ...type }}>
                  {words}
                </div>
              )}
            </div>
            <div className="pk-coverset-face" data-face="front" style={{ width: at.face }}>
              <CoverFaceView
                cover={cover}
                face="front"
                faces={faces}
                tone={tone}
                text={text}
                words
                safe={safe}
                page={page}
                picture={picture}
              />
            </div>
          </div>
          <TableNote ref={noteRef} at={at.face + GAP + at.spine / 2}>
            {note}
          </TableNote>
        </div>
      ) : null}
    </div>
  )
}
