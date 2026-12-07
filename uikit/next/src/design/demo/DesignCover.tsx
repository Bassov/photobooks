import { useState } from "react"
import { CoverBar } from "../../cover/CoverBar/CoverBar"
import { COVER, type Cover, coverOf } from "../../cover/demo/cover"
import { GENERIC } from "../../cover/demo/shops"
import { CoverSet } from "../../cover/CoverSet/CoverSet"
import { EndpaperBar } from "../../cover/EndpaperBar/EndpaperBar"
import { EndpaperSheet, type EndpaperSide } from "../../cover/EndpaperSheet/EndpaperSheet"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import "../../frame/Table/Table.css"
import { TopBar } from "../../frame/TopBar/TopBar"
import { Tray } from "../../frame/Tray/Tray"

/* The Cover and the Endpaper in Design (Designer spec rd-design 4.9, hand-off 4.9): nothing on them is a frame, so
   they are rd-cover's screens in both modes: its cover or sheet on the table, its bar, its full tray; no inspector
   (the slot closes: the frame is Arrange's), no Design tools, no rulers. The top bar's switch stays as it was set
   and keeps its side: Design. The cover's look and the endpapers' switch are the demo's while it lives. */

/** The cover the demo shows and the endpapers' `Same on back endpaper` switch, kept across the screens. */
export interface DesignCoverState {
  cover: Cover
  setCover: (cover: Cover) => void
  same: boolean
  setSame: (same: boolean) => void
}

export function useDesignCover(): DesignCoverState {
  const [cover, setCover] = useState<Cover>(COVER)
  const [same, setSame] = useState(true)
  return { cover, setCover, same, setSame }
}

/** A design or a colour picked keeps the title, the back's text, the photo and the title font (rd-cover's rule). */
function kept(next: Cover, cover: Cover): Cover {
  const texts = { ...next, title: cover.title, back: cover.back, photo: cover.photo }
  return cover.font ? { ...texts, font: cover.font } : texts
}

const bar = (
  <TopBar
    view="spread"
    mode="design"
    title={SAMPLE_BOOK.title}
    size={SAMPLE_BOOK.size}
    pages={SAMPLE_BOOK.pages}
  />
)

const tray = <Tray photos={SAMPLE_PHOTOS} folder={SAMPLE_BOOK.folder} cover />

/** The Cover in Design (DV01): rd-cover's Cover screen; its bar's arrow pages on to the front endpaper. */
export function DesignCoverFrame({ c, onNext }: { c: DesignCoverState; onNext: () => void }) {
  const [note, setNote] = useState<HTMLSpanElement | null>(null)
  const { cover, setCover } = c
  return (
    <EditorFrame
      mode="arrange"
      view="cover"
      bar={bar}
      table={
        <>
          <CoverSet cover={cover} pages={SAMPLE_BOOK.pages} shop={GENERIC} noteRef={setNote} />
          <CoverBar
            cover={cover}
            note={note}
            onNext={onNext}
            onDesign={(design) => {
              setCover(kept(coverOf(design, cover.colour), cover))
            }}
            onColour={(colour) => {
              setCover(kept(coverOf(cover.design, colour), cover))
            }}
            onFont={(font) => {
              setCover({ ...cover, font })
            }}
          />
        </>
      }
      tray={tray}
    />
  )
}

export interface DesignEndpaperFrameProps {
  c: DesignCoverState
  side: EndpaperSide
  onPrevious: () => void
  onNext?: () => void
}

/** An Endpaper in Design (DV02): rd-cover's Endpaper screen in the cover's colour; its pager runs Cover, Front
 *  endpaper, pages 1–2 and the last pages, Back endpaper. */
export function DesignEndpaperFrame({ c, side, onPrevious, onNext }: DesignEndpaperFrameProps) {
  return (
    <EditorFrame
      mode="arrange"
      view="spread"
      bar={bar}
      table={
        <>
          <EndpaperSheet side={side} colour={c.cover.colour} />
          <EndpaperBar side={side} same={c.same} onSame={c.setSame} onPrevious={onPrevious} onNext={onNext} />
        </>
      }
      tray={tray}
    />
  )
}
