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

/** The library folder and what is read from it. */
export const LIB = {
  name: "Polka",
  place: "Pictures / Polka",
  change: "Change folder…",
  books: { label: "Books", value: "9" },
  access: { label: "Folder access", fine: "Fine:", value: "Allowed, to read and to write" },
  cache: { label: "Preview cache", value: "212 MB", hint: "Built again by itself if it is cleared." },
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
    empty: `Books by ${OWNER.name}.`,
    max: 160,
  },
}
