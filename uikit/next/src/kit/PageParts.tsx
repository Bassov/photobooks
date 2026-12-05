import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { Button as AriaButton, Link as AriaLink } from "react-aria-components"
import type { KitDemo, KitNotes } from "../pages/types"
import "../ui/Button/Button.css"
import { EmptyState } from "../ui/EmptyState/EmptyState"
import { Icon } from "../ui/Icon/Icon"
import { IconButton } from "../ui/IconButton/IconButton"
import "../ui/IconButton/IconButton.css"
import { Kbd, Keys } from "../ui/Kbd/Kbd"
import { Link } from "../ui/Link/Link"
import { ListBoxItem } from "../ui/ListBox/ListBox"
import { Segmented } from "../ui/Segmented/Segmented"
import { Select } from "../ui/Select/Select"
import { Tooltip, TooltipTrigger } from "../ui/Tooltip/Tooltip"
import { href } from "./router"
import "./PageParts.css"

/* The parts of the kit's feature and screen pages (Studio 16, 17; spec 6.6, rd-foundation-1 1.3):
   crumbs, head, notes, the demo card with its scenario switch, the not-built block, the foot. */

/** The frame every demo is drawn into (spec 6.6). */
export const FRAME = { w: 1440, h: 900 } as const

export type Crumb = { label: string; to?: string }

/** Screens › Start › Your books: links in `--ink-2`, the last crumb is text. */
export function Crumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav className="pk-pg-crumbs" aria-label="Crumbs">
      {items.map((c, i) => (
        <Fragment key={i}>
          {i > 0 ? <Icon name="right" /> : null}
          {c.to && i < items.length - 1 ? (
            <a className="pk-pg-crumb" href={c.to}>
              {c.label}
            </a>
          ) : (
            <span aria-current="page">{c.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  )
}

/** Copy the reference: the tooltip reads "Copied" for 2 s after a press. React Aria's tooltip closes
 *  on press, so the tooltip is held open here (a local wrap of `IconButton`'s parts). */
function CopyButton({ text }: { text: string }) {
  const [hover, setHover] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // no clipboard (an old browser, a page from file:// in some): the old way
      const ta = document.createElement("textarea")
      ta.value = text
      ta.style.position = "absolute"
      ta.style.opacity = "0"
      document.body.append(ta)
      ta.select()
      document.execCommand("copy")
      ta.remove()
    }
    setCopied(true)
  }
  return (
    <TooltipTrigger isOpen={hover || copied} onOpenChange={setHover}>
      <AriaButton className="pk-iconbtn pk-pg-copy" data-size={34} aria-label="Copy the reference" onPress={() => void copy()}>
        <Icon name="dup" />
      </AriaButton>
      <Tooltip label={copied ? "Copied" : "Copy the reference"} />
    </TooltipTrigger>
  )
}

/** The page's head: crumbs; the name with the slug beside it (or a line under it); the reference and
 *  its copy button; on a feature page the way to its screen. */
export function PageHead({
  crumbs,
  name,
  slug,
  lead,
  reference,
  onScreen,
}: {
  crumbs: readonly Crumb[]
  name: string
  slug?: string
  lead?: string
  reference?: string
  onScreen?: { title: string; to: string }
}) {
  return (
    <>
      <Crumbs items={crumbs} />
      <div className="pk-pg-h">
        <div className="pk-pg-h-t">
          <h1 className="pk-pg-h1">
            <span>{name}</span>
            {slug ? <code className="pk-pg-slug">{slug}</code> : null}
          </h1>
          {lead ? <p className="pk-lead">{lead}</p> : null}
        </div>
        {reference ? (
          <>
            <span className="pk-pg-ref">{reference}</span>
            <CopyButton text={reference} />
          </>
        ) : null}
        {onScreen ? (
          <div className="pk-pg-on">
            {/* a command button that goes somewhere: Button's look on a link (Button has no href) */}
            <AriaLink className="pk-btn" data-form="command" data-size={34} href={onScreen.to}>
              <span>On screen {onScreen.title}</span>
              <Icon name="arrow" />
            </AriaLink>
          </div>
        ) : null}
      </div>
    </>
  )
}

/** One card: closed it shows the "What" line; open, What, Where, Why as rows, then Keys, then Edges
 *  (three columns from 1100 up, one under). Parts with no text are left out. */
export function Notes({ notes, defaultOpen }: { notes: KitNotes; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const rows = (
    [
      ["What", notes.what],
      ["Where", notes.where],
      ["Why", notes.why],
    ] as const
  ).filter(([, t]) => t)
  const keys = notes.keys ?? []
  const edges = notes.edges ?? []
  return (
    <section className="pk-pg-notes" aria-label="Notes" data-open={open}>
      <AriaButton className="pk-pg-notes-h" aria-expanded={open} onPress={() => setOpen(!open)}>
        <Icon name={open ? "down" : "right"} />
        <b>Notes</b>
        {!open && notes.what ? <span className="pk-pg-notes-sum">{notes.what}</span> : null}
      </AriaButton>
      {open ? (
        <div className="pk-pg-notes-b">
          {rows.length ? (
            <div>
              {rows.map(([label, text]) => (
                <div className="pk-pg-nr" key={label}>
                  <span className="pk-pg-nr-l">{label}</span>
                  <div>{text}</div>
                </div>
              ))}
            </div>
          ) : null}
          {keys.length ? (
            <div className="pk-pg-nr">
              <span className="pk-pg-nr-l">Keys</span>
              <div className="pk-pg-keys">
                {keys.map(([k, text]) => (
                  <div key={text}>
                    <Keys keys={k} />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {edges.length ? (
            <div className="pk-pg-nr">
              <span className="pk-pg-nr-l">Edges</span>
              <ul className="pk-pg-edges">
                {edges.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

/** Writes `?scenario=` in place (no new history entry); the router reads it back. */
export function goScenario(base: string, scenario: string) {
  location.replace(`${location.pathname}${location.search}${base}?scenario=${encodeURIComponent(scenario)}`)
}

/** More scenarios than this always take the select: 16 one-word names ("One" … "Sixteen", the sample
 *  `kit-sample-long`) measure 881 px against 1192 of room at 1440, yet the spec wants the select there
 *  for 16 (site-settings' case). 7 is the most any other page has (in-app-publish). */
const MAX_SEGMENTS = 7

/** `Segmented` while it fits the strip, else (and always under 720) a `Select` 28 with its place
 *  `i of n` (rd-foundation-1 1.3). "Fits" = at most MAX_SEGMENTS scenarios and the control's natural
 *  width, measured on a hidden copy, ≤ the room the strip leaves it; measured again when the strip's
 *  width changes. */
function ScenarioSwitch({
  scenarios,
  value,
  onChange,
}: {
  scenarios: readonly string[]
  value: string
  onChange: (s: string) => void
}) {
  const room = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLDivElement>(null)
  const [fits, setFits] = useState(true)
  useLayoutEffect(() => {
    const el = room.current
    const p = probe.current
    if (!el || !p) return
    const kit = el.closest<HTMLElement>(".pk-kit")
    const measure = () => {
      const phone = (kit?.clientWidth ?? window.innerWidth) < 720
      setFits(!phone && scenarios.length <= MAX_SEGMENTS && p.offsetWidth <= el.clientWidth)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (kit) ro.observe(kit)
    return () => ro.disconnect()
  }, [scenarios, value])
  const items = scenarios.map((s) => ({ id: s, label: s }))
  const at = scenarios.indexOf(value) + 1
  return (
    <div className="pk-pg-switch" ref={room} data-mode={fits ? "segmented" : "select"}>
      <div className="pk-pg-probe" ref={probe} aria-hidden="true" inert>
        <Segmented aria-label="Scenario" items={items} selectedKey={value} />
      </div>
      {fits ? (
        <Segmented aria-label="Scenario" items={items} selectedKey={value} onSelectionChange={(k) => onChange(String(k))} />
      ) : (
        <>
          <Select
            aria-label="Scenario"
            size={28}
            className="pk-pg-select"
            selectedKey={value}
            onSelectionChange={(k) => {
              if (k !== null) onChange(String(k))
            }}
          >
            {scenarios.map((s) => (
              <ListBoxItem key={s} id={s}>
                {s}
              </ListBoxItem>
            ))}
          </Select>
          <span className="pk-pg-place">
            {at} of {scenarios.length}
          </span>
        </>
      )}
    </div>
  )
}

/** The 1440 × 900 frame scaled to the card's width (rd-foundation-1 1.3). */
function Stage({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = stage.current
    const f = frame.current
    if (!el || !f) return
    const fit = () => {
      f.style.transform = `scale(${el.clientWidth / FRAME.w})`
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div className="pk-pg-stage" ref={stage}>
      <div className="pk-pg-frame" ref={frame}>
        {children}
      </div>
    </div>
  )
}

/** The demo card: a 44 px strip (the scenario switch or a sentence; the frame's size; Full view), then
 *  the screen live at the card's width; the credit line under it. */
export function DemoCard({
  Demo,
  scenario,
  strip,
  full,
  credit,
}: {
  Demo: KitDemo
  scenario: string
  /** The scenarios (`base` = the page's address) or one sentence (a screen page). */
  strip: { scenarios: readonly string[]; base: string } | string
  /** The full view's address, scenario included. */
  full: string
  credit?: string
}) {
  return (
    <>
      <section className="pk-pg-demo" aria-label="Demo">
        <div className="pk-pg-strip" data-sentence={typeof strip === "string" ? "" : undefined}>
          {typeof strip === "string" ? (
            <span className="pk-pg-strip-t">{strip}</span>
          ) : (
            <>
              <span>Scenario</span>
              <ScenarioSwitch scenarios={strip.scenarios} value={scenario} onChange={(s) => goScenario(strip.base, s)} />
            </>
          )}
          <span className="pk-pg-size">
            {FRAME.w} × {FRAME.h}
          </span>
          <IconButton
            icon="expand"
            label="Full view"
            size={32}
            onPress={() => {
              location.hash = full
            }}
          />
        </div>
        <Stage>
          <Demo scenario={scenario} />
        </Stage>
      </section>
      {credit ? (
        <p className="pk-pg-credit">
          <span>{credit}</span>
          <Link quiet href={href.credits}>
            All credits
          </Link>
        </p>
      ) : null}
    </>
  )
}

/** A page whose stage has not come yet (spec 6.3). */
export function NotBuilt({ stage }: { stage: string }) {
  return (
    <EmptyState
      className="pk-pg-notbuilt"
      title="Not built yet"
      text={`Stage ${stage} of the redesign brings this page.`}
      action={<Link href={href.index}>All screens</Link>}
    />
  )
}

/** The foot of a page (Studio `.ks-foot`). */
export function Foot() {
  return (
    <p className="pk-pg-foot">
      Feature names follow docs/roadmap.md. Typefaces: Schibsted Grotesk, Newsreader and Geist Mono, SIL Open Font
      License 1.1. Photographs from Wikimedia Commons, CC0 and CC BY. <Link href={href.credits}>Credits</Link>
      <br />
      Keys: <Kbd>/</Kbd> search, <Kbd>Esc</Kbd> clear, <Kbd>Alt</Kbd> <Kbd>←</Kbd> <Kbd>→</Kbd> previous and next page.
    </p>
  )
}

/** A scenario the page has, else its first. */
export const scenarioIn = (scenarios: readonly string[], asked?: string) =>
  asked !== undefined && scenarios.includes(asked) ? asked : (scenarios[0] ?? "")
