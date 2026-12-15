/** The face of a tooltip's keys (`.pk-tip-key`: 500 11px `--font-code`). */
const KEY_FONT = "500 11px"
/** The keys' glyphs (all in the face's latin subset). */
const KEY_TEXT = "Ctrl Shift ZS"

let started = false

/**
 * Starts loading the keys' face once per page. It is a block face that loads on first use, so without this the first
 * keyed tooltip opened at the fallback's width (210.75 px for Undo) and, once placed by its rounded `offsetWidth`
 * (211), moved a pixel when the face came (213): polka-bar-tooltip-pixel.
 */
export function loadKeyFace(root: Element = document.documentElement): void {
  if (started || !("fonts" in document)) return
  const family = getComputedStyle(root).getPropertyValue("--font-code")
  if (!/\S/.test(family)) return
  started = true
  document.fonts.load(`${KEY_FONT} ${family}`, KEY_TEXT).catch(() => {
    // the fallback stands; the tooltip is placed again when the face comes
  })
}
