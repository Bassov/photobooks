import {
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import { directoryHandleFromFiles } from '../photo/directoryHandleFromFiles'
import {
  canUseDirectoryPicker,
  pickFolderWithDirectoryPicker,
} from '../photo/pickPhotos'
import { isImportDisabled } from './editorChromeDisabled'
import { setEditorStatus } from './editorStatus'
import { filesFromInputChange } from './filesFromInputChange'
import type { ImportProgress } from './importPhotos'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from './projectSession'
import {
  getPhotoRootSessionSnapshot,
  photoFolderActionLabel,
  subscribePhotoRootSession,
} from './photoRootSession'
import { importFolderIntoBook } from './session/bookFromFolder'
import { TEST_FIXTURES_FLAG } from '../lib/testFixturesBuild'

export interface ChromeImportApi {
  onChoosePhotoFolder: () => Promise<void>
  /** Desktop folder dropped on the filmstrip; same path as Choose folder. */
  onDropPhotoFolder: (directory: FileSystemDirectoryHandle) => Promise<void>
  photoFolderLabel: string
  importDisabled: boolean
  pickerBusy: boolean
  inputs: ReactNode
}

export function useChromeImport(options: {
  onImportProgress: (progress: ImportProgress | null) => void
}): ChromeImportApi {
  const project = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  const photoRoot = useSyncExternalStore(
    subscribePhotoRootSession,
    getPhotoRootSessionSnapshot,
    getPhotoRootSessionSnapshot,
  )
  const [pickerBusy, setPickerBusy] = useState(false)
  const e2eFolderInputId = useId()
  const e2eFolderInputRef = useRef<HTMLInputElement>(null)

  const writeBlocked = project.accessPhase === 'locked-elsewhere'
  const importDisabled = isImportDisabled(pickerBusy, writeBlocked)
  const photoFolderLabel = photoFolderActionLabel(photoRoot.hasPhotoFolder)

  const importPickedFolder = (
    directory: FileSystemDirectoryHandle,
    knownFiles: readonly File[] | null,
    replace: boolean,
  ): Promise<void> =>
    importFolderIntoBook(directory, knownFiles, replace, {
      onImportProgress: options.onImportProgress,
      setBusy: setPickerBusy,
      flush: flushSync,
    })

  const onChoosePhotoFolder = async (): Promise<void> => {
    if (!canUseDirectoryPicker()) {
      setEditorStatus('Photo folders require Chromium with File System Access')
      return
    }
    if (photoRoot.hasPhotoFolder) {
      const ok = window.confirm(
        'Change photo folder? This replaces the current folder and removes photos imported from it.',
      )
      if (!ok) {
        return
      }
    }
    setPickerBusy(true)
    let picked: Awaited<ReturnType<typeof pickFolderWithDirectoryPicker>>
    try {
      picked = await pickFolderWithDirectoryPicker()
    } finally {
      setPickerBusy(false)
    }
    if (picked === null) {
      return
    }
    await importPickedFolder(picked.directory, null, photoRoot.hasPhotoFolder)
  }

  const onDropPhotoFolder = async (
    directory: FileSystemDirectoryHandle,
  ): Promise<void> => {
    if (importDisabled) {
      return
    }
    if (photoRoot.hasPhotoFolder) {
      const ok = window.confirm(
        'Change photo folder? This replaces the current folder and removes photos imported from it.',
      )
      if (!ok) {
        return
      }
    }
    await importPickedFolder(directory, null, photoRoot.hasPhotoFolder)
  }

  const onE2eFolderInputChange = async (
    input: HTMLInputElement,
  ): Promise<void> => {
    const files = filesFromInputChange(input)
    if (files === null) {
      return
    }
    if (photoRoot.hasPhotoFolder) {
      const ok = window.confirm(
        'Change photo folder? This replaces the current folder and removes photos imported from it.',
      )
      if (!ok) {
        return
      }
    }
    const directory = directoryHandleFromFiles(files)
    await importPickedFolder(directory, files, photoRoot.hasPhotoFolder)
  }

  // E2E-only: plain multi-file input (not webkitdirectory) so Playwright can
  // setInputFiles(paths). Still runs the same bind+import folder path.
  const e2eInputs = TEST_FIXTURES_FLAG ? (
    <input
      id={e2eFolderInputId}
      ref={e2eFolderInputRef}
      data-testid="e2e-photo-folder-input"
      type="file"
      accept="image/*"
      multiple
      className="photo-file-input"
      style={{ display: 'none' }}
      disabled={importDisabled}
      onChange={(event) => {
        void onE2eFolderInputChange(event.currentTarget)
      }}
    />
  ) : null

  return {
    onChoosePhotoFolder,
    onDropPhotoFolder,
    photoFolderLabel,
    importDisabled,
    pickerBusy,
    inputs: e2eInputs,
  }
}
