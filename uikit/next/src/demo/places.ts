import { href } from "../kit/router"
import type { Session } from "./session"

/* The places of the demo (hand-off rd-demo 4.2; Studio `screens/_demo.js` `PLACES`): the strip's select names the
   one the session stands on and jumps to one picked. In the walk's order; a rule stands before the last, which no
   step of the walk leads to. */

export const PLACES = [
  "First run",
  "Books",
  "Whole book",
  "Spread",
  "Design",
  "Masters",
  "Cover",
  "Finish",
  "Settings",
  "Published site",
  "Unsupported browser",
] as const

export type Place = (typeof PLACES)[number]

/** The select's list as `_demo.js` draws it: `-` is the rule. */
export const MENU: readonly (Place | "-")[] = [...PLACES.slice(0, -1), "-", "Unsupported browser"]

export const isPlace = (name: string): name is Place => (PLACES as readonly string[]).includes(name)

/** `Its page in the kit` for each place. */
export const PAGE_OF: Readonly<Record<Place, string>> = {
  "First run": href.feature("open-save-project"),
  Books: href.feature("recents-home"),
  "Whole book": href.screen("book"),
  Spread: href.screen("book"),
  Design: href.screen("design"),
  Masters: href.screen("masters"),
  Cover: href.screen("cover"),
  Finish: href.screen("finish"),
  Settings: href.screen("settings"),
  "Published site": href.screen("shelf"),
  "Unsupported browser": href.feature("unsupported-browser"),
}

/** The place the session stands on (spec 4.1): the select follows the walk. Preview changes nothing; the making
 *  reads `First run` only while the session has no book yet. */
export function placeOf(s: Pick<Session, "screen" | "library" | "books" | "at" | "making" | "finish">): Place {
  switch (s.screen) {
    case "unsupported":
      return "Unsupported browser"
    case "site":
      return "Published site"
    case "settings":
      return "Settings"
    case "start":
      return s.library === null || s.books.length === 0 ? "First run" : "Books"
    case "book":
      return bookPlace(s)
  }
}

function bookPlace(s: Pick<Session, "books" | "at" | "making" | "finish">): Place {
  if (s.making !== null && s.books.length === 0) return "First run"
  if (s.finish.open) return "Finish"
  switch (s.at.view) {
    case "cover":
    case "endpaper":
      return "Cover"
    case "masters":
    case "master":
      return "Masters"
    case "spread":
      return s.at.mode === "design" ? "Design" : "Spread"
    case "book":
      return "Whole book"
  }
}
