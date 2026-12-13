/* A font's own name, read from inside its file (Designer spec rd-cover-1 4.9.1; Studio hand-off rd-cover-1 4.3): the
   `name` table's full name (id 4): a Windows English record first, then any Windows record, then a Macintosh one;
   without id 4, the family (id 1) and the subfamily (id 2); a trailing ` Regular` goes. Nothing readable: the
   file's name without its extension. `Lato-Regular.ttf` gives `Lato`. */

const WINDOWS = 3
const MAC = 1
const EN_US = 0x0409

interface NameRecord {
  platform: number
  language: number
  id: number
  text: string
}

const tagAt = (view: DataView, at: number) =>
  String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3))

/** A record's text: UTF-16 big-endian on Windows, one byte a letter (Mac Roman's ASCII part) on the Macintosh. */
function textOf(view: DataView, at: number, length: number, platform: number): string {
  let text = ""
  if (platform === WINDOWS) {
    for (let i = 0; i + 1 < length; i += 2) text += String.fromCharCode(view.getUint16(at + i))
  } else {
    for (let i = 0; i < length; i++) text += String.fromCharCode(view.getUint8(at + i))
  }
  return text.trim()
}

/** The `name` table's Windows and Macintosh records; none when the bytes are not a font (or are cut short). */
function recordsOf(bytes: ArrayBuffer): NameRecord[] {
  try {
    const view = new DataView(bytes)
    const tables = view.getUint16(4)
    for (let t = 0; t < tables; t++) {
      const entry = 12 + t * 16
      if (tagAt(view, entry) !== "name") continue
      const table = view.getUint32(entry + 8)
      const count = view.getUint16(table + 2)
      const strings = table + view.getUint16(table + 4)
      const records: NameRecord[] = []
      for (let r = 0; r < count; r++) {
        const at = table + 6 + r * 12
        const platform = view.getUint16(at)
        if (platform !== WINDOWS && platform !== MAC) continue
        const length = view.getUint16(at + 8)
        const offset = view.getUint16(at + 10)
        records.push({
          platform,
          language: view.getUint16(at + 4),
          id: view.getUint16(at + 6),
          text: textOf(view, strings + offset, length, platform),
        })
      }
      return records
    }
  } catch {
    // a RangeError: the bytes end before the table does
  }
  return []
}

/** A name's text by the order of preference: Windows English, any Windows, Macintosh. */
function pick(records: readonly NameRecord[], id: number): string {
  const withId = records.filter((r) => r.id === id && r.text !== "")
  const best =
    withId.find((r) => r.platform === WINDOWS && r.language === EN_US) ??
    withId.find((r) => r.platform === WINDOWS) ??
    withId.find((r) => r.platform === MAC)
  return best?.text ?? ""
}

/** The row's words for a font file: its own full name without a trailing ` Regular`, else the file's name. */
export function fontNameOf(bytes: ArrayBuffer, fileName: string): string {
  const records = recordsOf(bytes)
  const full = pick(records, 4) || [pick(records, 1), pick(records, 2)].filter(Boolean).join(" ")
  const name = full.replace(/ Regular$/, "").trim()
  return name || fileName.replace(/\.[^.]*$/, "")
}
