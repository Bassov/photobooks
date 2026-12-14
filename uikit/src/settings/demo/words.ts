/* The Settings page's sample values (Studio editor/full/screens/_settings.js `LIB`, `SITE`): the words are
   `settings/words.ts`; this file adds the sample's cache size and the owner's three site values. */
import { LIB as LIB_WORDS, SITE as SITE_WORDS, type SiteValues } from "../words"

export { BAR, LEAD, PICK, SECTIONS, type Section, type SiteValues } from "../words"

/** The library's words with the sample's cache size (the folder's name, place and count are rd-start's sample
 *  folders, `start/demo/library.ts`: Polka at the start, Albums after `Change folder…`). */
export const LIB = { ...LIB_WORDS, cache: { ...LIB_WORDS.cache, value: "212 MB" } }

/** The shelf owner's sample (Studio core/books.js `OWNER`). */
const OWNER = { name: "Nora Vale", line: "Trips, a dog and the odd city, printed so they get looked at." }

/** The site's words with the owner's three values. */
export const SITE = {
  title: { ...SITE_WORDS.title, value: `Books by ${OWNER.name}` },
  author: { ...SITE_WORDS.author, value: OWNER.name },
  intro: { ...SITE_WORDS.intro, value: OWNER.line },
}

/** Site's values at a scenario's start (Studio `_settings.js` `SITE`, `52` figs 2, 3). */
export const SITE_VALUES: SiteValues = { title: SITE.title.value, author: SITE.author.value, intro: SITE.intro.value }
export const SITE_EMPTY: SiteValues = { title: "", author: "", intro: "" }
/** `52` fig 3: the Intro at 151 of 160. */
export const SITE_NEAR: SiteValues = {
  ...SITE_VALUES,
  intro:
    "Trips, a dog and the odd city, printed so they get looked at. Most are from the last three years; the oldest is the garden book, made the winter we mov",
}
