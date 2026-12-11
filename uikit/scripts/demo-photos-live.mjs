#!/usr/bin/env node
/* Asks the live host for every picture of the sample book (Designer Spec rd-demo-book 3): PHOTOS × WIDTHS, 364
   addresses. Prints each one's status, its pixel size against `fileSize`, and the three headers the kit relies on
   (ACAO `*`, an immutable cache, `noindex`). Run by hand and at parity, never in CI (CI never reaches the host).
   Usage: `node uikit/scripts/demo-photos-live.mjs` (Node 22.18+, which strips the data module's types). */
import { BASE, PHOTOS, WIDTHS } from "../next/src/sample/thailand.data.ts"

/** As `fileSize` of `sample/photos.ts`: long side `min(width, max(w, h))`, the other by the ratio, rounded. */
const expected = ({ w, h }, width) => {
  const long = Math.min(width, Math.max(w, h))
  return w >= h ? [long, Math.round((long * h) / w)] : [Math.round((long * w) / h), long]
}

/** The pixel size of a WebP file from its header, or null. */
const webpSize = (b) => {
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return null
  const kind = b.toString("ascii", 12, 16)
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  if (kind === "VP8L") {
    const bits = b.readUInt32LE(21)
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]
  }
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
  return null
}

const jobs = PHOTOS.flatMap((p) => WIDTHS.map((width) => ({ p, width, url: `${BASE}${p.id}-${width}.webp` })))
let bad = 0
const check = async ({ p, width, url }) => {
  const res = await fetch(url)
  const size = webpSize(Buffer.from(await res.arrayBuffer()))
  const want = expected(p, width)
  const acao = res.headers.get("access-control-allow-origin")
  const cache = res.headers.get("cache-control") ?? ""
  const robots = res.headers.get("x-robots-tag") ?? ""
  const ok =
    res.status === 200 &&
    size?.[0] === want[0] &&
    size?.[1] === want[1] &&
    acao === "*" &&
    cache.includes("immutable") &&
    robots.includes("noindex")
  if (!ok) bad++
  console.log(
    `${ok ? "ok " : "BAD"} ${p.id}-${width} ${res.status} ${size?.join("×") ?? "?"} (want ${want.join("×")}) acao=${acao} cache="${cache}" robots="${robots}"`,
  )
}

for (let i = 0; i < jobs.length; i += 8) await Promise.all(jobs.slice(i, i + 8).map(check))
console.log(`${jobs.length - bad}/${jobs.length} ok`)
process.exit(bad ? 1 : 0)
