import { useMemo, useSyncExternalStore } from 'react'
import { subscribeBookStore } from '../../../editor/bookStore'
import type { ImportProgress } from '../../../editor/importPhotos'
import {
  dismissImportError,
  getImportErrors,
  subscribeImportErrors,
} from '../../../editor/importErrorsStore'
import {
  getImportProgress,
  subscribeImportProgress,
} from '../../../editor/importProgressStore'
import {
  getFolderRescanProgress,
  subscribeFolderRescanProgress,
  type FolderRescanProgress,
} from '../../../editor/photoRootSession'
import type { ImportFileError } from '../../../photo/assetPool'
import type { LeftOutFile, LeftOutReason, TrayRun } from '../../kitFrame'
import { useMakingRun } from '../making/makingModel'

/** A folder being read: `Reading photos`, `completed` of `total`. Nothing when no import runs. */
export function trayRunOf(progress: ImportProgress | null): TrayRun | null {
  if (progress === null || !progress.running || progress.total <= 0) {
    return null
  }
  return {
    kind: 'read',
    done: Math.min(progress.completed, progress.total),
    all: progress.total,
    step: 0,
  }
}

/** The folder checked as the book opens (or access is allowed again): `Checking photos`, `completed` of `total`.
 *  A check that reads on a read a reload cut short is that read: `Reading photos`. Nothing when no check runs. */
export function trayCheckOf(
  progress: FolderRescanProgress | null,
): TrayRun | null {
  if (progress === null || !progress.running || progress.total <= 0) {
    return null
  }
  return {
    kind: progress.read === true ? 'read' : 'check',
    done: Math.min(progress.completed, progress.total),
    all: progress.total,
    step: 0,
  }
}

/** The files an import left out, as the kit lists them. */
export function leftOutOf(
  errors: readonly ImportFileError[],
): readonly LeftOutFile[] {
  // today's reasons in the kit's three (Spec rd-prod-w2 §8): a type Polka does not read, HEIC, everything else
  // could not be read
  const reason: Readonly<Record<ImportFileError['reason'], LeftOutReason>> = {
    'unsupported-type': 'format',
    heic: 'heic',
    'decode-failed': 'unread',
  }
  // a file that keeps its tile names it: the tray's "The other N" leaves it out (it was not read)
  return errors.map((error) => ({
    file: error.name,
    reason: reason[error.reason],
    ...(error.assetId === undefined ? {} : { photo: error.assetId }),
  }))
}

/** The kit's list after a file was taken off (or cleared): the errors no longer in it. */
export function droppedErrors(
  errors: readonly ImportFileError[],
  kept: readonly LeftOutFile[],
): readonly ImportFileError[] {
  const left = new Map<string, number>()
  for (const file of kept) left.set(file.file, (left.get(file.file) ?? 0) + 1)
  return errors.filter((error) => {
    const n = left.get(error.name) ?? 0
    if (n === 0) return true
    left.set(error.name, n - 1)
    return false
  })
}

/** A run whose count alone moved: the same kind of run over the same photos. */
function onlyCounted(was: TrayRun | null, now: TrayRun | null): boolean {
  return (
    was !== null &&
    now !== null &&
    was.kind === now.kind &&
    was.all === now.all &&
    was.step === now.step
  )
}

/** Longest wait for a frame that does not come (rAF stops in a background tab), as the book store's. */
const TICK_WATCHDOG_MS = 32

/**
 * A progress store as the tray watches it (tray-host-renders-per-batch): a read or a check counts each photo, and
 * every count used to draw the tray and its strip again, a thousand times for a thousand photos. A count that only
 * grows reaches the tray once a frame, with the book's publish of the photos it counts when one comes first (one
 * draw for both); a run that starts, ends or changes its kind or total reaches it at once.
 */
function perFrameTicks<T>(
  subscribe: (listener: () => void) => () => void,
  read: () => T,
  runOf: (value: T) => TrayRun | null,
): (listener: () => void) => () => void {
  return (listener) => {
    let told = runOf(read())
    let frame: number | null = null
    let watchdog: ReturnType<typeof setTimeout> | undefined
    const settle = () => {
      if (frame !== null) cancelAnimationFrame(frame)
      clearTimeout(watchdog)
      frame = null
      watchdog = undefined
    }
    const tell = () => {
      settle()
      told = runOf(read())
      listener()
    }
    const offStore = subscribe(() => {
      if (!onlyCounted(told, runOf(read()))) {
        tell()
        return
      }
      if (frame !== null) return
      frame = requestAnimationFrame(tell)
      watchdog = setTimeout(tell, TICK_WATCHDOG_MS)
    })
    const offBook = subscribeBookStore(() => {
      if (frame !== null) tell()
    })
    return () => {
      settle()
      offStore()
      offBook()
    }
  }
}

const subscribeReadTicks = perFrameTicks(
  subscribeImportProgress,
  getImportProgress,
  trayRunOf,
)
const subscribeCheckTicks = perFrameTicks(
  subscribeFolderRescanProgress,
  getFolderRescanProgress,
  trayCheckOf,
)

/** The tray's run and the files not added, from today's import stores. */
export function useTrayRun(): {
  run: TrayRun | null
  leftOut: readonly LeftOutFile[]
  onLeftOut: (files: readonly LeftOutFile[]) => void
} {
  const progress = useSyncExternalStore(
    subscribeReadTicks,
    getImportProgress,
    getImportProgress,
  )
  const errors = useSyncExternalStore(
    subscribeImportErrors,
    getImportErrors,
    getImportErrors,
  )
  const rescan = useSyncExternalStore(
    subscribeCheckTicks,
    getFolderRescanProgress,
    getFolderRescanProgress,
  )
  const leftOut = useMemo(() => leftOutOf(errors), [errors])
  // a folder's import counts its own reading; the sample's is the making's; the book's folder checked on opening
  const making = useMakingRun()
  return {
    run: trayRunOf(progress) ?? making ?? trayCheckOf(rescan),
    leftOut,
    // the kit's list after a file is taken off, or emptied by `Clear`
    onLeftOut: (files) => {
      for (const error of droppedErrors(getImportErrors(), files)) {
        dismissImportError(error.id)
      }
    },
  }
}
