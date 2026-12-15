import { useState, useSyncExternalStore, type RefObject } from 'react'
import { PopoverContext } from 'react-aria-components'
import { bookPrintProfile } from '../../core'
import {
  dispatchBookOp,
  getBookPrintProfiles,
  getBookStoreSnapshot,
  subscribeBookStore,
  undoBook,
} from '../../editor/bookStore'
import { say } from '../editor/state/toasts'
import {
  BookSettingsView,
  takenText,
  type BookSettingsValue,
} from '../kitCover'
import {
  opsOf,
  pagesRange,
  pinnedOf,
  shopOf,
  takenOf,
  valueOf,
  type Pinned,
} from './settingsModel'

const readBook = () => getBookStoreSnapshot().book

/** The bar's size button: Book settings hangs from it (rd-cover C11). Read when the popover places itself. */
const SIZE_BUTTON: RefObject<Element | null> = {
  get current() {
    return document.querySelector('.pk-topbar .pk-size')
  },
}

/** The toast's key: fewer pages again says its sentence in the same toast. */
const TAKEN_KEY = 'pages-taken'

/**
 * Book settings in the product (Designer Spec rd-prod-w5 §8 P37b): the kit's `BookSettingsView` on the open book,
 * hanging from the size button. Size and Pages write the book's ops at once; fewer pages say how many spreads went and
 * the photos back in the tray, with `Undo`. Esc or a click outside calls `onClose`.
 */
export function BookSettingsHost({ onClose }: { onClose: () => void }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const [pinned, setPinned] = useState<Pinned | null>(null)
  const profile = bookPrintProfile(book, getBookPrintProfiles())
  const value = valueOf(book, profile, pinned)

  const onChange = (next: BookSettingsValue) => {
    setPinned(pinnedOf(next))
    const before = readBook()
    for (const op of opsOf(value, next)) dispatchBookOp(op)
    // the stepper's least step is two pages: fewer always take a spread
    if (next.pages >= value.pages) return
    const taken = takenOf(before, readBook())
    say({
      key: TAKEN_KEY,
      text: takenText(taken.spreads, taken.photos),
      undo: undoBook,
    })
  }

  return (
    <PopoverContext.Provider
      value={{
        triggerRef: SIZE_BUTTON,
        // open while drawn: the only change React Aria tells is closing (Esc, a click outside)
        isOpen: true,
        onOpenChange: onClose,
      }}
    >
      <BookSettingsView
        value={value}
        onChange={onChange}
        shops={[shopOf(book, profile)]}
        pages={pagesRange(profile)}
      />
    </PopoverContext.Provider>
  )
}
