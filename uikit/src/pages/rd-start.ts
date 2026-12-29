import { BooksDemo } from "../start/demo/BooksDemo"
import { FirstRunDemo, LookingDemo } from "../start/demo/FirstRunDemo"
import { UnsupportedDemo } from "../start/demo/UnsupportedDemo"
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
        credit: "The loose prints: Thailand, summer 2026, by the author, not licensed for reuse.",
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
            "Changed: Published on a tile and the count beside the heading do not come over.",
          ],
        },
      },
      {
        slug: "unsupported-browser",
        name: "The browser cannot run Polka",
        kind: "interactive",
        milestone: null,
        scenarios: scenariosOf("unsupported-browser").map((s) => s.name),
        built: true,
        demo: UnsupportedDemo,
        credit: "The loose prints: Thailand, summer 2026, by the author, not licensed for reuse.",
        notes: {
          what: "The browser cannot run Polka. The first run's empty book with one message: the left page says what is in the way, the right page what to do, one line under the book. Three cases: another browser, folder access switched off, a phone or a tablet.",
          where: "Start, in place of everything else, when the browser has no folder dialog or the screen is a phone's or a tablet's.",
          why: "Polka saves into a folder on the computer and reads photos where they are: without a folder dialog it can do nothing, so the screen says why and the way out, in the browser's own words.",
          keys: [
            [["Tab"], "Down the right page: the links in the text, then the buttons; the bar has no “…”"],
            [["Enter"], "Follows the link or presses the button in focus"],
          ],
          edges: [
            "Another browser: its name is in the line (Firefox); when it is not known the line says This browser.",
            "The browsers' names and Get Chrome open their pages in a new tab; Get Chrome carries the arrow of a link that leaves the site.",
            "Copy link copies the address of Polka and reads Link copied with the tick for 1.8 s; the button keeps its width, so nothing beside it moves.",
            "Reload reloads the page in the product; in the kit it does nothing.",
            "An address is set in the code face and never breaks. Under 1000 wide the book stands on top and the lines run to 60ch; under 760 the buttons are 44 tall, as wide as the column, one under another.",
            "Changed: the words are rewritten for the new name; the facts, the actions and the yellow button of each case are today's.",
          ],
        },
      },
    ],
  },
  {
    // Start's states reachable by address only (spec 6.7, as `shelf-parts`): not on the index, not counted, not
    // in the pager, so the first run's page keeps its seven scenarios.
    id: "start-parts",
    title: "Start parts",
    stage: "rd-start",
    shot: "",
    built: true,
    hidden: true,
    lead: "Start's states that stand for a moment, reachable by address only.",
    features: [
      {
        slug: "start-looking",
        name: "Looking for photos",
        kind: "interactive",
        milestone: null,
        scenarios: scenariosOf("start-looking").map((s) => s.name),
        built: true,
        hidden: true,
        demo: LookingDemo,
        credit: "The loose prints: Thailand, summer 2026, by the author, not licensed for reuse.",
        notes: {
          what: "Start after Choose a photo folder…, while the chosen folder is looked through and no photo is found yet: the button off, one small line under it. The book opens at the folder's first photo; a folder with none ends in No photos.",
        },
      },
    ],
  },
]
