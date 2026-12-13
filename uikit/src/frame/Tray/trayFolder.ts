import { FOLDER } from "../../sample/book"
import { runToast } from "./trayModel"

/** The demo's photo folders: `Choose a folder…` takes the other one (the product opens Chrome's folder dialog). */
export const TRAY_FOLDERS = [FOLDER, "Thailand 2026 (2)"] as const

/** The folder `Choose a folder…` picks in the kit: the first sample folder that is not the current one. */
export function nextTrayFolder(current: string): string {
  return TRAY_FOLDERS.find((f) => f !== current) ?? TRAY_FOLDERS[0]
}

/** The note `Check for new photos` ends with when no page handles it: the demo folder has nothing new. */
export function checkNote(folder: string): string {
  return runToast({ kind: "check", all: 0 }, folder, 0, 0).text
}

/** The words of `Change photo folder…`'s question. */
export function changeFolderWords(folder: string): string {
  return `The tray shows the photos of ${folder}. Photos already on the pages stay where they are; nothing is moved or deleted.`
}
