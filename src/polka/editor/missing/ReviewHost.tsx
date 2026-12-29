import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import {
  cancelFolderRescan,
  getPhotoRootSessionSnapshot,
  rescanPhotoFolderNow,
  subscribePhotoRootSession,
} from '../../../editor/photoRootSession'
import { regrantPhotoFolder } from '../../../editor/projectSession'
import { assetScope } from '../../../photo/assetSources'
import { installRelinkAutoDetect } from '../../../editor/relink/autoDetect'
import { detectMissingAssets } from '../../../editor/relink/detect'
import {
  clearPendingRelinkMatches,
  rescanRelinkFiles,
  resolvePendingRelink,
} from '../../../editor/relink/rescan'
import {
  getFoundRelinkIds,
  getRelinkStatuses,
  missingCount,
  replaceRelinkStatuses,
  subscribeRelink,
} from '../../../editor/relink/statusStore'
import { MissingReview, type RemovedPhoto } from '../../kitBook'
import { say } from '../state/toasts'
import { RemoveHost } from '../tray/RemoveHost'
import { removedPhoto, removedText } from '../tray/useRemove'
import {
  folderFiles,
  missingRows,
  relinkedText,
  removeOps,
  setReviewOpen,
  stillMissingText,
} from './missingModel'

const readBook = () => getBookStoreSnapshot().book

/** Chrome's folder dialog, read only; closed: null. */
async function pickFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return (await window.showDirectoryPicker?.({ mode: 'read' })) ?? null
  } catch {
    return null
  }
}

/** The toast's key: one cause, one key. */
const TOAST = 'missing-review'

/** The review closes once no file is missing (the tray's link leaves with it). */
function closeWhenDone(): boolean {
  if (missingCount() > 0) return false
  setReviewOpen(false)
  return true
}

/** The review of missing files (Spec rd-prod-w2 §8 P18): the kit's `MissingReview` over today's relink store. */
export function ReviewHost() {
  const book = useSyncExternalStore(subscribeBookStore, readBook)
  const statuses = useSyncExternalStore(subscribeRelink, getRelinkStatuses)
  const found = useSyncExternalStore(subscribeRelink, getFoundRelinkIds)
  const folder =
    useSyncExternalStore(subscribePhotoRootSession, getPhotoRootSessionSnapshot)
      .photoFolderLabel ??
    book.title ??
    ''
  const [looking, setLooking] = useState<string | null>(null)
  const [foundIn, setFoundIn] = useState(folder)
  // the row whose photo is in a frame, while the question before it leaves stands
  const [asking, setAsking] = useState<{
    id: string
    photo: RemovedPhoto
  } | null>(null)
  // a search that is stopped or followed by another one says nothing when it ends
  const run = useRef(0)
  const files = missingRows(book, statuses, found, foundIn)

  const check = async () => {
    const mine = ++run.current
    // a folder Chrome withholds is asked for again, not read: refused, its files are not called missing
    if (
      getPhotoRootSessionSnapshot().photoAccessPhase === 'permission-required'
    ) {
      setLooking(null)
      if ((await regrantPhotoFolder()) !== 'granted') return
      if (mine !== run.current) return
      detectMissingAssets({ openDialog: false })
      closeWhenDone()
      return
    }
    setLooking(folder)
    await rescanPhotoFolderNow()
    if (mine !== run.current) return
    detectMissingAssets({ openDialog: false })
    setLooking(null)
    if (!closeWhenDone()) say({ key: TOAST, text: stillMissingText(folder) })
  }
  const look = async () => {
    const directory = await pickFolder()
    if (directory === null) return
    const mine = ++run.current
    setLooking(directory.name)
    // another folder only finds files: the photos it does not hold are not missing for that
    const before = getRelinkStatuses()
    const scope = assetScope()
    const picked = await folderFiles(directory)
    // another book open as the folder is walked: its files are not matched against that book's photos
    if (assetScope() !== scope) {
      if (mine === run.current) setLooking(null)
      return
    }
    const staged = await rescanRelinkFiles(picked, { directory })
    // another book open meanwhile: the left book's statuses and toast stay out of it
    const left = assetScope() !== scope
    if (!left) replaceRelinkStatuses(before)
    if (mine !== run.current) {
      clearPendingRelinkMatches()
      return
    }
    if (left) {
      setLooking(null)
      return
    }
    setFoundIn(directory.name)
    setLooking(null)
    if (staged.matched.length === 0)
      say({ key: TOAST, text: stillMissingText(folder) })
  }

  // the photo leaves the book as the tray's Remove takes it: outside the undo history, so the toast has no Undo
  const remove = (id: string) => {
    for (const op of removeOps(readBook(), id)) dispatchBookOp(op)
    say({ key: TOAST, text: removedText(1) })
  }

  return (
    <>
      <MissingReview
        folder={folder}
        files={files}
        state={looking === null ? 'rest' : 'looking'}
        {...(looking === null ? {} : { looking })}
        onLook={() => {
          void look()
        }}
        onCheck={() => {
          void check()
        }}
        onStop={() => {
          run.current += 1
          cancelFolderRescan()
          clearPendingRelinkMatches()
          setLooking(null)
        }}
        onRelink={() => {
          void resolvePendingRelink().then((n) => {
            say({ key: TOAST, text: relinkedText(n) })
            closeWhenDone()
          })
        }}
        onRemove={(id) => {
          // a photo in a frame asks the tray's question first (rd-book B15); one only on the cover or an endpaper leaves
          const photo = removedPhoto(readBook(), id)
          if (photo.pages === null) remove(id)
          else setAsking({ id, photo })
        }}
      />
      <RemoveHost
        folder={folder}
        dialog={{
          photos: asking === null ? [] : [asking.photo],
          isOpen: asking !== null,
          onOpenChange: (open) => {
            if (!open) setAsking(null)
          },
          onConfirm: () => {
            if (asking === null) return
            setAsking(null)
            remove(asking.id)
          },
        }}
      />
    </>
  )
}

/** The open book's files are checked as today's editor does (its `RelinkHost` without the old dialog); leaving the
 *  editor closes the review. */
export function MissingWatch() {
  useEffect(() => {
    const off = installRelinkAutoDetect()
    return () => {
      off()
      setReviewOpen(false)
    }
  }, [])
  return null
}
