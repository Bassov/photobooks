import { FailBlock } from "../../finish/FailBlock/FailBlock"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { FormFoot } from "../FormFoot/FormFoot"
import { HOST, type HostPhase, type KeyField, type KeyValues } from "../hosting"
import { KeyForm } from "../KeyForm/KeyForm"
import "../ReadRows/ReadRows.css"

/** A field's message of the wrong shape, as it stands. */
export type KeyMessages = Partial<Record<KeyField, string>>

export interface KeysWayViewProps {
  /** What the form holds (everything but the secret, which lives in its own field only). */
  values: KeyValues
  /** The fields' messages of the wrong shape. */
  messages: KeyMessages
  /** The fields a failed check outlines. */
  outlined: readonly KeyField[]
  /** `checking`: the fields read only and `Connect` busy; `failed`: no note in the foot. */
  phase: HostPhase
  /** A failed check: rd-finish's fail block over the foot. */
  failed?: { head: string; reason: string } | undefined
  /** Every field right: `Connect` on. */
  ready: boolean
  /** The ids of the fields, from the section's (focus goes to them, the secret is read from its own). */
  idOf: (field: KeyField) => string
  /** `Connect`'s id (focus goes to it when a failure outlines nothing). */
  connectId: string
  /** The secret the field opens with (a scenario's), never kept in state. */
  secretAtStart?: string | undefined
  onChange: (field: KeyField, value: string) => void
  onLeave: (field: KeyField) => void
  /** `Connect`: the secret is read from its field by whoever checks. */
  onConnect: () => void
  /** Replacing a kept key: `Cancel` before `Connect`. */
  onCancel?: (() => void) | undefined
  /** The link to the other way under the form; none while a kept key is replaced. */
  swap?: (() => void) | undefined
}

/** The keys typed by hand (Designer spec rd-settings 4.4; hand-off 4.3, 4.4; `14d`, `50` figs 3, 5, 6): the form,
 *  a failed check's block, the foot with `Connect` (and `Cancel` over a kept key), the link to the other way and the
 *  hidden status line. Every value by props; the shapes, the check and the focus are the caller's. */
export function KeysWayView({
  values,
  messages,
  outlined,
  phase,
  failed,
  ready,
  idOf,
  connectId,
  secretAtStart,
  onChange,
  onLeave,
  onConnect,
  onCancel,
  swap,
}: KeysWayViewProps) {
  const checking = phase === "checking"
  return (
    <>
      <KeyForm
        values={values}
        messages={messages}
        outlined={outlined}
        readOnly={checking}
        idOf={idOf}
        {...(secretAtStart !== undefined && { secretAtStart })}
        onChange={onChange}
        onLeave={onLeave}
      />
      {failed ? <FailBlock head={failed.head} reason={failed.reason} /> : null}
      <FormFoot {...(phase !== "failed" && { note: HOST.foot })}>
        {onCancel ? (
          <Button size={28} isDisabled={checking} onPress={onCancel}>
            {HOST.kept.cancel}
          </Button>
        ) : null}
        <Button
          id={connectId}
          form="main"
          size={28}
          isDisabled={!checking && !ready}
          isPending={checking}
          onPress={onConnect}
        >
          {checking ? HOST.checking : HOST.connect}
        </Button>
      </FormFoot>
      {swap ? (
        <p className="pk-set-swap">
          <Link onPress={swap}>
            {HOST.swap}
          </Link>
        </p>
      ) : null}
      <span className="pk-set-said" role="status">
        {checking ? HOST.said.checking : ""}
      </span>
    </>
  )
}
