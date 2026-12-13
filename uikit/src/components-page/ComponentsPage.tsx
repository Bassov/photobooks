import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react"
import { Link } from "react-aria-components"
import { href } from "../kit/router"
import { ListBoxItem, ListBoxSection } from "../ui/ListBox/ListBox"
import { Select } from "../ui/Select/Select"
import { CARDS, rowOf, sideList, type SideRow } from "./sections"
import "./ComponentsPage.css"

/** The top of what the reader sees: under 1100 the Section row's bottom edge, else the bar's. */
function viewTop(row: HTMLElement | null): number {
  if (row && row.getClientRects().length > 0) return row.getBoundingClientRect().bottom
  return document.querySelector(".pk-kitbar")?.getBoundingClientRect().bottom ?? 0
}

/** The side row (and the Section select) that is current: the row of the first card whose bottom
 *  edge lies below the top of what the reader sees (rd-foundation-1 1.4, Designer decision). A row
 *  asked for by the address or the select stays current until the reader scrolls by hand
 *  (wheel, touch, keys). */
function useCurrentRow(
  cards: HTMLElement[],
  asked: string | undefined,
  row: RefObject<HTMLElement | null>,
): readonly [string | undefined, (id: string | undefined) => void] {
  const [current, setCurrent] = useState<string | undefined>(() => (CARDS.length ? rowOf(CARDS, 0) : undefined))
  const [pinned, setPinned] = useState(asked)
  useEffect(() => setPinned(asked), [asked])
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const top = viewTop(row.current)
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
  }, [cards, row])
  const known = pinned !== undefined && CARDS.some((c) => c.id === pinned)
  return [known ? rowOf(CARDS, CARDS.findIndex((c) => c.id === pinned)) : current, setPinned] as const
}

/** Brings a card's top under the bar, under 1100 12 px under the Section row (its `scroll-margin-top`). */
const scrollToCard = (id: string) => document.getElementById(`card-${id}`)?.scrollIntoView({ block: "start" })

/** Under 1100 the side list has no room: a row that sticks under the bar holds a "Section" select
 *  listing the same groups and rows, reading the card in view (rd-foundation-1 1.4, Studio
 *  `.ks-pickrow`, mock-up `19c`). Choosing a row scrolls to its card and sets the address. */
function SectionRow({
  side,
  current,
  choose,
  rowRef,
}: {
  side: { group: string; rows: SideRow[] }[]
  current: string | undefined
  choose: (id: string) => void
  rowRef: RefObject<HTMLDivElement | null>
}) {
  return (
    <div className="pk-cmp-pick" ref={rowRef}>
      <Select
        label="Section"
        size={34}
        className="pk-cmp-pick-sel"
        selectedKey={current ?? null}
        onSelectionChange={(key) => {
          if (key !== null) choose(String(key))
        }}
      >
        {side.map(({ group, rows }) => (
          <ListBoxSection key={group} title={group}>
            {rows.map((r) => (
              <ListBoxItem key={r.id} id={r.id}>
                {r.label}
              </ListBoxItem>
            ))}
          </ListBoxSection>
        ))}
      </Select>
    </div>
  )
}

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
  const pickRow = useRef<HTMLDivElement>(null)
  const [current, pin] = useCurrentRow(cards, section, pickRow)
  const choose = (id: string) => {
    pin(id)
    scrollToCard(id)
    location.hash = href.components(id)
  }
  return (
    <div className="pk-cmp">
      <h1 className="pk-sr">Components</h1>
      {CARDS.length ? <SectionRow side={side} current={current} choose={choose} rowRef={pickRow} /> : null}
      <nav className="pk-cmp-side" aria-label="Components">
        <div className="pk-cmp-side-in">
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
        </div>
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
