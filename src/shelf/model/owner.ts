import type { SiteMeta } from '../../site/siteInput'
import { homeHead, homeLead } from '../../site/siteModel'
import type { ShelfOwner } from './kitShape'

/** The shelf's owner: today's home head and lead (`Polka`, `Books by <author>.`). */
export function ownerOf(site: SiteMeta): ShelfOwner {
  return { name: homeHead(site), line: homeLead(site) ?? '' }
}

/**
 * Where the shelf's "make your own" link goes: the origin of the app that
 * wrote the site when it is `https:` and not `localhost`, else none (`''`:
 * no origin known).
 */
export function makeHrefOf(appOrigin: string): string | null {
  let url: URL
  try {
    url = new URL(appOrigin)
  } catch {
    return null
  }
  return url.protocol === 'https:' && url.hostname !== 'localhost'
    ? url.origin
    : null
}
