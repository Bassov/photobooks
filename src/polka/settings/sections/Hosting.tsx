import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { KeysMachine } from '../../../editor/hosting/keysMachine'
import {
  corsOf,
  HelpCard,
  HOST,
  KeptKey,
  type KeyField,
  type KeyMessages,
  type KeyValues,
  KeysWayView,
} from '../../kitSettings'
import {
  failedBlock,
  formValues,
  isReady,
  keptView,
  markedBy,
  messagesOf,
  outlinedBy,
  secretIsRight,
  shapeWords,
  tidied,
  toInput,
  TOKEN_NAME,
  whyOf,
  withMessage,
} from '../hostingModel'
import { SetupHost } from '../SetupHost'
import { useKeys } from '../useKeys'

type KeysState = ReturnType<KeysMachine['getState']>

interface Ids {
  idOf: (field: KeyField) => string
  connect: string
  check: string
  replace: string
  /** The setup way's token field (`SetupHost` built on the section's id base). */
  token: string
}

/** The help card in the page's card column (the kit's `SettingsPage` `card` slot, `.pk-set-card`), which the
 *  Settings screen leaves empty: found from a mark in the section's column. */
function HelpCardHost({ marked }: { marked: number }) {
  const [home, setHome] = useState<HTMLElement | null>(null)
  const mark = (el: HTMLElement | null) => {
    if (el) setHome(el.closest<HTMLElement>('.pk-set'))
  }
  return (
    <>
      <span ref={mark} hidden />
      {home
        ? createPortal(
            <div className="pk-set-card">
              <HelpCard cors={corsOf(location.origin)} marked={marked} />
            </div>,
            home,
          )
        : null}
    </>
  )
}

interface KeyWayProps {
  state: KeysState
  keys: KeysMachine
  ids: Ids
}

/** The keys typed by hand, with no key kept or over a kept one (`Replace key…`). The shapes are said when a field
 *  is left; `Connect` follows them on every change. The secret lives in its own uncontrolled field only: read once
 *  at `Connect` and handed to the machine; state holds only whether its shape is right. A failed check leaves it
 *  in the field; the form goes (and the field with it) once connected or when Hosting is left. */
function KeyWay({ state, keys, ids }: KeyWayProps) {
  const { phase, code, message, replacing } = state
  const [values, setValues] = useState<KeyValues>(() =>
    formValues(state.summary, replacing),
  )
  const [messages, setMessages] = useState<KeyMessages>({})
  const [outlined, setOutlined] = useState<readonly KeyField[]>(() =>
    phase === 'failed' ? outlinedBy(code) : [],
  )
  const [secretRight, setSecretRight] = useState(false)
  const checking = phase === 'checking'

  // over a kept key the access key ID takes focus (the kit's Replace)
  useEffect(() => {
    if (replacing) document.getElementById(ids.idOf('key'))?.focus()
    // once, as the form opens: the form is keyed by `replacing`, the ids are the section's
  }, [ids, replacing])

  // a check that failed: its fields outlined, focus on the first of them, or on `Connect`
  const was = useRef(phase)
  useEffect(() => {
    const before = was.current
    was.current = phase
    if (before !== 'checking' || phase !== 'failed') return
    const fields = outlinedBy(code)
    setOutlined(fields)
    const first = fields[0]
    document
      .getElementById(first === undefined ? ids.connect : ids.idOf(first))
      ?.focus()
  }, [phase, code, ids])

  const secretField = () =>
    document.getElementById(ids.idOf('secret')) as HTMLInputElement | null

  const change = (field: KeyField, value: string) => {
    if (field === 'secret') setSecretRight(secretIsRight(value))
    else setValues((v) => ({ ...v, [field]: value }))
    // an outline goes when its field changes; a message goes as soon as the value is right
    setOutlined((o) => o.filter((f) => f !== field))
    if (messages[field] !== undefined) {
      setMessages((m) => withMessage(m, field, shapeWords(field, value)))
    }
  }

  const leave = (field: KeyField) => {
    if (checking) return
    if (field === 'secret') {
      const said = shapeWords('secret', secretField()?.value ?? '')
      setMessages((m) => withMessage(m, 'secret', said))
      return
    }
    const next = tidied(values, field)
    setValues(next)
    setMessages((m) => withMessage(m, field, shapeWords(field, next[field])))
  }

  const connect = () => {
    setOutlined([])
    void keys
      .connect(toInput(values, secretField()?.value ?? ''))
      .then((outcome) => {
        if (!outcome.ok) setMessages(messagesOf(outcome.errors))
      })
  }

  const failed =
    phase === 'failed' ? failedBlock(code, message, values.bucket) : undefined
  return (
    <>
      <KeysWayView
        values={values}
        messages={messages}
        outlined={outlined}
        phase={phase}
        failed={failed}
        ready={isReady(values, secretRight)}
        idOf={ids.idOf}
        connectId={ids.connect}
        onChange={change}
        onLeave={leave}
        onConnect={connect}
        onCancel={replacing ? keys.cancelReplace : undefined}
        swap={
          replacing
            ? undefined
            : () => {
                keys.setWay('setup')
              }
        }
      />
      <HelpCardHost marked={phase === 'failed' ? markedBy(code) : 0} />
    </>
  )
}

/** The kept key's page: its state, the five read rows, `Check again`, `Replace key…`, `Forget key…`. */
function Kept({ state, keys, ids }: KeyWayProps) {
  const summary = state.summary
  if (summary === null) return null
  const view = keptView(summary, new Date())
  const why = state.phase === 'failed' ? whyOf(state.code) : undefined
  const said =
    state.phase === 'checking'
      ? HOST.said.checking
      : state.phase === 'connected'
        ? view.fresh
          ? HOST.said.setUp
          : HOST.said.connected
        : ''
  return (
    <>
      <KeptKey
        kept={view.kept}
        phase={state.phase}
        {...(why === undefined ? {} : { why })}
        bucket={view.bucket}
        checked={view.checked}
        tokenName={TOKEN_NAME}
        {...(view.fresh === undefined ? {} : { fresh: view.fresh })}
        checkId={ids.check}
        replaceId={ids.replace}
        onCheck={() => {
          void keys.recheck()
        }}
        onReplace={keys.replace}
        onForget={() => {
          void keys.forget()
        }}
      />
      <span className="pk-set-said" role="status">
        {said}
      </span>
    </>
  )
}

/** The control a step that ends on the kept key's page focuses, or none. */
function keptFocus(
  before: KeysState,
  state: KeysState,
  ids: Ids,
): string | null {
  // a setup that ended while the section stood, or a replace given up (`Cancel`, the kit's cancel): `Check again`
  if ((before.loaded && before.summary === null) || before.replacing) {
    return ids.check
  }
  if (before.phase !== 'checking') return null
  if (state.phase === 'connected') return ids.check
  return state.phase === 'failed' ? ids.replace : null
}

/** Focus after a step of the machine: connected or a replace given up → `Check again`; a kept key that failed →
 *  `Replace key…`; forgot → the first field of the way that opens, once the question's scrim has gone. */
function useStepFocus(state: KeysState, ids: Ids) {
  const was = useRef(state)
  useEffect(() => {
    const before = was.current
    was.current = state
    if (state.summary !== null && !state.replacing) {
      const to = keptFocus(before, state, ids)
      if (to !== null) document.getElementById(to)?.focus()
      return
    }
    if (before.summary === null || state.summary !== null) return
    // forgot: the first field of the way that opens (the setup's token, the keys' account)
    const first = state.way === 'setup' ? ids.token : ids.idOf('account')
    let frame = 0
    const wait = () => {
      frame = requestAnimationFrame(
        document.querySelector('.pk-scrim')
          ? wait
          : () => document.getElementById(first)?.focus(),
      )
    }
    wait()
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [state, ids])
}

/** Hosting's column (Designer Spec rd-prod-w7 §7 P45b, P45c; kit `settings-hosting`, `settings-hosting-setup`):
 *  with no key kept, the way the keys machine names (setup first; after `Forget key`, the way the key came from),
 *  each with the link to the other; over a kept key being replaced, the keys typed by hand; else the kept key's
 *  page. */
export function Hosting() {
  const { state, keys } = useKeys()
  const base = useId()
  const [ids] = useState<Ids>(() => ({
    idOf: (field) => `${base}-${field}`,
    connect: `${base}-connect`,
    check: `${base}-check`,
    replace: `${base}-replace`,
    token: `${base}-token`,
  }))
  useStepFocus(state, ids)
  if (!state.loaded) return null
  if (state.summary !== null && !state.replacing) {
    return <Kept state={state} keys={keys} ids={ids} />
  }
  if (!state.replacing && state.way === 'setup') {
    return (
      <SetupHost
        idBase={base}
        swap={() => {
          keys.setWay('manual')
        }}
      />
    )
  }
  return (
    <KeyWay
      key={state.replacing ? 'replace' : 'new'}
      state={state}
      keys={keys}
      ids={ids}
    />
  )
}
