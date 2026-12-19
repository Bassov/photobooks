import type { HostingStart, HostState } from "../settings/demo/hosting"
import { BUILT_IN, GENERIC_SHOP, type ShopsStart } from "../settings/demo/shops"
import type { LibraryFolder } from "../start/demo/library"
import type { OpenBook } from "./book"
import { update, type Session } from "./session"

/* Settings' joins of the walk (Designer spec rd-demo 4.5, X10): Settings' back leads to the screen it was opened
   from as it was, and what Settings keeps is the session's: its section, the site's values, the hosting key, the
   print shops, the library folder. Hosting connected or forgotten is Finish's Publish card's; an own shop renamed
   is the open book's shop; a book made starts with the shop `For new books` names. Kit only. */

/** What Settings keeps: its own values, and the library folder `Change folder…` took. */
export type SettingsPatch = Partial<Session["settings"]> & { library?: LibraryFolder }

/** The hosting key as the session keeps it: a key kept (connected), or none in the way it was made; a check under
 *  way or failed is not kept (`null`). */
export function hostingKept(state: Pick<HostState, "phase" | "way" | "kept">): HostingStart | null {
  if (state.kept && state.phase === "connected") return { phase: "connected", way: state.way, kept: true, values: state.kept }
  if (!state.kept && state.phase === "none") return { phase: "none", way: state.way }
  return null
}

/** The shop's name as a book reads it: Generic is the facts' `Generic print shop` (`fallback`), any other its own. */
export function shopName(shops: ShopsStart, id: string, fallback: string): string {
  if (id === GENERIC_SHOP.id) return fallback
  return [...BUILT_IN, ...shops.own].find((s) => s.id === id)?.name ?? fallback
}

/** The open book's shop after Settings' own shops changed: a rename of the one it uses follows; a shop deleted
 *  leaves the book its name (books that use it keep its numbers). */
function renamedShop(shop: string, was: ShopsStart, now: ShopsStart): string {
  const used = was.own.find((s) => s.name === shop)
  return now.own.find((s) => s.id === used?.id)?.name ?? shop
}

/** Back (or Esc) left Settings: the part that comes next owes the focus to its "…" (M342, as prod). */
let moreOwed = false

/** Once per Back: whether the part just mounted gives the focus to its "…". */
export function takeMoreFocus(): boolean {
  const owed = moreOwed
  moreOwed = false
  return owed
}

/** Settings' back (`‹ Books`, `‹ Back to the book`, Esc): Start as the session has it, or the book at the same
 *  place with the Finish sheet closed (Settings opened from Finish's cards); the focus then goes to the "…" of the
 *  screen it leads to (`takeMoreFocus`). */
export function backFromSettings(): void {
  moreOwed = true
  update((s) => {
    if (s.settings.back === "books" || !s.open) return { ...s, screen: "start" }
    return { ...s, screen: "book", finish: { ...s.finish, open: false } }
  })
}

/** A value Settings keeps (from its change handlers, never from an effect over the walk). */
export function keepSettings({ library, ...patch }: SettingsPatch): void {
  update((s) => {
    const settings = { ...s.settings, ...patch }
    const next: Session = { ...s, settings }
    if (library) {
      next.library = { name: library.name, parent: library.parent, books: s.library?.books ?? [] }
    }
    if (patch.hosting) {
      next.finish = { ...s.finish, uploads: { ...s.finish.uploads, hosting: patch.hosting.kept === true } }
    }
    if (patch.shops && s.open) {
      const open: OpenBook = { ...s.open, shop: renamedShop(s.open.shop, s.settings.shops, patch.shops) }
      next.open = open
    }
    return next
  })
}
