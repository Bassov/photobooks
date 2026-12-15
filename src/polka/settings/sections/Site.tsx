import { SiteFields } from '../../kitSettings'
import { keepSite, SITE_LIMITS, useSiteValues } from '../siteModel'

/** Site (Designer Spec rd-prod-w7 §5 LS06–LS08): the kit's `SiteFields` on the library's site settings. */
export function Site() {
  const values = useSiteValues()
  return (
    <SiteFields
      values={values}
      onKeep={keepSite}
      titleMax={SITE_LIMITS.titleMax}
      authorMax={SITE_LIMITS.authorMax}
    />
  )
}
