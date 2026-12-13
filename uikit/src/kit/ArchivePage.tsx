import { useLayoutEffect } from "react"
import { OutLink } from "../settings/OutLink/OutLink"
import "./ArchivePage.css"
import { href } from "./router"

/* `#/archive` (Designer spec switch-1 3; Studio `screens/_archive.js`): the page before the frozen old kit. It says
   what the frozen pages are and when they were frozen, and opens each in a new tab, because they have no link back. */

/** The day the copy was made: the day item SW1 (switch-archive-freeze, #1003) merged, Asia/Tbilisi. */
const FROZEN = "9 Dec 2026"

const LEAD = `The kit as it was before the redesign, when Polka was called Photobooks. A frozen copy made on ${FROZEN}; nothing in it changes. Its pages have no link back to this kit, so each one opens in a new tab.`

/** The doors, in order; `to` is the frozen page's own address under ./archive/index.html (Studio `DOORS`). */
const DOORS = [
  {
    id: "kit",
    name: "Old UI kit",
    fact: "12 screens, 22 features",
    to: "#/",
    shot: "old-kit.jpg",
    open: "Open the old kit",
    say: "Its index, with every screen and feature page of the old design and the components they were built from.",
  },
  {
    id: "demo",
    name: "Old demo",
    fact: null,
    to: "#/demo",
    shot: "old-demo.jpg",
    open: "Open the old demo",
    say: "The whole product in the old design, from the welcome screen to print. Everything in it can be clicked and nothing is saved.",
  },
  {
    id: "site",
    name: "Bookcase site",
    fact: null,
    to: "#/full/personal-site",
    shot: "bookcase.jpg",
    open: "Open the bookcase",
    say: "The personal site before the shelf, with the books standing in a bookcase.",
  },
  {
    id: "guide",
    name: "Walkthrough",
    fact: "21 chapters",
    to: "#/guide",
    shot: "walkthrough.jpg",
    open: "Open the walkthrough",
    say: "The guide to the old product, from the library folder to a published site. A new one is written once the product is rebuilt.",
  },
] as const

export function ArchivePage() {
  // the page opens at its top: the index's cell that leads here is at the index's end (spec 3.1)
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  return (
    <div className="pk-col pk-arch">
      <h1 className="pk-h1">Archive</h1>
      <p className="pk-lead">{LEAD}</p>
      <div className="pk-arch-doors">
        {DOORS.map((d) => (
          <section key={d.id} className="pk-arch-door" aria-label={d.name} data-door={d.id}>
            <a
              className="pk-arch-shot"
              href={href.frozen(d.to)}
              target="_blank"
              rel="noopener"
              aria-label={`${d.name}, opens in a new tab`}
            >
              <img src={`./shots/archive/${d.shot}`} alt="" width={840} height={525} />
            </a>
            <div className="pk-arch-b">
              <div className="pk-arch-h">
                <b className="pk-arch-name">{d.name}</b>
                {d.fact ? <span className="pk-arch-fact">{d.fact}</span> : null}
              </div>
              <p className="pk-arch-p">{d.say}</p>
              <OutLink href={href.frozen(d.to)} rel="noopener" className="pk-arch-open">
                {d.open}
              </OutLink>
            </div>
          </section>
        ))}
      </div>
      <p className="pk-arch-foot">
        The archive’s own address is <code>/uikit/archive/</code>. Its pages keep the addresses they had (
        <code>#/demo</code>, <code>#/feature/&lt;slug&gt;</code>, <code>#/screen/&lt;id&gt;</code>, <code>#/guide</code>
        ), and the product’s tests and <code>docs/design-old.md</code> cite them until the product is rebuilt.
      </p>
    </div>
  )
}
