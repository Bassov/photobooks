import { type DOMAttributes, type DragEvent, useEffect, useRef, useState } from "react"
import type { ToastQueue } from "../ui/ToastRegion/ToastRegion"

/** The refusal of anything that is not one folder (hand-off 4.4, the demo's sentence). */
export const NOT_A_FOLDER = "Drop a folder of photos. Single photos are not taken."
/** The refusal before a library is chosen (first run, "Chrome asks again", "Folder not found"). */
export const LIBRARY_FIRST = "Choose the library folder first: the book needs somewhere to be kept."

/** A drag that carries files (`dataTransfer.types` has `Files`): text or a link carried over is not ours. */
export function carriesFiles(dt: DataTransfer | null): boolean {
  return dt !== null && Array.from(dt.types).includes("Files")
}

/** The one folder a drop brings, by its name; `null` when it brings anything else (spec rd-start 4.2,
 *  Designer decision: `webkitGetAsEntry()?.isDirectory`, else a file with an empty `type`). */
export function droppedFolder(dt: DataTransfer): string | null {
  const items = Array.from(dt.items).filter((i) => i.kind === "file")
  if (items.length !== 1) return null
  const item = items[0]!
  const entry = item.webkitGetAsEntry()
  if (entry?.isDirectory) return entry.name
  const file = item.getAsFile()
  return file !== null && file.type === "" ? file.name : null
}

export interface FolderDropOptions {
  /** A library is open: a drop makes a book and the frame shows. `false` (before a library is chosen): no
   *  frame, and a drop is refused with `LIBRARY_FIRST`. */
  library: boolean
  /** An accepted drop: the folder's name and the drop's data (the product reads the folder from it; the kit's
   *  demo does not). */
  onMakeBook: (folder: string, data: DataTransfer) => void
  /** Where a refusal is said (a plain toast). */
  toasts: ToastQueue
  /** Shown from the start (a scenario's still frame: A05, B12). */
  shown?: boolean
}

export interface FolderDrop {
  /** A folder is carried over the window: `DropFrame` shows, the first run's book is lifted. */
  over: boolean
  /** Spread on Start's root: the whole window is the target. */
  handlers: Pick<DOMAttributes<HTMLElement>, "onDragEnter" | "onDragOver" | "onDragLeave" | "onDrop">
}

/** A folder carried over Start (spec rd-start 4.2 "A folder over the window", hand-off 4.4). Shown for a drag
 *  with files; it leaves on `dragleave` of the root (children's enter / leave pairs are counted), on drop and
 *  on Esc. */
export function useFolderDrop({ library, onMakeBook, toasts, shown = false }: FolderDropOptions): FolderDrop {
  const [over, setOver] = useState(shown && library)
  const depth = useRef(0)

  useEffect(() => {
    if (!over) return
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      depth.current = 0
      setOver(false)
    }
    window.addEventListener("keydown", esc)
    return () => window.removeEventListener("keydown", esc)
  }, [over])

  const handlers: FolderDrop["handlers"] = {
    onDragEnter: (e: DragEvent<HTMLElement>) => {
      if (!carriesFiles(e.dataTransfer)) return
      e.preventDefault()
      depth.current += 1
      if (library) setOver(true)
    },
    // a drop is only delivered where dragover was taken; refused drops are caught too, to say why
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!carriesFiles(e.dataTransfer)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = "copy"
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!carriesFiles(e.dataTransfer)) return
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setOver(false)
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      if (!carriesFiles(e.dataTransfer)) return
      e.preventDefault()
      depth.current = 0
      setOver(false)
      if (!library) {
        toasts.add({ text: LIBRARY_FIRST })
        return
      }
      const folder = droppedFolder(e.dataTransfer)
      if (folder === null) toasts.add({ text: NOT_A_FOLDER })
      else onMakeBook(folder, e.dataTransfer)
    },
  }
  return { over, handlers }
}
