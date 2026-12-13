import { BUILT_IN_STYLES, STYLE_RANGES, type StyleLook } from "./limits"

/* Frame styles in the inspector demo (Designer spec rd-design 4.7, 4.10; hand-off 4.7 and `38`): the built-in
   styles, the user's own, a frame's style and its numbers, the name `Save as a style…` proposes and checks. Pure:
   each function returns new data. Kit only. */

/** A style of the user's (`Your own`). */
export interface OwnStyle {
  id: string
  name: string
  look: StyleLook
}

/** A frame's style: which one (`none`, a built-in id or an own id) and its numbers, which a hand may have changed
 *  (the name stays until it is saved). */
export interface FrameStyle {
  key: string
  look: StyleLook
}

/** The list's row that opens the dialog: never a frame's style. */
export const SAVE_ROW = "save-as-style"

export const NO_LOOK: StyleLook = { mat: 0, line: 0, corners: 0 }
export const NONE: FrameStyle = { key: "none", look: NO_LOOK }

/** The sample book's own style (`38`'s `Your own` row): the White mat made wider with a thin line. */
export const SAMPLE_OWN: readonly OwnStyle[] = [
  { id: "own-1", name: "Wide mat, thin line", look: { mat: 6, line: 0.5, corners: 0 } },
]

/** A style's name, `None` for none. */
export function styleName(key: string, own: readonly OwnStyle[]): string {
  if (key === "none") return "None"
  return BUILT_IN_STYLES.find((s) => s.id === key)?.name ?? own.find((s) => s.id === key)?.name ?? "None"
}

/** The style chosen in the list, with its own numbers. */
export function chosenStyle(key: string, own: readonly OwnStyle[]): FrameStyle {
  const look = BUILT_IN_STYLES.find((s) => s.id === key)?.look ?? own.find((s) => s.id === key)?.look
  return look ? { key, look } : NONE
}

/** One number typed by hand, clamped to its range; the style keeps its name. */
export function withLook(style: FrameStyle, k: keyof StyleLook, v: number): FrameStyle {
  const r = STYLE_RANGES[k]
  return { ...style, look: { ...style.look, [k]: Math.min(r.max, Math.max(r.min, v)) } }
}

const norm = (name: string) => name.trim().toLowerCase()

/** Whether a name is taken: `None`, a built-in style or an own one; spaces at the ends and letter case do not count
 *  (Designer decision, ordinary). */
export function nameInUse(name: string, own: readonly OwnStyle[]): boolean {
  const n = norm(name)
  return ["None", ...BUILT_IN_STYLES.map((s) => s.name), ...own.map((s) => s.name)].some((x) => norm(x) === n)
}

/** The name the dialog holds (spec 4.10): an own style's own name; a built-in one's with the first free number
 *  from 2 (`White mat 2`); with None `New style`, numbered the same way when taken. */
export function proposedName(key: string, own: readonly OwnStyle[]): string {
  if (own.some((s) => s.id === key)) return styleName(key, own)
  const base = key === "none" ? "New style" : styleName(key, own)
  if (key === "none" && !nameInUse(base, own)) return base
  for (let n = 2; ; n++) {
    const name = `${base} ${String(n)}`
    if (!nameInUse(name, own)) return name
  }
}

/** The style saved under `Your own` (its numbers are the frame's) and the frame's style become it. */
export function saveStyle(
  own: readonly OwnStyle[],
  name: string,
  look: StyleLook,
): { own: readonly OwnStyle[]; style: FrameStyle } {
  const id = `own-${String(own.length + 1)}`
  return { own: [...own, { id, name: name.trim(), look }], style: { key: id, look } }
}

/** What a scenario starts with: the frames' styles and what stands open (the list, IN07; the dialog, IN09). */
export interface StylesStart {
  frames?: Readonly<Record<string, FrameStyle>>
  open?: "list" | "dialog"
}
