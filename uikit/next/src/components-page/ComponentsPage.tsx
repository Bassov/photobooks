import { useEffect } from "react"
import { CARDS } from "./sections"

/** `#/components[/<section>]`. Placeholder frame until the components-page item (F2): the cards of
 *  `sections/` in order; `<section>` scrolls to its card. */
export function ComponentsPage({ section }: { section?: string }) {
  useEffect(() => {
    if (section) document.getElementById(`card-${section}`)?.scrollIntoView({ block: "start" })
  }, [section])
  return (
    <div className="pk-col is-wide">
      <h1 className="pk-h1">Components</h1>
      {CARDS.length === 0 ? <p className="pk-lead">No component is on the page yet.</p> : null}
      {CARDS.map(({ id, title, Body }) => (
        <section key={id} id={`card-${id}`} aria-label={title}>
          <h2>{title}</h2>
          <Body />
        </section>
      ))}
    </div>
  )
}
