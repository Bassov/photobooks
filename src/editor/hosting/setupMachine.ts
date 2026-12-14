import { createCfApi, type CfApi, type CfApiDeps } from '../../publish/cfApi'
import {
  discover,
  runSetup,
  type DiscoverFailure,
  type Discovery,
  type RowState,
  type SetupDeps,
  type SetupPlan,
  type SetupRow,
} from '../../publish/provision'
import {
  addressView,
  applyRowState,
  PENDING_PROGRESS,
  setupTarget,
  setupTokenState,
  subdomainError,
  tidySubdomain,
  type ProgressView,
} from '../hostingSetupModel'
import { seamRows } from './hostingTestApi'
import { CHECK_WORDS } from './hostingWords'

/* Settings → Hosting, automatic setup (rd-prod-w7 P45a; today's logic of the old `HostingSetup.tsx`). The setup
   token is only `start`'s argument: the Cloudflare client built from it lives in this closure, never in the state,
   a log or an error's text. */

/** Why step 1 stopped: the token refused, R2 off in the account, or another failure. */
interface SetupStop {
  kind: 'refused' | 'r2-off' | 'failed'
  /** A failed check (none for R2 found off). */
  code?: DiscoverFailure['code']
  message?: string
}

interface SetupState {
  step: 1 | 2 | 3
  /** `discover` is going. */
  checking: boolean
  stop?: SetupStop | undefined
  discovery?: Discovery | undefined
  accountId: string
  /** The address's first part (`books`); empty is the domain itself. */
  first: string
  /** The chosen domain's name; empty while the account has none. */
  zone: string
  progress: ProgressView
  /** `runSetup` is going. */
  running: boolean
  /** The six rows ran through and the key is kept. */
  done: boolean
}

export interface SetupMachineDeps {
  /** The Cloudflare relay's transport. */
  cf?: CfApiDeps
  /** `runSetup`'s (R2, IndexedDB, clock); the signal is the machine's. */
  setup?: Omit<SetupDeps, 'signal'>
  /** The page origin the bucket's CORS rule allows; `location.origin` by default. */
  origin?: string
  /** The key is stored: the keys machine reads the summary again. */
  onDone?: () => void | Promise<void>
}

export interface SetupMachine {
  getState: () => SetupState
  subscribe: (listener: () => void) => () => void
  /** Continue: a token of the right shape builds the client and looks into the account. */
  start: (token: string) => Promise<void>
  /** Check again with the kept client (R2 off, no domain). */
  checkAgain: () => Promise<void>
  /** Back to an empty step 1: the client is dropped. */
  change: () => void
  setAddress: (address: {
    accountId?: string
    first?: string
    zone?: string
  }) => void
  run: () => Promise<void>
  /** Try again from the failed row; rows done stay done. */
  retry: () => Promise<void>
  /** Stops before the next call; back to step 2, the next run starts from row 1. */
  cancel: () => void
}

const REFUSED: readonly string[] = [
  'token-rejected',
  'missing-permission',
  'no-account',
]

/** The chosen domain if the account has it active, else its first active one. */
function pickZone(
  discovery: Discovery | undefined,
  accountId: string,
  zone: string,
): string {
  const active = addressView(discovery, accountId).active
  return (active.find((z) => z.name === zone) ?? active[0])?.name ?? ''
}

export function createSetupMachine(deps: SetupMachineDeps = {}): SetupMachine {
  const listeners = new Set<() => void>()
  let state: SetupState = {
    step: 1,
    checking: false,
    accountId: '',
    first: 'books',
    zone: '',
    progress: PENDING_PROGRESS,
    running: false,
    done: false,
  }
  let api: CfApi | null = null
  /** The run going on now; aborted by change / cancel. */
  let controller: AbortController | null = null
  /** The failed run's plan and row: Try again goes on from there with the same plan. */
  let resume: { plan: SetupPlan; from: SetupRow } | null = null
  /** A new object on every change: a late `discover` answer of an older token is dropped. */
  let round = {}

  const set = (patch: Partial<SetupState>) => {
    state = { ...state, ...patch }
    for (const listener of listeners) listener()
  }

  const idle = () => !state.checking && !state.running

  const stopRun = () => {
    controller?.abort()
    controller = null
    resume = null
  }

  const look = async () => {
    const client = api
    if (client === null || !idle()) return
    const mine = round
    const r2Off = state.stop?.kind === 'r2-off'
    set({ checking: true, stop: r2Off ? { kind: 'r2-off' } : undefined })
    const found = await discover(client).catch((): DiscoverFailure => ({
      ok: false,
      code: 'other',
      message: CHECK_WORDS.other,
    }))
    if (mine !== round) return
    if (!found.ok) {
      // A failed Check again keeps the R2 block and shows the failure there.
      const kind = r2Off
        ? 'r2-off'
        : REFUSED.includes(found.code)
          ? 'refused'
          : 'failed'
      set({
        checking: false,
        stop: { kind, code: found.code, message: found.message },
      })
      return
    }
    const accountId = found.accounts.some((a) => a.id === state.accountId)
      ? state.accountId
      : found.defaultAccountId
    set({
      checking: false,
      discovery: found,
      accountId,
      zone: pickZone(found, accountId, state.zone),
      ...(found.r2On
        ? { stop: undefined, step: 2 }
        : { stop: { kind: 'r2-off' } }),
    })
  }

  const go = async (plan: SetupPlan, from: SetupRow) => {
    const run = new AbortController()
    controller = run
    resume = null
    set({ step: 3, running: true, done: false })
    let last: RowState | undefined
    const land = (row: RowState) => {
      last = row
      set({ progress: applyRowState(state.progress, row) })
    }
    try {
      const rows = runSetup(plan, from, { ...deps.setup, signal: run.signal })
      // `runSetup` and the seam yield nothing once the signal aborts.
      for await (const row of seamRows(rows, plan, run.signal)) land(row)
    } catch {
      if (run.signal.aborted) return
      // Never the error's own text: it may carry what Cloudflare echoed.
      land({
        row: last?.row ?? from,
        state: 'failed',
        code: 'other',
        message: CHECK_WORDS.other,
      })
    }
    if (run.signal.aborted) return
    set({ running: false })
    if (last?.state === 'failed') {
      resume = { plan, from: last.row }
      return
    }
    // `runSetup` stops at the first failure, else after row 6.
    if (last === undefined) return
    api = null
    set({ done: true })
    await deps.onDone?.()
  }

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    start: async (raw) => {
      if (!idle()) return
      const token = raw.trim()
      if (setupTokenState(token) !== 'ok') return
      api = createCfApi(token, deps.cf ?? {})
      await look()
    },
    checkAgain: look,
    change: () => {
      round = {}
      stopRun()
      api = null
      set({
        step: 1,
        checking: false,
        stop: undefined,
        discovery: undefined,
        progress: PENDING_PROGRESS,
        running: false,
        done: false,
      })
    },
    setAddress: (address) => {
      if (!idle()) return
      const accountId = address.accountId ?? state.accountId
      set({
        accountId,
        first:
          address.first === undefined
            ? state.first
            : tidySubdomain(address.first),
        zone: pickZone(state.discovery, accountId, address.zone ?? state.zone),
      })
    },
    run: async () => {
      const { discovery, accountId, first, zone } = state
      if (api === null || discovery === undefined || !idle()) return
      const zoneNow = addressView(discovery, accountId).active.find(
        (z) => z.name === zone,
      )
      if (zoneNow === undefined || subdomainError(first) !== undefined) return
      const target = setupTarget(discovery, accountId, first, zoneNow.name)
      set({ progress: PENDING_PROGRESS })
      await go(
        {
          api,
          tokenId: discovery.tokenId,
          bucketWriteGroupId: discovery.bucketWriteGroupId,
          accountId,
          zone: zoneNow,
          host: target.host,
          bucket: target.bucket,
          origin: deps.origin ?? location.origin,
          memory: {},
        },
        1,
      )
    },
    retry: async () => {
      const failed = resume
      if (failed === null || !idle()) return
      await go(failed.plan, failed.from)
    },
    cancel: () => {
      // Also step 3's Change after a failed row (the old screen's `toStep2`).
      if (state.step !== 3) return
      stopRun()
      set({ step: 2, running: false, progress: PENDING_PROGRESS })
    },
  }
}
