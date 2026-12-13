import "../../kit/KitBar.css"
import "../../kit/PageParts.css"
import { href } from "../../kit/router"
import { Icon } from "../../ui/Icon/Icon"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { Select } from "../../ui/Select/Select"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"
import "./257-bar-ends.css"

/** No side row: it follows "Screen shot on the index" (rd-foundation-1 section 4). */
export const card: CardMeta = {
  id: "bar-ends",
  title: "In the bar and at a page's end",
  group: "Actions",
  span: 6,
  note: "The in-a-bar form: a tint under the pointer",
}

/** The kit bar's entries (kit/KitBar `.pk-kitbar-link`): the first current, the second under the
 *  pointer (the bar's own `[data-hovered]` rule, set by hand on a plain link). */
function BarEntries() {
  const entries = [
    { label: "Screens", to: href.index },
    { label: "Components", to: href.components() },
    { label: "Archive", to: href.archive },
  ]
  return (
    <span className="pk-kitbar-nav">
      {entries.map((e, i) => (
        <a
          key={e.label}
          className="pk-kitbar-link"
          href={e.to}
          aria-current={i === 0 ? "page" : undefined}
          data-hovered={i === 1 ? "true" : undefined}
        >
          {e.label}
        </a>
      ))}
    </span>
  )
}

/** A screen page's way on (kit/ScreenPage `.pk-pg-next`), under the pointer; it answers `:hover`, so the
 *  forced state is this card's own (257-bar-ends.css). */
function WayOn() {
  return (
    <span className="pk-pg-next pk-be-next">
      <a className="is-r" href={href.screen("frame")} data-force="hover">
        <span>
          <small>Next screen</small>
          <b>Editor frame</b>
        </span>
        <Icon name="right" />
      </a>
    </span>
  )
}

/** The bar's page button under 720 (kit/KitBar `.pk-kitbar-pick`), at rest or open; the open look is
 *  forced with `data-force="open"` (257-bar-ends.css). The specimen opens nothing. */
function Pick({ entry, open }: { entry: string; open?: boolean }) {
  return (
    <button type="button" className="pk-kitbar-pick" data-force={open ? "open" : undefined}>
      <span className="pk-kitbar-pick-t">{entry}</span>
      <Icon name="down" className="pk-kitbar-pick-caret" />
    </button>
  )
}

const SCENARIOS = ["Shown", "Hidden 6 %", "Hidden 18 %", "Hidden 42 %", "Hidden 61 %", "Hidden 87 %", "All hidden"]

/** The feature page's scenario select (kit/PageParts `ScenarioSwitch`: `Select` 28 `.pk-pg-select` and
 *  its place `.pk-pg-place`) for scenarios that do not fit the strip. */
function ScenarioPick() {
  const value = "Hidden 42 %"
  return (
    <span className="pk-be-switch">
      <Select aria-label="Scenario" size={28} className="pk-pg-select" defaultSelectedKey={value}>
        {SCENARIOS.map((s) => (
          <ListBoxItem key={s} id={s}>
            {s}
          </ListBoxItem>
        ))}
      </Select>
      <span className="pk-pg-place">
        {SCENARIOS.indexOf(value) + 1} of {SCENARIOS.length}
      </span>
    </span>
  )
}

/* Studio screens/19b-kit-links.js, "In the bar and at a page's end" (rd-foundation-1 section 4): line 1
   the bar's entries and the way on; line 2 the two select specimens of the void card "A group on the
   index" (D10: no "Collapse all" line). */
export default function BarEnds() {
  return (
    <>
      <Line>
        <Cell label="The bar's entries: current, one under the pointer">
          <BarEntries />
        </Cell>
        <Cell label="The way on, under the pointer">
          <WayOn />
        </Cell>
      </Line>
      <Line>
        <Cell label="In a narrow window: one select for a list">
          <span className="pk-be-picks">
            <Pick entry="Screens" />
            <Pick entry="Components" open />
          </span>
        </Cell>
        <Cell label="Scenarios that do not fit the strip">
          <ScenarioPick />
        </Cell>
      </Line>
    </>
  )
}
