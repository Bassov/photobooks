import type { CSSProperties } from "react"
import { Button } from "../../ui/Button/Button"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Menu, MenuHeading, MenuItem, MenuRule, MenuSection, MenuTrigger } from "../../ui/Menu/Menu"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "menus",
  title: "Menus",
  group: "Overlays",
  row: "Menus",
  span: 12,
  note: "Rows 28 tall. A row that loses something stands last, after a rule, and is not red",
}

/** Studio kit.css .ks-well: the paper well the floating things stand in on the components page. */
const well: CSSProperties = {
  background: "var(--paper)",
  borderRadius: 8,
  padding: 18,
  display: "flex",
  alignItems: "flex-start",
  gap: 18,
  flexWrap: "wrap",
  /* the line of real menus under it: as .pk-line + .pk-line */
  marginBottom: 16,
}

const SPREADS = Array.from({ length: 40 }, (_, i) => `Pages ${String(2 * i + 2)}–${String(2 * i + 3)}`)

/* Studio screens/22-kit-overlays.js "Menus": the five menus standing in their well. Under them the
   same menus for real (opened from their buttons) and the menu of links with the current one ticked
   (rd-foundation-1 1.1: the bar's list under 720). */
export default function Menus() {
  return (
    <>
      <div style={well}>
        <Cell label="A row under the pointer">
          <Menu standing width={176} aria-label="A row under the pointer">
            <MenuItem data-force="hover">Open</MenuItem>
            <MenuItem>Rename</MenuItem>
            <MenuItem>Duplicate</MenuItem>
            <MenuRule />
            <MenuItem>Remove…</MenuItem>
          </Menu>
        </Cell>
        <Cell label="Keys; a row that is off">
          <Menu standing width={208} aria-label="Keys; a row that is off" disabledKeys={["paste"]}>
            <MenuItem id="cut" keys="Ctrl X">
              Cut
            </MenuItem>
            <MenuItem id="copy" keys="Ctrl C">
              Copy
            </MenuItem>
            <MenuItem id="paste" keys="Ctrl V">
              Paste
            </MenuItem>
            <MenuItem id="dup" keys="Ctrl D">
              Duplicate
            </MenuItem>
            <MenuRule />
            <MenuItem id="del" keys="Del">
              Delete frame
            </MenuItem>
          </Menu>
        </Cell>
        <Cell label="One of several">
          <Menu standing width={208} aria-label="One of several">
            <MenuSection selectionMode="single" defaultSelectedKeys={["a"]}>
              <MenuHeading>Master of pages 7–8</MenuHeading>
              <MenuItem id="a">A Default</MenuItem>
              <MenuItem id="b">B Chapter opener</MenuItem>
              <MenuItem id="none">None</MenuItem>
            </MenuSection>
            <MenuRule />
            <MenuItem id="edit">Edit master A</MenuItem>
          </Menu>
        </Cell>
        <Cell label="Marks at the left">
          <Menu standing width={216} aria-label="Marks at the left">
            <MenuItem mark="reset">Check for new photos</MenuItem>
            <MenuItem mark="folder">Change photo folder…</MenuItem>
          </Menu>
        </Cell>
        <Cell label="Several at once">
          <Menu standing width={180} aria-label="Several at once">
            <MenuSection selectionMode="multiple" defaultSelectedKeys={["placed", "unplaced"]}>
              <MenuHeading>Show in the tray</MenuHeading>
              <MenuItem id="placed" tickBox>
                Placed
              </MenuItem>
              <MenuItem id="unplaced" tickBox>
                Unplaced
              </MenuItem>
              <MenuItem id="low" tickBox>
                Low-res only
              </MenuItem>
            </MenuSection>
          </Menu>
        </Cell>
        <Cell label="Links; the current one ticked">
          <Menu standing width={180} aria-label="Kit pages">
            <MenuItem href="#/">Screens</MenuItem>
            <MenuItem href="#/components" checked>
              Components
            </MenuItem>
            <MenuItem href="../index.html#/">Archive</MenuItem>
          </Menu>
        </Cell>
      </div>
      <Line>
        <Cell label="Open: one of several">
          <MenuTrigger>
            <Button form="field">Master A</Button>
            <Menu aria-label="Master of pages 7–8" selectionMode="single" defaultSelectedKeys={["a"]}>
              <MenuSection>
                <MenuHeading>Master of pages 7–8</MenuHeading>
                <MenuItem id="a">A Default</MenuItem>
                <MenuItem id="b">B Chapter opener</MenuItem>
                <MenuItem id="none">None</MenuItem>
              </MenuSection>
            </Menu>
          </MenuTrigger>
        </Cell>
        <Cell label="Open: keys, a row that is off">
          <MenuTrigger>
            <Button>Edit</Button>
            <Menu aria-label="Edit" disabledKeys={["paste"]}>
              <MenuItem id="cut" keys="Ctrl X">
                Cut
              </MenuItem>
              <MenuItem id="copy" keys="Ctrl C">
                Copy
              </MenuItem>
              <MenuItem id="paste" keys="Ctrl V">
                Paste
              </MenuItem>
              <MenuItem id="dup" keys="Ctrl D">
                Duplicate
              </MenuItem>
              <MenuRule />
              <MenuItem id="del" keys="Del">
                Delete frame
              </MenuItem>
            </Menu>
          </MenuTrigger>
        </Cell>
        <Cell label="Open: longer than the window">
          <MenuTrigger>
            {/* named by the string: the wide dash's inline-block would split the name ("Pages 60 – 61") */}
            <Button form="field" aria-label="Pages 60–61">
              <NumRange>Pages 60–61</NumRange>
            </Button>
            <Menu aria-label="Go to" selectionMode="single" defaultSelectedKeys={[SPREADS[29] ?? ""]}>
              <MenuSection>
                <MenuHeading>Go to</MenuHeading>
                {SPREADS.map((s) => (
                  <MenuItem key={s} id={s}>
                    {s}
                  </MenuItem>
                ))}
              </MenuSection>
            </Menu>
          </MenuTrigger>
        </Cell>
      </Line>
    </>
  )
}
