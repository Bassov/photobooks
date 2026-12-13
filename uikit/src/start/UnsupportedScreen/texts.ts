/* The browser cannot run Polka (spec rd-start 4.4; hand-off 4.5, its table; Studio `screens/26-unsupported.js`
   `CASES`): the three texts as one data file. The facts, the actions and which button is the main one are the
   product's today (`src/editor/unsupportedScreenModel.ts`); the links' addresses are `src/editor/browserSupport.ts`. */

/** Why Polka cannot run: another browser (Firefox, Safari), a Chromium browser with folder access switched
 *  off (a flag, a policy, http, a frame), a phone or a tablet. */
export type UnsupportedReason = "other" | "no-api" | "phone"

/** A piece of a sentence: words, a browser's name that opens its page in a new tab, an address in the code
 *  face that never breaks. */
export type Part = string | { link: string; href: string } | { address: string }

/** The buttons of a case, in order; the first is the yellow one. */
export type Act = "get-chrome" | "copy-link" | "reload"

export interface UnsupportedText {
  /** The left page's `h1`. */
  headline: string
  /** The line under it; `browser` is the browser's name when it is known. */
  line: (browser?: string) => string
  /** The right page's title. */
  title: string
  /** The right page's text (a sentence with links). */
  text?: readonly Part[]
  /** Several ways out: rows between hairlines. */
  ways?: readonly (readonly Part[])[]
  acts: readonly Act[]
  /** The small line under the buttons. */
  small?: readonly Part[]
  /** The line under the book. */
  facts: string
}

/** Where `Get Chrome` goes (a new tab). */
export const CHROME_URL = "https://www.google.com/chrome/"

/** The browsers built on Chromium named in a sentence. */
export const BROWSER_URLS = {
  Edge: "https://www.microsoft.com/edge",
  Brave: "https://brave.com/download/",
  Arc: "https://arc.net/",
  Opera: "https://www.opera.com/",
  Vivaldi: "https://vivaldi.com/",
} as const

/** The buttons' words. */
export const ACT_LABEL: Record<Act, string> = {
  "get-chrome": "Get Chrome",
  "copy-link": "Copy link",
  reload: "Reload",
}
/** `Copy link` once pressed, with the tick, for `COPIED_MS`. */
export const LINK_COPIED = "Link copied"
export const COPIED_MS = 1800

/** The browser's name when it is not known. */
export const UNKNOWN_BROWSER = "This browser"

const BRAVE_FLAG: Part = { address: "brave://flags/#file-system-access-api" }
const link = (name: keyof typeof BROWSER_URLS): Part => ({ link: name, href: BROWSER_URLS[name] })
const ANYWHERE =
  "Nothing is uploaded: Polka works in the browser, on your own folders. Sites published with Polka open in every browser."

export const TEXTS: Record<UnsupportedReason, UnsupportedText> = {
  other: {
    headline: "Polka works in Chrome and Edge.",
    line: (browser = UNKNOWN_BROWSER) =>
      `It saves your books into a folder on this computer and reads photos from the folders they are in. ${browser} does not let a website do that.`,
    title: "Open this page in Chrome or Edge",
    text: [
      "Any browser built on Chromium will do: ",
      link("Edge"),
      ", ",
      link("Brave"),
      ", ",
      link("Arc"),
      ", ",
      link("Opera"),
      ", ",
      link("Vivaldi"),
      ".",
    ],
    acts: ["get-chrome", "copy-link"],
    small: ["Brave needs one switch first: turn on ", BRAVE_FLAG, " and relaunch."],
    facts: ANYWHERE,
  },
  "no-api": {
    headline: "Folder access is switched off in this browser.",
    line: () => "Polka saves your books into a folder on this computer, and this browser will not open one for it.",
    title: "Switch it on, then reload",
    ways: [
      ["In Brave, set ", BRAVE_FLAG, " to Enabled and relaunch."],
      ["On a computer set up by your work or school, ask the administrator to allow file system access for this site."],
      ["If Polka is shown inside another page, or its address starts with http, open it in a tab of its own with https."],
    ],
    acts: ["reload", "get-chrome"],
    facts: ANYWHERE,
  },
  phone: {
    headline: "Polka needs a computer.",
    line: () =>
      "It makes books from folders of photos, and browsers on phones and tablets cannot open a folder for a website.",
    title: "Open it on a Mac, Windows or Linux computer",
    text: ["In Chrome, Edge or another browser built on Chromium."],
    acts: ["copy-link"],
    facts: "Sites published with Polka open on any phone. Only making a book needs a computer.",
  },
}

/** A sentence's words without its links and addresses' marks: what a reader sees. */
export function plain(parts: readonly Part[]): string {
  return parts.map((p) => (typeof p === "string" ? p : "link" in p ? p.link : p.address)).join("")
}
