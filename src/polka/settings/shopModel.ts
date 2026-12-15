import { useMemo, useSyncExternalStore } from 'react'
import {
  builtInPrintProfiles,
  parsePrintProfile,
  type PrintProfile,
} from '../../core'
import { draftBleed, isTableSpine } from '../../editor/printProfileDraft'
import {
  duplicatePrintProfile,
  getPrintProfilesState,
  newPrintProfile,
  type PrintProfilesState,
  savePrintProfile,
  setDefaultPrintProfileId,
  subscribePrintProfiles,
} from '../../editor/printProfilesStore'
import {
  copyName,
  freeName,
  SHOPS,
  type Shop,
  type ShopNumbers,
} from '../kitSettings'

/* Print shops (Designer Spec rd-prod-w7 §6 P44a): a print profile as the kit's `Shop`, and back. The section owns
   no setting: it reads and writes the library's print-profile store. */

/** A profile's numbers in the kit's names; a table spine reads as its first row (no per-page width). */
export function shopNumbers(profile: PrintProfile): ShopNumbers {
  const width = profile.spine.width
  const spine =
    width.kind === 'formula'
      ? { spineBase: width.baseMm, spinePerPage: width.perPageMm }
      : { spineBase: width.rows[0]?.widthMm ?? 0, spinePerPage: 0 }
  return {
    smallest: profile.trimMinMm,
    largest: profile.trimMaxMm,
    bleed: draftBleed(profile),
    safe: profile.safeMarginMm,
    fewest: profile.pageCount.min,
    most: profile.pageCount.max,
    step: profile.pageCount.step,
    ...spine,
    wrap: profile.coverWrapMm,
    hinge: profile.coverHingeMm,
    warnUnder: profile.dpi.warn,
    minimum: profile.dpi.min,
  }
}

/** A profile as the kit's shop. */
export function toShop(profile: PrintProfile): Shop {
  return { id: profile.id, name: profile.name, numbers: shopNumbers(profile) }
}

/** `profile` with the shop's numbers; the fields the card does not show are kept as they are. A bleed equal to
 *  the one shown keeps the profile's range; a table spine is kept (it is shown, not edited). */
export function withNumbers(
  profile: PrintProfile,
  numbers: ShopNumbers,
): PrintProfile {
  const bleed =
    numbers.bleed === draftBleed(profile)
      ? { bleedMinMm: profile.bleedMinMm, bleedMaxMm: profile.bleedMaxMm }
      : { bleedMinMm: numbers.bleed, bleedMaxMm: numbers.bleed }
  return {
    ...profile,
    trimMinMm: numbers.smallest,
    trimMaxMm: numbers.largest,
    ...bleed,
    safeMarginMm: numbers.safe,
    pageCount: { min: numbers.fewest, step: numbers.step, max: numbers.most },
    spine: isTableSpine(profile)
      ? profile.spine
      : {
          ...profile.spine,
          width: {
            kind: 'formula',
            baseMm: numbers.spineBase,
            perPageMm: numbers.spinePerPage,
          },
        },
    coverWrapMm: numbers.wrap,
    coverHingeMm: numbers.hinge,
    dpi: { warn: numbers.warnUnder, min: numbers.minimum },
  }
}

/** P44b: `profile` with the card's numbers when the print-profile schema takes them, else `null` (a value the
 *  kit's rules pass and the schema still refuses is not written). The fields the card does not show are kept as
 *  saved. */
export function fromDraft(
  profile: PrintProfile,
  numbers: ShopNumbers,
): PrintProfile | null {
  const next = withNumbers(profile, numbers)
  return parsePrintProfile(next).ok ? next : null
}

/** The section's lists: `Built in` is the product's catalog, `Your own` the library's customs in saved order. */
export interface ShopLists {
  builtIn: readonly Shop[]
  own: readonly Shop[]
  forNew: string
}

export function shopLists(state: PrintProfilesState): ShopLists {
  return {
    builtIn: builtInPrintProfiles().map(toShop),
    own: state.customs.map(toShop),
    forNew: state.defaultId,
  }
}

/** The store's print profiles as the section's lists. */
export function useShopLists(): ShopLists {
  const state = useSyncExternalStore(
    subscribePrintProfiles,
    getPrintProfilesState,
    getPrintProfilesState,
  )
  return useMemo(() => shopLists(state), [state])
}

const ownNames = () => getPrintProfilesState().customs.map((p) => p.name)

/** `Duplicate`: a copy saved at once under the kit's name (`Generic copy`, `Generic copy 2`); its id. */
export function duplicateShop(id: string): string | null {
  const { customs } = getPrintProfilesState()
  const source = [...builtInPrintProfiles(), ...customs].find(
    (p) => p.id === id,
  )
  if (source === undefined) return null
  const name = copyName(source.name, ownNames())
  const copy = duplicatePrintProfile(source, ownNames())
  savePrintProfile({ ...copy, name })
  return copy.id
}

/** `New print shop` (PS06): Generic's numbers under the kit's free name, saved at once; its id. */
export function createShop(): string {
  const made = newPrintProfile()
  savePrintProfile({ ...made, name: freeName(SHOPS.newShop, ownNames()) })
  return made.id
}

/** PS09 `For new books`: the library's default; a book already made keeps its own shop. */
export function pickForNew(id: string): void {
  setDefaultPrintProfileId(id)
}
