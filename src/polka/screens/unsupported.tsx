import {
  type BrowserSupportSnapshot,
  getBrowserSupport,
  UNSUPPORTED_SHARE_URL,
} from '../../editor/browserSupport'
import { reloadUnsupportedPage } from '../../editor/reloadUnsupportedPage'
import {
  UNKNOWN_BROWSER,
  type UnsupportedReason,
  UnsupportedScreen as KitUnsupported,
} from '../kitStart'
import { FIRST_RUN_PRINTS } from '../start/prints'
import './unsupported.css'

/** The name `getBrowserSupport()` gives a browser it does not know. */
const UNKNOWN_NAME = 'this browser'

/** The kit's case and browser name for a snapshot (Spec rd-prod-w1 §7): the product's `mobile` is the
 *  kit's `phone`; `insecure-context` and `nested-frame` keep today's variant (`no-api`). A name that is
 *  not known is the kit's own words for it (C04); only `other` says the name. */
function unsupportedProps(snap: BrowserSupportSnapshot): {
  reason: UnsupportedReason
  browser: string
} {
  const reason: UnsupportedReason =
    snap.variant === 'mobile'
      ? 'phone'
      : snap.variant === 'no-api'
        ? 'no-api'
        : 'other'
  const name = snap.browserName ?? UNKNOWN_NAME
  return {
    reason,
    browser: name === UNKNOWN_NAME ? UNKNOWN_BROWSER : name,
  }
}

/** Surface `unsupported`: the kit's "The browser cannot run Polka", one screen and three texts. */
export function UnsupportedScreen() {
  return (
    <KitUnsupported
      {...unsupportedProps(getBrowserSupport())}
      onReload={() => {
        reloadUnsupportedPage()
      }}
      shareUrl={UNSUPPORTED_SHARE_URL}
      prints={FIRST_RUN_PRINTS}
    />
  )
}
