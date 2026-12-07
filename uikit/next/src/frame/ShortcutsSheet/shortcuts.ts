/* The Shortcuts sheet's rows (Studio board `02d`, hand-off 4.6; spec rd-frame 4.6): what the product answers to,
   in the board's order and groups. The three rows rd-frame took out (`Open the spread` Enter, `Previous, next
   spread` ← →, `Shuffle the spread` S) are back with rd-book B4, which brings the keys of the whole book (rd-book
   Spec 4.7): 31 rows. A later stage whose feature brings a key adds its row here: rd-design D21 brings Design's
   keys of its spec 4.12 that were missing (Enter, Esc, Shift F10, Shift [ ]; Lock is `Ctrl L`): 35 rows. */

/** Words between the caps (11.5 `--ink-3`); every other token is a key cap. */
export const KEY_WORDS: ReadonlySet<string> = new Set(["or", "drag", "wheel", "pinch", "click"])

export interface ShortcutRow {
  what: string
  keys: readonly string[]
}

export interface ShortcutGroup {
  head: string
  rows: readonly ShortcutRow[]
}

const row = (what: string, ...keys: string[]): ShortcutRow => ({ what, keys })

/** The board's three columns: Anywhere and View; Whole book and spreads and Photos; Design. */
export const SHORTCUT_COLUMNS: readonly (readonly ShortcutGroup[])[] = [
  [
    {
      head: "Anywhere",
      rows: [
        row("Undo", "Ctrl", "Z"),
        row("Redo", "Ctrl", "Shift", "Z"),
        row("Save now", "Ctrl", "S"),
        row("This list", "?"),
        row("Close, or back to the whole book", "Esc"),
      ],
    },
    {
      head: "View",
      rows: [
        row("Fit the spread", "Ctrl", "0"),
        row("Zoom in, zoom out", "Ctrl", "+", "Ctrl", "−"),
        row("Zoom at the pointer", "Ctrl", "wheel", "or", "pinch"),
        row("Move the view", "Space", "drag", "or", "H"),
      ],
    },
  ],
  [
    {
      head: "Whole book and spreads",
      rows: [
        row("Open the spread", "Enter"),
        row("Previous, next spread", "←", "→"),
        row("Move the spread", "Alt", "↑", "Alt", "↓"),
        row("Shuffle the spread", "S"),
        row("Cycle the layouts", "Shift", "[", "Shift", "]"),
        row("Remove the photo or the spread", "Del"),
      ],
    },
    {
      head: "Photos",
      rows: [row("Pick several", "Shift", "or", "Ctrl", "click"), row("Let go of what is picked", "Esc")],
    },
  ],
  [
    {
      head: "Design",
      rows: [
        row("Select, Frame, Text", "V", "F", "T"),
        row("Inspector", "I"),
        row("Grid", "Ctrl", "'"),
        row("Guides", "Ctrl", ";"),
        row("Snap", "Shift", "S"),
        row("Rulers", "Shift", "R"),
        row("Move a frame 1 mm", "←", "→", "↑", "↓"),
        row("Move it 10 mm", "Shift", "←", "→", "↑", "↓"),
        row("Cut, copy, paste", "Ctrl", "X", "C", "V"),
        row("Duplicate", "Ctrl", "D"),
        row("Forward, backward", "Ctrl", "]", "Ctrl", "["),
        row("To front, to back", "Shift", "Ctrl", "]", "["),
        row("Lock", "Ctrl", "L"),
        row("Delete the frame", "Del"),
        row("Crop or type in the frame", "Enter"),
        row("Let go of the frame", "Esc"),
        row("The frame's menu", "Shift", "F10"),
        row("Previous, next layout", "Shift", "[", "]"),
      ],
    },
  ],
]

/** macOS caps (spec 4.6, the product's `menuKeys`): Ctrl ⌘, Shift ⇧, Alt ⌥, Del ⌫. */
const MAC: Readonly<Record<string, string>> = { Ctrl: "⌘", Shift: "⇧", Alt: "⌥", Del: "⌫" }
const MOD_ORDER = ["⌥", "⇧", "⌘"]

/** A row's tokens as shown: on macOS the glyphs, each run of modifiers in the order ⌥ ⇧ ⌘. */
export function capsFor(keys: readonly string[], mac: boolean): string[] {
  if (!mac) return [...keys]
  const out: string[] = []
  let run: string[] = []
  const flush = () => {
    out.push(...run.sort((a, b) => MOD_ORDER.indexOf(a) - MOD_ORDER.indexOf(b)))
    run = []
  }
  for (const k of keys) {
    const g = MAC[k] ?? k
    if (MOD_ORDER.includes(g)) run.push(g)
    else {
      flush()
      out.push(g)
    }
  }
  flush()
  return out
}

/** The platform, read once (the product's `isMacPlatform` rule); `platform=mac` in the page's query (hash or
 *  search) forces it on a kit page for the checks. */
let macOnce: boolean | null = null
export function isMac(): boolean {
  if (macOnce !== null) return macOnce
  const q = location.hash.split("?")[1] ?? ""
  const forced =
    new URLSearchParams(q).get("platform") ?? new URLSearchParams(location.search).get("platform")
  macOnce = forced !== null ? forced === "mac" : /Macintosh|iPhone|iPad/.test(navigator.userAgent)
  return macOnce
}
