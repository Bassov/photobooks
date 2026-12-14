import type { ImageRef } from '../../site/siteInput'
import type { Photo, PhotoSize } from './kitShape'

/**
 * The export's webp sizes by their long edge (`src/derivatives/plan.ts`):
 * `site-thumb` 480, `site-display` 1600, `site-large` 3200. The files are
 * named by hash, so a `srcset` width is placed by the long edge it gives.
 */
const THUMB_EDGE = 480
const DISPLAY_EDGE = 1600
const SLACK = 1

type Preset = 'thumb' | 'display' | 'large'

/** The kit's sizes and the preset each one reads. */
const SIZES: readonly (readonly [PhotoSize, Preset])[] = [
  [160, 'thumb'],
  [640, 'thumb'],
  [1600, 'display'],
  [3840, 'large'],
]

/** A `srcset` candidate: its url and its width. */
const CANDIDATES = /([^\s,]+)\s+(\d+)w/g

function presetOf(longEdge: number): Preset {
  if (longEdge <= THUMB_EDGE) return 'thumb'
  return longEdge <= DISPLAY_EDGE ? 'display' : 'large'
}

/** The url of each preset the `srcset` holds; a preset it lacks is absent. */
function presetsOf(ref: ImageRef): Partial<Record<Preset, string | undefined>> {
  const found: Partial<Record<Preset, string | undefined>> = {}
  for (const [, url, width] of ref.srcset.matchAll(CANDIDATES)) {
    // the export rounds a size's short edge: its long edge comes back within a pixel
    const longEdge = Number(width) * Math.max(1, ref.h / ref.w) - SLACK
    found[presetOf(longEdge)] ??= url
  }
  return found
}

/**
 * A published picture as the kit's `Photo`. `dominant` is the colour its
 * place holds until it comes: no asset record keeps a colour today, so the
 * paper's (`paper`); none is computed here.
 */
export function photoOf(id: string, ref: ImageRef, paper: string): Photo {
  const presets = presetsOf(ref)
  const src: Photo['src'] = {}
  for (const [size, preset] of SIZES) {
    const url = presets[preset]
    if (url !== undefined) src[size] = url
  }
  return {
    id,
    ratio: ref.w / ref.h,
    src,
    dominant: paper,
    focus: { x: 0.5, y: 0.5 },
    palette: [],
  }
}
