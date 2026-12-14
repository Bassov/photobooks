import { type ReactNode, useState } from "react"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { Actions, CopyButton, OutButton } from "../Actions/Actions"
import { Address } from "../Address/Address"
import type { LoosePrint } from "../EmptyBook/EmptyBook"
import { FirstRun } from "../FirstRun/FirstRun"
import { SmallLine } from "../SmallLine/SmallLine"
import { StartBar } from "../StartBar/StartBar"
import { StartScreen } from "../StartScreen/StartScreen"
import { Step, Steps } from "../Steps/Steps"
import type { FolderDrop } from "../useFolderDrop"
import { WaysOut } from "../WaysOut/WaysOut"
import {
  type Act,
  ACT_LABEL,
  CHROME_URL,
  COPIED_MS,
  LINK_COPIED,
  type Part,
  TEXTS,
  type UnsupportedReason,
} from "./texts"
import "./UnsupportedScreen.css"

export interface UnsupportedScreenProps {
  reason: UnsupportedReason
  /** The browser's name for `other` (`Firefox`); absent: `This browser`. */
  browser?: string
  /** `Reload` (the `no-api` case). */
  onReload: () => void
  /** What `Copy link` copies: the address of Polka. */
  shareUrl: string
  /** `&still=1` (StartScreen). */
  still?: boolean
  /** A narrower window in a scenario (StartScreen). */
  size?: { w: number; h: number }
  /** The loose prints around the first-run book (FirstRun). */
  prints?: readonly LoosePrint[] | undefined
}

/** Nothing to drop on: a folder carried over this screen does nothing. */
const NO_DROP: FolderDrop = { over: false, handlers: {} }

/** The browser cannot run Polka (spec rd-start 4.4; hand-off 4.5): the first-run book with one message. The
 *  left page says what is in the way, the right page what to do, one line under the book. The bar is the
 *  logo alone. Focus goes down the right page: the links in the text, then the buttons. */
export function UnsupportedScreen({
  reason,
  browser,
  onReload,
  shareUrl,
  still,
  size,
  prints,
}: UnsupportedScreenProps) {
  const [toasts] = useState(() => new ToastQueue())
  const t = TEXTS[reason]
  const act = (a: Act, i: number) => {
    // yellow is the first button of the case
    const form = i === 0 ? "main" : "command"
    switch (a) {
      case "get-chrome":
        return (
          <OutButton key={a} href={CHROME_URL} form={form}>
            {ACT_LABEL[a]}
          </OutButton>
        )
      case "copy-link":
        return (
          <CopyButton key={a} url={shareUrl} form={form} label={ACT_LABEL[a]} done={LINK_COPIED} ms={COPIED_MS} />
        )
      case "reload":
        return (
          <Button key={a} form={form} onPress={onReload}>
            {ACT_LABEL[a]}
          </Button>
        )
    }
  }
  return (
    <StartScreen
      bar={<StartBar menu={false} />}
      still={still}
      size={size}
      drop={NO_DROP}
      toasts={toasts}
    >
      <div className="pk-unsup" data-reason={reason}>
        <FirstRun headline={t.headline} line={t.line(browser)} facts={t.facts} prints={prints}>
          <Steps one>
            <Step n={1} title={t.title} text={t.text ? words(t.text) : undefined}>
              {t.ways ? <WaysOut rows={t.ways.map(words)} /> : null}
              <Actions>{t.acts.map(act)}</Actions>
              {t.small ? <SmallLine>{words(t.small)}</SmallLine> : null}
            </Step>
          </Steps>
        </FirstRun>
      </div>
    </StartScreen>
  )
}

/** A sentence's parts: a browser's name is a link to its page in a new tab, an address is in the code face. */
function words(parts: readonly Part[]): ReactNode {
  return parts.map((p, i) =>
    typeof p === "string" ? (
      p
    ) : "link" in p ? (
      <Link key={i} href={p.href} target="_blank" rel="noopener noreferrer">
        {p.link}
      </Link>
    ) : (
      <Address key={i}>{p.address}</Address>
    ),
  )
}
