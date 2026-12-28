import { FOCUS } from "../../demo/book"
import { folderAccessDemo } from "../../demo/FolderAccessDemo"
import type { BookScenario } from "../../scenarios"

const start = { mode: "arrange", view: "book", spread: FOCUS } as const

/** rd-book B16: the book's photo folder withheld (TP05–TP07; TP10 refused). */
export const scenarios: readonly BookScenario[] = [
  { nn: 5, name: "Chrome asks again", start, demo: folderAccessDemo({ why: "ask" }) },
  { nn: 6, name: "Folder not found", start, demo: folderAccessDemo({ why: "gone" }) },
  { nn: 7, name: "After Allow", start, demo: folderAccessDemo({ why: "ask", allowed: true }) },
  { nn: 10, name: "Access refused", start, demo: folderAccessDemo({ why: "refused" }) },
]
