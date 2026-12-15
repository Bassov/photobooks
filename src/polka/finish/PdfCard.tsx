import { useEffect, useId, useRef, useSyncExternalStore } from 'react'
import {
  getBookPrintProfiles,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../editor/bookStore'
import { finishRuns } from '../../editor/finish/finishRuns'
import {
  openPrintedPdf,
  printCounts,
  retryPrint,
  startPrint,
} from '../../editor/print/startPrint'
import type { PrintLayout } from '../../editor/print/printText'
import { Button } from '../kit'
import {
  checkFor,
  CheckList,
  FailBlock,
  OutcomeCard,
  PDF_WORDS,
  PdfOptions,
  ResultFoot,
  ResultList,
  RunBlock,
  type CheckState,
  type Shown,
} from '../kitFinish'
import {
  bleedNoteOf,
  drawnOptions,
  layoutOf,
  makesOf,
  shownOf,
  wordsOf,
  type PdfRun,
} from './pdfModel'
import { useCheck } from './useCheck'
import { usePdfOptions } from './usePdfOptions'

const readBook = () => getBookStoreSnapshot().book
const readRuns = () => finishRuns.getSnapshot()

/** The book's pages at the press: the PDF is the book as it was then (a done row says how many). */
let pressedPages: number | null = null

/** `Save PDF` (the book now, its pages kept for the done row) or, failed, `Try again` (the same snapshot). */
function savePdf(
  run: PdfRun,
  marks: boolean,
  layout: PrintLayout,
  pages: () => number,
): void {
  if (run.at === 'fail') {
    retryPrint(marks, layout)
    return
  }
  pressedPages = pages()
  startPrint(marks, layout)
}

/** The done row's pages: the book's at the press, else (a run started elsewhere) the book's now. */
const pagesShown = (now: () => number): number => pressedPages ?? now()

/** Which file an open button opens: the cover's for `Open cover`, else the pages' (or the booklet's). */
function openOf(run: PdfRun, cover: boolean): void {
  if (run.at !== 'done') return
  void openPrintedPdf(
    cover && run.cover !== null ? run.cover.handle : run.handle,
  )
}

/** When the card changes state the focus goes to its first button (the kit's `useFocusOnState`). */
function useFocusOnState(at: string) {
  const card = useRef<HTMLElement>(null)
  const was = useRef(at)
  useEffect(() => {
    if (was.current === at) return
    was.current = at
    card.current
      ?.querySelector<HTMLElement>('[data-autofocus]')
      ?.focus({ preventScroll: true })
  }, [at])
  return card
}

/**
 * The Finish sheet's PDF card (Spec rd-prod-w6 §6 P40) over the book, the options kept for it, the check and the
 * print run. Drawn as the kit's `Cards/PdfCardView` draws it, from the door's closed parts: the view itself is held
 * back from the door until it passes the product's `exactOptionalPropertyTypes`. `Save PDF` prints the book as it
 * is now; `Try again` the same snapshot.
 */
export function PdfCard({
  onShow,
}: {
  onShow: (list: CheckState, shown: Shown) => void
}) {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const run = useSyncExternalStore(finishRuns.subscribe, readRuns, readRuns).pdf
  const profiles = getBookPrintProfiles()
  const [options, setOptions] = usePdfOptions(book.id)
  const layout = layoutOf(options.booklet)
  const check = useCheck(layout)
  const titleId = useId()
  const card = useFocusOnState(run.at)
  const W = wordsOf(run)
  const drawn = drawnOptions(run, options)
  const pagesNow = () => printCounts(book, profiles, layout).pages
  const shown = shownOf(run, pagesShown(pagesNow))
  const list = checkFor(check, options)
  const save = () => {
    savePdf(run, options.bleed, layout, pagesNow)
  }
  const block =
    shown.at === 'rest' ? (
      <>
        <CheckList
          list={list}
          onShow={(row) => {
            onShow(list, row)
          }}
        />
        <PdfOptions
          value={options}
          onChange={setOptions}
          bleedNote={bleedNoteOf(book, profiles)}
          makes={makesOf(options, book, profiles)}
        />
      </>
    ) : shown.at === 'run' ? (
      <RunBlock
        step={shown.step}
        pct={shown.pct}
        note={W.note}
        labelledBy={titleId}
      />
    ) : shown.at === 'done' ? (
      <>
        <ResultList rows={shown.files} label={W.files} />
        <p className="pk-run-note">
          {drawn.booklet === 'None'
            ? W.saved
            : `${W.saved} ${W.fold[drawn.booklet]}`}
        </p>
      </>
    ) : (
      <FailBlock head={W.failed} reason={shown.reason} />
    )
  const go = shown.at === 'run' ? W.busy : shown.at === 'fail' ? W.again : W.go
  const buttons =
    shown.at === 'done' ? (
      drawn.booklet === 'None' ? (
        <>
          <Button
            data-autofocus=""
            onPress={() => {
              openOf(run, false)
            }}
          >
            {W.open.pages}
          </Button>
          <Button
            onPress={() => {
              openOf(run, true)
            }}
          >
            {W.open.cover}
          </Button>
        </>
      ) : (
        <Button
          data-autofocus=""
          onPress={() => {
            openOf(run, false)
          }}
        >
          {W.open.pdf}
        </Button>
      )
    ) : (
      <Button
        form="main"
        data-autofocus=""
        isPending={shown.at === 'run'}
        onPress={save}
      >
        {go}
      </Button>
    )
  const status =
    shown.at === 'run' ? W.status.run : shown.at === 'done' ? W.status.done : ''
  return (
    <OutcomeCard
      ref={card}
      title={PDF_WORDS.title}
      titleId={titleId}
      layout="stack"
      status={status}
    >
      {block}
      <ResultFoot>{buttons}</ResultFoot>
    </OutcomeCard>
  )
}
