import { createContext, useContext } from "react"
import type { Section } from "../settings/demo/words"
import type { Back } from "../settings/demo/state"
import type { SampleBook as StartBook } from "../start/demo/library"
import type { OpenBook } from "./book"
import type { SettingsPatch } from "./joinsSettings"
import type { SayKey } from "./say"
import type { BookAt, Session } from "./session"

/* The joins of the walk (Designer spec rd-demo 4.5): what a stage's demo calls when it stands in the demo instead
   of its stub (a hash link, `data-shown`, a local `back`). Outside the demo the context is `null` and a stage's
   demo does exactly what it does today. The shape only: items X5–X11 make the joins and wire the stages. */

export interface Walk {
  /** The session a stage's demo takes its starting values from. */
  session: Session
  /** `Choose the library folder…`: library `POLKA` with no books, note `library`. */
  libraryChosen: () => void
  /** `Change`: back to no library. */
  libraryForgotten: () => void
  /** A book made from a chosen folder (note `photos`), a dropped one (`drop`), the sample trip (none). */
  makeBook: (from: "folder" | "drop" | "sample") => void
  /** The making ends (by itself, `Skip`, Esc): the whole book in Arrange. */
  made: () => void
  /** A tile on Start: that book's whole book. */
  openBook: (slug: string) => void
  /** Start's rename, remove, duplicate. */
  keepBooks: (books: readonly StartBook[]) => void
  /** `‹ Books`: Start, the book's tile first. */
  toBooks: () => void
  /** Where in the book. */
  at: (next: BookAt) => void
  /** A change of the book: title, size, pages, spreads, cover, masters, shop. */
  keepBook: (patch: Partial<OpenBook>) => void
  toSettings: (section: Section, back: Back) => void
  /** Settings' back: the screen it was opened from, as it was. */
  backFromSettings: () => void
  /** What Settings keeps: its section, site values, hosting key, print shops, and the library folder. */
  keepSettings: (patch: SettingsPatch) => void
  /** The Finish sheet opens or closes. */
  finish: (open: boolean) => void
  keepFinish: (patch: Partial<Session["finish"]>) => void
  /** Finish's `Show`: `spread:<page>` (that spread in Arrange) or several places (the whole book). */
  show: (to: string) => void
  /** Finish's `Open site`. */
  toSite: () => void
  /** The site's `Make your own`, `Made with Polka`: Start as the session has it, note `make`. */
  toStartFromSite: () => void
  /** The strip's `Back to Polka`. */
  backToPolka: () => void
  /** The line says `key`; `leaves` names the host of the link. */
  say: (key: SayKey, opts?: { host?: string }) => void
}

export const WalkContext = createContext<Walk | null>(null)

/** The walk when the stage's demo stands in the demo, else `null`. */
export function useWalk(): Walk | null {
  return useContext(WalkContext)
}
