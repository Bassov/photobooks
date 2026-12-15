/* What the Master section of a spread names (rd-prod-w4 KM4: moved from `demo/spreadPanel.ts`, which re-exports
   them): the masters a spread can follow, what it changed of its master and the master's word in the select. */

/** The masters a spread can follow (the select's rows); `null` is `None`. */
export interface MasterChoice {
  id: string
  /** `A`. */
  letter: string
  /** `Default`. */
  name: string
}

/** What a spread changed of its master (`Changed on this spread`): the thing, then how. rd-masters M14 feeds these
 *  from its own `masters/demo/changes.ts`; the kit's sample has the two of `06`. */
export interface MasterChange {
  id: string
  what: string
  how: string
}

/** The master's word in the select: `A` and its name with an em space (`A Default`). */
export const masterWord = (m: MasterChoice) => `${m.letter} ${m.name}`
