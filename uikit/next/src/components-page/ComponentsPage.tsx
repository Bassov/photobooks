import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { Link } from "react-aria-components"
import { href } from "../kit/router"
import { CARDS, rowOf, sideList } from "./sections"
import "./ComponentsPage.css"

/** The side row that is current: the row of the first card whose bottom edge lies below the
 *  bar's bottom edge (the top of what the reader sees). A row asked for by the address stays
 *  current until the reader scrolls by hand (wheel, touch, keys). */
function useCurrentRow(
  cards: HTMLElement[],
  asked: string | undefined,
): readonly [string | undefined, (id: string | undefined) => void] {
  const [current, setCurrent] = useState<string | undefined>(() => (CARDS.length ? rowOf(CARDS, 0) : undefined))
  const [pinned, setPinned] = useState(asked)
  useEffect(() => setPinned(asked), [asked])
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const top = document.querySelector(".pk-kitbar")?.getBoundingClientRect().bottom ?? 0
      const i = cards.findIndex((el) => el.getBoundingClientRect().bottom > top)
      if (i >= 0) setCurrent(rowOf(CARDS, i))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const byHand = () => setPinned(undefined)
    measure()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll, { passive: true })
    for (const t of ["wheel", "touchmove", "keydown"] as const) window.addEventListener(t, byHand, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      for (const t of ["wheel", "touchmove", "keydown"] as const) window.removeEventListener(t, byHand)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [cards])
  const known = pinned !== undefined && CARDS.some((c) => c.id === pinned)
  return [known ? rowOf(CARDS, CARDS.findIndex((c) => c.id === pinned)) : current, setPinned] as const
}

/** Brings a card's top under the bar (its `scroll-margin-top`). */
const scrollToCard = (id: string) => document.getElementById(`card-${id}`)?.scrollIntoView({ block: "start" })

/** `#/components[/<section>]`: the side list at the left (hidden under 1100), the cards of
 *  `sections/` on a 12-column grid (one column under 1100). `<section>` scrolls to its card. */
export function ComponentsPage({ section }: { section?: string }) {
  const side = useMemo(() => sideList(CARDS), [])
  const grid = useRef<HTMLDivElement>(null)
  const [cards, setCards] = useState<HTMLElement[]>([])
  useEffect(() => {
    setCards(Array.from(grid.current?.querySelectorAll<HTMLElement>(":scope > .pk-card") ?? []))
  }, [])
  useEffect(() => {
    if (section) scrollToCard(section)
  }, [section])
  const [current, pin] = useCurrentRow(cards, section)
  return (
    <div className="pk-cmp">
      <h1 className="pk-sr">Components</h1>
      <nav className="pk-cmp-side" aria-label="Components">
        {side.map(({ group, rows }) => (
          <div key={group} role="group" aria-labelledby={`side-${group}`}>
            <span className="pk-cmp-group" id={`side-${group}`}>
              {group}
            </span>
            {rows.map((r) => (
              <Link
                key={r.id}
                className="pk-cmp-row"
                href={href.components(r.id)}
                // The same row again (the address does not change): scroll and mark it all the same.
                onPress={() => {
                  pin(r.id)
                  scrollToCard(r.id)
                }}
                aria-current={r.id === current ? "true" : undefined}
              >
                {r.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="pk-cmp-cards" ref={grid}>
        {CARDS.length === 0 ? <p className="pk-lead">No component is on the page yet.</p> : null}
        {CARDS.map(({ id, title, note, span, Body }) => (
          <section
            key={id}
            id={`card-${id}`}
            className="pk-card"
            aria-labelledby={`card-${id}-t`}
            style={{ "--span": span } as CSSProperties}
          >
            <h2 className="pk-card-h">
              <span id={`card-${id}-t`}>{title}</span>
              {note ? <span className="pk-card-note">{note}</span> : null}
            </h2>
            <Body />
          </section>
        ))}
      </div>
    </div>
  )
}
