import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { finishRuns } from '../../editor/finish/finishRuns'
import { Button } from '../kit'
import {
  BookSide,
  CheckList,
  checkFor,
  FinishSheet,
  OutcomeCard,
  OutcomeLine,
  PdfOptions,
  PDF_WORDS,
  PUBLISH_WORDS,
  ResultFoot,
  SHEET_WORDS,
  SITE_WORDS,
} from '../kitFinish'
import { TileCover } from '../start/TileCover'
import { FACE_W } from './bookSide'
import './finish.css'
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

/** The three cards at rest (Spec rd-prod-w6 §2): every button of a place not built yet is drawn off. Drawn here
 *  from the kit's closed parts as the kit's `Cards/*View` draw them at rest: those three have no door line yet. */
function OpenSheet() {
  const f = useFinish()
  const list = checkFor(f.check, f.options)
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
      <OutcomeCard title={PDF_WORDS.title} layout="stack">
        <CheckList
          list={list}
          onShow={(shown) => {
            show(list, shown, closeThen, places())
          }}
        />
        <PdfOptions
          value={f.options}
          onChange={f.onOptions}
          bleedNote={f.bleedNote}
          makes={f.makes}
        />
        <ResultFoot>
          <Button form="main" isDisabled>
            {PDF_WORDS.go}
          </Button>
        </ResultFoot>
      </OutcomeCard>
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
