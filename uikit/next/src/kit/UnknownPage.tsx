import { href } from "./router"
import "./UnknownPage.css"

/** Unknown slug or id, also in full view (spec 6.8): the page's column with the empty state
 *  (hand-off 4.5 `.k-none`: a 16 / 600 line, a 13.5 ink-2 line, one link; no picture). */
export function UnknownPage({ name }: { name: string }) {
  return (
    <div className="pk-col is-wide">
      <section className="pk-unknown" aria-labelledby="pk-unknown-t">
        <h1 id="pk-unknown-t" className="pk-unknown-t">
          No page for {name}
        </h1>
        <p className="pk-unknown-p">The address names a page the kit does not have.</p>
        <a className="pk-unknown-link" href={href.index}>
          All screens
        </a>
      </section>
    </div>
  )
}
