// Zod-free: the Finish sheet's check rows (rd-prod-w6 §4 P40c; hand-off rd-finish 4.2). The old Print dialog keeps
// its own sentences (`preflightText.ts`).
import {
  PREFLIGHT_RULE_IDS,
  preflightRules,
  type PreflightIssue,
  type PreflightRuleId,
  type PreflightSeverity,
} from './preflight'
import type { FontLoss } from '../pdf/pdfFonts'
import type { PreflightColorIssue } from './preflightText'
import type { PrintProfile } from './profileSchema'
import { fmtN } from './profileText'

/** The kit's `CheckKind`: the tick, to look at, a print shop may refuse, only told. */
export type FinishCheckKind = 'fine' | 'look' | 'refuse' | 'told'

/** The kit's `Shown` for the check: one place (`spread:<page>`), several (`book:<first page>`), the Cover, the
 *  tray's missing photos, Book settings, the Cover's title font list. */
export type FinishCheckShown =
  | `spread:${number}`
  | `book:${number}`
  | 'cover'
  | 'missing'
  | 'settings'
  | 'font'

/** The kit's `CheckRow`, plus where the first issue sits (`Show` selects that frame). */
export interface FinishCheckRow {
  kind: FinishCheckKind
  text: string
  /** Ascending, unique; printed by `pagesWords`. */
  pages?: readonly number[]
  /** With none, the pages decide (one: that spread; several: the whole book at the first). */
  shows?: FinishCheckShown
  /** A cover row stands after the pages' rows of its kind. */
  cover?: boolean
  spreadId?: string
  itemId?: string
}

export interface FinishCheckInput {
  issues: readonly PreflightIssue[]
  /** Placed photos in another RGB space than the profile's (the `color-space` row). */
  colors: readonly PreflightColorIssue[]
  profile: Pick<
    PrintProfile,
    'name' | 'safeMarginMm' | 'colorSpace' | 'pageCount'
  >
  /** The book's real page count (the tick row). */
  pageCount: number
  /** The title's own font when it did not load (`paintCoverPdf`'s `titleFont`). */
  titleFont?: FontLoss | undefined
}

type Profile = FinishCheckInput['profile']

// Tables are built per call (as `preflightRules()`), so mutation testing reaches them.

function kindOf(severity: PreflightSeverity): FinishCheckKind {
  const kinds: Record<PreflightSeverity, FinishCheckKind> = {
    error: 'refuse',
    warning: 'look',
    info: 'told',
  }
  return kinds[severity]
}

function spaceLabel(profile: Profile): string {
  const labels: Record<PrintProfile['colorSpace'], string> = { srgb: 'sRGB' }
  return labels[profile.colorSpace]
}

/** `page-count-below-min`, `page-count-above-max`, `page-count-step`. */
function isPageCount(rule: PreflightRuleId): boolean {
  return rule.startsWith('page-count-')
}

/** At most five page numbers, then `+N` (the kit's `MAX_PAGES`). */
const MAX_PAGES = 5

/** The kit's `pagesWords` (`src/core` may not import the kit): `page 9`, `pages 2, 7, 15`,
 *  `pages 2, 7, 15, 16, 21 +4`. */
export function pagesWords(pages: readonly number[]): string {
  if (pages.length === 1) return `page ${String(pages[0])}`
  const shown = pages.slice(0, MAX_PAGES).join(', ')
  const more = pages.length - MAX_PAGES
  return more > 0 ? `pages ${shown} +${String(more)}` : `pages ${shown}`
}

/** The kit's `ordered`: the ticks, may refuse, to look at, only told; inside each kind the pages' rows before the
 *  cover's, otherwise as given. */
export function orderedRows(rows: readonly FinishCheckRow[]): FinishCheckRow[] {
  const rank: Record<FinishCheckKind, number> = {
    fine: 0,
    refuse: 1,
    look: 2,
    told: 3,
  }
  const at = (r: FinishCheckRow) => rank[r.kind] * 2 + (r.cover ? 1 : 0)
  return [...rows].sort((a, b) => at(a) - at(b))
}

/**
 * The Finish check's rows: one per rule with issues, one for the photos' colour space, the two ticks, in the
 * kit's order. Rows of one kind and place follow the rule table (the colour row after `dpi-below-warn`).
 */
export function finishRows(input: FinishCheckInput): FinishCheckRow[] {
  const groups = new Map<PreflightRuleId, PreflightIssue[]>()
  for (const issue of input.issues) {
    groups.set(issue.rule, [...(groups.get(issue.rule) ?? []), issue])
  }
  const rows: FinishCheckRow[] = []
  for (const rule of PREFLIGHT_RULE_IDS) {
    const issues = groups.get(rule) ?? []
    const [first] = issues
    if (first) rows.push(ruleRow(rule, first, issues, input.profile))
    if (rule === 'dpi-below-warn' && input.colors.length > 0) {
      rows.push(colorRow(input.colors, input.profile))
    }
  }
  if (input.titleFont !== undefined) rows.push(fontRow(input.titleFont))
  const pageCountRows = rows.filter(({ shows }) => shows === 'settings')
  const ticks: FinishCheckRow[] = []
  if (pageCountRows.length === 0) {
    const { min, max } = input.profile.pageCount
    ticks.push({
      kind: 'fine',
      text: `${fmtN(input.pageCount)} pages, within ${input.profile.name}’s ${fmtN(min)}–${fmtN(max)}`,
    })
  }
  if (rows.length === pageCountRows.length) {
    ticks.push({
      kind: 'fine',
      text: 'Nothing to look at in the photos, the text and the cover',
    })
  }
  return orderedRows([...ticks, ...rows])
}

function ruleRow(
  rule: PreflightRuleId,
  first: PreflightIssue,
  issues: readonly PreflightIssue[],
  profile: Profile,
): FinishCheckRow {
  const { severity, scope } = preflightRules()[rule]
  const row: FinishCheckRow = { kind: kindOf(severity), text: '' }
  const { spreadId, itemId } = firstPlace(first, issues)
  if (spreadId !== undefined) row.spreadId = spreadId
  if (itemId !== undefined) row.itemId = itemId
  if (scope === 'cover') {
    return {
      ...row,
      text: coverText(rule, first, profile),
      shows: 'cover',
      cover: true,
    }
  }
  if (isPageCount(rule)) {
    return {
      ...row,
      text: pageCountText(rule, first, profile),
      shows: 'settings',
    }
  }
  const pages = uniquePages(
    issues.flatMap(({ location }) =>
      location.page === undefined ? [] : [location.page],
    ),
  )
  const [page, ...more] = pages
  if (rule === 'empty-image-frame' && page !== undefined && more.length === 0) {
    return {
      ...row,
      text: `${counted(issues.length, 'empty frame')} on page ${String(page)}`,
      shows: `spread:${String(page)}` as `spread:${number}`,
    }
  }
  if (pages.length > 0) row.pages = pages
  if (rule === 'asset-missing') row.shows = 'missing'
  return { ...row, text: pagesText(rule, first, issues.length, profile) }
}

/** Where the issue on the lowest page sits (the first given on a tie). */
function firstPlace(
  first: PreflightIssue,
  issues: readonly PreflightIssue[],
): PreflightIssue['location'] {
  const page = (issue: PreflightIssue) => issue.location.page ?? Infinity
  return issues.reduce((a, b) => (page(b) < page(a) ? b : a), first).location
}

function colorRow(
  colors: readonly PreflightColorIssue[],
  profile: Profile,
): FinishCheckRow {
  const n = colors.length
  const space = spaceLabel(profile)
  const row: FinishCheckRow = {
    kind: 'look',
    text:
      n === 1
        ? `1 photo is not ${space}, its colours may shift`
        : `${String(n)} photos are not ${space}, their colours may shift`,
  }
  const pages = uniquePages(colors.flatMap(({ pages }) => pages))
  if (pages.length > 0) row.pages = pages
  return row
}

/** The title font did not load: not there, or not readable (rd-cover-1 4.9.5 keeps the two apart). */
function fontRow({ file, lost }: FontLoss): FinishCheckRow {
  const why = lost === 'gone' ? 'was not found' : 'could not be read'
  return {
    kind: 'look',
    text: `The title font did not load: ${file} ${why}`,
    shows: 'font',
    cover: true,
  }
}

function pageCountText(
  rule: PreflightRuleId,
  first: PreflightIssue,
  profile: Profile,
): string {
  const has = `This book has ${fmtN(Number(first.measured))}.`
  const limit = Number(first.threshold)
  if (rule === 'page-count-below-min') {
    return `${profile.name} prints ${fmtN(limit)} pages or more. ${has}`
  }
  if (rule === 'page-count-above-max') {
    return `${profile.name} prints up to ${fmtN(limit)} pages. ${has}`
  }
  return `${profile.name} prints pages ${stepWords(limit)}. ${has}`
}

/** `in twos`, `in fours`, `in steps of 3`. */
function stepWords(step: number): string {
  if (step === 2) return 'in twos'
  if (step === 4) return 'in fours'
  return `in steps of ${fmtN(step)}`
}

function pagesText(
  rule: PreflightRuleId,
  first: PreflightIssue,
  n: number,
  profile: Profile,
): string {
  const one = n === 1
  switch (rule) {
    case 'asset-missing':
      return one
        ? '1 photo is missing and prints as an empty frame'
        : `${String(n)} photos are missing and print as empty frames`
    case 'dpi-below-min':
    case 'dpi-below-warn':
      return `${counted(n, 'photo')} under ${fmtN(Number(first.threshold))} ppi`
    case 'asset-modified':
      return `${counted(n, 'photo')} changed on disk since ${one ? 'it was' : 'they were'} added`
    case 'asset-unreadable':
      return one
        ? '1 photo can’t be read and prints as an empty frame'
        : `${String(n)} photos can’t be read and print as empty frames`
    case 'empty-image-frame':
      return counted(n, 'empty frame')
    case 'safe-zone-intrusion':
      return `${counted(n, 'frame')} ${one ? 'crosses' : 'cross'} the ${fmtN(profile.safeMarginMm)} mm safe margin`
    case 'bleed-hazard':
      return `${counted(n, 'photo')} ${one ? 'stops' : 'stop'} short of the bleed`
    default:
      return counted(n, 'empty text frame')
  }
}

function coverText(
  rule: PreflightRuleId,
  first: PreflightIssue,
  profile: Profile,
): string {
  const measured = fmtN(Number(first.measured))
  const limit = fmtN(Number(first.threshold))
  switch (rule) {
    case 'cover-asset-missing':
      return 'The front cover’s photo is missing'
    case 'cover-dpi-below-min':
    case 'cover-dpi-below-warn':
      return `The front cover’s photo is ${measured} ppi, under ${limit}`
    case 'cover-asset-modified':
      return 'The front cover’s photo changed on disk since it was added'
    case 'cover-asset-unreadable':
      return 'The front cover’s photo can’t be read and prints as an empty frame'
    case 'cover-not-srgb':
      return `The front cover’s photo is not ${spaceLabel(profile)}, its colours may shift`
    case 'spine-text-small':
      return `The spine text is ${measured} pt, under ${profile.name}’s ${limit} pt`
    case 'spine-text-cut':
      return 'The spine text is longer than the spine and is cut'
    default:
      return 'The front cover has no photo and prints in the cover’s colour'
  }
}

function uniquePages(pages: readonly number[]): number[] {
  return [...new Set(pages)].sort((a, b) => a - b)
}

/** `1 photo` / `2 photos`. */
function counted(n: number, noun: string): string {
  return `${String(n)} ${noun}${n === 1 ? '' : 's'}`
}
