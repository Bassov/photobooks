import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { FrameDemo } from "../../frame/demo/FrameDemo"
import type { FrameView } from "../../frame/demo/state"
import { BookSide } from "../BookSide/BookSide"
import { FinishSheet } from "../FinishSheet/FinishSheet"
import { viewOf, type Shown } from "./check"
import { FinishCards } from "./FinishCards"
import { PDF_MS, useRunClock } from "./run"
import { closed, PDF_RUN, pdfStepped, type FinishStart } from "./state"
import { FACTS, WORDS } from "./words"
import "./FinishDemo.css"

/** The sample book's cover photograph (the Oahu series' cover, see Credits). */
const COVER = "./covers/salt-water.webp"

/** rd-frame's frame, live (whole book, Arrange), with the Finish sheet over it (Designer spec rd-finish 5). While
 *  the sheet is open the frame is `inert`; closing it gives the focus back to the top bar's Finish button. The
 *  button opening the sheet again is N7's (`TopBar`'s `finish` prop).
 *  `Show` on a check row (spec 4.2) closes the sheet, sets the frame's view (a spread for one place, the whole book
 *  for several) and writes the target on the frame's root as `data-shown`; the places themselves are the other
 *  stages' screens, joined in `rd-demo`. */
export function FinishDemo({ start }: { start: FinishStart }) {
  const [s, setS] = useState(start)
  const [view, setView] = useState<FrameView>("book")
  const [shown, setShown] = useState<Shown | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(start.open)
  // The PDF's run goes on with the sheet open or closed (a hidden run, N7's button).
  useRunClock(s.pdf.at === "run" ? s.pdf : null, PDF_MS, () => {
    setS((x) => ({ ...x, pdf: pdfStepped(x.pdf) }))
  })
  useEffect(() => {
    if (wasOpen.current && !s.open) {
      host.current?.querySelector<HTMLElement>(".pk-topbar [data-form='main']")?.focus({ preventScroll: true })
    }
    wasOpen.current = s.open
  }, [s.open])
  // The frame (rd-frame's, read-only here) takes its view at mount: a new view mounts it anew, then the target is
  // written on its root.
  useLayoutEffect(() => {
    const root = host.current?.querySelector(".pk-frame")
    if (shown) root?.setAttribute("data-shown", shown)
  }, [shown, view])
  const onShow = (to: Shown) => {
    setShown(to)
    setView((v) => viewOf(to, v))
    setS(closed)
  }
  return (
    <div className="pk-finish-host" ref={host}>
      <div className="pk-finish-under" inert={s.open}>
        <FrameDemo key={view} start={{ mode: "arrange", view }} />
      </div>
      {s.open ? (
        <FinishSheet
          title={WORDS.sheet.title}
          lede={SAMPLE_BOOK.title}
          closeLabel={WORDS.sheet.close}
          onClose={() => setS(closed)}
          side={<BookSide title={SAMPLE_BOOK.title} cover={COVER} facts={FACTS} />}
        >
          <FinishCards
            check={s.check}
            onShow={onShow}
            options={s.options}
            onOptions={(options) => {
              setS((x) => ({ ...x, options }))
            }}
            pdf={s.pdf}
            onSavePdf={() => {
              setS((x) => ({ ...x, pdf: PDF_RUN }))
            }}
          />
        </FinishSheet>
      ) : null}
    </div>
  )
}
