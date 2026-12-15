/* The frame menu's rows (Designer spec rd-design 2 `FrameMenu`, 5 FM01–FM05; hand-off rd-design 4.4; Studio
   `screens/_design.js` `MENUS`, `08-finetune-multi.js`). One rule: a row that never applies to the thing is left
   out, a row that cannot act now is off. Pure data: the demo says what each row does. */

/** What the menu is for: one photo frame, one empty frame, one text frame, one locked photo frame, several. */
export type FrameMenuKind = "photo" | "empty" | "text" | "locked" | "several"

/** A row's command. */
export type FrameMenuCommand =
  | "replace"
  | "remove"
  | "fit"
  | "crop"
  | "place"
  | "edit"
  | "cut"
  | "copy"
  | "paste"
  | "duplicate"
  | "front"
  | "forward"
  | "backward"
  | "back"
  | "lock"
  | "delete"

export interface FrameMenuRow {
  id: FrameMenuCommand
  label: string
  /** The keys at the right (`Ctrl X`). */
  keys?: string
  /** It cannot act now: `--ink-3`, inert. */
  off?: boolean
}

/** What makes a row off now. */
export interface FrameMenuState {
  /** How many frames are selected (`Delete 3 frames`). */
  count?: number
  /** Every selected frame is locked: `Cut` and `Delete` off, `Lock` reads `Unlock`. */
  locked?: boolean
  /** Something is copied (D15): until then `Paste` is off. */
  copied?: boolean
  /** The selection is at the back of the spread's stack: `Send backward`, `Send to back` off. */
  atBack?: boolean
  /** The selection is at the front: `Bring to front`, `Bring forward` off. */
  atFront?: boolean
  /** The photo is fitted inside its frame (not filling it): the fit row reads `Fill frame` (the product's
   *  `src/editor/frameMenuModel.ts`; rd-prod-w3 §9, KD6). */
  fitted?: boolean
}

/** The menu's width (`_design.js` `MENU_W`). */
export const MENU_W = 214

/** The rows of a kind, in groups with a rule between them. A locked kind is a locked photo frame; an empty or a text
 *  frame that is locked keeps its own first group with the locked rule (`state.locked`). */
export function menuRows(kind: FrameMenuKind, state: FrameMenuState = {}): FrameMenuRow[][] {
  const locked = kind === "locked" || state.locked === true
  const n = kind === "several" ? (state.count ?? 2) : 1
  const first: FrameMenuRow[] =
    kind === "photo" || kind === "locked"
      ? [
          { id: "replace", label: "Replace photo…" },
          { id: "remove", label: "Remove photo" },
          { id: "fit", label: state.fitted === true ? "Fill frame" : "Fit photo to frame" },
          { id: "crop", label: "Crop", keys: "Enter" },
        ]
      : kind === "empty"
        ? [{ id: "place", label: "Place photo…" }]
        : kind === "text"
          ? [{ id: "edit", label: "Edit text", keys: "Enter" }]
          : []
  const groups: FrameMenuRow[][] = [
    first,
    [
      { id: "cut", label: "Cut", keys: "Ctrl X", off: locked },
      { id: "copy", label: "Copy", keys: "Ctrl C" },
      { id: "paste", label: "Paste", keys: "Ctrl V", off: state.copied !== true },
      { id: "duplicate", label: "Duplicate", keys: "Ctrl D" },
    ],
    [
      { id: "front", label: "Bring to front", keys: "Ctrl Shift ]", off: state.atFront === true },
      { id: "forward", label: "Bring forward", keys: "Ctrl ]", off: state.atFront === true },
      { id: "backward", label: "Send backward", keys: "Ctrl [", off: state.atBack === true },
      { id: "back", label: "Send to back", keys: "Ctrl Shift [", off: state.atBack === true },
    ],
    [{ id: "lock", label: locked ? "Unlock" : "Lock", keys: "Ctrl L" }],
    [{ id: "delete", label: n > 1 ? `Delete ${String(n)} frames` : "Delete frame", keys: "Del", off: locked }],
  ]
  return groups.filter((g) => g.length > 0)
}
