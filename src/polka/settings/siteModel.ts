import { useMemo, useSyncExternalStore } from 'react'
import {
  getSiteSettings,
  setSiteSettings,
  subscribeSiteSettings,
} from '../../editor/siteSettingsStore'
import { SITE_TEXT_MAX } from '../../project/libraryDocument'
import type { SiteSettings } from '../../project/types'
import type { SiteValues } from '../kitSettings'

/** The most characters the Site title and the Author take (today's store limits). */
export const SITE_LIMITS = {
  titleMax: SITE_TEXT_MAX.title,
  authorMax: SITE_TEXT_MAX.author,
} as const

/** The store's settings as the kit's three fields: an absent value is an empty field. */
export function siteValues(settings: SiteSettings): SiteValues {
  return {
    title: settings.title ?? '',
    author: settings.author ?? '',
    intro: settings.intro ?? '',
  }
}

/**
 * Keeps one field's new value (Designer Spec rd-prod-w7 §5 LS06): the store
 * trims it, collapses inner whitespace (a line break too), clips it to its
 * limit; an empty value clears the field.
 */
export function keepSite(patch: Partial<SiteValues>): void {
  setSiteSettings(patch)
}

/** The kept values, read again whenever the store changes. */
export function useSiteValues(): SiteValues {
  const settings = useSyncExternalStore(
    subscribeSiteSettings,
    getSiteSettings,
    getSiteSettings,
  )
  return useMemo(() => siteValues(settings), [settings])
}
