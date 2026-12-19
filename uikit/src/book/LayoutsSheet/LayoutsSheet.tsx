import { type CSSProperties, Fragment, useEffect, useRef } from "react"
import { ToggleButton, ToggleButtonGroup } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { Chip, ChipGroup } from "../../ui/Chip/Chip"
import { EmptyState } from "../../ui/EmptyState/EmptyState"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Section } from "../../ui/Section/Section"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Slider } from "../../ui/Slider/Slider"
import { Stepper } from "../../ui/Stepper/Stepper"
import { TemplateCell } from "../TemplateCell/TemplateCell"
import type { Layout } from "../types"
import {
  BACKGROUNDS,
  CHIPS,
  GAP_MAX,
  GRID_MAX,
  GRID_MIN,
  MARGIN_MAX,
  type Sheet,
  type SheetChip,
  type SheetTab,
} from "./sheet"
import { chipsName, customName, framesWord, noTemplates } from "./words"
import "./LayoutsSheet.css"

const pct = (v: number) => `${String(v * 100)}%`
const chipWord = (c: SheetChip) => (c === "any" ? "Any" : c)
const mm = (v: number) => `${String(v)} mm`

/** How long a template's tile flashes after a second `Save as template` of its arrangement (rd-prod-w2 P16b, prod's
 *  `FLASH_MS`). */
const FLASH_MS = 1200

/** The tile flashes as prod's `flashTile`: lifted 2 px with the hover edge from 15 % to 85 % of the time, then back;
 *  reduced motion: the edge only. */
function flashTile(tile: HTMLElement) {
  tile.scrollIntoView({ block: "nearest" })
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const up = {
    boxShadow: "0 0 0 1px var(--edge-hover), var(--shadow-contact)",
    ...(!still && { transform: "translateY(-2px)" }),
  }
  tile.animate([{}, { ...up, offset: 0.15 }, { ...up, offset: 0.85 }, {}], { duration: FLASH_MS, easing: "ease-out" })
}

/** A layout as a small drawing (Studio kit.js `layThumb` with `.k-tile`): its frames on a page-white tile. */
function TileButton({ layout, onHover }: { layout: Layout; onHover: (id: string, on: boolean) => void }) {
  return (
    <ToggleButton
      id={layout.id}
      className="pk-lsheet-tile"
      aria-label={layout.name}
      onHoverChange={(on) => onHover(layout.id, on)}
    >
      {layout.frames.map((f, i) => (
        <i key={i} style={{ left: pct(f.x), top: pct(f.y), width: pct(f.w), height: pct(f.h) }} />
      ))}
    </ToggleButton>
  )
}

/** A built-in layout: the tile and its name under it. */
function Tile({ layout, onHover }: { layout: Layout; onHover: (id: string, on: boolean) => void }) {
  return (
    <div className="pk-lsheet-cell">
      <TileButton layout={layout} onHover={onHover} />
      <span className="pk-lsheet-name" aria-hidden="true">
        {layout.name}
      </span>
    </div>
  )
}

/** The spread's own arrangement before `Save as template` (rd-book-1 2.5, `04c`): a picture of what the spread has,
 *  not a button (a press could do nothing), and its name, `Custom` over `10 frames`. */
function OwnLine({ layout, page }: { layout: Layout; page: boolean }) {
  return (
    <>
      <div
        className="pk-lsheet-own"
        role="img"
        aria-label={customName(layout.frames.length)}
        data-page={page ? "" : undefined}
      >
        {layout.frames.map((f, i) => (
          <i key={i} style={{ left: pct(f.x), top: pct(f.y), width: pct(f.w), height: pct(f.h) }} />
        ))}
      </div>
      <div className="pk-lsheet-ownname" aria-hidden="true">
        <b>Custom</b>
        <span>{framesWord(layout.frames.length)}</span>
      </div>
    </>
  )
}

/** The Layouts sheet beside the spread (Studio `.k-sheet`, `04`; hand-off 4.6): 356 wide at the table's right,
 *  the table's height. The head and the tabs with the chips stay; the rest scrolls inside in a short window.
 *  `sheet.page`: a single page's tiles, three a row, and its words (rd-prod-w2-2 §3.3); `sheet.saveOff`:
 *  `Save as template` off in its place. */
export function LayoutsSheet({ sheet }: { sheet: Sheet }) {
  const page = sheet.page === true
  const empty = noTemplates(page, sheet.noTemplates, sheet.photos)
  const root = useRef<HTMLElement>(null)
  // a second save of an arrangement: its tile, on My templates now, flashes once for each save (`n`)
  const flash = sheet.flash ?? null
  const flashed = useRef(0)
  const tiles = sheet.tiles
  useEffect(() => {
    if (flash === null || flash.n === flashed.current) return
    flashed.current = flash.n
    const at = tiles.findIndex((l) => l.id === flash.id)
    const tile = root.current?.querySelectorAll<HTMLElement>(".pk-lsheet-tiles .pk-lsheet-tile")[at]
    if (tile) flashTile(tile)
  }, [flash, tiles])
  return (
    <aside ref={root} className="pk-lsheet" aria-label="Layouts">
      <div className="pk-lsheet-h">
        <h2>Layouts</h2>
        <IconButton icon="x" label="Close" onPress={sheet.close} />
      </div>
      <div className="pk-lsheet-top">
        <Segmented
          aria-label="Layouts or my templates"
          items={[
            { id: "all", label: "All", count: sheet.counts.all },
            { id: "mine", label: "My templates", count: sheet.counts.mine },
          ]}
          selectedKey={sheet.tab}
          onSelectionChange={(k) => sheet.setTab(k as SheetTab)}
        />
        <ChipGroup
          aria-label={chipsName(page)}
          disallowEmptySelection
          selectedKeys={[sheet.chip]}
          onSelectionChange={(keys) => {
            const [k] = keys
            if (k !== undefined) sheet.setChip(k as SheetChip)
          }}
        >
          {CHIPS.map((c) => (
            <Chip key={c} id={c}>
              {chipWord(c)}
            </Chip>
          ))}
        </ChipGroup>
      </div>
      <div className="pk-lsheet-body">
        {sheet.tiles.length === 0 ? (
          <EmptyState className="pk-lsheet-none" title={empty.title} text={empty.text} />
        ) : (
          <ToggleButtonGroup
            className="pk-lsheet-tiles"
            data-page={page ? "" : undefined}
            aria-label={sheet.tab === "all" ? "Layouts" : "My templates"}
            selectionMode="single"
            selectedKeys={sheet.pressed === null ? [] : [sheet.pressed]}
            onSelectionChange={(keys) => {
              const [k] = keys
              if (k !== undefined) sheet.keep(String(k))
            }}
          >
            {sheet.tab === "all"
              ? sheet.tiles.map((l) => <Tile key={l.id} layout={l} onHover={sheet.hover} />)
              : sheet.tiles.map((l) => (
                  <TemplateCell
                    key={l.id}
                    tile={<TileButton layout={l} onHover={sheet.hover} />}
                    name={l.name}
                    naming={sheet.naming === l.id}
                    menuOpen={sheet.menuAt === l.id}
                    onMenuClose={sheet.menuDone}
                    onRenameStart={() => sheet.startNaming(l.id)}
                    onRename={(name) => sheet.rename(l.id, name)}
                    onDuplicate={() => sheet.duplicate(l.id)}
                    onDelete={() => sheet.remove(l.id)}
                  />
                ))}
          </ToggleButtonGroup>
        )}
        <div className="pk-lsheet-acts" data-own={sheet.custom ? "" : undefined}>
          {sheet.custom ? <OwnLine layout={sheet.custom} page={page} /> : null}
          <Button
            size={28}
            onPress={sheet.save}
            {...(sheet.saveOff === true && { isDisabled: true, "aria-disabled": "true" as const })}
          >
            Save as template
          </Button>
        </div>
        <div className="pk-lsheet-acts">
          <Button size={28} onPress={sheet.applyContact}>
            Contact sheet
          </Button>
          {[
            { label: "Columns", value: sheet.cols, set: sheet.setCols },
            { label: "Rows", value: sheet.rows, set: sheet.setRows },
          ].map((s, i) => (
            <Fragment key={s.label}>
              {i ? <span className="pk-lsheet-times">×</span> : null}
              <Stepper
                aria-label={s.label}
                minValue={GRID_MIN}
                maxValue={GRID_MAX}
                value={s.value}
                onChange={(v) => {
                  if (Number.isFinite(v)) s.set(v)
                }}
              />
            </Fragment>
          ))}
        </div>
        <Section title="Spacing" aside="The grid's margins and gutter">
          <Slider label="Margin" maxValue={MARGIN_MAX} value={sheet.margin} onChange={sheet.setMargin} format={mm} />
          <Slider label="Gap" maxValue={GAP_MAX} value={sheet.gap} onChange={sheet.setGap} format={mm} />
        </Section>
        <div className="pk-lsheet-row">
          <Section title="Background">
            <ToggleButtonGroup
              className="pk-lsheet-swatches"
              aria-label="Background"
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={[sheet.background]}
              onSelectionChange={(keys) => {
                const [k] = keys
                if (k !== undefined) sheet.setBackground(String(k))
              }}
            >
              {BACKGROUNDS.map((c) => (
                <ToggleButton
                  key={c}
                  id={c}
                  className="pk-lsheet-swatch"
                  aria-label={`Background ${c}`}
                  style={{ "--sw": c } as CSSProperties}
                />
              ))}
            </ToggleButtonGroup>
          </Section>
        </div>
      </div>
    </aside>
  )
}
