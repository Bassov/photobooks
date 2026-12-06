import { useEffect, useRef, useState } from "react"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { FrameDemo } from "../../frame/demo/FrameDemo"
import { BookSide } from "../BookSide/BookSide"
import { FinishSheet } from "../FinishSheet/FinishSheet"
import { FinishCards } from "./FinishCards"
import { closed, type FinishStart } from "./state"
import { FACTS, WORDS } from "./words"
import "./FinishDemo.css"

/** The sample book's cover photograph (the Oahu series' cover, see Credits). */
const COVER = "./covers/salt-water.webp"

/** rd-frame's frame, live (whole book, Arrange), with the Finish sheet over it (Designer spec rd-finish 5). While
 *  the sheet is open the frame is `inert`; closing it gives the focus back to the top bar's Finish button. The
 *  button opening the sheet again is N7's (`TopBar`'s `finish` prop). */
export function FinishDemo({ start }: { start: FinishStart }) {
  const [s, setS] = useState(start)
  const host = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(start.open)
  useEffect(() => {
    if (wasOpen.current && !s.open) {
      host.current?.querySelector<HTMLElement>(".pk-topbar [data-form='main']")?.focus({ preventScroll: true })
    }
    wasOpen.current = s.open
  }, [s.open])
  return (
    <div className="pk-finish-host" ref={host}>
      <div className="pk-finish-under" inert={s.open}>
        <FrameDemo start={{ mode: "arrange", view: "book" }} />
      </div>
      {s.open ? (
        <FinishSheet
          title={WORDS.sheet.title}
          lede={SAMPLE_BOOK.title}
          closeLabel={WORDS.sheet.close}
          onClose={() => setS(closed)}
          side={<BookSide title={SAMPLE_BOOK.title} cover={COVER} facts={FACTS} />}
        >
          <FinishCards />
        </FinishSheet>
      ) : null}
    </div>
  )
}
