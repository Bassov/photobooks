import { type CSSProperties, type Ref, useLayoutEffect, useRef, useState } from "react"
import { CoverFace, type CoverTextSlot } from "../CoverFace/CoverFace"
import { type Cover, spineText, titleSize } from "../demo/cover"
import { titleFace } from "../demo/fonts"
import type { Shop } from "../demo/shops"
import { spineMm, spineNote } from "../demo/spine"
import { Spine, type SpinePlace } from "../SpineField/Spine"
import { TableNote } from "../TableNote/TableNote"
import { coverLayout, GAP, PAGE_MM, spineType } from "./layout"
import "./CoverSet.css"

export interface CoverSetProps {
  cover: Cover
  /** The book's page count: the spine's width by the shop's rule. */
  pages: number
  shop: Shop
  page?: { w: number; h: number }
  /** The spine's note, for the Title font list that keeps clear of it (C3). */
  noteRef?: Ref<HTMLSpanElement>
  /** The title and the back's text as text places (C5). */
  text?: CoverTextSlot
  /** The spine as a text place, typed in its field (C6). */
  spine?: SpinePlace
}

/** The shop's safe margin on all four sides of a face, in % of its width and height. */
function Safe({ shop, page }: { shop: Shop; page: { w: number; h: number } }) {
  const style: CSSProperties = {
    inset: `${String((shop.safe / page.h) * 100)}% ${String((shop.safe / page.w) * 100)}%`,
  }
  return <div className="pk-coverset-safe" aria-hidden="true" style={style} />
}

/** The closed cover on the table (Studio kit.css `.k-coverset`, `.k-safe`, `.k-spinetext`; `_cover.js` `coverSet`):
 *  back, spine and front 10 px apart, each lifted, as large as the table allows by the rule of spec 4.1; the safe
 *  frames; the spine's text; the spine's note under it. It fills the table and measures it. The three faces are a
 *  group named `Cover`; the note is plain text after it. The text places (C5) and the spine typed in its field (C6)
 *  are the Cover screen's, as are the photo's selection (C7) and the front as a target (C8: `data-target` on the
 *  front's face, set by rd-book's carry). */
export function CoverSet({ cover, pages, shop, page = PAGE_MM, noteRef, text, spine }: CoverSetProps) {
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
  const mm = spineMm(shop, pages)
  const at = table ? coverLayout(table.w, table.h, page.w, page.h, mm) : null
  const type: CSSProperties = at
    ? {
        fontSize: `${String(spineType(at.spine, titleSize(cover.design, cover.title, at.face, at.height)))}px`,
        // the spine's text follows the Title font (hand-off rd-cover-1 7)
        ...titleFace(cover),
      }
    : {}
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
              <CoverFace cover={cover} face="back" text={text} />
              <Safe shop={shop} page={page} />
            </div>
            <div className="pk-coverset-face" data-face="spine" style={{ width: at.spine, background: cover.colour }}>
              {spine ? (
                <Spine
                  place={spine}
                  text={spineText(cover)}
                  ink={cover.ink}
                  type={type}
                  front={{ left: at.spine + GAP, width: at.face }}
                  height={at.height}
                />
              ) : (
                <div className="pk-coverset-spinetext" style={{ color: cover.ink, ...type }}>
                  {spineText(cover)}
                </div>
              )}
            </div>
            <div className="pk-coverset-face" data-face="front" style={{ width: at.face }}>
              <CoverFace cover={cover} face="front" text={text} words />
              <Safe shop={shop} page={page} />
            </div>
          </div>
          <TableNote ref={noteRef} at={at.face + GAP + at.spine / 2}>{spineNote(shop, pages)}</TableNote>
        </div>
      ) : null}
    </div>
  )
}
