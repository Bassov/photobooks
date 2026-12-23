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

/**
 * The editor's one "keys belong to the focused field" check: a text-like
 * input, anything in a textarea or select (they use arrows and letters), or
 * anything inside an editable `contenteditable` host. A React Aria `Select`
 * counts too: its trigger is a button with `aria-haspopup="listbox"` and its
 * open list sits in a popover with `data-trigger="Select"`; letters there are
 * the list's type-ahead. Editor shortcuts and Space pan stand down for these.
 */
export function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el instanceof HTMLInputElement) return !NON_TYPING_INPUTS.has(el.type)
  if (
    el.closest(
      'textarea, select, [aria-haspopup="listbox"], [data-trigger="Select"]',
    ) !== null
  )
    return true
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
