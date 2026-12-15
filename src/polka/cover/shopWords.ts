import type { PrintProfile, PrintProfileIssue } from '../../core'
import { cm } from '../kitCover'

/*
 * The book's print issues (`printIssues`) in the kit's words (Designer Spec rd-prod-w5 §8 P37c). The kit's Print group
 * draws its warnings from the value and the shops it is given (`shopWarnings`); the product gives it the book's own
 * bleed and the shop's clamped one, the shop's sides and pages, and here the shop the book names, so the kit says
 * exactly what `printIssues` finds. `shopWords` writes those sentences from the issues themselves.
 * `src/core/print/profileText.ts` keeps today's words for the old tree.
 */

/** One warning as the kit writes it: the first sentence, then the rest. */
export interface ShopWords {
  lead: string
  rest: string
}

/** The kit's one warning for a shop this library does not hold. */
export const NOT_HERE: ShopWords = {
  lead: 'This book’s print shop is not in this library.',
  rest: 'Polka uses Generic.',
}

/** The shop Book settings names: the book's own id when the library does not hold it (the kit then says `NOT_HERE`
 *  alone), else the profile the book prints with. */
export function shopKey(
  profile: PrintProfile,
  issues: readonly PrintProfileIssue[],
): string {
  const unknown = issues.find((issue) => issue.code === 'unknown-profile')
  return unknown?.profileId ?? profile.id
}

/** mm as the kit's shop line writes it: three decimals at most, no trailing zero (3.175, 12.7, 3). */
const mm = (n: number) => `${String(Number(n.toFixed(3)))} mm`

/** The kit's order: page width, page height, bleed, fewest pages, most pages. */
const RANK = {
  'trim-width': 0,
  'trim-height': 1,
  bleed: 2,
  'pages-below-min': 3,
  'pages-above-max': 4,
} as const

type Known = Exclude<PrintProfileIssue, { code: 'unknown-profile' }>

const rankOf = (issue: Known): number =>
  issue.code === 'out-of-range' ? RANK[issue.field] : RANK[issue.code]

/** One issue in the kit's words; `name` is the shop's name as the list shows it. */
function wordsOf(issue: Known, name: string): ShopWords {
  switch (issue.code) {
    case 'pages-below-min':
      return {
        lead: `${name} prints ${String(issue.min)} pages or more.`,
        rest: `This book has ${String(issue.pages)} and will print as ${String(issue.min)}.`,
      }
    case 'pages-above-max':
      return {
        lead: `${name} prints up to ${String(issue.max)} pages.`,
        rest: `This book has ${String(issue.pages)}.`,
      }
    case 'out-of-range': {
      const below = issue.valueMm < issue.minMm
      if (issue.field === 'bleed') {
        return {
          lead: `${name} takes a bleed of ${mm(below ? issue.minMm : issue.maxMm)}.`,
          rest: `This book has ${mm(issue.valueMm)}.`,
        }
      }
      const word = issue.field === 'trim-width' ? 'wide' : 'high'
      return {
        lead: below
          ? `${name} takes pages from ${cm(issue.minMm)} cm.`
          : `${name} takes pages up to ${cm(issue.maxMm)} cm.`,
        rest: `This page is ${cm(issue.valueMm)} cm ${word}.`,
      }
    }
  }
}

/** The book's print issues as the kit's warnings, in the kit's order; a shop not in this library: its one warning
 *  alone (the book is checked against Generic, which the kit does not say). */
export function shopWords(
  issues: readonly PrintProfileIssue[],
  name: string,
): ShopWords[] {
  if (issues.some((issue) => issue.code === 'unknown-profile'))
    return [NOT_HERE]
  return issues
    .filter((issue): issue is Known => issue.code !== 'unknown-profile')
    .toSorted((a, b) => rankOf(a) - rankOf(b))
    .map((issue) => wordsOf(issue, name))
}
