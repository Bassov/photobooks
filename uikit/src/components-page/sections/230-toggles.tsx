import type { ReactNode } from "react"
import { Chip, ChipGroup, ChipTrigger } from "../../ui/Chip/Chip"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Tabs } from "../../ui/Tabs/Tabs"
import { Tool, ToolGroup } from "../../ui/ToolGroup/ToolGroup"
import { ViewToggle, ViewToggleGroup } from "../../ui/ViewToggle/ViewToggle"
import type { CardMeta } from "../sections"
import { Cell, Line, Matrix } from "../specimens"

export const card: CardMeta = {
  id: "toggles",
  title: "Toggles and tabs",
  group: "Actions",
  row: "Toggles and tabs",
  span: 7,
  note: "On is one soft tint. The current tool alone is ink",
}

const STATES = ["Default", "Hover", "Focus", "Pressed", "Disabled", "On or open"] as const

/** One specimen in one state: `force` for hover, focus, pressed; `off` = disabled; `on` = on or open. */
type State = { force?: string; off?: boolean; on?: boolean }
type Make = (s: State) => ReactNode

/** A matrix row: Default, Hover, Focus, Pressed ("–" when the control has none), Disabled, On or open. */
const row = (label: string, make: Make, pressed: boolean) =>
  [
    label,
    make({}),
    make({ force: "hover" }),
    make({ force: "focus" }),
    pressed ? make({ force: "pressed" }) : null,
    make({ off: true }),
    make({ on: true }),
  ] as const

const tool: Make = ({ force, off, on }) => (
  <ToolGroup aria-label="Tools" defaultSelectedKey={on ? "frame" : undefined}>
    <Tool id="frame" icon="frame" label="Frame" keys="F" data-force={force} isDisabled={off} />
  </ToolGroup>
)
const view: Make = ({ force, off, on }) => (
  <ViewToggle icon="guides" label="Guides" keys="Ctrl ;" data-force={force} isDisabled={off} defaultSelected={on} />
)
const seg: Make = ({ force, off, on }) => (
  <Segmented
    aria-label="Fit"
    items={[{ id: "fit", label: "Fit", force, isDisabled: off }]}
    defaultSelectedKey={on ? "fit" : undefined}
  />
)
const chip: Make = ({ force, off, on }) => (
  <Chip data-force={force} isDisabled={off} defaultSelected={on}>
    Empty
  </Chip>
)
const trigger: Make = ({ force, off, on }) => (
  <ChipTrigger data-force={on ? "open" : force} isDisabled={off}>
    Sort
  </ChipTrigger>
)

export default function TogglesAndTabs() {
  return (
    <>
      <Line>
        <Cell label="Tool: one of several">
          <ToolGroup aria-label="Tools" defaultSelectedKey="select">
            <Tool id="select" icon="select" label="Select" keys="V" />
            <Tool id="frame" icon="frame" label="Frame" keys="F" />
            <Tool id="text" icon="text" label="Text" keys="T" data-force="hover" />
          </ToolGroup>
        </Cell>
        <Cell label="View: each on or off">
          <ViewToggleGroup aria-label="View" defaultSelectedKeys={["grid", "guides"]}>
            <ViewToggle id="grid" icon="grid" label="Grid" keys="Ctrl '" />
            <ViewToggle id="guides" icon="guides" label="Guides" keys="Ctrl ;" data-force="hover" />
            <ViewToggle id="snap" icon="magnet" label="Snap" keys="Shift S" />
            <ViewToggle id="rulers" icon="ruler" label="Rulers" keys="Shift R" data-force="focus" />
          </ViewToggleGroup>
        </Cell>
        <Cell label="Segmented: hover, disabled">
          <Segmented
            aria-label="Position"
            defaultSelectedKey="outer"
            items={[
              { id: "outer", label: "Outer" },
              { id: "centre", label: "Centre", force: "hover" },
              { id: "inner", label: "Inner", isDisabled: true },
            ]}
          />
        </Cell>
        <Cell label="Focus">
          <Segmented
            aria-label="Photo"
            defaultSelectedKey="fill"
            items={[
              { id: "fill", label: "Fill" },
              { id: "fit", label: "Fit", force: "focus" },
            ]}
          />
        </Cell>
      </Line>
      <Line>
        <Cell label="Tabs: segmented, with counts">
          <Tabs
            aria-label="Templates"
            defaultSelectedKey="all"
            items={[
              { id: "all", label: "All", count: 10 },
              { id: "mine", label: "My templates", count: 2 },
            ]}
          />
        </Cell>
        <Cell label="Chips: a filter">
          <ChipGroup aria-label="Photos on a page" defaultSelectedKeys={["any"]} disallowEmptySelection>
            <Chip id="any">Any</Chip>
            <Chip id="1">1</Chip>
            <Chip id="2" data-force="hover">
              2
            </Chip>
            <Chip id="3">3</Chip>
            <Chip id="4+">4+</Chip>
          </ChipGroup>
        </Cell>
        <Cell label="Chip: a sort, open">
          <ChipTrigger data-force="open">Added order</ChipTrigger>
        </Cell>
      </Line>
      <Matrix
        first={110}
        heads={STATES}
        rows={[
          row("Tool", tool, true),
          row("View", view, true),
          row("Segmented, tab", seg, false),
          row("Chip", chip, false),
          row("Chip that opens", trigger, false),
        ]}
      />
    </>
  )
}
