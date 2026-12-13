/* What a chosen file is (Designer spec rd-cover-1 4.9.1; Studio hand-off rd-cover-1 4.4), asked in this order: its
   first four bytes are a zip's (`50 4B 03 04`) or its name ends `.zip` → an archive; its name does not end `.ttf`
   or `.otf` (any case; so `.woff2`, `.ttc`, `.rar` too) → not a font file; else the browser is asked to make a face
   of its bytes: refused → it cannot be read as a font; made → it is a font. */

/** Why a file adds no font: an archive, another file, a font file that cannot be read as a font. */
export type Refusal = "zip" | "other" | "broken"

/** What a file is: one of the refusals, or a font. */
export type FileKind = Refusal | "font"

const ZIP = [0x50, 0x4b, 0x03, 0x04]

/** What a file's name and first bytes tell, before a face is made of it: an archive, not a font file, or maybe a
 *  font (the bytes decide). */
export function kindByName(name: string, bytes: ArrayBuffer): "zip" | "other" | "font" {
  const head = new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength))
  const lower = name.toLowerCase()
  if (lower.endsWith(".zip") || (head.length === 4 && ZIP.every((b, i) => head[i] === b))) return "zip"
  return lower.endsWith(".ttf") || lower.endsWith(".otf") ? "font" : "other"
}

/** What a file is, the browser's `FontFace` deciding for a `.ttf` / `.otf`. The face made here is not added to the
 *  document: the font's own face is made under its private family when it joins the book. */
export async function fileKind(name: string, bytes: ArrayBuffer): Promise<FileKind> {
  const kind = kindByName(name, bytes)
  if (kind !== "font") return kind
  try {
    await new FontFace("pk-file-probe", bytes, { weight: "400", style: "normal" }).load()
    return "font"
  } catch {
    return "broken"
  }
}
