import { type AddedFont, LATO } from "../../demo/fonts"
import type { CoverScenario } from "../../scenarios"

/* C17 `rd-cover-font-adding` (Designer spec rd-cover-1 4.9.1–4.9.4, 5): a font file being read, the busy last row
   (CV22, Studio `11e`; CV23, a long file name, board `40` 1.2), and the list in a short window (CV26, `mockup.png`
   1). The reads of CV22 and CV23 do not end; a live read starts from `Title font list` (`&read=<ms>` slows it). */

/** A long file name, as such downloads really have it (hand-off 6). */
const LONG_FILE = "SourceSerif4-VariableFont_opsz,wght.ttf"

/* CV26's other added fonts: the kit's own faces stand in for files (Geist Mono; the long name drawn in Newsreader) */
const GEIST: AddedFont = { name: "Geist Mono", family: "Geist Mono", file: "GeistMono-Regular.otf" }
const LONG: AddedFont = { name: "Source Serif 4 Variable Semibold Italic", family: "Newsreader", file: LONG_FILE }

export const scenarios: readonly CoverScenario[] = [
  {
    nn: 22,
    name: "Font file being added",
    start: { view: "cover", fontList: true, fonts: { added: [], adding: LATO.file } },
  },
  {
    nn: 23,
    name: "Long file name being added",
    start: { view: "cover", fontList: true, fonts: { added: [], adding: LONG_FILE } },
  },
  {
    nn: 26,
    name: "Many fonts, short window",
    start: {
      view: "cover",
      fontList: true,
      window: { width: 1280, height: 720 },
      fonts: {
        added: [LATO, GEIST, LONG],
        title: LATO.name,
        foot: {
          lead: `${LATO.file} could not be read as a font.`,
          rest: "The file may be damaged. Add another copy of it.",
        },
      },
    },
  },
]
