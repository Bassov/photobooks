import type { PrintProfile } from '../../core'
import {
  deletePrintProfile,
  getPrintProfilesState,
  savePrintProfile,
} from '../../editor/printProfilesStore'
import type { ShopNumber } from '../kitSettings'
import { fromDraft, shopNumbers } from './shopModel'

/* The shop card's edits (Designer Spec rd-prod-w7 §6 P44b): what a number or a name the kit's card keeps does to
   the print profile. The kit's `shopRules` have checked the value already; the product's schema has the last word.
   A 0 the schema refuses is one the kit's rules refuse too, with `Enter a number above 0.` (their above-zero
   numbers are the schema's positive ones): what reaches here and is refused gets the kept number back. */

/** The name field's most letters (PS05). */
export const NAME_MAX = 60

/** The profile with the number kept, or `null` when nothing is written: the schema refuses it, or the profile does
 *  not take it (a table spine's numbers are read values). */
export function keepNumber(
  profile: PrintProfile,
  key: ShopNumber,
  value: number,
): PrintProfile | null {
  const next = fromDraft(profile, { ...shopNumbers(profile), [key]: value })
  return next !== null && shopNumbers(next)[key] === value ? next : null
}

/** Rename in place: the profile under the new name, or `null` when there is nothing to write (empty: the kept
 *  name stays; the same name). A name in use is allowed: the id tells them apart. */
export function renameShop(
  profile: PrintProfile,
  name: string,
): PrintProfile | null {
  const next = name.trim().slice(0, NAME_MAX)
  return next === '' || next === profile.name
    ? null
    : { ...profile, name: next }
}

/** The shop picked after `gone` is deleted (the kit's rule): the next of one's own, the one before when it was
 *  last, or none. */
export function nextAfter(
  own: readonly { id: string }[],
  gone: string,
): string | null {
  const at = own.findIndex((s) => s.id === gone)
  return (own[at + 1] ?? own[at - 1])?.id ?? null
}

const ownProfile = (id: string) =>
  getPrintProfilesState().customs.find((p) => p.id === id)

/** Keeps a number of the shop `id` at once (`savePrintProfile`, which refreshes the open book's copy of the shop,
 *  as the old dialog's Save did); `false` when nothing was written. */
export function keepShopNumber(
  id: string,
  key: ShopNumber,
  value: number,
): boolean {
  const profile = ownProfile(id)
  const next = profile === undefined ? null : keepNumber(profile, key, value)
  if (next !== null) savePrintProfile(next)
  return next !== null
}

/** Renames the shop `id` at once, when there is a name to write. */
export function renameShopById(id: string, name: string): void {
  const profile = ownProfile(id)
  const next = profile === undefined ? null : renameShop(profile, name)
  if (next !== null) savePrintProfile(next)
}

/** Delete…: the shop goes (the library's default falls back to Generic); the shop to pick next. */
export function deleteShop(
  id: string,
  own: readonly { id: string }[],
): string | null {
  deletePrintProfile(id)
  return nextAfter(own, id)
}
