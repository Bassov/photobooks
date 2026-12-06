import { useState } from "react"
import { BookDemo, type BookStart } from "../../book/demo/BookDemo"
import { FOCUS } from "../../book/demo/book"
import { CoverOpenContext } from "../../book/FlatplanCell/coverOpen"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { TopBar } from "../../frame/TopBar/TopBar"
import "../../frame/TopBar/WindowScenario.css"
import { Tray } from "../../frame/Tray/Tray"
import { CoverBar } from "../CoverBar/CoverBar"
import { CoverSet } from "../CoverSet/CoverSet"
import { COVER, type Cover, coverOf } from "./cover"
import { CoverContext } from "./coverContext"
import { GENERIC } from "./shops"

/** A scenario that starts on the Cover screen: the book's page count (26 by default), the Title font list open
 *  (CV02) and, for CV20 and CV21, the frame in a window of that size on the stage. Later items add the text and the
 *  photo (C5, C7), the shop (C14). */
export interface CoverStart {
  view: "cover"
  pages?: number
  fontList?: boolean
  window?: { width: number; height: number }
}

export type CoverDemoStart = BookStart | CoverStart

/** The whole book a Back from the Cover screen returns to. */
const WHOLE_BOOK: BookStart = { mode: "arrange", view: "book", spread: FOCUS }

interface CoverFrameProps {
  pages: number
  cover: Cover
  onCover: (cover: Cover) => void
  fontList: boolean
  onBack: () => void
}

/** The Cover screen in rd-frame's frame: the top bar with `Whole book`, the cover and its bar on the table, the
 *  cover's tray (no `Fill empty frames`). The frame's view is `cover`; the top bar's way back is a spread's. A design
 *  or a colour picked keeps the title font; a colour keeps the design (the Studio's `E.setCover`). */
function CoverFrame({ pages, cover, onCover, fontList, onBack }: CoverFrameProps) {
  const [note, setNote] = useState<HTMLSpanElement | null>(null)
  const keep = (next: Cover): Cover => (cover.font ? { ...next, font: cover.font } : next)
  return (
    <EditorFrame
      mode="arrange"
      view="cover"
      bar={
        <TopBar
          view="spread"
          mode="arrange"
          title={SAMPLE_BOOK.title}
          size={SAMPLE_BOOK.size}
          pages={pages}
          onBack={onBack}
        />
      }
      table={
        <>
          <CoverSet cover={cover} pages={pages} shop={GENERIC} noteRef={setNote} />
          <CoverBar
            cover={cover}
            note={note}
            defaultFontsOpen={fontList}
            onDesign={(design) => {
              onCover(keep(coverOf(design, cover.colour)))
            }}
            onColour={(colour) => {
              onCover(keep(coverOf(cover.design, colour)))
            }}
            onFont={(font) => {
              onCover({ ...cover, font })
            }}
          />
        </>
      }
      tray={<Tray photos={SAMPLE_PHOTOS} folder={SAMPLE_BOOK.folder} cover />}
    />
  )
}

/** The stage's demo: rd-book's whole book whose Cover and Back cover cells open the Cover screen (a click or Enter),
 *  and the Cover screen whose `Whole book` returns to it. The cover (design, colour, title font) is the demo's: the
 *  whole book's cells show what the Cover screen set. The whole book starts again each time. */
export function CoverDemo({ start }: { start: CoverDemoStart }) {
  const [view, setView] = useState<"book" | "cover">(start.view === "cover" ? "cover" : "book")
  const [cover, setCover] = useState<Cover>(COVER)
  const pages = start.view === "cover" ? (start.pages ?? SAMPLE_BOOK.pages) : SAMPLE_BOOK.pages
  const book = start.view === "cover" ? WHOLE_BOOK : start
  const frame =
    view === "cover" ? (
      <CoverFrame
        pages={pages}
        cover={cover}
        onCover={setCover}
        fontList={start.view === "cover" && start.fontList === true}
        onBack={() => {
          setView("book")
        }}
      />
    ) : (
      <CoverContext.Provider value={cover}>
        <CoverOpenContext.Provider
          value={() => {
            setView("cover")
          }}
        >
          <BookDemo start={book} />
        </CoverOpenContext.Provider>
      </CoverContext.Provider>
    )
  const win = start.view === "cover" ? start.window : undefined
  if (!win) return frame
  return (
    <div className="pk-frame-stage">
      <div className="pk-frame-win" style={{ width: win.width, height: win.height }} data-width={win.width}>
        {frame}
      </div>
    </div>
  )
}
