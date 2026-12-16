import {
  finishRuns,
  type FinishRuns,
  type HiddenEnd,
} from '../../editor/finish/finishRuns'
import { loadFinishHosting } from '../../editor/finish/hosting'
import { say, take } from '../editor/state/toasts'
import {
  DONE_TOAST_MS,
  PDF_WORDS,
  PUBLISH_WORDS,
  SHOW,
  SITE_WORDS,
  TOAST_KEY,
} from '../kitFinish'
import { shownOf } from './pdfModel'
import { publishShownOf } from './publishModel'
import { siteShownOf, siteWordsOf } from './siteModel'

/* The toasts of a run that ended with the Finish sheet closed (Spec rd-prod-w6 §8 P42b, the kit's FS09, FS10):
   done, one tick toast that leaves after 8 s; failed, the two-line triangle toast that stays. Both carry `Show`
   and leave when the sheet opens. A run that ends with the sheet open brings none (P42a's `onHiddenEnd`). */

type RunId = HiddenEnd['run']
type Runs = ReturnType<FinishRuns['getSnapshot']>

/** While the pointer or the focus is in the toast column a done toast's clock waits; looked at again this often. */
const HELD_RECHECK_MS = 250

/** The run whose `Show` opened the sheet: the card `FinishHost` puts in view. */
let wanted: RunId | null = null

/** The card a `Show` asked for, once. */
export function takeWanted(): RunId | null {
  const run = wanted
  wanted = null
  return run
}

/** The toast column holds the pointer or the focus (the region's clock rule). */
function held(): boolean {
  const column = document.querySelector('.pk-toasts')
  if (column === null) return false
  return column.contains(document.activeElement) || column.matches(':hover')
}

/** What a done run's toast says: the card's done status (the website's names its folder). */
function doneText(runs: Runs, run: RunId): string {
  if (run === 'pdf') return PDF_WORDS.status.done
  if (run === 'publish') return PUBLISH_WORDS.status.done
  return siteWordsOf('', null, [], runs.site).status.done
}

/** What did not happen, the toast's first line. */
function failedText(run: RunId): string {
  if (run === 'pdf') return PDF_WORDS.failed
  if (run === 'publish') return PUBLISH_WORDS.failed
  return SITE_WORDS.failed
}

/** The run's card as the sheet would draw it: a failure's reason is its second line. */
function shownEnd(runs: Runs, run: RunId, bucket: string) {
  if (run === 'pdf') return shownOf(runs.pdf, 0)
  if (run === 'publish') return publishShownOf(runs.publish, bucket)
  return siteShownOf(runs.site)
}

/** Listens to the runs' hidden ends and says them; returns the stop. */
export function startHiddenToasts(runs: FinishRuns = finishRuns): () => void {
  const clocks = new Map<string, ReturnType<typeof setTimeout>>()
  let stopped = false
  let wasOpen = runs.getSnapshot().open

  const stopClock = (key: string) => {
    clearTimeout(clocks.get(key))
  }

  const leaveAfter = (key: string, ms: number) => {
    clocks.set(
      key,
      setTimeout(() => {
        if (held()) leaveAfter(key, HELD_RECHECK_MS)
        else take(key)
      }, ms),
    )
  }

  const showOf = (run: RunId) => () => {
    wanted = run
    if (!runs.getSnapshot().open) runs.sheetOpened()
  }

  const sayFail = (run: RunId, bucket: string) => {
    const now = runs.getSnapshot()
    if (stopped || now.open) return
    const shown = shownEnd(now, run, bucket)
    const key = TOAST_KEY[run]
    // a run started again, or a publish with nothing connected (the No hosting state, §10): no failure to say
    if (shown.at !== 'fail') {
      take(key)
      return
    }
    say({
      key,
      text: failedText(run),
      more: shown.reason,
      mark: 'triangle',
      action: { label: SHOW, onAction: showOf(run) },
    })
  }

  const onEnd = ({ run, at }: HiddenEnd) => {
    const key = TOAST_KEY[run]
    stopClock(key)
    if (at === 'done') {
      say({
        key,
        text: doneText(runs.getSnapshot(), run),
        mark: 'tick',
        action: { label: SHOW, onAction: showOf(run) },
      })
      leaveAfter(key, DONE_TOAST_MS)
      return
    }
    if (run !== 'publish') {
      sayFail(run, '')
      return
    }
    // Publish's reasons name the bucket
    void loadFinishHosting().then(
      (hosting) => {
        sayFail(run, hosting?.bucket ?? '')
      },
      () => {
        sayFail(run, '')
      },
    )
  }

  const onRuns = () => {
    const { open } = runs.getSnapshot()
    if (open && !wasOpen) {
      for (const key of Object.values(TOAST_KEY)) take(key)
    }
    wasOpen = open
  }

  const offEnd = runs.onHiddenEnd(onEnd)
  const offRuns = runs.subscribe(onRuns)
  return () => {
    stopped = true
    offEnd()
    offRuns()
    for (const clock of clocks.values()) clearTimeout(clock)
  }
}
