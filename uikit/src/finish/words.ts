import type { Booklet } from "./options"

/* The Finish sheet's words (Studio `screens/_finish.js` WORDS, `13-finish.js`; hand-off rd-finish 4.6, 4.7): every
   sentence that names nothing of a book, and one function per sentence that does (a title, a folder, an address, a
   count). Whoever draws the sheet fills them with its book. */

/** A booklet setting: how to print and fold it. */
type Folded = Exclude<Booklet, "None">

/** A card's hidden status line: what it says once on each state. */
interface StatusWords {
  readonly run: string
  readonly done: string
}

/** What the PDF card says (N1, N5), the reason of a failure aside. */
export interface PdfCardWords {
  readonly title: string
  readonly go: string
  readonly busy: string
  readonly again: string
  readonly note: string
  readonly status: StatusWords
  readonly failed: string
  /** The result rows' list name. */
  readonly files: string
  /** Where the files are (`saved(library)`). */
  readonly saved: string
  /** How to print and fold a booklet, after `saved`. */
  readonly fold: Readonly<Record<Folded, string>>
  readonly open: { readonly pages: string; readonly cover: string; readonly pdf: string }
}

/** What Publish online says (N1, N6), the reason of a failure aside. */
export interface PublishCardWords {
  readonly title: string
  readonly go: string
  readonly busy: string
  readonly again: string
  /** At rest: where the book goes (`goesTo(title, host)`). */
  readonly line: string
  /** At rest after a publish has been shown: where the book already is (`online(title, host)`). */
  readonly online: string
  /** No hosting yet. */
  readonly none: string
  readonly connect: string
  readonly settings: string
  /** The button off while the website is being saved. */
  readonly waits: string
  readonly note: string
  readonly status: StatusWords
  readonly result: string
  readonly done: string
  /** The address to copy (`address(host, file)`). */
  readonly address: string
  readonly copy: string
  /** What went up (`counts(changed, size, same)`). */
  readonly counts: string
  readonly open: string
  readonly failed: string
}

/** What Save website to a folder says (N1, N6), the reason of a failure aside. */
export interface SiteCardWords {
  readonly title: string
  readonly pick: string
  readonly change: string
  readonly go: string
  readonly busy: string
  readonly again: string
  readonly line: string
  /** A folder chosen: where the website goes (`into(folder)`). */
  readonly into: string
  /** A folder chosen: which books it holds (`books(title, others)`). */
  readonly books: string
  /** The button off while the book is being published. */
  readonly waits: string
  readonly note: string
  readonly status: StatusWords
  readonly result: string
  /** What was written (`wrote(books, files, size, folder)`). */
  readonly done: string
  /** How to look at it (`serveFrom(parent)`). */
  readonly serve: string
  /** The command to copy (`serveCommand(folder)`). */
  readonly command: string
  readonly copy: string
  readonly failed: string
}

/** The sheet's own words. */
export const SHEET_WORDS = { title: "Finish", close: "Close" } as const

/** A line to copy, after its link is pressed (Designer spec rd-finish 4.4). */
export const COPIED = "Copied"

/** A folder Polka may not write to (the PDF's library, the website's folder). */
export const cannotWrite = (folder: string): string =>
  `Polka cannot write to “${folder}”. Allow access to the folder and try again.`

/** Where the PDF's files are: the library's exports. */
export const saved = (library: string): string => `Saved in ${library}/exports.`

/** The PDF card's words that name nothing of a book (`saved` and the reason `access` are the book's). */
export const PDF_WORDS = {
  title: "Print-ready PDF",
  go: "Save PDF",
  busy: "Saving PDF…",
  again: "Try again",
  note: "You can close this and keep editing. Changes from now on are not in this PDF.",
  status: { run: "Saving the PDF", done: "The PDF is ready" },
  failed: "The PDF was not saved",
  why: {
    full: "The disk is full.",
    other: "Something went wrong while the PDF was made.",
  },
  files: "Files",
  fold: {
    "2 pages a side":
      "Print on both sides and flip on the short edge. Stack the sheets in order, fold them in half and staple on the fold.",
    "4 pages a side":
      "Print on both sides and flip on the long edge. Cut each sheet across, put the top half on the bottom half, fold and staple.",
  },
  open: { pages: "Open pages", cover: "Open cover", pdf: "Open PDF" },
} as const

/** Publish at rest: where the book goes. */
export const goesTo = (title: string, host: string): string => `“${title}” goes to ${host}`
/** Publish at rest after a publish has been shown (hand-off 4.7): where the book already is. */
export const online = (title: string, host: string): string =>
  `“${title}” is at ${host}. Publishing again sends what changed.`
/** The book's address on its host. */
export const address = (host: string, file: string): string => `${host}/books/${file}/`
/** What a publish sent: the changed files and their size, and the files already up to date. */
export const counts = (changed: number, size: string, same: number): string =>
  `${String(changed)} changed files uploaded, ${size}. ${String(same)} were already up to date.`
/** The host did not answer: how many files went up before. */
export const wentUp = (sent: number, total: number): string =>
  `Cloudflare did not answer in 30 seconds. ${String(sent)} of ${String(total)} files went up; trying again sends the rest.`
/** The host's own answer. */
export const answered = (status: number, message: string): string => `Cloudflare answered ${String(status)} ${message}.`
/** The key cannot write to the bucket. */
export const denied = (bucket: string): string =>
  `The key cannot write to “${bucket}”. Give it Object Read and Write on this bucket.`
/** The bucket is not in the account. */
export const noBucket = (bucket: string): string => `There is no bucket “${bucket}” in this account.`

/** Publish's words that name nothing of a book (`line`, `online`, `address`, `counts` and four reasons are the
 *  book's). */
export const PUBLISH_WORDS = {
  title: "Publish online",
  go: "Publish",
  busy: "Publishing…",
  again: "Try again",
  none: "Publishing sends the book to your own hosting. Connect it once in Settings.",
  connect: "Connect hosting",
  settings: "Open Hosting settings",
  waits: "Publishing waits until the website is saved",
  note: "You can close this and keep editing. Changes from now on go into the next publish.",
  status: { run: "Publishing", done: "The book is online" },
  result: "Result",
  done: "Published. Anyone with the link can open the book.",
  copy: "Copy link",
  open: "Open site",
  failed: "Publishing did not finish",
  why: {
    offline: "This computer is offline. Connect to the internet and try again.",
    build: "Something went wrong while the site was prepared.",
    key: "Cloudflare does not recognise the key. It may have been deleted or replaced.",
    cors: "Cloudflare blocked the upload from this page. Check the CORS policy of the bucket.",
  },
} as const

/** A folder chosen: where the website goes. */
export const into = (folder: string): string => `Goes into ${folder} and replaces the website saved there.`
/** A folder chosen: the book, and the books saved there before. */
export const books = (title: string, others: readonly string[]): string =>
  others.length === 0
    ? `“${title}” as it is now.`
    : `“${title}” as it is now, with ${String(others.length)} ${others.length === 1 ? "book" : "books"} saved there before: ${others.join(", ")}.`
/** The website's status once saved: where it is. */
export const savedTo = (folder: string): string => `The website is in ${folder}`
/** What the website holds once saved. */
export const wrote = (bookCount: number, files: number, size: string, folder: string): string =>
  `${String(bookCount)} ${bookCount === 1 ? "book" : "books"}, ${String(files)} files, ${size} in ${folder}`
/** How to look at the website: from a web server, in the folder above it. */
export const serveFrom = (parent: string): string =>
  `A browser opens it from a web server. On this computer, in the folder ${parent}, for example:`
/** The command that serves the website's folder. */
export const serveCommand = (folder: string): string => `npx serve ${folder}`
/** The folder belongs to another program. */
export const foreign = (folder: string, place: string): string =>
  `The folder ${folder} in “${place}” is not a Polka website, so it was left as it is. Choose another folder.`

/** The website card's words that name nothing of a book (`into`, `books`, the status `done`, `done`, `serve`,
 *  `command` and two reasons are the book's). */
export const SITE_WORDS = {
  title: "Save website to a folder",
  pick: "Choose folder…",
  change: "Change folder…",
  go: "Save website",
  busy: "Saving website…",
  again: "Try again",
  line: "Nothing is uploaded.",
  waits: "Saving the website waits until the book is published",
  note: "You can close this and keep editing. Changes from now on go into the next save.",
  status: { run: "Saving the website" },
  result: "Result",
  copy: "Copy",
  failed: "The website was not saved",
  why: {
    full: "The disk is full.",
    other: "Something went wrong while the website was written.",
  },
} as const
