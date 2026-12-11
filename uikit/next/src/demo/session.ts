import { useSyncExternalStore } from "react"
import type { BookSettingsValue } from "../cover/demo/settings"
import { OPTIONS_AT_REST, type PdfOptionsValue } from "../finish/demo/options"
import { PDF_AT_REST, type PdfCard } from "../finish/demo/state"
import type { Uploads } from "../finish/demo/uploads"
import type { HostingStart } from "../settings/demo/hosting"
import { SHOPS_AT_REST, type ShopsStart } from "../settings/demo/shops"
import type { Back } from "../settings/demo/state"
import { SITE_VALUES, type Section, type SiteValues } from "../settings/demo/words"
import { BOOKS, POLKA, type LibraryFolder, type SampleBook as StartBook } from "../start/demo/library"
import { sampleOpen, type OpenBook } from "./book"
import type { Place } from "./places"
import { kindOf, NOTE_MS, type SayKey } from "./say"

/* The demo's one session (Designer spec rd-demo 4.1): the library, its books, the open book and where in it, the
   Finish sheet, Settings and the site. Module state read through `useSyncExternalStore`; nothing is written to
   storage, so loading the page again starts it over. Kit only. */

/** The whole screen the product's window shows. */
export type Screen = "start" | "book" | "settings" | "site" | "unsupported"

/** Where in the open book. */
export type BookAt =
  | { view: "book" }
  | { view: "spread"; mode: "arrange" | "design"; spread: number }
  | { view: "masters" }
  | { view: "master"; letter: string }
  | { view: "cover" }
  | { view: "endpaper"; side: "front" | "back" }

/** What the strip's line says: `n` grows with every saying, so the same note said again comes in again. */
export interface Said {
  key: SayKey
  /** The host a `leaves` note names. */
  host?: string
  n: number
  /** When a note ends (`Date.now()` time); a standing line has none. */
  ends?: number
}

export interface Session {
  screen: Screen
  library: LibraryFolder | null
  /** Start's tiles. */
  books: readonly StartBook[]
  open: OpenBook | null
  at: BookAt
  /** A book being made: from a chosen folder, a dropped one, or the sample trip. */
  making: null | "folder" | "drop" | "sample"
  preview: boolean
  finish: { open: boolean; options: PdfOptionsValue; pdf: PdfCard; uploads: Uploads }
  settings: { section: Section; back: Back; site: SiteValues; hosting: HostingStart; shops: ShopsStart }
  /** The published site, and what opened it (its `Back to Polka` goes there). */
  site: { from: "finish" | "select" } | null
  line: Said | null
  /** How many jumps (and starts over) were taken: the product's window mounts the place's screen afresh on each. */
  jumps: number
  /** Book settings as the size button's popover left them (its size is the open book's `size`); none at rest. */
  bookSettings: KeptSettings | null
}

/** Book settings kept for the book `slug`. */
export interface KeptSettings {
  slug: string
  value: BookSettingsValue
}

const HOSTING_NONE: HostingStart = { phase: "none", way: "keys" }
const HOSTING_CONNECTED: HostingStart = { phase: "connected", way: "keys", kept: true }

/** The first run: no library, no books, nothing open, hosting not connected, nothing published, every card at rest. */
export function firstRun(): Session {
  return {
    screen: "start",
    library: null,
    books: [],
    open: null,
    at: { view: "book" },
    making: null,
    preview: false,
    finish: {
      open: false,
      options: OPTIONS_AT_REST,
      pdf: PDF_AT_REST,
      uploads: { publish: { at: "rest" }, site: { at: "rest" }, hosting: false, online: false, folder: false },
    },
    settings: { section: "Library", back: "books", site: SITE_VALUES, hosting: HOSTING_NONE, shops: SHOPS_AT_REST },
    site: null,
    line: null,
    jumps: 0,
    bookSettings: null,
  }
}

/** What a jump starts from (hand-off 4.2): the library `Pictures / Polka` with its nine books, all published,
 *  hosting connected, no website folder, the sample book `Thailand, summer 2026` open on the whole book, as it is at
 *  rest (no empty frame, no missing file: never a state the scenarios make, hand-off rd-demo-book 3). */
export function sample(): Session {
  const s = firstRun()
  return {
    ...s,
    screen: "book",
    library: POLKA,
    books: BOOKS,
    open: sampleOpen(),
    finish: { ...s.finish, uploads: { ...s.finish.uploads, hosting: true, online: true } },
    settings: { ...s.settings, hosting: HOSTING_CONNECTED },
  }
}

/** The session after a jump to `place` (spec 4.1's table), before the line is said. */
function placed(place: Exclude<Place, "First run">): Session {
  const s = sample()
  switch (place) {
    case "Books":
      return { ...s, screen: "start" }
    case "Whole book":
      return s
    case "Spread":
      return { ...s, at: { view: "spread", mode: "arrange", spread: 3 } }
    case "Design":
      return { ...s, at: { view: "spread", mode: "design", spread: 3 } }
    case "Masters":
      return { ...s, at: { view: "masters" } }
    case "Cover":
      return { ...s, at: { view: "cover" } }
    case "Finish":
      return { ...s, finish: { ...s.finish, open: true } }
    case "Settings":
      return { ...s, screen: "settings", settings: { ...s.settings, section: "Library", back: "books" } }
    case "Published site":
      return { ...s, screen: "site", site: { from: "select" } }
    case "Unsupported browser":
      return { ...s, screen: "unsupported" }
  }
}

let session: Session = firstRun()
let said = 0
const listeners = new Set<() => void>()

export const getSession = (): Session => session

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Every change of the session goes through here (the walk's joins, X5 on). */
export function update(next: (s: Session) => Session): void {
  session = next(session)
  for (const listener of listeners) listener()
}

/** The line says `key` (a note, or the place's standing line). A note keeps its end time here, not in the strip, and
 *  leaves the session when it ends: it stands 6 s once, so a strip mounted again (a kit page or `Full view`, then
 *  Back) finds it gone, or standing only for what is left of its 6 s (hand-off 4.4, M227). */
export function say(key: SayKey, host?: string): void {
  said += 1
  const n = said
  const ends = kindOf(key) === "note" ? Date.now() + NOTE_MS : undefined
  const line: Said = { key, n, ...(host === undefined ? {} : { host }), ...(ends === undefined ? {} : { ends }) }
  update((s) => ({ ...s, line }))
  if (ends === undefined) return
  setTimeout(() => {
    if (session.line?.n === n) update((s) => ({ ...s, line: null }))
  }, NOTE_MS)
}

/** `Start over` (asks nothing): the library is empty again and the first run opens, with the note `over`. */
export function startOver(): void {
  update((s) => ({ ...firstRun(), jumps: s.jumps + 1 }))
  say("over")
}

/** The select's jump: the sample state, then the place. `First run` is `Start over`. */
export function jump(place: Place): void {
  if (place === "First run") {
    startOver()
    return
  }
  update((s) => ({ ...placed(place), jumps: s.jumps + 1 }))
}

/** The site's `Back to Polka` (the strip's command, spec 4.5): opened from Finish, the book with the sheet open;
 *  from the select, Books. */
export function backToPolka(): void {
  if (session.site?.from === "finish") {
    update((s) => ({ ...s, screen: "book", site: null, finish: { ...s.finish, open: true } }))
    return
  }
  jump("Books")
}

/** The session, for a component. */
export function useSession(): Session {
  return useSyncExternalStore(subscribe, getSession, getSession)
}
