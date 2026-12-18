import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { CoverFace } from "../../cover/CoverFace/CoverFace"
import { COVER as COVER_SAMPLE } from "../../cover/demo/cover"
import { useWalk } from "../../demo/walk"
import { COVER_DESIGN } from "../../sample/book"
import { photoSrc } from "../../sample/photos"
import type { FinishProps } from "../../frame/FinishButton/FinishButton"
import { FinishToasts } from "../../frame/FinishButton/finishToasts"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { FrameDemo } from "../../frame/demo/FrameDemo"
import type { FrameView } from "../../frame/demo/state"
import { BookSide } from "../BookSide/BookSide"
import { trimOfSize } from "../BookSide/bookBox"
import { FinishSheet } from "../FinishSheet/FinishSheet"
import { viewOf, type Shown } from "./check"
import { FinishCards } from "./FinishCards"
import { DONE_TOAST_MS, finishOf, type HiddenEnd, pdfEnd, publishEnd, SHOW, siteEnd, TOAST_KEY } from "./hidden"
import type { SayKey } from "../../demo/say"
import { DEMO_PDF_MS, PDF_MS, pdfStep, publishStep, siteStep, useRunClock } from "./run"
import { closed, opened, PDF_RUN, pdfStepped, type FinishStart } from "./state"
import { useUploads } from "./UploadsHost"
import { FACTS, WORDS } from "./words"
import "./FinishDemo.css"

/** The sample book's trim, 28 × 21 cm (its box 300 × 225, M292): the book's, when its size fact names none. */
const SAMPLE_TRIM = { w: 28, h: 21 } as const

/** The sample book's cover photograph (`Thailand, summer 2026`, Designer Spec rd-demo-book 4.8). */
const COVER = photoSrc(COVER_DESIGN.photo, 640)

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

/** A run that goes from running to done says `key` once (the demo's strip, Owner 2026-12-10); a card that starts
 *  done (a scenario) says nothing. */
function useEndNote(at: string, key: SayKey, say: (key: SayKey) => void) {
  const was = useRef(at)
  useEffect(() => {
    if (was.current === "run" && at === "done") say(key)
    was.current = at
  }, [at, key, say])
}

/** rd-frame's frame, live (whole book, Arrange), with the Finish sheet over it (Designer spec rd-finish 5). While
 *  the sheet is open the frame is `inert`; closing it gives the focus back to the top bar's Finish button, which
 *  opens it again (`TopBar`'s `finish` prop) and shows a hidden run (spec 4.5, `hidden.ts`).
 *  `Show` on a check row (spec 4.2) closes the sheet, sets the frame's view (a spread for one place, the whole book
 *  for several) and writes the target on the frame's root as `data-shown`; the places themselves are the other
 *  stages' screens, joined in `rd-demo`. */
export function FinishDemo({
  start,
  under,
  onShown,
  onFinish,
}: {
  start: FinishStart
  /** What the sheet stands over, in place of rd-frame's frame (rd-demo: the session's book), given the top bar's
   *  Finish button and the frame's toast queue. */
  under?: (frame: { finish: FinishProps; toasts: FinishToasts }) => ReactNode
  /** After the walk's `show`: the place is the session's, the caller draws it. */
  onShown?: () => void
  /** The top bar's Finish in place of opening the sheet at once (rd-demo's gathering, X12): given the sheet's
   *  `open` and this demo's holder, it opens the sheet when its own motion asks for it. */
  onFinish?: (open: () => void, host: HTMLDivElement) => void
}) {
  const [s, setS] = useState(start)
  const [view, setView] = useState<FrameView>("book")
  const [shown, setShown] = useState<Shown | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(start.open)
  // in the demo's window the walk keeps the sheet and its cards (Designer spec rd-demo 4.5, X9): only this demo's
  // own changes are written, a new `walk` (any change of the session) writes nothing back
  const walk = useWalk()
  const walkRef = useRef(walk)
  useEffect(() => {
    walkRef.current = walk
  }, [walk])
  const firstCards = useRef({ options: s.options, pdf: s.pdf })
  useEffect(() => {
    if (s.options === firstCards.current.options && s.pdf === firstCards.current.pdf) return
    walkRef.current?.keepFinish({ options: s.options, pdf: s.pdf })
  }, [s.options, s.pdf])
  // The PDF's run goes on with the sheet open or closed (a hidden run, N7's button).
  useRunClock(s.pdf.at === "run" ? s.pdf : null, walk === null ? PDF_MS : DEMO_PDF_MS, () => {
    setS((x) => ({ ...x, pdf: pdfStepped(x.pdf) }))
  })
  // Publish's and the website's runs (`UploadsHost`): started on the sheet or by the scenario, they go on hidden.
  const { uploads, shown: uploadsShown } = useUploads()
  // in the demo a run that ends says on the strip that nothing was written or uploaded
  const say = useCallback((key: SayKey) => {
    walkRef.current?.say(key)
  }, [])
  useEndNote(s.pdf.at, "saved", say)
  useEndNote(uploads.publish.at, "published", say)
  useEndNote(uploads.site.at, "written", say)
  const [toasts] = useState(() => new FinishToasts())
  const open = useCallback(() => {
    setS(opened)
    walkRef.current?.finish(true)
  }, [])
  // Closing after showing the cards puts every result shown back to rest in one commit.
  const close = () => {
    setS(closed)
    uploadsShown()
    walkRef.current?.finish(false)
  }
  // A result reached with the sheet closed (or a scenario that starts there) is told by a toast; with the sheet
  // open the card tells it, and the sheet's closing puts it back to rest. The done toast leaves after 8 s, the
  // failed one stays; opening the sheet takes them all. The card keeps its result until the sheet has shown it.
  useEndToast(toasts, TOAST_KEY.pdf, pdfEnd(s.open, s.pdf, WORDS.pdf), open)
  useEndToast(toasts, TOAST_KEY.publish, publishEnd(s.open, uploads.publish, WORDS.publish), open)
  useEndToast(toasts, TOAST_KEY.site, siteEnd(s.open, uploads.site, WORDS.site), open)
  useEffect(() => {
    if (!s.open) return
    for (const key of Object.values(TOAST_KEY)) toasts.close(key)
  }, [s.open, toasts])
  const cards = { pdf: s.pdf, publish: uploads.publish, site: uploads.site }
  const booklet = s.options.booklet
  const steps = { pdf: (pct: number) => pdfStep(pct, booklet), publish: publishStep, site: siteStep }
  const press = () => {
    const el = host.current
    if (onFinish && el) onFinish(open, el)
    else open()
  }
  const finish = { ...finishOf(s.open, cards, steps), onPress: press }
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
    close()
    // in the demo the place is the session's real screen (spec rd-demo 4.5 `show`, `toSettings` from Publish)
    const w = walkRef.current
    if (w) {
      if (to === "settings:hosting") w.toSettings("Hosting", "book")
      else {
        w.show(to)
        onShown?.()
      }
      return
    }
    setShown(to)
    setView((v) => viewOf(to, v))
  }
  // the book's title and facts: the session's in the demo, the sample's on the stage's pages
  const title = start.title ?? SAMPLE_BOOK.title
  const facts = start.facts ?? (start.shop === undefined ? FACTS : [FACTS[0], FACTS[1], start.shop])
  return (
    <div className="pk-finish-host" ref={host}>
      <div className="pk-finish-under" inert={s.open}>
        {under ? (
          under({ finish, toasts })
        ) : (
          <FrameDemo key={view} start={{ mode: "arrange", view }} finish={finish} toasts={toasts} />
        )}
      </div>
      {s.open ? (
        <FinishSheet
          title={WORDS.sheet.title}
          lede={title}
          closeLabel={WORDS.sheet.close}
          onClose={close}
          side={
            <BookSide
              face={<CoverFace cover={{ ...COVER_SAMPLE, title, photo: { ...COVER_SAMPLE.photo, src: COVER } }} face="front" />}
              facts={facts}
              trim={trimOfSize(facts[0] ?? "") ?? SAMPLE_TRIM}
            />
          }
        >
          <FinishCards
            check={start.check}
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
