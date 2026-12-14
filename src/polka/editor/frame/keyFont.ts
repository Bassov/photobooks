/** The face of a tooltip's keys (`.pk-tip-key`: 500 11px `--font-code`). */
const KEY_FONT = '500 11px'
/** Every glyph the bar's keys use (`Ctrl Shift Z`, `Ctrl S`). */
const KEY_TEXT = 'Ctrl Shift ZS'

/** Loads the face of the tooltips' keys before any tooltip stands. It is a block face that loads on first use: the
 *  first keyed tooltip (Undo's) was placed at the fallback's width, a pixel off its centre (E4). */
export function loadKeyFont(root: Element = document.documentElement): void {
  const family = getComputedStyle(root).getPropertyValue('--font-code').trim()
  if (family === '' || !('fonts' in document)) return
  document.fonts.load(`${KEY_FONT} ${family}`, KEY_TEXT).catch(() => {
    // the fallback stands; the tooltip is placed again when the face comes
  })
}
