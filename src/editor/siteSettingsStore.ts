import { parseSiteSettings } from '../project/libraryDocument'
import type { SiteSettings } from '../project/types'
import { createLibraryFieldStore } from './libraryFieldStore'

/** A patch value `''` (or `undefined`) clears that field. */
export type SiteSettingsPatch = {
  [K in keyof SiteSettings]?: SiteSettings[K] | '' | undefined
}

const EMPTY: SiteSettings = {}

const store = createLibraryFieldStore<SiteSettings>({
  empty: EMPTY,
  load: (meta) => ({ value: parseSiteSettings(meta.site) ?? EMPTY }),
  store: (meta, site) => ({ ...meta, site }),
  /** Designer spec site-settings S2: the values stay in memory for the session. */
  writeFailedStatus: "Couldn't save site settings to the library folder",
  seed: () => {
    seedSiteSettingsFromQuery()
  },
})

function sameSettings(a: SiteSettings, b: SiteSettings): boolean {
  return a.title === b.title && a.author === b.author && a.intro === b.intro
}

/**
 * Applies `patch` (normalised) over the settings unless that changes
 * nothing here; the write applies it over the settings as stored.
 */
function commit(patch: object): void {
  const apply = (current: SiteSettings) =>
    parseSiteSettings({ ...current, ...patch }) ?? EMPTY
  if (!sameSettings(apply(store.get()), store.get())) {
    store.update(apply)
  }
}

/** Binds the open library (`null`: session-only settings); resolves once loaded. */
export const bindSiteSettingsLibrary = store.bind
/** Settles once every queued load / write of `library.json` has run. */
export const siteSettingsSettled = store.settled
export const getSiteSettings = store.get
export const subscribeSiteSettings = store.subscribe

/**
 * Commits `patch` over the stored settings (S2): trimmed, inner whitespace
 * collapsed, clipped; no write when nothing changes.
 */
export function setSiteSettings(patch: SiteSettingsPatch): void {
  commit(patch)
}

/**
 * Test / dev seam: `?siteSettings=<JSON>` (`{"title":"…","author":"…"}`)
 * sets the site settings so e2e can start from them. The deploy build drops
 * it; JSON that does not parse is ignored.
 */
export function seedSiteSettingsFromQuery(
  search = window.location.search,
): void {
  if (!(import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1')) {
    return
  }
  const raw = new URLSearchParams(search).get('siteSettings')
  if (raw === null) {
    return
  }
  try {
    commit(JSON.parse(raw) as object)
  } catch {
    // Not JSON: no seed.
  }
}

/** Test-only: forget the settings and the library. */
export const resetSiteSettingsForTests = store.reset
