import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { suspendEditorKeys } from '../../editor/editorKeysGate'
import { finishRuns } from '../../editor/finish/finishRuns'
import { BookSide, FinishSheet, SHEET_WORDS } from '../kitFinish'
import { open as openSettings } from '../settings/settingsStore'
import { CoverFaceHost } from '../cover/CoverFaceHost'
import './finish.css'
import { PdfCard } from './PdfCard'
import { PublishCard } from './PublishCard'
import { startHiddenToasts, takeWanted } from './hiddenToasts'
import { places, show } from './shows'
import { SiteCard } from './SiteCard'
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

/** `Connect hosting` and `Open Hosting settings`: the sheet closes, then Settings opens on Hosting (the kit's
 *  "the two that lead to Settings close the sheet"). */
const toHosting = () => {
  closeThen(() => {
    openSettings('Hosting', 'book')
  })
}

/** The cards in the sheet's order. */
const CARDS = ['pdf', 'publish', 'site'] as const

type Runs = ReturnType<typeof finishRuns.getSnapshot>

function ended(run: Runs[(typeof CARDS)[number]]): boolean {
  return run.at === 'done' || run.at === 'fail'
}

/** The card an opening puts in view (Spec rd-prod-w6 §8 P42b): the one a toast's `Show` asked for, else the first
 *  with a result, else the first running (index −1: none); a result's card also takes the focus. */
function cardToShow(runs: Runs): { index: number; focus: boolean } {
  const want = takeWanted()
  if (want !== null) {
    return { index: CARDS.indexOf(want), focus: ended(runs[want]) }
  }
  const done = CARDS.findIndex((id) => ended(runs[id]))
  if (done >= 0) return { index: done, focus: true }
  return { index: CARDS.findIndex((id) => runs[id].at === 'run'), focus: false }
}

/** After the sheet's own first focus: the card with a result in view, its button (or first link) focused. */
function useCardInView(): void {
  useEffect(() => {
    const to = cardToShow(finishRuns.getSnapshot())
    const card = document.querySelectorAll<HTMLElement>(
      '.po-finish-host .pk-out',
    )[to.index]
    if (card === undefined) return
    card.scrollIntoView({ block: 'nearest' })
    if (!to.focus) return
    const button =
      card.querySelector<HTMLElement>('[data-autofocus]') ??
      card.querySelector<HTMLElement>('.pk-link')
    button?.focus({ preventScroll: true })
  }, [])
}

/** The three cards (Spec rd-prod-w6 §6, §7): the PDF card (P40), Publish and the website (P41). */
function OpenSheet() {
  const f = useFinish()
  useCardInView()
  useEscOutside()
  return (
    <FinishSheet
      title={SHEET_WORDS.title}
      lede={f.side.lede}
      closeLabel={SHEET_WORDS.close}
      onClose={closeFinish}
      side={
        <BookSide
          face={<CoverFaceHost />}
          facts={f.side.facts}
          trim={f.side.trim}
        />
      }
    >
      <PdfCard
        onShow={(list, shown) => {
          show(list, shown, closeThen, places())
        }}
      />
      <PublishCard
        title={f.side.lede}
        bookId={f.bookId}
        hosting={f.hosting}
        onSettings={toHosting}
      />
      <SiteCard title={f.side.lede} bookId={f.bookId} />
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
  // the editor under the sheet hears none of its keys; the sheet's own and Ctrl S still do
  useLayoutEffect(() => (open ? suspendEditorKeys() : undefined), [open])
  // the toasts of a run that ends with the sheet closed (P42b), while the editor stands
  useEffect(() => startHiddenToasts(), [])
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
