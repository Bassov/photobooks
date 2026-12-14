import { CHECK_TIMEOUT_MS } from '../../publish/checkConnection'
import {
  forgetCredentials,
  loadHostingSummary,
  type CheckCode,
  type HostingStatus,
  type HostingSummary,
} from '../../publish/credentials'
import {
  connectHosting,
  recheckHosting,
  type CheckResult,
  type HostingDeps,
} from '../../publish/hosting'
import { r2FailureMessage } from '../../publish/r2Errors'
import {
  validateHostingForm,
  type HostingField,
  type HostingInput,
} from '../hostingForm'
import { checkGate } from './hostingTestApi'
import { CHECK_WORDS } from './hostingWords'

/* Settings → Hosting, the key's four pictures (rd-prod-w7 P45a; today's logic of the old `HostingSection.tsx`).
   The R2 secret is only `connect`'s argument: it never enters the state. */

type KeysPhase = 'none' | 'checking' | 'connected' | 'failed'

/** The way that opens with no key: setup first, and after Forget the way the key came from. */
type KeysWay = 'setup' | 'manual'

interface KeysCore {
  /** The stored summary has been read once. */
  loaded: boolean
  phase: KeysPhase
  summary: HostingSummary | null
  /** The form for a new key over the kept one is open. */
  replacing: boolean
  way: KeysWay
}

interface KeysFailure {
  code: CheckCode
  message: string
  /** Fields the failed check outlines (a failed connect only). */
  fields: readonly HostingField[]
}

type KeysState = KeysCore & Partial<KeysFailure>

type ConnectOutcome =
  { ok: true } | { ok: false; errors: Partial<Record<HostingField, string>> }

export interface KeysMachine {
  getState: () => KeysState
  subscribe: (listener: () => void) => () => void
  load: () => Promise<void>
  /** Validates the five fields first; a wrong shape never reaches the check. */
  connect: (values: HostingInput) => Promise<ConnectOutcome>
  recheck: () => Promise<void>
  forget: () => Promise<void>
  replace: () => void
  cancelReplace: () => void
  setWay: (way: KeysWay) => void
}

/** A right shape: the check went (or one was going already). */
const STARTED: ConnectOutcome = { ok: true }

/** Fields to outline per code, as `checkConnection` rings them. */
const FIELDS: Partial<Record<CheckCode, readonly HostingField[]>> = {
  key: ['accessKeyId', 'secretAccessKey'],
  bucket: ['accountId', 'bucket'],
}

function phaseOf(summary: HostingSummary | null): KeysPhase {
  if (summary === null) return 'none'
  return summary.status?.ok === false ? 'failed' : 'connected'
}

function statusFailure(
  summary: HostingSummary | null,
): KeysFailure | undefined {
  const status = summary?.status
  return status?.ok === false
    ? { code: status.code, message: status.message, fields: [] }
    : undefined
}

export function createKeysMachine(deps: HostingDeps = {}): KeysMachine {
  const listeners = new Set<() => void>()
  let core: KeysCore = {
    loaded: false,
    phase: 'none',
    summary: null,
    replacing: false,
    way: 'setup',
  }
  let failure: KeysFailure | undefined
  let state: KeysState = core

  /** `patch` onto the core; the failure is replaced (none unless given). */
  const set = (patch: Partial<KeysCore>, next?: KeysFailure) => {
    core = { ...core, ...patch }
    failure = next
    state = { ...core, ...failure }
    for (const listener of listeners) listener()
  }

  const busy = () => state.phase === 'checking'

  const readSummary = () => loadHostingSummary(deps.indexedDB).catch(() => null)

  const now = () => (deps.now ?? (() => new Date()))().getTime()

  /** The seam's answer for a check, in the real check's words. */
  const answered = (
    code: CheckCode,
    bucket: string,
    mode: 'connect' | 'recheck',
  ) =>
    r2FailureMessage(
      { code },
      {
        accountId: '',
        bucket,
        accessKeyId: '',
        secretAccessKey: '',
        publicBaseUrl: '',
      },
      mode,
      CHECK_TIMEOUT_MS,
    )

  const check = async (
    values: Parameters<typeof connectHosting>[0],
  ): Promise<CheckResult> => {
    const held = await checkGate()
    if (held !== undefined) {
      return {
        ok: false,
        code: held,
        message: answered(held, values.bucket, 'connect'),
        fields: FIELDS[held] ?? [],
      }
    }
    return connectHosting(values, deps).catch((): CheckResult => ({
      ok: false,
      code: 'other',
      message: CHECK_WORDS.notStored,
      fields: [],
    }))
  }

  const recheckStatus = async (
    summary: HostingSummary,
  ): Promise<HostingStatus | null> => {
    const held = await checkGate()
    if (held !== undefined) {
      return {
        checkedAtMs: now(),
        ok: false,
        code: held,
        message: answered(held, summary.bucket, 'recheck'),
      }
    }
    return recheckHosting(deps).catch((): HostingStatus => ({
      checkedAtMs: now(),
      ok: false,
      code: 'other',
      message: CHECK_WORDS.other,
    }))
  }

  /** The summary as stored: its phase, the form closed. */
  const settle = (summary: HostingSummary | null) => {
    set(
      { loaded: true, phase: phaseOf(summary), summary, replacing: false },
      statusFailure(summary),
    )
  }

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    load: async () => {
      const summary = await readSummary()
      // A check started meanwhile owns the state.
      if (busy()) return
      settle(summary)
    },
    connect: async (values) => {
      const checked = validateHostingForm(values)
      if (!checked.ok) return { ok: false, errors: checked.errors }
      if (busy()) return STARTED
      set({ phase: 'checking' })
      const result = await check(checked.value)
      if (result.ok) settle(await readSummary())
      else {
        set(
          { phase: 'failed' },
          { code: result.code, message: result.message, fields: result.fields },
        )
      }
      return STARTED
    },
    recheck: async () => {
      const summary = state.summary
      if (summary === null || busy()) return
      set({ phase: 'checking' })
      const status = await recheckStatus(summary)
      if (status === null) {
        settle(null)
        return
      }
      const next = { ...summary, status }
      set({ phase: phaseOf(next), summary: next }, statusFailure(next))
    },
    forget: async () => {
      if (busy()) return
      const way = state.summary?.origin === 'setup' ? 'setup' : 'manual'
      await forgetCredentials(deps.indexedDB)
      set({ phase: 'none', summary: null, replacing: false, way })
    },
    replace: () => {
      if (state.summary === null || busy()) return
      set({ phase: 'none', replacing: true })
    },
    cancelReplace: () => {
      if (busy()) return
      set(
        { phase: phaseOf(state.summary), replacing: false },
        statusFailure(state.summary),
      )
    },
    setWay: (way) => {
      set({ way }, failure)
    },
  }
}
