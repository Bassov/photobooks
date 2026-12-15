import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  changeLibraryFolder,
  getProjectSessionSnapshot,
  regrantLibrary,
  subscribeProjectSession,
  switchBackLibrary,
} from '../../../editor/projectSession'
import type { ToastQueue } from '../../kit'
import { LibraryRows } from '../../kitSettings'
import { ChangeFolderDialog } from '../../kitStart'
import {
  libraryAccess,
  type LibraryReads,
  libraryValues,
  readLibrary,
} from '../libraryModel'
import { useSettingsHost } from '../settingsHost'

/** `Books are now kept in <name>` with `Switch back` (rd-prod-w1's toast): its key and how long it stands. */
export const CHANGED_KEY = 'library-changed'
export const CHANGED_MS = 10_000

const FALLBACK_NAME = 'library folder'

let changedTimer: ReturnType<typeof setTimeout> | undefined

function sayChanged(toasts: ToastQueue, name: string) {
  clearTimeout(changedTimer)
  toasts.add({
    key: CHANGED_KEY,
    text: `Books are now kept in ${name}`,
    action: {
      label: 'Switch back',
      onAction: () => {
        void switchBackLibrary()
      },
    },
  })
  changedTimer = setTimeout(() => {
    toasts.close(CHANGED_KEY)
  }, CHANGED_MS)
}

const NOT_READ: LibraryReads = { books: null, cache: null }

/** The folder's count and cache, read again whenever the library or its access changes; `null` until read. */
function useLibraryReads(key: string): LibraryReads {
  const [read, setRead] = useState<{
    key: string
    reads: LibraryReads
  } | null>(null)
  useEffect(() => {
    let live = true
    void readLibrary().then((reads) => {
      // a read that comes after the library changed is dropped
      if (live) setRead({ key, reads })
    })
    return () => {
      live = false
    }
  }, [key])
  return read?.key === key ? read.reads : NOT_READ
}

/** Library (Designer Spec rd-prod-w7 §5 LS01–LS05): the kit's `LibraryRows` on the session's library. */
export function Library() {
  const project = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  const { toasts, ask } = useSettingsHost()
  // the question is asked from `Change folder…`: closed, the dialog gives the focus back to it
  const [changing, setChanging] = useState(false)
  const { libraryId, libraryLabel, accessPhase, libraryMissing } = project
  const reads = useLibraryReads(
    `${libraryId ?? ''}|${libraryLabel ?? ''}|${accessPhase}|${String(libraryMissing)}`,
  )
  const access = libraryAccess({ accessPhase, libraryMissing }, reads)
  const values = libraryValues(access, reads)
  const name = libraryLabel ?? FALLBACK_NAME

  const choose = () => {
    const left = libraryId
    void changeLibraryFolder().then((result) => {
      if (!result.ok || left === null) return
      const now = getProjectSessionSnapshot()
      if (now.libraryId !== left || now.libraryLabel !== libraryLabel) {
        sayChanged(toasts, now.libraryLabel ?? FALLBACK_NAME)
      }
    })
  }

  return (
    <>
      <LibraryRows
        name={name}
        books={values.books}
        access={access}
        cache={values.cache}
        onChange={() => {
          setChanging(true)
        }}
        onAllow={() => {
          void regrantLibrary()
        }}
      />
      {ask
        ? createPortal(
            <ChangeFolderDialog
              open={changing}
              count={values.books ?? 0}
              path={name}
              onChoose={choose}
              onClose={() => {
                setChanging(false)
              }}
            />,
            ask,
          )
        : null}
    </>
  )
}
