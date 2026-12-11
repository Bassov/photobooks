import { deflateSync } from 'node:zlib'
import { fileSize, photoOf, sampleOf } from '../../uikit/next/src/sample/photos'
import { BASE } from '../../uikit/next/src/sample/thailand.data'

/* Stand-ins for the sample book's pictures (Designer Spec rd-demo-book 3): no spec reaches the host. Each is a PNG
   of the file's real pixel size (`fileSize`), two colours, 1 bit: the picture's `dominant`, and `#111111` in the
   top-left eighth (w / 8 × h / 8), so `pixelsAt` can see a picture move in its frame. Built with `node:zlib`,
   cached per file. */

/** The host's origin, for `context.route`. */
export const SAMPLE_ORIGIN = new URL(BASE).origin

/** The corner colour of every stand-in. */
export const STAND_IN_CORNER = '#111111'

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

const crc32 = (buf: Buffer): number => {
  let c = 0xffffffff
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const chunk = (type: string, data: Buffer): Buffer => {
  const head = Buffer.alloc(4)
  head.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([head, body, crc])
}

const rgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** A 1-bit palette PNG: `ground` everywhere, `corner` in the top-left `w / 8 × h / 8`. */
export function standInPng(
  w: number,
  h: number,
  ground: string,
  corner = STAND_IN_CORNER,
): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([1, 3, 0, 0, 0], 8) // bit depth 1, palette, deflate, no filter, no interlace
  const stride = Math.ceil(w / 8)
  const cw = Math.round(w / 8)
  const ch = Math.round(h / 8)
  const cornerRow = Buffer.alloc(stride + 1)
  for (let x = 0; x < cw; x++) {
    const at = 1 + (x >> 3)
    cornerRow.writeUInt8(cornerRow.readUInt8(at) | (0x80 >> (x & 7)), at)
  }
  const plainRow = Buffer.alloc(stride + 1)
  const raw = Buffer.concat(
    Array.from({ length: h }, (_, y) => (y < ch ? cornerRow : plainRow)),
  )
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('PLTE', Buffer.from([...rgb(ground), ...rgb(corner)])),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** Which pictures a `photoNet` call is about: `(id, width) => boolean`; none given = every picture. */
export type PhotoMatch = (id: string, width: number) => boolean

/** The sample host's network for one test (Designer Spec rd-demo-book-1 6): `hold` (the route does not answer),
 *  `release` (held and later requests answer), `fail` (the route aborts), `ok` (every picture answers again). The
 *  last call that matches a picture decides; a held request is decided again on every call. */
export interface PhotoNet {
  hold(match?: PhotoMatch): void
  release(match?: PhotoMatch): void
  fail(match?: PhotoMatch): void
  ok(): void
}

/** A `PhotoNet` with the hook the sample-host route calls for each picture of `PHOTOS` × `WIDTHS`. */
export interface PhotoNetHost extends PhotoNet {
  /** Answers `url` now (`answer` / `abort`), or keeps it until a later call decides. */
  handle(
    url: string,
    answer: () => Promise<void>,
    abort: () => Promise<void>,
  ): Promise<void>
}

type NetKind = 'hold' | 'release' | 'fail'

export function createPhotoNet(): PhotoNetHost {
  const all: PhotoMatch = () => true
  let rules: { kind: NetKind; match: PhotoMatch }[] = []
  let held: {
    id: string
    width: number
    answer: () => Promise<void>
    abort: () => Promise<void>
  }[] = []
  const decide = (id: string, width: number): NetKind =>
    rules.findLast((r) => r.match(id, width))?.kind ?? 'release'
  /* A held request may outlive its page; its late answer has nobody to reach. */
  const quiet = (p: Promise<void>) => void p.catch(() => undefined)
  const settle = () => {
    const keep: typeof held = []
    for (const h of held) {
      const kind = decide(h.id, h.width)
      if (kind === 'hold') keep.push(h)
      else quiet(kind === 'fail' ? h.abort() : h.answer())
    }
    held = keep
  }
  const add = (kind: NetKind, match: PhotoMatch = all) => {
    rules.push({ kind, match })
    settle()
  }
  return {
    hold: (match) => {
      add('hold', match)
    },
    release: (match) => {
      add('release', match)
    },
    fail: (match) => {
      add('fail', match)
    },
    ok: () => {
      rules = []
      settle()
    },
    handle: (url, answer, abort) => {
      const at = sampleOf(url)
      const kind = at ? decide(at.id, at.width) : 'release'
      if (at && kind === 'hold') {
        held.push({ id: at.id, width: at.width, answer, abort })
        return Promise.resolve()
      }
      return kind === 'fail' ? abort() : answer()
    },
  }
}

const cache = new Map<string, Buffer>()

/** The stand-in for an address of `PHOTOS` × `WIDTHS` on the host, or null for any other address. */
export function standInFor(url: string): Buffer | null {
  const at = sampleOf(url)
  if (!at) return null
  const hit = cache.get(url)
  if (hit) return hit
  const { w, h } = fileSize(at.id, at.width)
  const png = standInPng(w, h, photoOf(at.id).dominant)
  cache.set(url, png)
  return png
}
