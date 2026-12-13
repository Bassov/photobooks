import { useEffect, useSyncExternalStore } from 'react'
import { displayBookTitle } from '../project'
import { getBookStoreSnapshot, subscribeBookStore } from './bookStore'

/** The product name in the tab when no book is open (`index.html` title). */
export const APP_TAB_TITLE = 'Polka'

/** Tab title with a book open: `<book title>, Polka` (the kit's own form). */
export function bookTabTitle(title: string | undefined): string {
  return `${displayBookTitle(title)}, ${APP_TAB_TITLE}`
}

const getOpenBookTitle = () => getBookStoreSnapshot().book.title

/**
 * Keeps `document.title` on the open book's title while the caller is
 * mounted (re-renders only when the title changes) and restores `Polka` on
 * unmount.
 */
export function useBookTabTitle(): void {
  const title = useSyncExternalStore(
    subscribeBookStore,
    getOpenBookTitle,
    getOpenBookTitle,
  )
  useEffect(() => {
    document.title = bookTabTitle(title)
    return () => {
      document.title = APP_TAB_TITLE
    }
  }, [title])
}
