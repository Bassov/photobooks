import { BooksDemo } from "../start/demo/BooksDemo"
import { FirstRunDemo } from "../start/demo/FirstRunDemo"
import { scenariosOf } from "../start/scenarios"
import type { KitScreen } from "./types"

/* Stage rd-start (spec rd-start 5): screen `start` "Start", three features. A built feature's scenarios
   are its files in `start/scenarios/<slug>/` (ordered by number); the scenarios its later stage items
   bring are named in its notes. A feature not built yet lists the scenarios its stage item brings. The
   old kit's `spread-templates-ui` does not come over (the Create book dialog is X in the map). The
   screen's index shot is B01, Start with books (item S3), and so is its live demo. */
export const screens: readonly KitScreen[] = [
  {
    id: "start",
    title: "Start",
    stage: "rd-start",
    shot: "./shots/start.webp",
    built: true,
    demo: BooksDemo,
    credit: "The covers: the sample series' photographs, listed in Credits.",
    features: [
      {
        slug: "open-save-project",
        name: "First run and the library folder",
        kind: "interactive",
        milestone: "M2",
        scenarios: scenariosOf("open-save-project").map((s) => s.name),
        built: true,
        demo: FirstRunDemo,
        credit: "The loose prints: Oahu, February 2026, Jeremy Bishop, CC0 1.0.",
        notes: {
          what: "The first run. The empty book is the screen: what Polka does on its left page, the way in on its right page as two steps, choose the library folder, then the photos of the first book. The sample trip needs neither.",
          where: "Start, before a library is chosen, and again when its last book is removed.",
          why: "Two folders are needed and the screen says so at once. The library is asked for once; every book is saved into it as you work.",
          keys: [
            [["Tab"], "From the bar's “…” to the right page, top to bottom: the yellow button, the links"],
            [["Enter"], "Presses the button or the link in focus"],
          ],
          edges: [
            "Choose the library folder… opens Chrome's folder dialog in the product; in the kit it goes to Library chosen at once. A dialog closed without a choice leaves the screen as it was.",
            "Change, on a chosen library, opens the dialog with no question: here the line becomes Pictures / Albums.",
            "Choose a photo folder… and Try the sample trip make a book: in the kit they open the frame's page, Making the book.",
            "Changed: the old kit's imitation of the folder picker does not come over (it is Chrome's own dialog).",
          ],
        },
      },
      {
        slug: "recents-home",
        name: "Your books",
        kind: "interactive",
        milestone: "M2",
        scenarios: scenariosOf("recents-home").map((s) => s.name),
        built: true,
        demo: BooksDemo,
        credit: "The covers: the sample series' photographs, listed in Credits.",
        notes: {
          what: "Start with books: the books are the screen. The heading row says where they are kept and holds the search, the sort and New book…; each book is its cover, its title, a line with its pages and its last edit, and a “…” with Open, Rename, Duplicate and Remove….",
          where: "Start, once the library folder holds at least one book.",
          why: "A book is found by its cover and opened with one click. New books start from one button or from a folder dropped on the window; the big empty book is the first run only.",
          keys: [
            [["Tab"], "The folder's name, the search, the sort, New book…, then each book: its cover, then its “…”"],
            [["Enter"], "On a cover, opens the book; on the “…” or the sort, opens its list"],
            [["Esc"], "Closes a list; the focus goes back to its button"],
          ],
          edges: [
            "Under the pointer a cover lifts 3 px and takes the lifted shadow; pressed, it is back down. The ring of the focus shows only from the keyboard.",
            "A title longer than its column is one line with an ellipsis; the whole title comes in a tooltip, and only then.",
            "The sort: Last edited and Created newest first, Title A to Z with numbers by value. The choice holds while the screen lives.",
            "Opening a book (the cover, Enter, Open) leads in the kit to the frame's page, Whole book; New book… to Making the book.",
            "Still to come on this page: Rename, Remove, Duplicate, Search, Search: no match, Change folder, Folder changed, Drop a folder, Reading, One book, Many books, 1024 wide, 600 wide, The “…” menu.",
            "Changed: Published on a tile and the count beside the heading do not come over.",
          ],
        },
      },
      {
        slug: "unsupported-browser",
        name: "The browser cannot run Polka",
        kind: "interactive",
        milestone: null,
        scenarios: [
          "Another browser",
          "Folder access off",
          "Phone",
          "Browser not known",
          "Phone, 390 wide",
          "Another browser, 390 wide",
          "Folder access off, 880 wide",
        ],
        built: false,
      },
    ],
  },
]
