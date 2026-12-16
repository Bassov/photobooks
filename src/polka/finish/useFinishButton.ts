import { useSyncExternalStore } from 'react'
import { exportPhaseLabel } from '../../editor/export/exportSiteText'
import { finishRuns, type FinishRuns } from '../../editor/finish/finishRuns'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../../editor/projectSession'
import { finishOf, type HiddenCards, type HiddenSteps } from '../kitFinish'
import type { FinishProps } from '../kitFrame'
import { stepOf } from './pdfModel'
import { publishStep } from './publishModel'

type Runs = ReturnType<FinishRuns['getSnapshot']>

/** The top bar's Finish opens the sheet (`finishRuns`' `open`, which `FinishHost` draws). */
export function openFinish(): void {
  if (!finishRuns.getSnapshot().open) finishRuns.sheetOpened()
}

const REST = { at: 'rest' } as const
/** A failure as the button reads it: only that it failed (the reason is the toast's, `hiddenToasts`). */
const FAILED = { at: 'fail', why: 'other' } as const

type KitCard = typeof REST | typeof FAILED | { at: 'run'; pct: number }

/** A run as the kit's button reads it: running with its whole percent, failed, or else the word (a done run says
 *  nothing on the button: its toast says it). */
function cardOf(run: Runs['pdf'] | Runs['publish'] | Runs['site']): KitCard {
  if (run.at === 'run') return { at: 'run', pct: Math.round(run.pct) }
  return run.at === 'fail' ? FAILED : REST
}

/** The three runs as the kit's cards. A publish that ended with nothing connected is the No hosting state, not a
 *  failure (Spec rd-prod-w6 §10): no triangle. */
function cardsOf(runs: Runs): HiddenCards {
  const { publish } = runs
  return {
    pdf: cardOf(runs.pdf),
    publish:
      publish.at === 'fail' && publish.failure.code === 'unconnected'
        ? REST
        : cardOf(publish),
    site: cardOf(runs.site),
  }
}

/** Each running run's step in the card's own words (§6, §7). */
function stepsOf(runs: Runs): HiddenSteps {
  const { pdf, publish, site } = runs
  const pdfStep = pdf.at === 'run' ? stepOf(pdf) : ''
  const publishSays = publishStep(
    publish.at === 'run' ? publish.phase : undefined,
  )
  const siteSays = site.at === 'run' ? exportPhaseLabel(site.phase) : ''
  return {
    pdf: () => pdfStep,
    publish: () => publishSays,
    site: () => siteSays,
  }
}

/**
 * The Finish button's props (Spec rd-prod-w6 §5 P39a, §8 P42b): the kit's `finishOf` over the runs. With the
 * sheet closed a run shows its ring and number (two runs: the lower) with the runs' sentences; a failure nobody
 * has seen shows the triangle until the sheet opens; a press opens the sheet. The sample trip has no library to
 * save into: the button is off there (§2, "Finish for the sample trip").
 */
export function finishButtonOf(libraryOpen: boolean, runs: Runs): FinishProps {
  if (!libraryOpen) return { state: 'off' }
  return {
    ...finishOf(runs.open, cardsOf(runs), stepsOf(runs)),
    onPress: openFinish,
  }
}

export function useFinishButton(): FinishProps {
  const { libraryOpen } = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  const runs = useSyncExternalStore(
    finishRuns.subscribe,
    finishRuns.getSnapshot,
    finishRuns.getSnapshot,
  )
  return finishButtonOf(libraryOpen, runs)
}
