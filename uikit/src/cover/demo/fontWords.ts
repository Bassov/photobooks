import { type FontSaying, type FontWords, fontToast as toastOf, fontWords as wordsOf } from "../fontWords"

/* The kit's sample of the Title font list's words (`../fontWords.ts`): the fallback is the sample's first built-in
   face. */

export type { FontSaying, FontWords } from "../fontWords"
export { fontLostLine, refusedToast, toastFileName } from "../fontWords"

/** The face a title is set in while its own font cannot be loaded: the first built-in one. */
export const FALLBACK = "Schibsted Grotesk"

/** The words for a kind, with the file's name. */
export const fontWords = (kind: FontSaying, file: string): FontWords => wordsOf(kind, file, FALLBACK)

/** The toast as a book whose title font did not load opens. */
export const fontToast = (font: string, onShow: () => void) => toastOf(font, onShow, FALLBACK)
