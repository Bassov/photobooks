import { useState } from "react"
import { BookDemo, type BookStart } from "../../book/demo/BookDemo"
import { FOCUS } from "../../book/demo/book"
import { CoverOpenContext } from "../../book/FlatplanCell/coverOpen"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { TopBar } from "../../frame/TopBar/TopBar"
import "../../frame/TopBar/WindowScenario.css"
import { Tray } from "../../frame/Tray/Tray"
import { CoverSet } from "../CoverSet/CoverSet"
import { COVER } from "./cover"
import { GENERIC } from "./shops"

/** A scenario that starts on the Cover screen: the book's page count (26 by default) and, for CV20 and CV21, the
 *  frame in a window of that size on the stage. Later items add the bar's state (C3), the text and the photo
 *  (C5, C7), the shop (C14). */
export interface CoverStart {
  view: "cover"
  pages?: number
  window?: { width: number; height: number }
}

export type CoverDemoStart = BookStart | CoverStart

/** The whole book a Back from the Cover screen returns to. */
const WHOLE_BOOK: BookStart = { mode: "arrange", view: "book", spread: FOCUS }

/** The Cover screen in rd-frame's frame: the top bar with `Whole book`, the cover on the table, the cover's tray (no
 *  `Fill empty frames`). The frame's view is `cover`; the top bar's way back is a spread's. */
function CoverFrame({ pages, onBack }: { pages: number; onBack: () => void }) {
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
      table={<CoverSet cover={COVER} pages={pages} shop={GENERIC} />}
      tray={<Tray photos={SAMPLE_PHOTOS} folder={SAMPLE_BOOK.folder} cover />}
    />
  )
}

/** The stage's demo: rd-book's whole book whose Cover and Back cover cells open the Cover screen (a click or Enter),
 *  and the Cover screen whose `Whole book` returns to it. The whole book starts again each time. */
export function CoverDemo({ start }: { start: CoverDemoStart }) {
  const [view, setView] = useState<"book" | "cover">(start.view === "cover" ? "cover" : "book")
  const pages = start.view === "cover" ? (start.pages ?? SAMPLE_BOOK.pages) : SAMPLE_BOOK.pages
  const book = start.view === "cover" ? WHOLE_BOOK : start
  const frame =
    view === "cover" ? (
      <CoverFrame pages={pages} onBack={() => setView("book")} />
    ) : (
      <CoverOpenContext.Provider value={() => setView("cover")}>
        <BookDemo start={book} />
      </CoverOpenContext.Provider>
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
