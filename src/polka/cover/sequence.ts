/** An endpaper: inside the front or the back cover. */
type Side = 'front' | 'back'

/** One screen of the pager's walk: the Cover, an endpaper, or a spread. */
export type Stop =
  | { kind: 'cover' }
  | { kind: 'endpaper'; side: Side }
  | { kind: 'spread'; spreadId: string }

/** Where a screen stands in the walk: whether Previous and Next are off. */
export interface Ends {
  isFirst: boolean
  isLast: boolean
}

const COVER: Stop = { kind: 'cover' }

/**
 * The pager's walk (Designer Spec rd-prod-w5 §7 P36b, §11): the Cover, the front endpaper while endpapers are on,
 * the spreads in the book's order, the back endpaper while endpapers are on.
 */
export function sequenceOf(
  spreadIds: readonly string[],
  endpapers: boolean,
): Stop[] {
  const spreads = spreadIds.map((spreadId): Stop => ({
    kind: 'spread',
    spreadId,
  }))
  if (!endpapers) return [COVER, ...spreads]
  return [
    COVER,
    { kind: 'endpaper', side: 'front' },
    ...spreads,
    { kind: 'endpaper', side: 'back' },
  ]
}

function same(a: Stop, b: Stop): boolean {
  if (a.kind === 'endpaper' && b.kind === 'endpaper') return a.side === b.side
  if (a.kind === 'spread' && b.kind === 'spread')
    return a.spreadId === b.spreadId
  return a.kind === b.kind
}

/** The place of `at` in `walk`, or -1 when the walk has no such screen. */
export function placeOf(walk: readonly Stop[], at: Stop): number {
  return walk.findIndex((stop) => same(stop, at))
}

/** The screen `step` away from `at` in `walk`, or null at either end or when `at` is not in the walk. */
export function stepFrom(
  walk: readonly Stop[],
  at: Stop,
  step: -1 | 1,
): Stop | null {
  const i = placeOf(walk, at)
  if (i < 0) return null
  return walk[i + step] ?? null
}

/** Previous off on the walk's first screen, Next off on its last; both off for a screen not in the walk. */
export function endsOf(walk: readonly Stop[], at: Stop): Ends {
  const i = placeOf(walk, at)
  return { isFirst: i <= 0, isLast: i < 0 || i === walk.length - 1 }
}
