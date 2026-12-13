import { type CSSProperties, useEffect, useState } from "react"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { isStill, makeBook } from "../../start/demo/state"
import { StartBar } from "../../start/StartBar/StartBar"
import { StartScreen } from "../../start/StartScreen/StartScreen"
import { useFolderDrop } from "../../start/useFolderDrop"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { type FolderFiles, NoPhotosScreen } from "../NoPhotosScreen/NoPhotosScreen"
import { BookDemo, type BookStart } from "./BookDemo"

/* rd-book B19: a folder with no photos (hand-off 4.2, Studio `01g`; program D10.7). */

/** The books (rd-start 4.1 "→ Books"): in the kit, the page of your books. */
const BOOKS = "#/feature/recents-home?scenario=Books"

/** The folder another book was given by `Change photo folder…` (sample copy, hand-off 6). */
export const EMPTY_FOLDER = "Scans"

/** The plain toast of a book that keeps its folder (hand-off 4.2). */
export const KEEPS_FOLDER = `No photos in ${EMPTY_FOLDER}. The book keeps ${SAMPLE_BOOK.folder}.`

/** The demo of a scenario that ends at the screen: no book is made, so Start's root and bar stand, no editor
 *  frame. In the kit `Choose a folder…` stands in for Chrome's dialog and goes to the making, as Start's does;
 *  a folder dropped on the window does the same. */
export function noPhotosDemo(files: FolderFiles | null) {
  // the scenario's start is not read: no book is open
  return function NoPhotosDemo() {
    const [toasts] = useState(() => new ToastQueue())
    const drop = useFolderDrop({ library: true, onMakeBook: makeBook, toasts })
    return (
      <StartScreen bar={<StartBar />} still={isStill()} drop={drop} toasts={toasts}>
        <NoPhotosScreen
          folder={SAMPLE_BOOK.folder}
          files={files}
          onChoose={makeBook}
          onBack={() => {
            location.hash = BOOKS
          }}
        />
      </StartScreen>
    )
  }
}

/** A book that already has photos is given an empty folder: it keeps its own, the whole book stands and a plain
 *  toast says so. BookDemo (open beside this item) takes no toast, so this region stands where BookDemo's does
 *  (above the tray); under `&still=1` the toast stays for the checks. */
export function KeepsFolderDemo({ start }: { start: BookStart }) {
  const [queue] = useState(() => new ToastQueue(isStill() ? { timeout: Infinity } : {}))
  const trayH = useTrayHeight(start.mode)
  useEffect(() => {
    const key = queue.add({ text: KEEPS_FOLDER })
    return () => queue.close(key)
  }, [queue])
  const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY[start.view])}px` } as CSSProperties
  return (
    <>
      <BookDemo start={start} />
      <ToastRegion queue={queue} style={region} />
    </>
  )
}
