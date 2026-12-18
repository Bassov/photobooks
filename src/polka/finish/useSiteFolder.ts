import { useEffect, useState } from 'react'
import {
  loadExportFolder,
  pickExportFolder,
  saveExportFolder,
  SESSION_FOLDER_KEY,
} from '../../editor/export/exportSiteFolder'
import { otherPublishedTitles } from '../../editor/export/exportSiteRun'
import { startExportSite } from '../../editor/export/startExportSite'
import { finishRuns } from '../../editor/finish/finishRuns'
import {
  getOpenLibrary,
  getProjectSessionSnapshot,
} from '../../editor/projectSession'
import type { SiteRun } from './siteModel'

/* The website's folder for the Finish sheet (Spec rd-prod-w6 §7 P41, SE01–SE02): remembered by library as today
   (`exportSiteFolder.ts`), picked again on `Choose folder…` / `Change folder…`, written on `Save website`. */

export interface SiteFolder {
  /** The folder chosen for this library, `null` until one is. */
  folder: FileSystemDirectoryHandle | null
  /** The library's other published books, newest first: the website holds them too. */
  others: readonly string[]
  /** The run's end that stood when a folder was last chosen (`null` before any): the card shows that end no more
   *  (M293, the kit's "Failed, another folder" pressed), a later run's end it shows again. */
  answered: SiteRun | null
  /** The picker: a folder chosen is remembered (the run does not start); a picker closed changes nothing. */
  choose: () => void
  /** `Save website` (call inside the press): the run asks for write access first, then writes `dist/`. */
  save: () => void
}

/** The key the folder is remembered under: the library's id, or the session's without a library. */
function folderKey(): string {
  return getProjectSessionSnapshot().libraryId ?? SESSION_FOLDER_KEY
}

/** The folder last read or picked, by key: a sheet opened again starts with it, not with none. */
let kept: { key: string; folder: FileSystemDirectoryHandle } | null = null

function keptFor(key: string): FileSystemDirectoryHandle | null {
  return kept?.key === key ? kept.folder : null
}

/** The remembered folder and the other published books of the book `bookId`. */
export function useSiteFolder(bookId: string): SiteFolder {
  // the session's library is read where it is used, not in render: it is no React state (a new book brings a
  // new library, and with it these reads again)
  const [folder, setFolder] = useState(() => keptFor(folderKey()))
  const [others, setOthers] = useState<readonly string[]>([])
  useEffect(() => {
    const key = folderKey()
    // a read that ends after the card closed is set on nothing (React drops it)
    void loadExportFolder(key).then((loaded) => {
      if (loaded === null) return
      if (keptFor(key) === null) kept = { key, folder: loaded }
      setFolder((now) => now ?? loaded)
    })
    void otherPublishedTitles(getOpenLibrary()?.storage ?? null, bookId).then(
      setOthers,
      () => undefined,
    )
  }, [bookId])
  const [answered, setAnswered] = useState<SiteRun | null>(null)
  // every path that sets the folder comes here: `Choose folder…` at rest, `Change folder…`, `Choose folder…` after
  // a failure, `Save website` with none chosen
  const choose = () => {
    const key = folderKey()
    void pickExportFolder().then((picked) => {
      if (picked === null) return
      kept = { key, folder: picked }
      setFolder(picked)
      // the end on the card was about the folder before; the card now says where the website goes
      setAnswered(finishRuns.getSnapshot().site)
      void saveExportFolder(key, picked)
    })
  }
  const save = () => {
    if (folder === null) choose()
    else startExportSite(folder)
  }
  return { folder, others, answered, choose, save }
}

/** Test seam: the tab's first state (no folder kept). */
export function forgetSiteFolderForTests(): void {
  kept = null
}
