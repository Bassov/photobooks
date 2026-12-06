/* The kit's print shops for the cover (Designer spec rd-cover 4.7; numbers copied from the old kit's sample data,
   `uikit/src/demo-parts/printProfiles.tsx`, nothing imported from the old tree or another stage). Lulu's bleed, safe
   margin and ppi are the verified ones; the rest are sample numbers. Later items add here: the shop's line and its
   warnings (C14), Cover material and Lamination (C14). */

/** How a shop sets the spine's width: a rule in mm (`base` + `perPage` a printed page) or a table of page counts. */
export type SpineRule =
  | { kind: "rule"; base: number; perPage: number }
  | { kind: "table"; rows: readonly { upTo: number; mm: number }[] }

export interface Shop {
  id: string
  /** The shop's name as the list shows it (no middot: `Lulu Photo book`). */
  name: string
  /** Under `Your own` (made in Settings) rather than `Built in`. */
  own: boolean
  /** Bleed and safe margin in mm. */
  bleed: number
  safe: number
  /** The page counts the shop prints, in twos. */
  pages: { least: number; most: number }
  /** A page side the shop takes, in mm. */
  side: { least: number; most: number }
  spine: SpineRule
}

export const GENERIC: Shop = {
  id: "generic",
  name: "Generic",
  own: false,
  bleed: 3,
  safe: 5,
  pages: { least: 20, most: 120 },
  side: { least: 50, most: 500 },
  spine: { kind: "rule", base: 8, perPage: 0.2 },
}

export const LULU: Shop = {
  id: "lulu-photo-book",
  name: "Lulu Photo book",
  own: false,
  bleed: 3.175,
  safe: 12.7,
  pages: { least: 24, most: 240 },
  side: { least: 152, most: 305 },
  spine: { kind: "rule", base: 8, perPage: 0.2 },
}

export const SAAL: Shop = {
  id: "saal-photo-book",
  name: "Saal Digital Photo Book",
  own: false,
  bleed: 3,
  safe: 10,
  pages: { least: 26, most: 130 },
  side: { least: 100, most: 450 },
  spine: {
    kind: "table",
    rows: [
      { upTo: 50, mm: 7 },
      { upTo: 90, mm: 10 },
      { upTo: 130, mm: 13 },
    ],
  },
}

/** Made in Settings › Print shops: a copy of Generic. */
export const GENERIC_COPY: Shop = { ...GENERIC, id: "generic-copy", name: "Generic copy", own: true }

/** In the list's order: `Built in`, then `Your own`. */
export const SHOPS: readonly Shop[] = [GENERIC, LULU, SAAL, GENERIC_COPY]
