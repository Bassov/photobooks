import type { CardMeta } from "../sections"
import "./140-typefaces.css"

export const card: CardMeta = {
  id: "typefaces",
  title: "Typefaces",
  group: "Foundations",
  row: "Typefaces",
  span: 12,
  note: "Served from the kit's own files, no outside request. All three: SIL Open Font License 1.1",
}

/** The Studio's facts (`18-kit-foundations.js`), as written there; the licence texts ship in public/fonts/. */
const FACES: readonly (readonly [name: string, use: string, files: string, who: string])[] = [
  [
    "Schibsted Grotesk",
    "Interface, labels, the letters of the logo",
    "Variable 400 to 900. Latin only, no Cyrillic. 2 files, 66 KB",
    "© 2023 The Schibsted Grotesk Project Authors",
  ],
  [
    "Newsreader",
    "Book covers and title pages",
    "Variable, roman and italic. Latin only. 4 files, 450 KB",
    "© 2020 The Newsreader Project Authors",
  ],
  [
    "Geist Mono",
    "File names, keys, ruler ticks",
    "Variable 100 to 900. Latin and Cyrillic. 3 files, 50 KB",
    "© 2024 The Geist Project Authors",
  ],
]

export default function Typefaces() {
  return (
    <div className="pk-faces">
      {FACES.map(([name, use, files, who]) => (
        <div key={name} className="pk-face" data-face={name}>
          <b>{name}</b>
          <span>{use}</span>
          <span>{files}</span>
          <span>{who}</span>
        </div>
      ))}
    </div>
  )
}
