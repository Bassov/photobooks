import { exportPhaseLabel } from '../../editor/export/exportSiteText'
import type { FinishRuns } from '../../editor/finish/finishRuns'
import { formatBytes } from '../../photo/formatBytes'
import {
  books,
  cannotWrite,
  foreign,
  into,
  savedTo,
  serveCommand,
  serveFrom,
  SITE_WORDS,
  wrote,
  type SiteCardWords,
} from '../kitFinish'

/* Save website to a folder's props from the folder, the run and the books saved there before (Spec rd-prod-w6 §7
   P41, the kit's `static-export` SE01–SE07): the kit draws, this says what. Pure. */

/** The website run as `finishRuns` keeps it. */
export type SiteRun = ReturnType<FinishRuns['getSnapshot']>['site']

/** The card as drawn (the kit's `SiteCardShown`): at rest, running (its step), done, or failed (the reason, and
 *  whether the folder is another program's, so another folder is asked for). */
export type SiteShown =
  | { at: 'rest' }
  | { at: 'run'; pct: number; step: string }
  | { at: 'done' }
  | { at: 'fail'; reason: string; foreign: boolean }

/** The folder the site is written into, under the chosen one: the name only, no path (w1 §2). */
const DIST = 'dist'

/** Where the website goes in a folder: `<name>/dist`. */
export const distOf = (name: string): string => `${name}/${DIST}`

/** Names listed before `and <n> more` (today's rule). */
const LISTED = 3

/** The book and the books saved there before; past three, the rest are counted (`… and <n> more`). */
export function booksOf(title: string, others: readonly string[]): string {
  const said = books(title, others)
  if (others.length <= LISTED) return said
  const all = `${others.join(', ')}.`
  const shown = others.slice(0, LISTED).join(', ')
  return `${said.slice(0, -all.length)}${shown} and ${String(others.length - LISTED)} more.`
}

/** The run the card draws: an end a folder chosen since has answered is `rest` again (M293: after `Choose folder…`
 *  on a failure the card says where the website goes, as the kit's "Failed, another folder" pressed); a run going
 *  on and a later run's end stand. */
export function siteRunAfterPick(
  run: SiteRun,
  answered: SiteRun | null,
): SiteRun {
  return run === answered && run.at !== 'run' ? { at: 'rest' } : run
}

/** The card as the kit draws it from the run; a failure names the folder it ran into. */
export function siteShownOf(run: SiteRun): SiteShown {
  switch (run.at) {
    case 'rest':
      return run
    case 'run':
      return { at: 'run', pct: run.pct, step: exportPhaseLabel(run.phase) }
    case 'done':
      return { at: 'done' }
    case 'fail':
      switch (run.code) {
        case 'not-our-export':
          return {
            at: 'fail',
            reason: foreign(DIST, run.folder),
            foreign: true,
          }
        case 'permission':
          return { at: 'fail', reason: cannotWrite(run.folder), foreign: false }
        case 'quota':
          return { at: 'fail', reason: SITE_WORDS.why.full, foreign: false }
        case 'unknown':
          return { at: 'fail', reason: SITE_WORDS.why.other, foreign: false }
      }
  }
}

/** The card's words: where it goes and which books it holds (a folder chosen), what a done run wrote. */
export function siteWordsOf(
  title: string,
  folder: string | null,
  others: readonly string[],
  run: SiteRun,
): SiteCardWords {
  const name = run.at === 'done' ? run.folder : (folder ?? '')
  return {
    ...SITE_WORDS,
    into: into(distOf(name)),
    books: booksOf(title, others),
    status: { ...SITE_WORDS.status, done: savedTo(distOf(name)) },
    done:
      run.at === 'done'
        ? wrote(
            run.summary.books,
            run.summary.files,
            formatBytes(run.summary.bytes),
            distOf(name),
          )
        : '',
    serve: serveFrom(name),
    command: serveCommand(DIST),
  }
}
