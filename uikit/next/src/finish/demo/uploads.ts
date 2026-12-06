import { nextPct, type Run } from "./run"
import type { FinishStart, PublishWhy, RowCard } from "./state"

/* Publish online and Save website to a folder (Designer spec rd-finish 4.4; hand-off 4.4, 4.7): the two row cards'
   states and what moves them. Publishing and saving the website take turns; a result is shown once, then the card
   is at rest again: Publish says where the book is, the website card keeps its folder. Kit only: nothing is
   uploaded or written. */

/** The two row cards and what they keep between runs. */
export type Uploads = Pick<FinishStart, "publish" | "site" | "hosting" | "online" | "folder">

export const uploadsOf = ({ publish, site, hosting, online, folder }: FinishStart): Uploads => ({
  publish,
  site,
  hosting,
  online,
  folder,
})

const REST = { at: "rest" } as const
/** `Publish`, `Save website`, `Try again`: the run starts at 0. */
const RUN: Run = { at: "run", pct: 0 }

/** Reasons fixed in Settings › Hosting (`Open Hosting settings`), not by trying again (hand-off 4.6). */
export const FIXED_IN_SETTINGS: readonly PublishWhy[] = ["key", "denied", "bucket", "cors"]

function stepped<W>(card: RowCard<W>): RowCard<W> {
  if (card.at !== "run") return card
  const pct = nextPct(card.pct)
  return pct === null ? { at: "done" } : { at: "run", pct }
}

/** Publishing's run, one step on: the next percent, or done at 100. */
export const publishStepped = (u: Uploads): Uploads => ({ ...u, publish: stepped(u.publish) })
/** Saving the website's run, one step on. */
export const siteStepped = (u: Uploads): Uploads => ({ ...u, site: stepped(u.site) })

/** Publishing waits while the website is being saved. */
export const publishWaits = (u: Uploads): boolean => u.site.at === "run"
/** Saving the website (and choosing its folder) waits while the book is being published. */
export const siteWaits = (u: Uploads): boolean => u.publish.at === "run"

/** `Publish` or its `Try again`: the run starts, unless the website's run holds it or it already runs. */
export const publishStarted = (u: Uploads): Uploads =>
  publishWaits(u) || u.publish.at === "run" || !u.hosting ? u : { ...u, publish: RUN }

/** `Save website` or its `Try again`: the run starts in the chosen folder, unless publishing holds it. */
export const siteStarted = (u: Uploads): Uploads =>
  siteWaits(u) || u.site.at === "run" || !u.folder ? u : { ...u, site: RUN }

/** `Choose folder…` / `Change folder…`: the sample folder at once; choosing does not start the run. A failure in
 *  another folder gives way to the card at rest with the new one. */
export const folderChosen = (u: Uploads): Uploads => (u.site.at === "run" ? u : { ...u, folder: true, site: REST })

const shownEnd = <W>(card: RowCard<W>): boolean => card.at === "done" || card.at === "fail"

/** The sheet closed after showing a result: that card is at rest again. A publish shown makes the book online; the
 *  website keeps its folder, unless it was another program's folder. Runs go on. */
export function afterShown(u: Uploads): Uploads {
  if (!shownEnd(u.publish) && !shownEnd(u.site)) return u
  return {
    ...u,
    publish: shownEnd(u.publish) ? REST : u.publish,
    online: u.online || u.publish.at === "done",
    site: shownEnd(u.site) ? REST : u.site,
    folder: u.site.at === "fail" && u.site.why === "foreign" ? false : u.folder,
  }
}
