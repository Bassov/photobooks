/* Every sentence and sample value of the Settings page (Studio editor/full/screens/_settings.js `SECTIONS`, `LIB`,
   `SITE`, `LEAD`; hand-off rd-settings 4.1, 4.2, 4.6). Items T2–T9 add the words of their own states here. */

/** The sections in 14's order. No `Interface`: the interface size is gone (D8). */
export const SECTIONS = ["Library", "Hosting", "Print shops", "Site"] as const
export type Section = (typeof SECTIONS)[number]

/** The sentence under a section's title (none on Print shops). */
export const LEAD: Partial<Record<Section, string>> = {
  Library: "Polka keeps every book in one folder on this computer.",
  Hosting: "Publishing puts your books on a site of your own, in your own Cloudflare account.",
  Site: "How your site introduces you. Changes reach the site the next time you publish.",
}

export const BAR = { title: "Settings" }

/** The narrow page's section select (spec 4.1, under 720). */
export const PICK = { label: "Section" }

/** What is read from the library folder (its name, place and count are rd-start's sample folders,
 *  `start/demo/library.ts`: Polka at the start, Albums after `Change folder…`). */
export const LIB = {
  change: "Change folder…",
  books: { label: "Books", none: "Not counted" },
  access: {
    label: "Folder access",
    fine: "Fine:",
    value: "Allowed, to read and to write",
    look: "To look at:",
    ask: "Chrome asks again after a restart",
    allow: "Allow access",
    lost: "The folder is not found",
    lostHint: "A drive may be disconnected. Connect it, or use another folder.",
  },
  cache: { label: "Preview cache", value: "212 MB", hint: "Built again by itself if it is cleared." },
  /** The hidden words of a value not yet known (its skeleton is hidden from assistive tech). */
  reading: "Being read",
}

/** The shelf owner's sample (Studio core/books.js `OWNER`). */
const OWNER = { name: "Nora Vale", line: "Trips, a dog and the odd city, printed so they get looked at." }

/** The site's three fields: label, the line under it, the value, and what the site says when it is empty. */
export const SITE = {
  title: {
    label: "Site title",
    hint: "In the browser’s tab and in link previews.",
    value: `Books by ${OWNER.name}`,
    empty: "Polka",
  },
  author: { label: "Author", hint: "Your name, at the top of every page.", value: OWNER.name, empty: "Your name" },
  intro: {
    label: "Intro",
    hint: "The first lines of your home page.",
    value: OWNER.line,
    /** The placeholder follows Author as it is kept (hand-off 4.6). */
    empty: (author: string) => (author ? `Books by ${author}.` : "A line or two about your books"),
    max: 160,
    /** From here the count is ink 600 and the status line speaks. */
    near: 150,
    count: (n: number) => `${String(n)} / 160`,
    left: (n: number) => `${String(n)} characters left`,
  },
}

/** Site's values at a scenario's start (Studio `_settings.js` `SITE`, `52` figs 2, 3). */
export interface SiteValues {
  title: string
  author: string
  intro: string
}

export const SITE_VALUES: SiteValues = { title: SITE.title.value, author: SITE.author.value, intro: SITE.intro.value }
export const SITE_EMPTY: SiteValues = { title: "", author: "", intro: "" }
/** `52` fig 3: the Intro at 151 of 160. */
export const SITE_NEAR: SiteValues = {
  ...SITE_VALUES,
  intro:
    "Trips, a dog and the odd city, printed so they get looked at. Most are from the last three years; the oldest is the garden book, made the winter we mov",
}
