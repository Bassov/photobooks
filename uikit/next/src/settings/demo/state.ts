import type { LibraryFolder } from "../../start/demo/library"
import type { HostingStart } from "./hosting"
import { SITE_EMPTY, SITE_NEAR, SITE_VALUES, type Section, type SiteValues } from "./words"

/** Where Settings was opened from: the back button leads there (hand-off 4.1). */
export type Back = "book" | "books"

/** The library folder's access (spec 4.3): `ask` Chrome withholds it, `lost` it is not found, `reading` its
 *  values are not yet known. */
export type Access = "ok" | "ask" | "lost" | "reading"

/** A scenario's start (spec 4.1). Items T3–T9 add the states of their sections here (the hosting key, the print
 *  shops). */
export interface SettingsStart {
  section: Section
  back: Back
  /** Default `ok`. */
  access?: Access
  /** Default the owner's three values. */
  site?: SiteValues
  /** The field in hand when the scenario opens (`52` fig 3). */
  typing?: "intro"
  /** Change folder's question asked at the start (ST05). */
  changeFolder?: boolean
  /** The hosting key at the start (spec 4.4). Default: not connected, the keys way, empty. */
  hosting?: HostingStart
  /** The library folder (the demo's walk: the session's). Default `Pictures / Polka`. */
  folder?: LibraryFolder
}

export const LIBRARY: SettingsStart = { section: "Library", back: "book" }
export const LIBRARY_ASK: SettingsStart = { ...LIBRARY, access: "ask" }
export const LIBRARY_LOST: SettingsStart = { ...LIBRARY, access: "lost" }
export const LIBRARY_READING: SettingsStart = { ...LIBRARY, access: "reading" }
export const CHANGE_FOLDER: SettingsStart = { ...LIBRARY, changeFolder: true }
export const SITE: SettingsStart = { section: "Site", back: "book", site: SITE_VALUES }
export const SITE_NO_VALUES: SettingsStart = { ...SITE, site: SITE_EMPTY }
export const SITE_NEAR_END: SettingsStart = { ...SITE, site: SITE_NEAR, typing: "intro" }
export const FROM_START: SettingsStart = { section: "Library", back: "books" }

/** A value being read stands this long before it arrives (spec 4.4: a scenario named for a moment stands 3 s). */
export const READING_MS = 3000

/** `Books are now kept in …` with `Switch back` stands this long, as on Start (spec rd-start 4.2). */
export const CHANGED_MS = 10_000
