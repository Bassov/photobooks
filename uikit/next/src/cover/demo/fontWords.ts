import type { Refusal } from "./fileKind"

/* What the Title font list says (Studio `screens/_font.js` `SAYS`; Designer spec rd-cover-1 4.9.3, 4.9.4): one
   sentence a kind, exactly the hand-off's five. The first sentence is the warning block's 600 part and the toast's
   first half. `zip`, `other`, `broken`: a chosen file that adds no font (C18); `gone`, `unread`: a book's font that
   did not load (C19). */

/** The face a title is set in while its own font cannot be loaded: the first built-in one. */
export const FALLBACK = "Schibsted Grotesk"

/** Why the list speaks: a refused file, or a book's font whose file was not found or cannot be read. */
export type FontSaying = Refusal | "gone" | "unread"

/** A warning's words: its first sentence (600) and the rest (400). */
export interface FontWords {
  lead: string
  rest: string
}

const UNTIL = `The title is set in ${FALLBACK} until the file is added again.`

/** The words for a kind, with the file's name. */
export function fontWords(kind: FontSaying, file: string): FontWords {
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
      return { lead: `${file} was not found.`, rest: UNTIL }
    case "unread":
      return { lead: `${file} could not be read.`, rest: UNTIL }
  }
}

/** A file's name in a toast: over 40 characters, its first 24, `…`, its last 15 (rd-cover-1 4.9.3). */
export function toastFileName(file: string): string {
  return file.length > 40 ? `${file.slice(0, 24)}…${file.slice(-15)}` : file
}

/** The plain toast of a file refused after the list closed: the first sentence and `No font was added` (hand-off
 *  4.4: `Lato.zip is a zip archive. No font was added`). */
export function refusedToast(kind: Refusal, file: string): string {
  return `${fontWords(kind, toastFileName(file)).lead} No font was added`
}
