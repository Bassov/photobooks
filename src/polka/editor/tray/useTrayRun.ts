import { useMemo, useSyncExternalStore } from 'react'
import type { ImportProgress } from '../../../editor/importPhotos'
import {
  clearImportErrors,
  dismissImportError,
  getImportErrors,
  subscribeImportErrors,
} from '../../../editor/importErrorsStore'
import {
  getImportProgress,
  subscribeImportProgress,
} from '../../../editor/importProgressStore'
import type { ImportFileError } from '../../../photo/assetPool'
import type { LeftOutFile, LeftOutReason, TrayRun } from '../../kitFrame'

/** Today's import error reasons in the kit's three (Spec rd-prod-w2 §8): a type Polka does not read, HEIC,
 *  everything else could not be read. */
const REASON: Readonly<Record<ImportFileError['reason'], LeftOutReason>> = {
  'unsupported-type': 'format',
  heic: 'heic',
  'decode-failed': 'unread',
}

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

/** The files an import left out, as the kit lists them. */
export function leftOutOf(
  errors: readonly ImportFileError[],
): readonly LeftOutFile[] {
  return errors.map((error) => ({
    file: error.name,
    reason: REASON[error.reason],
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

/** The tray's run and the files not added, from today's import stores. */
export function useTrayRun(): {
  run: TrayRun | null
  leftOut: readonly LeftOutFile[]
  onLeftOut: (files: readonly LeftOutFile[]) => void
} {
  const progress = useSyncExternalStore(
    subscribeImportProgress,
    getImportProgress,
    getImportProgress,
  )
  const errors = useSyncExternalStore(
    subscribeImportErrors,
    getImportErrors,
    getImportErrors,
  )
  const leftOut = useMemo(() => leftOutOf(errors), [errors])
  return {
    run: trayRunOf(progress),
    leftOut,
    onLeftOut: (files) => {
      if (files.length === 0) {
        clearImportErrors()
        return
      }
      for (const error of droppedErrors(getImportErrors(), files)) {
        dismissImportError(error.id)
      }
    },
  }
}
