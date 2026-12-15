import type { PartValues } from "../typing"

/* Typing on the page: the pure rules moved to `design/typing.ts` (rd-prod-w3 §3 KD3); the demo keeps what the
   sample's parts say. Kit only: the product keeps its own editor. */

export * from "../typing"

/** The sample's facts (ordinary, Designer spec 4.6): the hero (05) says `Rain at night, Bangkok` (its spread's
 *  note, its place), taken `June 2026` (its month); the book's title; the spread's pages. */
const CAPTIONS: Readonly<Record<string, string>> = { hero: "Rain at night, Bangkok" }
const DATE = "June 2026"
const CAMERA = "Fujifilm X100V"

/** What the parts say for the photo frame `from` (its id; none: only the book's and the spread's parts speak). */
export function liveValues(from: string | undefined, title: string, pages: string): PartValues {
  return {
    Date: from ? DATE : "",
    Title: title,
    Caption: from ? (CAPTIONS[from] ?? "") : "",
    Camera: from ? CAMERA : "",
    Spread: `Pages ${pages}`,
  }
}
