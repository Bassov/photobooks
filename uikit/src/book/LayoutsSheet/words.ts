/* The Layouts sheet's words (rd-prod-w2 §3 K6; rd-prod-w2-2 §3.1). */

/** `10 frames`; `1 frame`. */
export function framesWord(n: number): string {
  return `${String(n)} ${n === 1 ? "frame" : "frames"}`
}

/** `Custom, 10 frames`; `Custom, 1 frame`. */
export function customName(n: number): string {
  return `Custom, ${framesWord(n)}`
}

/** The chips' group: `Photos on the page` on a single page, else `Photos on the spread`. */
export function chipsName(page: boolean): string {
  return page ? "Photos on the page" : "Photos on the spread"
}

/** My templates with none to show (hand-off 4.6; rd-prod-w2-2 §3.1): none at all (`none`), or none that holds the
 *  chip's number of photos (`photos`; null: `Any`). A single page has its own first title and sentence. */
export function noTemplates(page: boolean, none: boolean, photos: number | null): { title: string; text: string } {
  const text = page
    ? "Save as template keeps this page’s frames for the first or the last page of any book."
    : "Save as template keeps this spread’s frames for other spreads."
  if (none || photos === null) return { title: page ? "No templates for a single page yet" : "No templates yet", text }
  const title =
    photos >= 4 ? "No templates for 4 or more photos" : `No templates for ${String(photos)} photo${photos === 1 ? "" : "s"}`
  return { title, text }
}
