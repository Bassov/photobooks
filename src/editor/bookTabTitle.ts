import { displayBookTitle } from '../project'
import { getBookStoreSnapshot, subscribeBookStore } from './bookStore'

/** The product name in the tab when no book is open (`index.html` title). */
export const APP_TAB_TITLE = 'Polka'

/** Tab title with a book open: `<book title>, Polka` (the kit's own form). */
export function bookTabTitle(title: string | undefined): string {
  return `${displayBookTitle(title)}, ${APP_TAB_TITLE}`
}

/**
 * Keeps `document.title` on the open book's title while the editor is
 * mounted; writes only when the text changes and restores `Polka` on cleanup.
 */
export function installBookTabTitle(): () => void {
  const sync = () => {
    const next = bookTabTitle(getBookStoreSnapshot().book.title)
    if (document.title !== next) document.title = next
  }
  sync()
  const unsubscribe = subscribeBookStore(sync)
  return () => {
    unsubscribe()
    document.title = APP_TAB_TITLE
  }
}
