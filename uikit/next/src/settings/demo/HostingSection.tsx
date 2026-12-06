import { useEffect, useId, useRef, useState } from "react"
import { FailBlock } from "../../finish/FailBlock/FailBlock"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { FormFoot } from "../FormFoot/FormFoot"
import { HelpCard } from "../HelpCard/HelpCard"
import { KeyForm } from "../KeyForm/KeyForm"
import {
  allRight,
  EMPTY_KEYS,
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
  shapeOf,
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

/** The page's card while the keys are typed (none once connected, none in steps). */
export function hostingCard({ state }: Hosting) {
  if (state.way !== "keys" || state.phase === "connected") return undefined
  return <HelpCard marked={state.phase === "failed" ? markedBy(state.why) : 0} />
}

/** Hosting, the keys typed by hand and not connected (Designer spec rd-settings 4.4; hand-off 4.3, 4.4; `14d`,
 *  `50` figs 3, 5). The shapes are checked when a field is left; `Connect` follows them on every change. While
 *  checking the fields are read only and `Connect` is busy. A failure stands as rd-finish's fail block over the
 *  foot, its reason's fields outlined, focus on the first of them (or on `Connect`). The secret is read from its
 *  field on `Connect` and emptied; only whether it is right reaches state. The connected page is T7, the steps T8. */
export function HostingSection({ hosting, start }: { hosting: Hosting; start: HostingStart | undefined }) {
  const { phase, why } = hosting.state
  const base = useId()
  const idOf = (field: KeyField) => `${base}-${field}`
  const connectId = `${base}-connect`
  const [values, setValues] = useState<KeyValues>(start?.values ?? EMPTY_KEYS)
  const [messages, setMessages] = useState<Messages>(() => messagesAt(start))
  const [outlined, setOutlined] = useState<readonly KeyField[]>(phase === "failed" && why ? outlinedBy(why) : [])
  const [secretRight, setSecretRight] = useState(() => isRight("secret", start?.secret ?? ""))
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
    // idOf and connectId follow `base`, which does not change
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
    hosting.check()
  }

  if (phase === "connected")
    return (
      <span className="pk-set-said" role="status">
        {HOST.said.connected}
      </span>
    )
  const right = allRight(values, secretRight)
  return (
    <>
      <KeyForm
        values={values}
        messages={messages}
        outlined={outlined}
        readOnly={checking}
        idOf={idOf}
        secretAtStart={start?.secret}
        onChange={change}
        onLeave={leave}
      />
      {phase === "failed" && why ? <FailBlock head={WHY[why][0]} reason={WHY[why][1]} /> : null}
      <FormFoot note={phase === "failed" ? undefined : HOST.foot}>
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
      <p className="pk-set-swap">
        <Link isDisabled={checking}>{HOST.swap}</Link>
      </p>
      <span className="pk-set-said" role="status">
        {checking ? HOST.said.checking : ""}
      </span>
    </>
  )
}
