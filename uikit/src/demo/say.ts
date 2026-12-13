/* What the demo says, only in the strip's line (hand-off rd-demo 4.4; Studio `screens/_demo.js` `SAY`, copied
   letter for letter). A note stands where the demo stood in for something outside Polka; a standing line stays for
   as long as its place does. */

import type { Place } from "./places"

export const SAY = {
  library: "Chrome asks for a folder here. The demo took Pictures/Polka and writes nothing to it.",
  // `photos`, `drop` and `sample`: hand-off rd-demo-book 4.9, letter for letter (the sample book Thailand, summer 2026)
  photos: "Chrome asks for a folder here. The demo took Thailand 2026: 91 photographs, laid out by hand, not by Polka.",
  drop: "The demo does not read your folder. It opened its sample book, laid out by hand from 91 photographs.",
  sample: "The sample book was laid out by hand, not by Polka: 91 photographs of one summer.",
  allow: "Chrome asks for permission here. The demo answered Allow.",
  pdf: "The demo saves no file, so there is no PDF to open.",
  folder: "Chrome asks for a folder here. The demo took Sites and writes nothing to it.",
  hosting: "The demo does not call Cloudflare. The check answered as a good key would.",
  leaves: "This link leaves Polka for dash.cloudflare.com. The demo stays here.",
  make: "This link leads a visitor to Polka. The demo opened its own Start.",
  over: "Started over. The library is empty again.",
  site: "The published site, as a visitor gets it at photos.example.com.",
  unsupported: "Shown in place of Polka where it cannot run. Its three texts are on its page in the kit.",
  // the demo's own, after the Studio's twelve (Owner 2026-12-10): a run of the Finish sheet ends as if done
  saved: "The demo wrote no PDF. Polka saves it to the folder you choose.",
  published: "The demo uploaded nothing. Open site shows the site as a visitor gets it.",
  written: "The demo wrote no files. Polka writes the website to the folder you chose.",
} as const

/** The keys the Studio's `SAY` has not: the notes of a Finish run that ended (rd-demo addendum, Owner 2026-12-10). */
export const RUN_ENDS = ["saved", "published", "written"] as const satisfies readonly SayKey[]

export type SayKey = keyof typeof SAY

/** A note (`--ink` 500, 6 s) or a standing line (`--ink-2` 400, while its place stands). */
export type SayKind = "note" | "stand"

const STANDING: ReadonlySet<SayKey> = new Set<SayKey>(["site", "unsupported"])

export const kindOf = (key: SayKey): SayKind => (STANDING.has(key) ? "stand" : "note")

/** The standing line of a place, if it has one: the line once no note stands (spec 3). */
export function standingAt(place: Place): SayKey | null {
  return place === "Published site" ? "site" : place === "Unsupported browser" ? "unsupported" : null
}

/** A standing line's command, the kit's link 10 px after its words. */
export const COMMAND: Partial<Record<SayKey, string>> = { site: "Back to Polka" }

/** How long a note stands, and how long it takes to come in (spec 3). */
export const NOTE_MS = 6000
export const NOTE_IN_MS = 120

/** The host `SAY.leaves` names, as `_demo.js` writes it. */
const SAY_HOST = "dash.cloudflare.com"

/** The words of `key`; `leaves` names the host of the link it is said for. */
export function textOf(key: SayKey, { host }: { host?: string } = {}): string {
  return key === "leaves" && host !== undefined ? SAY.leaves.replace(SAY_HOST, host) : SAY[key]
}

/** The host of a link that leaves Polka (`https://dash.cloudflare.com/r2` → `dash.cloudflare.com`). */
export const hostOf = (href: string): string => new URL(href).host
