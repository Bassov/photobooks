import type { Photo } from "../site/engine"

/** A photograph of the sample library (the Studio's `assets/web/manifest.json`, the fields the site reads). */
export interface ManifestPhoto extends Photo {
  w: number
  h: number
  author: string
  licence: string
  pageUrl: string
}

/** One series: the photographs one sample book is made from. */
export interface ManifestSeries {
  slug: string
  role: "shelf" | "hero"
  titleIdeas: string[]
  photographer: { name: string; profileUrl: string }
  licence: string
  coverCandidates: string[]
  photos: ManifestPhoto[]
}

export interface Manifest {
  series: ManifestSeries[]
}
