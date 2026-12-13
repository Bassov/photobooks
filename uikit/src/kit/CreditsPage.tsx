import { useEffect, useRef, type ReactNode } from "react"
import { Link } from "../ui/Link/Link"
import { NumRange } from "../ui/NumRange/NumRange"
import "../ui/List/List.css"
import "./CreditsPage.css"
import { Crumbs, Foot } from "./PageParts"
import { href } from "./router"

/* `#/credits` (Studio 23, spec 6.9, rd-foundation-1 1.3): what the kit shows that other people made,
   and the licence each came with. Typefaces and Code at the left, Photographs at the right; one column
   under 1100. Photographs: the series whose photographs the new tree ships (the index's shots, the
   photo tiles, the covers here, Start's sample covers and loose prints), as `23-kit-credits.js` lists them. */

const FACES = [
  { name: "Schibsted Grotesk", facts: "The Schibsted Grotesk Project Authors, 2023", licence: "./fonts/OFL-SchibstedGrotesk.txt" },
  { name: "Newsreader", facts: "The Newsreader Project Authors, 2020", licence: "./fonts/OFL-Newsreader.txt" },
  { name: "Geist Mono", facts: "The Geist Project Authors, 2024", licence: "./fonts/OFL-GeistMono.txt" },
  { name: "Lora", facts: "The Lora Project Authors, 2011; a face of the Title font list", licence: "./fonts/OFL-Lora.txt" },
  { name: "Fraunces", facts: "The Fraunces Project Authors, 2020; a face of the Title font list", licence: "./fonts/OFL-Fraunces.txt" },
  { name: "Inter", facts: "The Inter Project Authors, 2016; a face of the Title font list", licence: "./fonts/OFL-Inter.txt" },
  { name: "Lato", facts: "Łukasz Dziedzic, 2010–2015; the sample of an added font", licence: "./fonts/sample/OFL-Lato.txt" },
] as const

const CODE = [
  { name: "React", facts: "Meta Platforms, Inc. and affiliates", tail: "MIT", licence: "./licences/react-LICENSE.txt" },
  { name: "React Aria Components", facts: "Adobe", tail: "Apache 2.0", licence: "./licences/react-aria-components-LICENSE.txt" },
] as const

/* each row is named by the book whose cover it shows (shelf/demo/books.ts titles; Studio 23 names a row by its
   book and falls back to the series name only where there is none) */
const SERIES = [
  // the sample book (hand-off rd-demo-book 4.9), in place of the series it replaced
  { slug: "thailand-summer-2026", title: "Thailand, summer 2026", who: "the author", n: 91, licence: "Not licensed for reuse" },
  { slug: "tokyo-in-the-rain", title: "Japan, in the rain", who: "Redd Angelo", n: 16, licence: "CC0 1.0" },
  { slug: "ruby-the-spaniel", title: "Ruby", who: "Andrew Branch", n: 16, licence: "CC0 1.0" },
  { slug: "red-rock-road", title: "Utah, by Beetle", who: "Evan Kirby", n: 14, licence: "CC0 1.0" },
  { slug: "tyrol-in-march", title: "Tyrol, March", who: "Paul Gilmore", n: 16, licence: "CC0 1.0" },
  { slug: "iceland-by-defender", title: "Iceland, ring road", who: "Jon Flobrant", n: 16, licence: "CC0 1.0" },
  { slug: "the-garden-year", title: "The garden year", who: "Annie Spratt", n: 16, licence: "CC0 1.0" },
  { slug: "october-by-the-lake", title: "October", who: "Aaron Burden", n: 16, licence: "CC0 1.0" },
  { slug: "dublin-black-and-white", title: "Dublin, on foot", who: "Giuseppe Milo", n: 16, licence: "CC BY 2.0 and 3.0, resized" },
] as const

/** The series' book, its front cover 44 wide at the book's own shape (Studio `.ks-cover` with
 *  `coverEl(book, "front", 160)`; the kit's port is the shelf's `renderCover`). The sample books are planned
 *  on first use, so the cover comes in after the page: the shelf's modules load only here. */
function BookCover({ slug }: { slug: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let live = true
    void Promise.all([import("../shelf/demo/books"), import("../shelf/site/engine"), import("../shelf/site/engine.css")]).then(
      ([{ sets, photosById }, { renderCover }]) => {
        const book = [...sets.hero(), ...sets.eight()].find((b) => b.slug === slug)
        if (!live || !book || !ref.current) return
        ref.current.replaceChildren(renderCover(book, { photosById, face: "front", res: 160 }))
      },
    )
    return () => {
      live = false
    }
  }, [slug])
  return <span ref={ref} className="pk-cred-cover pk-site" data-book={slug} />
}

/** A row of the list (Studio `.k-li`): the name, a line of facts, the licence at the right. */
function Row({ name, facts, tail, lead }: { name: string; facts: string; tail: ReactNode; lead?: ReactNode }) {
  return (
    <div className="pk-li pk-cred-row" role="listitem">
      {lead}
      <div className="pk-li-words">
        <span className="pk-li-name">{name}</span>
        <span className="pk-li-facts">
          <NumRange>{facts}</NumRange>
        </span>
      </div>
      <div className="pk-li-end pk-cred-tail">{tail}</div>
    </div>
  )
}

export function CreditsPage() {
  return (
    <div className="pk-col is-text">
      <Crumbs items={[{ label: "Screens", to: href.index }, { label: "Credits" }]} />
      <h1 className="pk-h1">Credits</h1>
      <p className="pk-lead">
        What the kit shows that other people made, and the licence each thing came with. Photographs were resized;
        nothing else was changed.
      </p>
      <div className="pk-cred">
        <div className="pk-cred-col">
          <section aria-labelledby="pk-cred-faces">
            <h2 id="pk-cred-faces">Typefaces</h2>
            <div className="pk-cred-list" role="list">
              {FACES.map((f) => (
                <Row key={f.name} name={f.name} facts={f.facts} tail={<Link quiet href={f.licence}>SIL OFL 1.1</Link>} />
              ))}
            </div>
            <p className="pk-cred-note">The font files are served by the kit itself. The licence texts are kept beside them.</p>
          </section>
          <section aria-labelledby="pk-cred-code">
            <h2 id="pk-cred-code">Code</h2>
            <div className="pk-cred-list" role="list">
              {CODE.map((c) => (
                <Row key={c.name} name={c.name} facts={c.facts} tail={<Link quiet href={c.licence}>{c.tail}</Link>} />
              ))}
            </div>
            <p className="pk-cred-note">The kit is built with them. Their licence texts are kept in the kit's licences folder.</p>
          </section>
        </div>
        <section aria-labelledby="pk-cred-photos">
          <h2 id="pk-cred-photos">Photographs, from Wikimedia Commons</h2>
          <div className="pk-cred-list" role="list">
            {SERIES.map((s) => (
              <Row
                key={s.slug}
                name={s.title}
                facts={`${s.who}, ${s.n} photographs`}
                tail={s.licence}
                lead={<BookCover slug={s.slug} />}
              />
            ))}
          </div>
          <p className="pk-cred-note">
            On Start, each sample book's cover is its series' cover photograph with the book's title set on it; the three
            loose prints beside the empty book are from Thailand, summer 2026.
          </p>
          <p className="pk-cred-note">
            The photographs of Thailand, summer 2026 are loaded from polka-demo-photos…workers.dev and are not in the
            repository.
          </p>
          <p className="pk-cred-note">
            On the Archive page, the pictures of the old demo and of the walkthrough show Bäume im Nebel (Dülmen, 2020), a
            photograph by Dietmar Rabich from Wikimedia Commons, CC BY-SA 4.0, cropped and resized. The two pictures are
            under the same licence.
          </p>
        </section>
      </div>
      <Foot />
    </div>
  )
}
