import { useCallback, useMemo, useState } from "react"
import { type OverlayTriggerState, OverlayTriggerStateContext } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { Dialog } from "../../ui/Dialog/Dialog"
import { KeyState } from "../KeyState/KeyState"
import { OutLink } from "../OutLink/OutLink"
import { ReadRow, ReadRows, ReadValue } from "../ReadRows/ReadRows"
import {
  checkedWords,
  failedAt,
  HOST,
  type HostPhase,
  type KeyValues,
  setUpWords,
  tokenLeftWords,
  type Why,
  why as whyOf,
} from "../hosting"
import "./KeptKey.css"

export interface KeptKeyProps {
  /** The kept key's values (the secret is never kept in the kit). */
  kept: KeyValues
  /** `connected`, `checking` (Check again runs) or `failed` (the re-check). */
  phase: HostPhase
  why?: Why
  /** The bucket the key writes to, as a failed check's reason names it (`denied`, `bucket`). */
  bucket: string
  /** When the kept key was last checked, or set up on the fresh page (`today at 14:02`, `a minute ago`): the row's
   *  facts and the time after a failed re-check's reason. */
  checked: string
  /** The setup token's name in Cloudflare, said when it could not be deleted. */
  tokenName: string
  /** Just set up in steps (hand-off 4.5 `51` fig 6): `Set up a minute ago` in the row, the note under it 24 in;
   *  its second line only when the setup token could not be deleted. */
  fresh?: { tokenLeft: boolean }
  /** Ids of `Check again` and `Replace key…` (focus after a check, spec 4.4). */
  checkId: string
  replaceId: string
  /** Forget key…'s question open at the start (HK12). */
  forgetting?: boolean
  onCheck: () => void
  onReplace: () => void
  onForget: () => void
}

/** `Forget key…`'s question (hand-off 4.4 `14f`): the foundation's dialog with the ink button, open while `open`
 *  is. */
function ForgetQuestion({ open, onClose, onForget }: { open: boolean; onClose: () => void; onForget: () => void }) {
  const state = useMemo<OverlayTriggerState>(
    () => ({
      isOpen: open,
      setOpen: (next) => {
        if (!next) onClose()
      },
      open: () => undefined,
      close: onClose,
      toggle: onClose,
      point: null,
      setPoint: () => undefined,
    }),
    [open, onClose],
  )
  return (
    <OverlayTriggerStateContext.Provider value={state}>
      <Dialog tone="loss" title={HOST.kept.ask} confirm={HOST.kept.confirm} onConfirm={onForget}>
        <p>{HOST.kept.askWhy}</p>
      </Dialog>
    </OverlayTriggerStateContext.Provider>
  )
}

/** The address without its scheme, as the read row shows it. */
const hostOf = (site: string) => site.replace(/^https?:\/\//, "")

/** The connected page (Designer spec rd-settings 3, 4.4; hand-off 4.4 `14e`, `14f`; `50` figs 2, 4): the key's
 *  state, five read rows, then `Check again`, `Replace key…` and, at the column's right edge, `Forget key…`. While
 *  the kept key is checked `Check again` is busy and the other two are off; a failed check stands as the fail
 *  block where `Connected` stood. */
export function KeptKey({
  kept,
  phase,
  why,
  bucket,
  checked,
  tokenName,
  fresh,
  checkId,
  replaceId,
  forgetting = false,
  onCheck,
  onReplace,
  onForget,
}: KeptKeyProps) {
  const [asking, setAsking] = useState(forgetting)
  const close = useCallback(() => {
    setAsking(false)
  }, [])
  const checking = phase === "checking"
  const reason = why ? whyOf(bucket)[why] : undefined
  const failed = phase === "failed" && reason ? { head: reason[0], reason: `${reason[2]} ${failedAt(checked)}` } : undefined
  const r = HOST.rows
  return (
    <>
      <KeyState
        label={HOST.kept.list}
        state={HOST.kept.connected}
        facts={fresh ? setUpWords(checked) : checkedWords(checked)}
        {...(failed ? { failed } : {})}
      />
      {fresh && !failed ? (
        <p className="pk-set-state-note">
          {HOST.kept.isNew}
          {fresh.tokenLeft ? (
            <>
              <br />
              {tokenLeftWords(tokenName)}
            </>
          ) : null}
        </p>
      ) : null}
      <ReadRows>
        <ReadRow label={r.site.label}>
          <ReadValue>
            <OutLink href={kept.site}>{hostOf(kept.site)}</OutLink>
          </ReadValue>
        </ReadRow>
        <ReadRow label={r.bucket.label}>
          <ReadValue>
            <code>{kept.bucket}</code>
          </ReadValue>
        </ReadRow>
        <ReadRow label={r.account.label}>
          <ReadValue>
            <code>{kept.account}</code>
          </ReadValue>
        </ReadRow>
        <ReadRow label={r.key.label}>
          <ReadValue>
            <code>{`…${kept.key.slice(-4)}`}</code>
          </ReadValue>
        </ReadRow>
        <ReadRow label={r.secret.label}>
          <ReadValue quiet>{HOST.kept.secret}</ReadValue>
        </ReadRow>
      </ReadRows>
      <div className="pk-set-cmds">
        <Button id={checkId} size={28} isPending={checking} onPress={onCheck}>
          {checking ? HOST.checking : HOST.kept.checkAgain}
        </Button>
        <Button id={replaceId} size={28} isDisabled={checking} onPress={onReplace}>
          {HOST.kept.replace}
        </Button>
        <Button
          size={28}
          isDisabled={checking}
          onPress={() => {
            setAsking(true)
          }}
        >
          {HOST.kept.forget}
        </Button>
      </div>
      <ForgetQuestion open={asking} onClose={close} onForget={onForget} />
    </>
  )
}
