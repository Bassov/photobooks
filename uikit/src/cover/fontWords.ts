import type { Refusal } from "./fileKind"

/* What the Title font list says (Studio `screens/_font.js` `SAYS`; Designer spec rd-cover-1 4.9.3, 4.9.4): one
   sentence a kind, exactly the hand-off's five. The first sentence is the warning block's 600 part and the toast's
   first half. `zip`, `other`, `broken`: a chosen file that adds no font; `gone`, `unread`: a book's font that did
   not load. `fallback` is the name of the face a title is set in while its own font cannot be loaded (the caller's
   first built-in face). */

/** Why the list speaks: a refused file, or a book's font whose file was not found or cannot be read. */
export type FontSaying = Refusal | "gone" | "unread"

/** A warning's words: its first sentence (600) and the rest (400). */
export interface FontWords {
  lead: string
  rest: string
}

/** The words for a kind, with the file's name. */
export function fontWords(kind: FontSaying, file: string, fallback: string): FontWords {
  const until = `The title is set in ${fallback} until the file is added again.`
  switch (kind) {
    case "zip":
      return { lead: `${file} is a zip archive.`, rest: "Unzip it and add a .ttf or .otf file from inside." }
    case "other":
      return { lead: `${file} is not a font file.`, rest: "Add a .ttf or .otf file." }
    case "broken":
      return {
        lead: `${file} could not be read as a font.`,
        rest: "The file may be damaged. Add another copy of it.",
      }
    case "gone":
      return { lead: `${file} was not found.`, rest: until }
    case "unread":
      return { lead: `${file} could not be read.`, rest: until }
  }
}

/** A file's name in a toast: over 40 characters, its first 24, `…`, its last 15 (rd-cover-1 4.9.3). */
export function toastFileName(file: string): string {
  return file.length > 40 ? `${file.slice(0, 24)}…${file.slice(-15)}` : file
}

/** The sentence of a title font that did not load (rd-cover-3 3.2, 4.10.1): the opening toast's first line and the
 *  Cover cell's description (later its tooltip), one function so they cannot differ. A name over 40 characters is
 *  cut as a file's name in a toast. */
export function fontLostLine(font: string): string {
  return `The title font ${toastFileName(font)} did not load`
}

/** The toast as a book whose title font did not load opens (hand-off rd-cover-1 4.5): the triangle, two lines and
 *  `Show`, which opens the Cover with the Title font list open. A `ToastContent` (the e2e checks read this file,
 *  so it names no kit type the root build would check). */
export function fontToast(font: string, onShow: () => void, fallback: string) {
  return {
    text: fontLostLine(font),
    more: `The cover’s title is set in ${fallback} until the file is added again.`,
    mark: "triangle" as const,
    action: { label: "Show", onAction: onShow },
  }
}

/** The plain toast of a file refused after the list closed: the first sentence and `No font was added` (hand-off
 *  4.4: `Lato.zip is a zip archive. No font was added`). The refusals' words name no fallback. */
export function refusedToast(kind: Refusal, file: string): string {
  return `${fontWords(kind, toastFileName(file), "").lead} No font was added`
}
