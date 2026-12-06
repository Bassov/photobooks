import type { Section } from "./words"

/** Where Settings was opened from: the back button leads there (hand-off 4.1). */
export type Back = "book" | "books"

/** A scenario's start (spec 4.1). Items T2–T9 add the states of their sections here (the library's access,
 *  the site's values, the hosting key, the print shops). */
export interface SettingsStart {
  section: Section
  back: Back
}

export const LIBRARY: SettingsStart = { section: "Library", back: "book" }
export const SITE: SettingsStart = { section: "Site", back: "book" }
export const FROM_START: SettingsStart = { section: "Library", back: "books" }
