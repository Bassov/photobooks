import { getCropTarget } from './cropMode'
import { editorKeysSuspended } from './editorKeysGate'
import { isTypingTarget } from './isTypingTarget'

/**
 * One key combination. A chord never matches with Alt held, and Ctrl/⌘ and
 * Shift must match exactly (absent = not held).
 */
export interface KeyChord {
  /** `event.key`, compared lower-case (the character the layout types). */
  readonly key?: string
  /** `event.code` (the physical key; Shift and the layout do not change it). */
  readonly code?: string
  /** Ctrl or ⌘ held. */
  readonly mod?: boolean
  readonly shift?: boolean
  /** Auto-repeat keydowns run the entry too (absent: they are ignored). */
  readonly repeat?: boolean
}

/**
 * When a shortcut stands down (each rule names what it is off in):
 * - `typing-off`: the key goes to a text field;
 * - `suspended-off`: a layer over the editor owns the keys (`suspendEditorKeys`);
 * - `crop-off`: crop mode is open;
 * - `layer-off`: a modal layer, an inert editor shell or a live marquee is up.
 */
export type KeyGateRule =
  'typing-off' | 'suspended-off' | 'crop-off' | 'layer-off'

/** A shortcut: the chords it claims, the rules that stop it, what it does. */
export interface KeymapEntry {
  readonly id: string
  readonly chords: readonly KeyChord[]
  readonly off: readonly KeyGateRule[]
  /** Runs the shortcut; true when it acted (the table then prevents the default). */
  readonly run: (event: KeyboardEvent) => boolean
}

/** The modes a rule can stand an entry down in; `idle` stops no entry. */
type KeymapMode = 'idle' | 'typing' | 'dialog' | 'crop' | 'layer'

const MODE_RULE: Readonly<Record<KeymapMode, KeyGateRule | null>> = {
  idle: null,
  typing: 'typing-off',
  dialog: 'suspended-off',
  crop: 'crop-off',
  layer: 'layer-off',
}

const MUTED_LAYER =
  '[aria-modal="true"], .editor-shell[inert], body > [data-testid="marquee"]'

const RULE_HOLDS: Readonly<
  Record<KeyGateRule, (event: KeyboardEvent) => boolean>
> = {
  'typing-off': (event) => isTypingTarget(event.target),
  'suspended-off': () => editorKeysSuspended(),
  'crop-off': () => getCropTarget() !== null,
  'layer-off': () => document.querySelector(MUTED_LAYER) !== null,
}

/** Every editor shortcut keeps these two (a text field, a layer over the editor). */
export const EDITOR_SHORTCUT: readonly KeyGateRule[] = [
  'typing-off',
  'suspended-off',
]

function chordMatches(chord: KeyChord, event: KeyboardEvent): boolean {
  if (event.altKey) return false
  if (event.repeat && chord.repeat !== true) return false
  if ((event.ctrlKey || event.metaKey) !== (chord.mod === true)) return false
  if (event.shiftKey !== (chord.shift === true)) return false
  if (chord.code !== undefined) return event.code === chord.code
  return event.key.toLowerCase() === chord.key
}

const registrations = new Set<readonly KeymapEntry[]>()

/** The entries registered right now, in registration order. */
export function registeredKeymap(): KeymapEntry[] {
  return [...registrations].flat()
}

function onKeyDown(event: KeyboardEvent): void {
  let acted = false
  for (const entry of registeredKeymap()) {
    if (!entry.chords.some((chord) => chordMatches(chord, event))) continue
    if (entry.off.some((rule) => RULE_HOLDS[rule](event))) continue
    if (entry.run(event)) acted = true
  }
  if (acted) event.preventDefault()
}

/**
 * Adds `entries` to the editor keymap; one window keydown listener (bubble)
 * serves the whole table while anything is registered. Returns the removal.
 */
export function registerKeymap(entries: readonly KeymapEntry[]): () => void {
  if (registrations.size === 0) {
    window.addEventListener('keydown', onKeyDown)
  }
  const token = [...entries]
  registrations.add(token)
  return () => {
    if (!registrations.delete(token)) return
    if (registrations.size === 0) {
      window.removeEventListener('keydown', onKeyDown)
    }
  }
}

const chordName = (chord: KeyChord): string =>
  [
    chord.mod === true ? 'Mod' : '',
    chord.shift === true ? 'Shift' : '',
    chord.code ?? `key:${chord.key ?? ''}`,
  ]
    .filter((part) => part !== '')
    .join('+')

const modesOf = (entry: KeymapEntry): KeymapMode[] =>
  (Object.keys(MODE_RULE) as KeymapMode[]).filter((mode) => {
    const rule = MODE_RULE[mode]
    return rule === null || !entry.off.includes(rule)
  })

/** Each pair of entries that claims one chord in a mode both run in. */
export function keymapConflicts(
  entries: readonly KeymapEntry[],
): { chord: string; mode: string; ids: [string, string] }[] {
  const owners = new Map<string, string>()
  const conflicts: { chord: string; mode: string; ids: [string, string] }[] = []
  for (const entry of entries) {
    for (const chord of entry.chords) {
      for (const mode of modesOf(entry)) {
        const slot = `${chordName(chord)}@${mode}`
        const owner = owners.get(slot)
        if (owner === undefined) {
          owners.set(slot, entry.id)
        } else if (owner !== entry.id) {
          conflicts.push({
            chord: chordName(chord),
            mode,
            ids: [owner, entry.id],
          })
        }
      }
    }
  }
  return conflicts
}
