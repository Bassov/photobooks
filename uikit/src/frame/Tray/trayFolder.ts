import { runToast } from "./trayModel"

/** The photo folders `Choose a folder…` toggles between in the kit, the book's `folder` first and a second copy of
 *  it (rd-demo-book: the sample's folder, a second copy); the product opens Chrome's folder dialog instead. */
export function trayFolders(folder: string): readonly [string, string] {
  return [folder, `${folder} (2)`]
}

/** The folder `Choose a folder…` picks in the kit: the first of `folders` that is not the current one. */
export function nextTrayFolder(current: string, folders: readonly [string, ...string[]]): string {
  return folders.find((f) => f !== current) ?? folders[0]
}

/** The note `Check for new photos` ends with when no page handles it: the demo folder has nothing new. */
export function checkNote(folder: string): string {
  return runToast({ kind: "check", all: 0 }, folder, 0, 0).text
}

/** The words of `Change photo folder…`'s question. */
export function changeFolderWords(folder: string): string {
  return `The tray shows the photos of ${folder}. Photos already on the pages stay where they are; nothing is moved or deleted.`
}
