import { type ReactNode, type RefObject, useContext, useEffect, useLayoutEffect, useState } from "react"
import { Group, InputContext, TextField as AriaTextField } from "react-aria-components"
import { FailBlock } from "../../finish/FailBlock/FailBlock"
import { Button } from "../../ui/Button/Button"
import { Field, rootClass } from "../../ui/Field/Field"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { AddressField } from "../AddressField/AddressField"
import { FormFoot } from "../FormFoot/FormFoot"
import { type RunRow, SETUP, type SetupStop } from "../hosting"
import { OutCommand, OutLink } from "../OutLink/OutLink"
import { SetupRun } from "../SetupRun/SetupRun"
import { SetupStep, SetupSteps } from "../SetupSteps/SetupSteps"
import "../KeyForm/KeyForm.css"
import "../ReadRows/ReadRows.css"

/** The ids focus goes to, from the section's. */
export type SetupFocus = "token" | "address" | "stop" | "continue" | "retry"

/** Where each command that leaves for Cloudflare goes. */
export interface SetupHrefs {
  create: string
  signUp: string
  turnOn: string
  addDomain: string
  buyDomain: string
}

export interface SetupWayViewProps {
  /** The step in hand. */
  step: 1 | 2 | 3
  /** A step checks or the run goes: the fields read only, the step's button busy. */
  checking: boolean
  /** Why the setup stopped, while it stands (failed) or is checked again. */
  stop?: SetupStop | undefined
  /** Step 1's check failed in a way the kit's stops do not name: rd-finish's fail block over the foot, with these
   *  words (as `refused` draws its own). */
  fail?: { head: string; reason: string } | undefined
  /** Step 1's result once it is done (`accountWords(name)`). */
  account?: string | undefined
  /** Step 1's stop for no domain, its third paragraph (`waitingWords(domain)`). */
  waiting?: string | undefined
  /** Step 2's address: the first part typed and the domain picked from the account's. */
  first: string
  domain: string
  domains: readonly string[]
  /** The first part has the wrong shape: step 2's message in the lines' place. */
  firstWrong: boolean
  /** The address is right: `Set up hosting` on. */
  addressRight: boolean
  /** What the address comes to: the site, its bucket and whether the bucket is there already. */
  lines: { site: string; bucket: string; there: boolean }
  /** Step 2's result once it is done: the site set up. */
  site: string
  /** The run's six rows, the one at work, and the reason under it once it failed. */
  rows: readonly RunRow[]
  at: number
  reason?: string | undefined
  hrefs: SetupHrefs
  /** The setup token's field while it is drawn: what is typed lives in it only. */
  tokenRef: RefObject<HTMLInputElement | null>
  /** The token the field opens with (a scenario's), and whether its shape is checked at once. */
  tokenAtStart?: string | undefined
  tokenChecked?: boolean | undefined
  /** Whether a token has the right shape (`Continue` on; its message once the field is left). */
  tokenRight: (token: string) => boolean
  /** The ids focus goes to. */
  idOf: (name: SetupFocus) => string
  /** `Continue` on step 1 and `Check again` on a stop: the token is read from `tokenRef` by whoever checks. */
  onCheck: () => void
  onChangeAccount: () => void
  onFirst: (value: string) => void
  onFirstLeave: () => void
  onDomain: (domain: string) => void
  onSetUp: () => void
  /** Step 3 failed: `Cancel` and step 2's `Change` go back to the address. */
  onChangeAddress: () => void
  onRetry: () => void
  /** The link to the keys typed by hand under the steps; none, no link. */
  swap?: (() => void) | undefined
}

/** A stop's head: what did not happen (the first of its sentences). */
const headOf = (stop: SetupStop) => SETUP.stops[stop][0] ?? ""

interface TokenFieldProps {
  id: string
  message: string | undefined
  hint: string | undefined
  isReadOnly: boolean
  atStart: string | undefined
  onChange: (value: string) => void
  onBlur: () => void
}

/** The setup token's row: `TextField`'s look and wiring (label, hint, message, wrong, read only), but the input is a
 *  native uncontrolled one, as `KeyForm`'s secret. React Aria's field keeps its value in state and React mirrors a
 *  controlled value into the `value` attribute, so the token would sit in the markup; here it lives in the element
 *  only. */
function TokenField({ id, message, hint, isReadOnly, atStart, onChange, onBlur }: TokenFieldProps) {
  const wrong = message !== undefined
  return (
    <AriaTextField
      validationBehavior="aria"
      id={id}
      type="password"
      autoComplete="off"
      isReadOnly={isReadOnly}
      isInvalid={wrong}
      onBlur={onBlur}
      className={rootClass("pk-textfield", "pk-set-secret")}
    >
      <Field label={SETUP.one.token} hint={hint} message={message} size={28}>
        <Group role="presentation" className="pk-fld" data-size={28} isInvalid={wrong}>
          <TokenInput atStart={atStart} onChange={onChange} />
          {wrong ? <Icon name="tri" className="pk-fld-wrong" /> : null}
        </Group>
      </Field>
    </AriaTextField>
  )
}

/** The field's input props from React Aria without its value and its change handler (both would hold the token). */
function TokenInput({ atStart, onChange }: Pick<TokenFieldProps, "atStart" | "onChange">) {
  const context = useContext(InputContext) as (Record<string, unknown> & { ref?: (el: HTMLInputElement | null) => void }) | null
  const { value: _value, defaultValue: _defaultValue, onChange: _onChange, ref: wire, ...aria } = context ?? {}
  const [own, setOwn] = useState<HTMLInputElement | null>(null)
  useLayoutEffect(() => {
    if (own && atStart !== undefined) own.value = atStart
  }, [own, atStart])
  return (
    <input
      {...aria}
      ref={(el) => {
        setOwn(el)
        wire?.(el)
      }}
      className="pk-fld-input"
      placeholder={SETUP.one.placeholder}
      onChange={(e) => {
        onChange(e.target.value)
      }}
    />
  )
}

type TokenProps = Pick<
  SetupWayViewProps,
  "checking" | "stop" | "fail" | "hrefs" | "tokenRef" | "tokenAtStart" | "tokenChecked" | "tokenRight" | "idOf" | "onCheck"
>

/** Step 1 at rest (hand-off 4.5 `14c`, `50` fig 1): the sentence, the two ways to Cloudflare, the setup token
 *  (an uncontrolled password field: what is typed never reaches state; only whether its shape is right does),
 *  the foot with `Continue`. Wrong shape: the field's message once it is left, checked again on every change while
 *  wrong. Checking: the field read only, `Continue` busy. Refused: rd-finish's fail block over the foot. */
function TokenForm({ checking, stop, fail, hrefs, tokenRef, tokenAtStart, tokenChecked, tokenRight, idOf, onCheck }: TokenProps) {
  const id = idOf("token")
  const [right, setRight] = useState(() => tokenRight(tokenAtStart ?? ""))
  const [wrong, setWrong] = useState(
    () => tokenChecked === true && tokenAtStart !== undefined && !tokenRight(tokenAtStart),
  )
  // the token's field while it is drawn: the caller reads what is typed from it at the press
  useEffect(() => {
    tokenRef.current = document.getElementById(id) as HTMLInputElement | null
    return () => {
      tokenRef.current = null
    }
  }, [tokenRef, id])
  const block = checking
    ? undefined
    : stop === "refused"
      ? { head: headOf("refused"), reason: SETUP.stops.refused[1] }
      : fail
  return (
    <>
      <p>{SETUP.one.lead}</p>
      <div className="pk-set-step-cmds">
        <OutCommand href={hrefs.create}>
          {SETUP.one.create}
        </OutCommand>
        <OutLink href={hrefs.signUp}>{SETUP.one.signUp}</OutLink>
      </div>
      <TokenField
        id={id}
        message={wrong ? SETUP.one.wrong : undefined}
        hint={wrong ? undefined : SETUP.one.hint}
        isReadOnly={checking}
        atStart={tokenAtStart}
        onChange={(value) => {
          setRight(tokenRight(value))
          if (wrong) setWrong(value.trim() !== "" && !tokenRight(value))
        }}
        onBlur={() => {
          if (checking) return
          const value = tokenRef.current?.value ?? ""
          setWrong(value.trim() !== "" && !tokenRight(value))
        }}
      />
      {block ? <FailBlock head={block.head} reason={block.reason} /> : null}
      <FormFoot {...(!block && { note: SETUP.one.foot })}>
        <Button
          id={idOf("continue")}
          form="main"
          size={28}
          isDisabled={!checking && !right}
          isPending={checking}
          onPress={() => {
            onCheck()
            // whoever checks may empty the field as it reads it: `Continue` follows what is left
            setRight(tokenRight(tokenRef.current?.value ?? ""))
          }}
        >
          {checking ? SETUP.checking : SETUP.one.next}
        </Button>
      </FormFoot>
    </>
  )
}

/** A step that stops (hand-off 4.5 `51` figs 2, 4): rd-finish's fail block, then its commands 10 under and 24 in;
 *  `Check again` busy while it checks, the others off. */
function Stop({
  checking,
  idOf,
  head,
  reason,
  out,
  onCheck,
}: {
  checking: boolean
  idOf: SetupWayViewProps["idOf"]
  head: string
  reason: ReactNode
  out: readonly (readonly [string, string])[]
  onCheck: () => void
}) {
  return (
    <>
      <FailBlock head={head} reason={reason} />
      <div className="pk-set-step-cmds">
        {out.map(([words, href], i) => (
          <OutCommand key={words} {...(i === 0 && { id: idOf("stop") })} href={href} isDisabled={checking}>
            {words}
          </OutCommand>
        ))}
        <Button size={28} isPending={checking} onPress={onCheck}>
          {checking ? SETUP.checking : SETUP.checkAgain}
        </Button>
      </div>
    </>
  )
}

/** Setting up in steps (Designer spec rd-settings 4.4; hand-off 4.5 `14c`, `51`): three steps, the one in hand
 *  open. Step 1 takes the setup token (or stops: refused, R2 off); step 2 the site's address (or stops: no
 *  domain); step 3 runs its six rows: running, `Keep this page open…` and no button; failed, the reason under its row,
 *  `Cancel` (back to step 2) and `Try again` (on from that row). Under the steps, 16 px, the link to the keys typed
 *  by hand, gone while the run goes. Every value by props; the shapes, the clocks and the focus are the caller's. */
export function SetupWayView(props: SetupWayViewProps) {
  const { step, checking, stop, account, waiting, first, domain, domains, firstWrong, addressRight, lines } = props
  const { site, rows, at, reason, hrefs, idOf, onCheck, swap } = props
  const failed = reason !== undefined
  const running = step === 3 && checking
  const said = checking ? (step === 1 ? SETUP.one.said : step === 2 ? SETUP.two.said : SETUP.three.said) : ""
  const t = SETUP.three
  return (
    <>
      <SetupSteps label={SETUP.list}>
        <SetupStep
          n={1}
          title={step === 1 ? SETUP.one.title : SETUP.one.done}
          state={step === 1 ? "now" : "done"}
          {...(account !== undefined && { result: account })}
          {...(step === 2 && { onChange: props.onChangeAccount })}
          changeOff={checking}
          changeLabel={SETUP.change}
        >
          {stop === "r2off" ? (
            <Stop
              checking={checking}
              idOf={idOf}
              head={headOf("r2off")}
              reason={SETUP.stops.r2off[1]}
              out={[[SETUP.one.turnOn, hrefs.turnOn]]}
              onCheck={onCheck}
            />
          ) : (
            <TokenForm
              checking={checking}
              stop={stop}
              fail={props.fail}
              hrefs={hrefs}
              tokenRef={props.tokenRef}
              tokenAtStart={props.tokenAtStart}
              tokenChecked={props.tokenChecked}
              tokenRight={props.tokenRight}
              idOf={idOf}
              onCheck={onCheck}
            />
          )}
        </SetupStep>
        <SetupStep
          n={2}
          title={step === 3 ? SETUP.two.done : SETUP.two.title}
          state={step === 2 ? "now" : step === 3 ? "done" : "later"}
          result={site}
          {...(step === 3 && failed && { onChange: props.onChangeAddress })}
          changeLabel={SETUP.change}
        >
          {stop === "nozone" ? (
            <Stop
              checking={checking}
              idOf={idOf}
              head={headOf("nozone")}
              reason={
                waiting === undefined ? (
                  SETUP.stops.nozone[1]
                ) : (
                  <>
                    {SETUP.stops.nozone[1]}
                    <br />
                    {waiting}
                  </>
                )
              }
              out={[
                [SETUP.two.addDomain, hrefs.addDomain],
                [SETUP.two.buyDomain, hrefs.buyDomain],
              ]}
              onCheck={onCheck}
            />
          ) : (
            <>
              <AddressField
                label={SETUP.two.label}
                firstLabel={SETUP.two.first}
                domainLabel={SETUP.two.domain}
                id={idOf("address")}
                first={first}
                domain={domain}
                domains={domains}
                {...(firstWrong && { message: SETUP.two.wrong })}
                lines={[
                  <>
                    Your site: https://{lines.site}. Leave the first part empty to use {domain} itself.
                  </>,
                  lines.there ? (
                    <>
                      Kept in the R2 bucket <code>{lines.bucket}</code>, which is there already.
                    </>
                  ) : (
                    <>
                      Kept in a new R2 bucket, <code>{lines.bucket}</code>.
                    </>
                  ),
                ]}
                onFirst={props.onFirst}
                onLeave={props.onFirstLeave}
                onDomain={props.onDomain}
              />
              <FormFoot note={SETUP.two.foot}>
                <Button form="main" size={28} isDisabled={!addressRight} onPress={props.onSetUp}>
                  {SETUP.two.next}
                </Button>
              </FormFoot>
            </>
          )}
        </SetupStep>
        <SetupStep n={3} title={t.title} state={step === 3 ? "now" : "later"}>
          <SetupRun label={t.list} rows={rows} at={at} {...(failed && { reason })} words={t.word} />
          <FormFoot note={failed ? t.failed : t.running}>
            {failed ? (
              <>
                <Button size={28} onPress={props.onChangeAddress}>
                  {t.cancel}
                </Button>
                <Button id={idOf("retry")} form="main" size={28} onPress={props.onRetry}>
                  {t.retry}
                </Button>
              </>
            ) : null}
          </FormFoot>
        </SetupStep>
      </SetupSteps>
      {running || !swap ? null : (
        <p className="pk-set-swap">
          <Link onPress={swap}>
            {SETUP.swap}
          </Link>
        </p>
      )}
      <span className="pk-set-said" role="status">
        {said}
      </span>
    </>
  )
}
