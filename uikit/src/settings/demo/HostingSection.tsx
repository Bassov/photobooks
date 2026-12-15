import { useEffect, useId, useRef, useState } from "react"
import { FailBlock } from "../../finish/FailBlock/FailBlock"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { FormFoot } from "../FormFoot/FormFoot"
import { HelpCard } from "../HelpCard/HelpCard"
import { KeptKey } from "../KeptKey/KeptKey"
import { SetupWay } from "./SetupWay"
import { KeyForm } from "../KeyForm/KeyForm"
import {
  allRight,
  checkedWhen,
  CORS,
  EMPTY_KEYS,
  formValues,
  HOST,
  type Hosting,
  type HostingStart,
  isRight,
  KEY_FIELDS,
  type KeyField,
  type KeyValues,
  markedBy,
  normalise,
  outlinedBy,
  SAMPLE_KEYS,
  shapeOf,
  showsKept,
  TOKEN_NAME,
  WHY,
} from "./hosting"

type Messages = Partial<Record<KeyField, string>>

/** The messages of a scenario that opens with its shapes checked (HK03). */
function messagesAt(start: HostingStart | undefined): Messages {
  if (!start?.shapes) return {}
  const values = { ...(start.values ?? EMPTY_KEYS), secret: start.secret ?? "" }
  const out: Messages = {}
  for (const f of KEY_FIELDS) {
    const m = shapeOf(f, values[f])
    if (m) out[f] = m
  }
  return out
}

/** The page's card while the keys are typed (none on the connected page, none in steps). */
export function hostingCard({ state }: Hosting) {
  if (state.way !== "keys" || showsKept(state)) return undefined
  return <HelpCard cors={CORS} marked={state.phase === "failed" ? markedBy(state.why) : 0} />
}

interface KeyWayProps {
  hosting: Hosting
  start: HostingStart | undefined
  idOf: (field: KeyField) => string
  connectId: string
}

/** The keys typed by hand, not connected or replacing a kept key (Designer spec rd-settings 4.4; hand-off 4.3,
 *  4.4; `14d`, `50` figs 3, 5, 6). The shapes are checked when a field is left; `Connect` follows them on every
 *  change. While checking the fields are read only and `Connect` is busy. A failure stands as rd-finish's fail
 *  block over the foot, its reason's fields outlined, focus on the first of them (or on `Connect`). The secret is
 *  read from its field on `Connect` and emptied; only whether it is right reaches state. Over a kept key
 *  (`Replace key…`) the account, bucket and address are filled in, the two key fields empty, `Cancel` stands
 *  before `Connect` and the link to the other way is not shown. */
function KeyWay({ hosting, start, idOf, connectId }: KeyWayProps) {
  const { phase, why, replacing, round } = hosting.state
  const first = round === 0 && replacing !== true
  const [values, setValues] = useState<KeyValues>(() => formValues(hosting.state, start))
  const [messages, setMessages] = useState<Messages>(() => (first ? messagesAt(start) : {}))
  const [outlined, setOutlined] = useState<readonly KeyField[]>(phase === "failed" && why ? outlinedBy(why) : [])
  const [secretRight, setSecretRight] = useState(() => first && isRight("secret", start?.secret ?? ""))
  const checking = phase === "checking"

  // a check that failed: its fields outlined, focus on the first of them, or on `Connect` (spec 4.4)
  const was = useRef(phase)
  useEffect(() => {
    const before = was.current
    was.current = phase
    if (before !== "checking" || phase !== "failed" || !why) return
    const fields = outlinedBy(why)
    setOutlined(fields)
    document.getElementById(fields[0] ? idOf(fields[0]) : connectId)?.focus()
    // idOf and connectId follow the section's id, which does not change
  }, [phase, why])

  const secretInput = () => document.getElementById(idOf("secret")) as HTMLInputElement | null
  const valueOf = (field: KeyField) => (field === "secret" ? (secretInput()?.value ?? "") : values[field])

  const change = (field: KeyField, value: string) => {
    if (field === "secret") setSecretRight(isRight("secret", value))
    else setValues((v) => ({ ...v, [field]: value }))
    // an outline goes when its field changes; a message goes as soon as the value is right (spec 4.2)
    setOutlined((o) => o.filter((f) => f !== field))
    if (messages[field] !== undefined) setMessages((m) => ({ ...m, [field]: shapeOf(field, value) ?? undefined }))
  }

  const leave = (field: KeyField) => {
    if (checking) return
    const value = field === "secret" ? valueOf(field) : normalise(field, values[field])
    if (field !== "secret" && value !== values[field]) setValues((v) => ({ ...v, [field]: value }))
    setMessages((m) => ({ ...m, [field]: shapeOf(field, value) ?? undefined }))
  }

  const connect = () => {
    // the secret is read from its field here and goes nowhere (nothing is sent in the kit). A failed check
    // leaves it in the field, as `14d` draws it, with `Connect` on; once connected the form, and the field with
    // it, is gone (spec 4.4)
    void secretInput()?.value
    setOutlined([])
    hosting.check(values)
  }

  const right = allRight(values, secretRight)
  return (
    <>
      <KeyForm
        values={values}
        messages={messages}
        outlined={outlined}
        readOnly={checking}
        idOf={idOf}
        secretAtStart={first ? start?.secret : undefined}
        onChange={change}
        onLeave={leave}
      />
      {phase === "failed" && why ? <FailBlock head={WHY[why][0]} reason={WHY[why][1]} /> : null}
      <FormFoot note={phase === "failed" ? undefined : HOST.foot}>
        {replacing ? (
          <Button size={28} isDisabled={checking} onPress={hosting.cancel}>
            {HOST.kept.cancel}
          </Button>
        ) : null}
        <Button
          id={connectId}
          form="main"
          size={28}
          isDisabled={!checking && !right}
          isPending={checking}
          onPress={connect}
        >
          {checking ? HOST.checking : HOST.connect}
        </Button>
      </FormFoot>
      {replacing ? null : (
        <p className="pk-set-swap">
          <Link onPress={hosting.swap}>
            {HOST.swap}
          </Link>
        </p>
      )}
      <span className="pk-set-said" role="status">
        {checking ? HOST.said.checking : ""}
      </span>
    </>
  )
}

/** Hosting, the keys way (Designer spec rd-settings 4.4): the form while no key is kept or one is being replaced,
 *  else the connected page with Check again, Replace key… and Forget key…. Focus after a step of the machine:
 *  connected → `Check again`; a kept key that failed → `Replace key…`; Replace → `Access key ID`; Forget → the
 *  first field shown, once the question's scrim has gone. The steps way (not connected): `SetupWay`; a finished
 *  setup stands as the fresh connected page. The link under each way's form opens the other. */
export function HostingSection({ hosting, start }: { hosting: Hosting; start: HostingStart | undefined }) {
  const { state } = hosting
  const base = useId()
  const idOf = (field: KeyField) => `${base}-${field}`
  const connectId = `${base}-connect`
  const checkId = `${base}-check`
  const replaceId = `${base}-replace`

  useEffect(() => {
    const to = state.focus
    if (to === undefined) return
    const id = to === "check" ? checkId : to === "replace" ? replaceId : `${base}-${to}`
    let frame = 0
    const wait = () => {
      frame = requestAnimationFrame(
        document.querySelector(".pk-scrim") ? wait : () => document.getElementById(id)?.focus(),
      )
    }
    wait()
    return () => {
      cancelAnimationFrame(frame)
    }
    // the ids follow the section's id, which does not change
  }, [state.focusAt])

  if (showsKept(state))
    return (
      <>
        <KeptKey
          key={state.round}
          kept={state.kept}
          phase={state.phase}
          why={state.why}
          bucket={SAMPLE_KEYS.bucket}
          checked={checkedWhen(state)}
          tokenName={TOKEN_NAME}
          fresh={state.fresh}
          checkId={checkId}
          replaceId={replaceId}
          forgetting={state.round === 0 && start?.forgetting === true}
          onCheck={hosting.checkAgain}
          onReplace={hosting.replace}
          onForget={hosting.forget}
        />
        <span className="pk-set-said" role="status">
          {state.phase === "checking"
            ? HOST.said.checking
            : state.phase !== "connected"
              ? ""
              : state.fresh
                ? HOST.said.setUp
                : HOST.said.connected}
        </span>
      </>
    )
  if (state.way === "steps")
    return <SetupWay key={state.round} hosting={hosting} start={start} idOf={(name) => `${base}-${name}`} />
  return <KeyWay key={state.round} hosting={hosting} start={start} idOf={idOf} connectId={connectId} />
}
