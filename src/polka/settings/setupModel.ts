import type { SetupMachine } from '../../editor/hosting/setupMachine'
import { CHECK_WORDS } from '../../editor/hosting/hostingWords'
import {
  addressView,
  setupTarget,
  setupTokenState,
  subdomainError,
} from '../../editor/hostingSetupModel'
import { setupTemplateUrl } from '../../publish/provision'
import {
  accountWords,
  type RunRow,
  runRows,
  SETUP,
  type SetupFocus,
  type SetupHrefs,
  type SetupStop,
  waitingWords,
} from '../kitSettings'

/* Settings › Hosting, the setup way (Designer Spec rd-prod-w7 §7 P45c): the setup machine's state as the kit's
   `SetupWayView` takes it, by the product's rules where the kit only pretends (`setupTokenState`, `tidySubdomain`,
   `bucketNameFor`, `setupTemplateUrl`, the account's own domains and links). The token never passes through here. */

export type SetupState = ReturnType<SetupMachine['getState']>

/** `Continue` is on and the field says nothing: the product's shape of a Cloudflare API token. */
export const tokenRight = (token: string): boolean =>
  setupTokenState(token) === 'ok'

/** A check of the token ended in a failure that says nothing about it (offline, a timeout, no answer): the token
 *  goes back into its field. Refused, R2 off, the account read, still checking or another step: it does not. */
export const tokenKept = (state: SetupState): boolean =>
  state.step === 1 && !state.checking && state.stop?.kind === 'failed'

const DASH = 'https://dash.cloudflare.com'

/** Where each command that leaves for Cloudflare goes: the setup token's template, then the account's own pages
 *  once the token has named it (Cloudflare's chooser before). */
export function setupHrefs(accountId: string): SetupHrefs {
  const account =
    accountId === ''
      ? `${DASH}/?to=/:account`
      : `${DASH}/${encodeURIComponent(accountId)}`
  return {
    create: setupTemplateUrl(),
    signUp: SETUP.one.signUpHref,
    turnOn: `${account}/r2/overview`,
    addDomain: `${account}/add-site`,
    buyDomain: `${account}/domains/register`,
  }
}

/** The permission the kit's refused block names (`API Tokens, edit`). */
const KIT_REFUSED = 'API Tokens · Edit'

interface StepOneStop {
  stop?: SetupStop
  fail?: { head: string; reason: string }
}

/** Step 1's stop: R2 off; the token refused for the permission the kit names (its own block); refused otherwise
 *  (the kit's head, the product's sentence); any other failure (the product's sentence). */
function stepOneStop(state: SetupState): StepOneStop {
  const stop = state.stop
  if (stop === undefined) return {}
  if (stop.kind === 'r2-off') return { stop: 'r2off' }
  const said = stop.message ?? CHECK_WORDS.other
  if (stop.kind === 'refused') {
    // only `discover`'s missing permission names one (`This token is missing API Tokens · Edit.…`)
    return said.includes(KIT_REFUSED)
      ? { stop: 'refused' }
      : { fail: { head: SETUP.stops.refused[0] ?? '', reason: said } }
  }
  return { fail: { head: said, reason: '' } }
}

/** The row in hand: the first not done (the failed one, the running one, the next); 6 once all are. */
function rowAt(rows: SetupState['progress']['rows']): number {
  const next = rows.findIndex((row) => row !== 'done' && row !== 'warn')
  return next === -1 ? rows.length : next
}

/** Where focus goes after a step of the machine (the kit demo's): the token after `Change` or a refused token, the
 *  address once the account is read or the run is cancelled, a stop's first command, `Try again` on a failed row. */
export function focusAfter(
  before: SetupState,
  now: SetupState,
): SetupFocus | undefined {
  if (before.step !== 1 && now.step === 1) return 'token'
  if (before.step === 3 && now.step === 2) return 'address'
  if (before.running && !now.running && now.progress.message !== undefined) {
    return 'retry'
  }
  if (!before.checking || now.checking) return undefined
  const view = setupView(now)
  if (view.stop === 'r2off' || view.stop === 'nozone') return 'stop'
  if (now.step === 2) return 'address'
  return view.stop === undefined && view.fail === undefined
    ? undefined
    : 'token'
}

export interface SetupView extends StepOneStop {
  step: 1 | 2 | 3
  checking: boolean
  account?: string
  waiting?: string
  domains: readonly string[]
  /** The first part has a right shape and a domain is picked: `Set up hosting` on. */
  addressRight: boolean
  lines: { site: string; bucket: string; there: boolean }
  site: string
  rows: readonly RunRow[]
  at: number
  reason?: string
  hrefs: SetupHrefs
}

export function setupView(state: SetupState): SetupView {
  const { step, discovery, accountId, first, zone, progress } = state
  const address = addressView(discovery, accountId)
  const domains = address.active.map((z) => z.name)
  const name = discovery?.accounts.find((a) => a.id === accountId)?.name
  const target =
    discovery === undefined || zone === ''
      ? undefined
      : setupTarget(discovery, accountId, first, zone)
  const site = target?.host ?? ''
  const bucket = target?.bucket ?? ''
  const noZone = step === 2 && domains.length === 0
  const reason = progress.message
  return {
    step,
    checking: state.checking || state.running,
    ...(step === 1 ? stepOneStop(state) : noZone ? { stop: 'nozone' } : {}),
    ...(name === undefined ? {} : { account: accountWords(name) }),
    ...(noZone && address.pending.length > 0
      ? { waiting: waitingWords(address.pending.join(', ')) }
      : {}),
    domains,
    addressRight: target !== undefined && subdomainError(first) === undefined,
    lines: { site, bucket, there: target?.reused === true },
    site,
    rows: runRows(site, bucket),
    at: rowAt(progress.rows),
    ...(step === 3 && reason !== undefined ? { reason } : {}),
    hrefs: setupHrefs(discovery === undefined ? '' : accountId),
  }
}
