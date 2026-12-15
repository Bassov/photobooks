import type { Run } from "./run"

/* The three Finish cards' states (Designer spec rd-finish 4.4): `rest → run → done | fail`, and from `done` /
   `fail` back to `rest` once the sheet has shown it. Whoever draws the sheet keeps them (the kit's demo, the
   product's runs). */

/** Why publishing did not finish (hand-off 4.6): the first four with `Try again`, the rest fixed in Settings. */
export type PublishWhy = "timeout" | "offline" | "other" | "build" | "key" | "denied" | "bucket" | "cors"
/** Why the website was not saved: `foreign` asks for another folder, the rest `Try again`. */
export type SiteWhy = "access" | "full" | "other" | "foreign"

/** A row card (Publish, the website): at rest, running, done, or failed. */
export type RowCard<Why> = { at: "rest" } | Run | { at: "done" } | { at: "fail"; why: Why }
export type PublishCard = RowCard<PublishWhy>
export type SiteCard = RowCard<SiteWhy>

/** Why the PDF was not saved: each reason says what to do, and `Try again` follows (hand-off 4.6). */
export type PdfWhy = "access" | "full" | "other"

/** The PDF card: at rest (the check list, Options, `Save PDF`), running, done (its files; `skipped` photos could
 *  not be read and print as empty frames), or failed. A booklet's result follows the Options' setting. */
export type PdfCard = { at: "rest" } | Run | { at: "done"; skipped: number } | { at: "fail"; why: PdfWhy }
