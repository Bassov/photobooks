import { scenarioOf } from "../scenarios"
import type { UnsupportedReason } from "../UnsupportedScreen/texts"
import { UnsupportedScreen } from "../UnsupportedScreen/UnsupportedScreen"
import { PRINTS } from "./library"
import { isStill, type StartState } from "./state"

const SLUG = "unsupported-browser"

/** What `Copy link` copies in the kit: the product's address today. */
export const SHARE_URL = "https://photobooks.app/"

/** Where an `unsupported-browser` scenario begins: Start's state (only `root` is read) and the case. */
export interface UnsupportedState extends StartState {
  reason: UnsupportedReason
  /** The browser's name for `other`; absent: not known. */
  browser?: string
}

const FIRST: UnsupportedState = { library: null, reason: "other", browser: "Firefox" }

function isUnsupported(s: StartState): s is UnsupportedState {
  return "reason" in s
}

/** In the kit `Reload` does nothing: the page would come back the same. */
function reload(): void {
  /* nothing */
}

/** The page `unsupported-browser` "The browser cannot run Polka" (spec rd-start 4.4, 5). */
export function UnsupportedDemo({ scenario }: { scenario: string }) {
  const s = scenarioOf(SLUG, scenario)
  const state = s && isUnsupported(s.state) ? s.state : FIRST
  return (
    <UnsupportedScreen
      key={s?.name ?? ""}
      reason={state.reason}
      browser={state.browser}
      onReload={reload}
      shareUrl={SHARE_URL}
      still={isStill()}
      size={state.root}
      prints={PRINTS}
    />
  )
}
