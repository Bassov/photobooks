/** `#/credits`. Placeholder until the credits item (F11): the typefaces and their licences. */
const FACES = [
  { name: "Schibsted Grotesk", licence: "./fonts/OFL-SchibstedGrotesk.txt" },
  { name: "Newsreader", licence: "./fonts/OFL-Newsreader.txt" },
  { name: "Geist Mono", licence: "./fonts/OFL-GeistMono.txt" },
] as const

export function CreditsPage() {
  return (
    <div className="pk-col is-text">
      <h1 className="pk-h1">Credits</h1>
      <ul className="pk-lead">
        {FACES.map((f) => (
          <li key={f.name}>
            {f.name}, SIL Open Font License 1.1: <a href={f.licence}>licence</a>
          </li>
        ))}
      </ul>
    </div>
  )
}
