import { editorKeysSuspended } from './editorKeysGate'

/** Input types that take no typed text (buttons, toggles, pickers). */
const NON_TYPING_INPUTS: ReadonlySet<string> = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

/** A printable key's `key`: one character (one code point); named keys are words. */
const PRINTABLE = /^.$/u

/** The named keys a Select's list uses (move, pick, open, close, leave). */
const SELECT_NAMED_KEYS: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'Enter',
  'Escape',
  'Tab',
])

/**
 * Whether a key pressed on a closed Select's trigger is the Select's own: a
 * printable character without Ctrl or Cmd (type-ahead; Space opens), or one of
 * the list's named keys without Ctrl or Cmd. Anything with Ctrl or Cmd, and
 * the other named keys (Delete, F-keys, …), go to the editor as from any
 * button.
 */
export function selectOwnsKey(
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey'>,
): boolean {
  if (event.ctrlKey || event.metaKey) return false
  return PRINTABLE.test(event.key) || SELECT_NAMED_KEYS.has(event.key)
}

/**
 * Whether the event's keys stay on a closed Select's trigger. A key event
 * asks `selectOwnsKey`; a clipboard event (Ctrl/Cmd C, X, V) is the editor's;
 * with no event to judge (a target alone, a pointer event) the trigger keeps
 * them, as a field would.
 */
function triggerKeeps(event: Event | undefined): boolean {
  if (event instanceof KeyboardEvent) return selectOwnsKey(event)
  if (typeof ClipboardEvent !== 'undefined' && event instanceof ClipboardEvent)
    return false
  return true
}

/**
 * The editor's one "keys belong to the focused field" check: a text-like
 * input, anything in a textarea or select (they use arrows and letters), or
 * anything inside an editable `contenteditable` host — these keep every key.
 * A React Aria `Select` keeps only the keys its list uses: its open list (a
 * popover with `data-trigger="Select"`) keeps every key, Ctrl/Cmd ones too,
 * so nothing changes the book under an open list; its closed trigger (a button
 * with `aria-haspopup="listbox"`, focused after a pick) keeps the keys
 * `triggerKeeps` names for `event`, so Ctrl Z or Ctrl S right after a pick
 * reach the editor. Pass the event when there is one. Editor shortcuts and
 * Space pan stand down for a typing target.
 */
export function isTypingTarget(el: EventTarget | null, event?: Event): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el instanceof HTMLInputElement) return !NON_TYPING_INPUTS.has(el.type)
  if (el.closest('textarea, select, [data-trigger="Select"]') !== null)
    return true
  if (el.closest('[aria-haspopup="listbox"]') !== null)
    return triggerKeeps(event)
  const host = el.closest('[contenteditable]')
  return host !== null && host.getAttribute('contenteditable') !== 'false'
}

/**
 * Space must not be stolen for chrome pan while filmstrip place/selection or
 * other activatable controls need it (product pasteboard already gates pan by
 * pointer-over-pasteboard).
 */
export function shouldDeferChromeSpacePan(el: EventTarget | null): boolean {
  if (editorKeysSuspended() || isTypingTarget(el)) return true
  if (el instanceof HTMLInputElement) {
    // Native radios/checkboxes use Space to toggle; not covered by isTypingTarget.
    if (el.type === 'radio' || el.type === 'checkbox') return true
  }
  if (!(el instanceof HTMLElement)) return false
  if (
    el.closest(
      '[data-testid="filmstrip"], [data-testid="dock"], [data-testid="panel-b"], [data-testid="film-panel"]',
    )
  ) {
    return true
  }
  return Boolean(
    el.closest(
      'button, [role="button"], [role="option"], [role="gridcell"], [role="menuitem"], [role="radio"], a, select, textarea',
    ),
  )
}
