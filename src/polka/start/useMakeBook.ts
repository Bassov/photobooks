import { useRef, useState } from 'react'
import { STORAGE_UNAVAILABLE_MESSAGE } from '../../editor/projectSession'
import { makeBookFromFolder } from '../../editor/session/bookFromFolder'
import { pickFolderWithDirectoryPicker } from '../../photo/pickPhotos'
import type { ToastQueue } from '../kit'
import { type FolderFiles, NOT_A_FOLDER } from '../kitStart'
import { failureText, sayFailure } from './booksView'
import { START_ERROR_KEY } from './startState'

/** The toast of a making that failed for a reason §2 does not name. */
export const MAKE_FAILED = 'Could not make the book.'

/** A folder still without a photo after this long says it is looked through (shorter: no flash). */
export const LOOKING_AFTER_MS = 300

/** A folder with no photo Polka can open (the kit's "No photos"). */
export interface NoPhotosFound {
  folder: string
  /** `null`: the folder is empty. */
  files: FolderFiles | null
}

export interface MakeBook {
  /** A folder is asked for or read: the yellow button is off. */
  reading: boolean
  /** The chosen folder's name while it is looked through and no photo is found yet (kit `LookingLine`). */
  looking: string | null
  /** The last folder had no photo: its screen stands until `back()`. */
  noPhotos: NoPhotosFound | null
  /** Chrome's folder dialog (read), then the book. */
  choose: () => void
  /** A folder dropped on the window (`useFolderDrop`'s `onMakeBook`). */
  dropped: (folder: string, data: DataTransfer) => void
  /** `Back to your books`. */
  back: () => void
}

type Picked = FileSystemDirectoryHandle | 'not-a-folder' | null

interface HandleItem extends DataTransferItem {
  getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>
}

/** The drop's one folder as a handle. Read inside the drop event: the
 *  items are gone once it returns. */
function droppedHandle(data: DataTransfer): Promise<Picked> {
  const item = Array.from(data.items).find((i) => i.kind === 'file') as
    HandleItem | undefined
  const read = item?.getAsFileSystemHandle?.bind(item)
  if (read === undefined) {
    return Promise.resolve('not-a-folder')
  }
  return read()
    .then((handle) =>
      handle?.kind === 'directory'
        ? (handle as FileSystemDirectoryHandle)
        : 'not-a-folder',
    )
    .catch(() => 'not-a-folder' as const)
}

const pickFolder = (): Promise<Picked> =>
  pickFolderWithDirectoryPicker().then((picked) => picked?.directory ?? null)

/** Start's book from a photo folder (Designer Spec rd-prod-w1 §8 P07b): one
 *  making at a time; a made book puts the session on the editor, a folder
 *  with no photo stands as `noPhotos`, anything else is §2's toast. */
export function useMakeBook(toasts: ToastQueue): MakeBook {
  const [reading, setReading] = useState(false)
  const [noPhotos, setNoPhotos] = useState<NoPhotosFound | null>(null)
  const [looking, setLooking] = useState<string | null>(null)
  const busy = useRef(false)

  const make = (pick: () => Promise<Picked>) => {
    if (busy.current) {
      return
    }
    busy.current = true
    setReading(true)
    const run = async () => {
      const directory = await pick()
      if (directory === null) {
        return
      }
      if (directory === 'not-a-folder') {
        toasts.add({ text: NOT_A_FOLDER })
        return
      }
      // the book opens at the folder's first photo: the line stands only for a folder slow to give one
      const shown = setTimeout(() => {
        setLooking(directory.name)
      }, LOOKING_AFTER_MS)
      const found = () => {
        clearTimeout(shown)
        setLooking(null)
      }
      const result = await makeBookFromFolder(directory, {
        onBookOpened: found,
      }).finally(found)
      if (result.ok) {
        return
      }
      if ('reason' in result) {
        // `left`: another book opened while the folder was walked; it stays as it is
        if (result.reason === 'no-photos') {
          setNoPhotos({ folder: result.folder, files: result.files })
        }
        return
      }
      sayFailure(
        toasts,
        result.code,
        failureText(result.code, MAKE_FAILED, STORAGE_UNAVAILABLE_MESSAGE),
      )
    }
    void run()
      .catch(() => {
        toasts.add({ key: START_ERROR_KEY, text: MAKE_FAILED })
      })
      .finally(() => {
        busy.current = false
        setReading(false)
      })
  }

  return {
    reading,
    looking,
    noPhotos,
    choose: () => {
      make(pickFolder)
    },
    dropped: (_folder, data) => {
      // the handle is asked for now, while the drop's items still stand
      const handle = droppedHandle(data)
      make(() => handle)
    },
    back: () => {
      setNoPhotos(null)
    },
  }
}
