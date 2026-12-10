import { BookSettings } from "../cover/BookSettings/BookSettings"
import { PAGE_SIZES, REST, sidesOf, sizeWords, type BookSettingsValue, type Orientation } from "../cover/demo/settings"
import type { SizePopover } from "../frame/SizeButton/sizePopover"
import type { OpenBook } from "./book"
import { update, type KeptSettings, type Session } from "./session"

/* The size button's Book settings in `#/demo` (rd-cover C11 in the product's window): one popover for every place
   that shows the top bar, on the session's open book. Its size goes to the open book (`open.size`, what every
   screen reads); the rest of the settings, pages among them, are kept in the session (`bookSettings`). Kit only. */

/** The size button's words back to whole mm: `28 × 21 cm` → 280 × 210; `null` for words that are no size. */
export function sidesOfWords(words: string): { w: number; h: number } | null {
  const m = /^(\d+(?:\.\d+)?) × (\d+(?:\.\d+)?) cm$/.exec(words)
  if (!m) return null
  return { w: Math.round(Number(m[1]) * 10), h: Math.round(Number(m[2]) * 10) }
}

/** The named size W × H make in the book's turn, else `custom`. */
function sizeIdOf(w: number, h: number, orientation: Orientation) {
  const named = PAGE_SIZES.find((p) => {
    if (!p.mm) return false
    const sides = sidesOf(p.mm, orientation)
    return sides.w === w && sides.h === h
  })
  return named?.id ?? "custom"
}

/** Book settings of the open book: what the session kept for it, else the sample's at rest with the book's pages;
 *  W × H always the book's size. */
export function settingsOf(open: OpenBook, kept: KeptSettings | null): BookSettingsValue {
  const was = kept?.slug === open.slug ? kept.value : { ...REST, pages: open.pages }
  const sides = sidesOfWords(open.size)
  if (!sides || (sides.w === was.w && sides.h === was.h)) return was
  const orientation: Orientation =
    sides.w === sides.h ? was.orientation : sides.w > sides.h ? "landscape" : "portrait"
  return { ...was, ...sides, orientation, size: sizeIdOf(sides.w, sides.h, orientation) }
}

/** A change in Book settings: the size reaches the open book, the whole value is kept for it in the session. */
export function keepBookSettings(next: BookSettingsValue): void {
  update((s) => {
    const open = s.open
    if (!open) return s
    return {
      ...s,
      open: { ...open, size: sizeWords(next.w, next.h) },
      bookSettings: { slug: open.slug, value: next },
    }
  })
}

/** The size button's popover for the session (no open book: none, the button stays plain). */
export function sizePopoverOf(s: Session): SizePopover | null {
  const open = s.open
  if (!open) return null
  return {
    popover: <BookSettings value={settingsOf(open, s.bookSettings)} onChange={keepBookSettings} />,
    size: open.size,
  }
}
