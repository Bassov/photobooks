import { useEffect, useState } from 'react'
import { listLibraryBooks } from '../../editor/projectSession'
import { NotRebuilt } from '../NotRebuilt'
import { FirstRunScreen } from '../start/FirstRunScreen'
import { useProjectSnapshot } from '../start/startState'

/** Whether the library's listing for `key` gave no book; `null` while it is
 *  read. A failed listing is not empty: the books screen says it (P05). */
function useNoBooks(key: string | null): boolean | null {
  const [listed, setListed] = useState<{ key: string; empty: boolean } | null>(
    null,
  )
  useEffect(() => {
    if (key === null) {
      return
    }
    void listLibraryBooks().then((result) => {
      setListed({ key, empty: result.ok && result.value.length === 0 })
    })
  }, [key])
  // An answer for an earlier key is not this listing's.
  return listed?.key === key ? listed.empty : null
}

/** Surface `library`: Start until a book is made (A02), or when the library
 *  cannot be read (A03, A04). The books (B01+) are not rebuilt yet (P05). */
export function LibraryScreen() {
  const { accessPhase, libraryMissing, libraryId, recentsRevision } =
    useProjectSnapshot()
  const away = accessPhase === 'permission-required' || libraryMissing
  const noBooks = useNoBooks(
    away ? null : `${String(libraryId)}:${String(recentsRevision)}`,
  )
  if (away || noBooks === true) {
    return <FirstRunScreen />
  }
  if (noBooks === null) {
    return <FirstRunScreen pending />
  }
  return <NotRebuilt />
}
