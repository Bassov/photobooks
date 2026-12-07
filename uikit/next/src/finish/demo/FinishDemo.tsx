import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { FinishToasts } from "../../frame/FinishButton/finishToasts"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { FrameDemo } from "../../frame/demo/FrameDemo"
import type { FrameView } from "../../frame/demo/state"
import { BookSide } from "../BookSide/BookSide"
import { FinishSheet } from "../FinishSheet/FinishSheet"
import { viewOf, type Shown } from "./check"
import { FinishCards } from "./FinishCards"
import { DONE_TOAST_MS, finishOf, type HiddenEnd, pdfEnd, publishEnd, SHOW, siteEnd, TOAST_KEY } from "./hidden"
import { PDF_MS, useRunClock } from "./run"
import { closed, opened, PDF_RUN, pdfStepped, type FinishStart } from "./state"
import { useUploads } from "./UploadsHost"
import { FACTS, WORDS } from "./words"
import "./FinishDemo.css"

/** The sample book's cover photograph (the Oahu series' cover, see Credits). */
const COVER = "./shelf/salt-water/07-640.webp"

/** A card's end reached with the sheet closed, told once by its toast (hand-off 4.5): done with the tick for 8 s,
 *  failed with the triangle and the reason until the sheet opens; `Show` opens the sheet with the result. */
function useEndToast(toasts: FinishToasts, key: string, end: HiddenEnd, show: () => void) {
  const at = end?.at ?? null
  const text = end?.text ?? ""
  const more = end?.at === "fail" ? end.more : ""
  useEffect(() => {
    if (at === null) return
    const action = { label: SHOW, onAction: show }
    if (at === "done") toasts.addFor({ key, text, mark: "tick", action }, DONE_TOAST_MS)
    else toasts.add({ key, text, more, mark: "triangle", action })
  }, [at, text, more, key, show, toasts])
}

/** rd-frame's frame, live (whole book, Arrange), with the Finish sheet over it (Designer spec rd-finish 5). While
 *  the sheet is open the frame is `inert`; closing it gives the focus back to the top bar's Finish button, which
 *  opens it again (`TopBar`'s `finish` prop) and shows a hidden run (spec 4.5, `hidden.ts`).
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
  // Publish's and the website's runs (`UploadsHost`): started on the sheet or by the scenario, they go on hidden.
  const { uploads, shown: uploadsShown } = useUploads()
  const [toasts] = useState(() => new FinishToasts())
  const open = useCallback(() => {
    setS(opened)
  }, [])
  // Closing after showing the cards puts every result shown back to rest in one commit.
  const close = () => {
    setS(closed)
    uploadsShown()
  }
  // A result reached with the sheet closed (or a scenario that starts there) is told by a toast; with the sheet
  // open the card tells it, and the sheet's closing puts it back to rest. The done toast leaves after 8 s, the
  // failed one stays; opening the sheet takes them all. The card keeps its result until the sheet has shown it.
  useEndToast(toasts, TOAST_KEY.pdf, pdfEnd(s.open, s.pdf), open)
  useEndToast(toasts, TOAST_KEY.publish, publishEnd(s.open, uploads.publish), open)
  useEndToast(toasts, TOAST_KEY.site, siteEnd(s.open, uploads.site), open)
  useEffect(() => {
    if (!s.open) return
    for (const key of Object.values(TOAST_KEY)) toasts.close(key)
  }, [s.open, toasts])
  const cards = { pdf: s.pdf, booklet: s.options.booklet, publish: uploads.publish, site: uploads.site }
  const finish = { ...finishOf(s.open, cards), onPress: open }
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
    close()
  }
  return (
    <div className="pk-finish-host" ref={host}>
      <div className="pk-finish-under" inert={s.open}>
        <FrameDemo key={view} start={{ mode: "arrange", view }} finish={finish} toasts={toasts} />
      </div>
      {s.open ? (
        <FinishSheet
          title={WORDS.sheet.title}
          lede={SAMPLE_BOOK.title}
          closeLabel={WORDS.sheet.close}
          onClose={close}
          side={<BookSide title={SAMPLE_BOOK.title} cover={COVER} facts={start.shop === undefined ? FACTS : [FACTS[0], FACTS[1], start.shop]}
            />
          }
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
