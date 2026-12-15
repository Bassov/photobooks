import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { finishRuns } from '../../editor/finish/finishRuns'
import { Button } from '../kit'
import {
  BookSide,
  FinishSheet,
  OutcomeCard,
  OutcomeLine,
  PUBLISH_WORDS,
  SHEET_WORDS,
  SITE_WORDS,
} from '../kitFinish'
import { TileCover } from '../start/TileCover'
import { FACE_W } from './bookSide'
import './finish.css'
import { PdfCard } from './PdfCard'
import { places, show } from './shows'
import { useFinish } from './useFinish'

// TEST_FIXTURES_FLAG, the literal check so the deploy build carries no seam
if (import.meta.env.VITE_TEST_FIXTURES === '1') {
  void import('./testing/finishTestApi')
}

/** Esc, the cross and the scrim. */
const closeFinish = () => {
  finishRuns.sheetClosed()
}

/** What a closing by `Show` does in place of giving Finish the focus. */
let afterClose: (() => void) | null = null

/** `Show`: the sheet closes, then `after` runs on the frame given back (Spec rd-prod-w6 §5 P39b). */
const closeThen = (after: () => void) => {
  afterClose = after
  finishRuns.sheetClosed()
}

/** The closing's own step, once: taken by the closing it was set for. */
function takeAfterClose(): (() => void) | null {
  const after = afterClose
  afterClose = null
  return after
}

/** The frame's Finish button: where the focus goes back to (as the kit's demo). */
const FINISH_BUTTON = ".pk-topbar [data-form='main']"

/**
 * While the sheet is open everything beside its holder is `inert` (the editor's frame, its toasts); on closing
 * it is given back and the focus returns to Finish.
 */
function useUnder(host: { current: HTMLElement | null }, open: boolean) {
  const was = useRef(open)
  useLayoutEffect(() => {
    const opened = was.current
    was.current = open
    if (!open) {
      const after = takeAfterClose()
      if (after !== null) after()
      else if (opened) {
        document
          .querySelector<HTMLElement>(FINISH_BUTTON)
          ?.focus({ preventScroll: true })
      }
      return
    }
    const el = host.current
    const made: Element[] = []
    for (
      let sibling = el?.parentElement?.firstElementChild ?? null;
      sibling !== null;
      sibling = sibling.nextElementSibling
    ) {
      if (sibling !== el && !sibling.hasAttribute('inert')) made.push(sibling)
    }
    for (const sibling of made) sibling.setAttribute('inert', '')
    return () => {
      for (const sibling of made) sibling.removeAttribute('inert')
    }
  }, [host, open])
}

/** Esc with the focus out of the sheet (Tab past its last stop, on the page's `body`) closes it too (P39a Must
 *  S6): the kit's sheet hears Esc only inside it, and stops the ones it closes on before they reach the document. */
function onEscOutside(e: KeyboardEvent): void {
  if (e.key === 'Escape') closeFinish()
}

function useEscOutside(): void {
  useEffect(() => {
    document.addEventListener('keydown', onEscOutside)
    return () => {
      document.removeEventListener('keydown', onEscOutside)
    }
  }, [])
}

/** The three cards (Spec rd-prod-w6 §2, §6): the PDF card (P40); Publish and the website at rest, every button of
 *  a place not built yet drawn off, from the kit's closed parts as its `Cards/*View` draw them at rest. */
function OpenSheet() {
  const f = useFinish()
  useEscOutside()
  return (
    <FinishSheet
      title={SHEET_WORDS.title}
      lede={f.side.lede}
      closeLabel={SHEET_WORDS.close}
      onClose={closeFinish}
      side={
        <BookSide
          face={<TileCover summary={f.side.summary} width={FACE_W} />}
          facts={f.side.facts}
        />
      }
    >
      <PdfCard
        onShow={(list, shown) => {
          show(list, shown, closeThen, places())
        }}
      />
      <OutcomeCard
        title={PUBLISH_WORDS.title}
        layout="row"
        action={
          <Button isDisabled>
            {f.publishLine === null ? PUBLISH_WORDS.connect : PUBLISH_WORDS.go}
          </Button>
        }
      >
        <OutcomeLine>{f.publishLine ?? PUBLISH_WORDS.none}</OutcomeLine>
      </OutcomeCard>
      <OutcomeCard
        title={SITE_WORDS.title}
        layout="row"
        action={<Button isDisabled>{SITE_WORDS.pick}</Button>}
      >
        <OutcomeLine>{SITE_WORDS.line}</OutcomeLine>
      </OutcomeCard>
    </FinishSheet>
  )
}

/**
 * The product's Finish sheet (Spec rd-prod-w6 §5 P39a): the kit's `FinishSheet` over the window, open while
 * `finishRuns` says so (the bar's Finish opens it, `useFinishButton`). The editor's leaving closes it.
 */
export function FinishHost() {
  const { open } = useSyncExternalStore(
    finishRuns.subscribe,
    finishRuns.getSnapshot,
    finishRuns.getSnapshot,
  )
  const host = useRef<HTMLDivElement>(null)
  useUnder(host, open)
  useEffect(
    () => () => {
      if (finishRuns.getSnapshot().open) finishRuns.sheetClosed()
    },
    [],
  )
  return (
    <div ref={host} className="po-finish-host">
      {open ? <OpenSheet /> : null}
    </div>
  )
}
