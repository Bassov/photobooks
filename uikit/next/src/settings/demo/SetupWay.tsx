import { type ReactNode, useState } from "react"
import { FailBlock } from "../../finish/FailBlock/FailBlock"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { TextField } from "../../ui/TextField/TextField"
import { AddressField } from "../AddressField/AddressField"
import { FormFoot } from "../FormFoot/FormFoot"
import { OutCommand, OutLink } from "../OutLink/OutLink"
import { SetupRun } from "../SetupRun/SetupRun"
import { SetupStep, SetupSteps } from "../SetupSteps/SetupSteps"
import "../KeyForm/KeyForm.css"
import {
  addressLines,
  DOMAINS,
  firstRight,
  type Hosting,
  type HostingStart,
  runRows,
  SETUP,
  siteOf,
  tokenRight,
} from "./hosting"

interface WayProps {
  hosting: Hosting
  start: HostingStart | undefined
  /** The ids focus goes to (`token`, `address`, `stop`, `continue`, `retry`), from the section's. */
  idOf: (name: "token" | "address" | "stop" | "continue" | "retry") => string
}

/** Step 1 at rest (hand-off 4.5 `14c`, `50` fig 1): the sentence, the two ways to Cloudflare, the setup token
 *  (an uncontrolled password field: what is typed never reaches state; only whether its shape is right does),
 *  the foot with `Continue`. Wrong shape: the field's message once it is left, checked again on every change while
 *  wrong. Checking: the field read only, `Continue` busy. Refused: rd-finish's fail block over the foot. */
function TokenForm({ hosting, start, idOf }: WayProps) {
  const { phase, stop, round, focusAt } = hosting.state
  const checking = phase === "checking"
  // the scenario's token fills the field once, before any step of the machine: opened again by `Change`, the
  // field is empty (the token is never kept, spec 4.4)
  const atStart = round === 0 && focusAt === 0 ? start?.token : undefined
  const [right, setRight] = useState(() => tokenRight(atStart ?? ""))
  const [wrong, setWrong] = useState(() => start?.shapes === true && atStart !== undefined && !tokenRight(atStart))
  const input = () => document.getElementById(idOf("token")) as HTMLInputElement | null
  const refused = phase === "failed" && stop === "refused"
  return (
    <>
      <p>{SETUP.one.lead}</p>
      <div className="pk-set-step-cmds">
        <OutCommand href={SETUP.one.createHref} isDisabled={checking}>
          {SETUP.one.create}
        </OutCommand>
        <OutLink href={SETUP.one.signUpHref}>{SETUP.one.signUp}</OutLink>
      </div>
      <TextField
        className="pk-set-secret"
        id={idOf("token")}
        label={SETUP.one.token}
        placeholder={SETUP.one.placeholder}
        type="password"
        autoComplete="off"
        defaultValue={atStart}
        hint={wrong ? undefined : SETUP.one.hint}
        message={wrong ? SETUP.one.wrong : undefined}
        isReadOnly={checking}
        onChange={(value) => {
          setRight(tokenRight(value))
          if (wrong) setWrong(value.trim() !== "" && !tokenRight(value))
        }}
        onBlur={() => {
          if (checking) return
          const value = input()?.value ?? ""
          setWrong(value.trim() !== "" && !tokenRight(value))
        }}
      />
      {refused ? <FailBlock head={SETUP.stops.refused[0]} reason={SETUP.stops.refused[1]} /> : null}
      <FormFoot note={refused ? undefined : SETUP.one.foot}>
        <Button
          id={idOf("continue")}
          form="main"
          size={28}
          isDisabled={!checking && !right}
          isPending={checking}
          onPress={() => {
            // the token is read from its field here and goes nowhere (nothing is sent in the kit)
            void input()?.value
            hosting.checkSetup()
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
  hosting,
  idOf,
  head,
  reason,
  out,
}: {
  hosting: Hosting
  idOf: WayProps["idOf"]
  head: string
  reason: ReactNode
  out: readonly (readonly [string, string])[]
}) {
  const checking = hosting.state.phase === "checking"
  return (
    <>
      <FailBlock head={head} reason={reason} />
      <div className="pk-set-step-cmds">
        {out.map(([words, href], i) => (
          <OutCommand key={words} id={i === 0 ? idOf("stop") : undefined} href={href} isDisabled={checking}>
            {words}
          </OutCommand>
        ))}
        <Button size={28} isPending={checking} onPress={hosting.checkSetup}>
          {checking ? SETUP.checking : SETUP.checkAgain}
        </Button>
      </div>
    </>
  )
}

/** Step 3 (hand-off 4.5 `51` figs 3, 5): the run's six rows, then the foot. Running: `Keep this page open…`, no
 *  button. Failed: the reason under its row; `Cancel` (back to step 2) and `Try again` (on from that row). */
function RunStep({ hosting, idOf }: Pick<WayProps, "hosting" | "idOf">) {
  const { phase, row, site } = hosting.state
  const failed = phase === "failed"
  const t = SETUP.three
  return (
    <>
      <SetupRun
        label={t.list}
        rows={runRows(site)}
        at={row}
        reason={failed ? `${site} ${SETUP.stops.taken[0]}` : undefined}
        words={t.word}
      />
      <FormFoot note={failed ? t.failed : t.running}>
        {failed ? (
          <>
            <Button size={28} onPress={hosting.changeAddress}>
              {t.cancel}
            </Button>
            <Button id={idOf("retry")} form="main" size={28} onPress={hosting.retry}>
              {t.retry}
            </Button>
          </>
        ) : null}
      </FormFoot>
    </>
  )
}

/** Setting up in steps (Designer spec rd-settings 4.4; hand-off 4.5 `14c`, `51`): three steps, the one in hand
 *  open. Step 1 takes the setup token (or stops: refused, R2 off); step 2 the site's address (or stops: no
 *  domain); step 3 runs. `Change` on step 1 opens it again with the token field empty; what step 2 holds stays (it
 *  lives here, not in the step). `Set up hosting` starts the run; a failed run lets step 2 change again. Under the
 *  steps, 16 px, the link to the keys typed by hand, gone while the run goes. */
export function SetupWay({ hosting, start, idOf }: WayProps) {
  const { phase, stop, step, round } = hosting.state
  const checking = phase === "checking"
  const [first, setFirst] = useState(start?.first ?? "photos")
  const [domain, setDomain] = useState(start?.domain ?? DOMAINS[0])
  const [wrong, setWrong] = useState(() => start?.shapes === true && !firstRight(start.first ?? ""))
  const lines = addressLines(first, domain)
  const stopped = phase === "failed" || checking ? stop : undefined
  const running = step === 3 && checking
  const said = checking ? (step === 1 ? SETUP.one.said : step === 2 ? SETUP.two.said : SETUP.three.said) : ""
  return (
    <>
      <SetupSteps label={SETUP.list}>
        <SetupStep
          n={1}
          title={step === 1 ? SETUP.one.title : SETUP.one.done}
          state={step === 1 ? "now" : "done"}
          result={SETUP.one.result}
          onChange={step === 2 ? hosting.changeAccount : undefined}
          changeOff={checking}
          changeLabel={SETUP.change}
        >
          {stopped === "r2off" ? (
            <Stop
              hosting={hosting}
              idOf={idOf}
              head={SETUP.stops.r2off[0]}
              reason={SETUP.stops.r2off[1]}
              out={[[SETUP.one.turnOn, SETUP.one.turnOnHref]]}
            />
          ) : (
            <TokenForm key={round} hosting={hosting} start={start} idOf={idOf} />
          )}
        </SetupStep>
        <SetupStep
          n={2}
          title={step === 3 ? SETUP.two.done : SETUP.two.title}
          state={step === 2 ? "now" : step === 3 ? "done" : "later"}
          result={hosting.state.site}
          onChange={step === 3 && phase === "failed" ? hosting.changeAddress : undefined}
          changeLabel={SETUP.change}
        >
          {stopped === "nozone" ? (
            <Stop
              hosting={hosting}
              idOf={idOf}
              head={SETUP.stops.nozone[0]}
              reason={
                <>
                  {SETUP.stops.nozone[1]}
                  <br />
                  {SETUP.stops.nozone[2]}
                </>
              }
              out={[
                [SETUP.two.addDomain, SETUP.two.addDomainHref],
                [SETUP.two.buyDomain, SETUP.two.buyDomainHref],
              ]}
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
                domains={DOMAINS}
                message={wrong ? SETUP.two.wrong : undefined}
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
                onFirst={(value) => {
                  setFirst(value)
                  if (wrong) setWrong(!firstRight(value))
                }}
                onLeave={() => {
                  const value = first.trim()
                  if (value !== first) setFirst(value)
                  setWrong(!firstRight(value))
                }}
                onDomain={setDomain}
              />
              <FormFoot note={SETUP.two.foot}>
                <Button
                  form="main"
                  size={28}
                  isDisabled={!firstRight(first)}
                  onPress={() => {
                    hosting.setUp(siteOf(first, domain))
                  }}
                >
                  {SETUP.two.next}
                </Button>
              </FormFoot>
            </>
          )}
        </SetupStep>
        <SetupStep n={3} title={SETUP.three.title} state={step === 3 ? "now" : "later"}>
          <RunStep hosting={hosting} idOf={idOf} />
        </SetupStep>
      </SetupSteps>
      {running ? null : (
        <p className="pk-set-swap">
          <Link isDisabled={checking} onPress={hosting.swap}>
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
