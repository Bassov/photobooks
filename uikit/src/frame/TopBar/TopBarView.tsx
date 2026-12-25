import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { Button } from "../../ui/Button/Button"
import { ToastRegion, type ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { BackButton } from "../BackButton/BackButton"
import { BookTitle } from "../BookTitle/BookTitle"
import { FinishButton, type FinishProps } from "../FinishButton/FinishButton"
import { ModeSwitch } from "../ModeSwitch/ModeSwitch"
import { MoreMenu, type MoreAction } from "../MoreMenu/MoreMenu"
import { SavingWord } from "../SavingWord/SavingWord"
import { SizeButton } from "../SizeButton/SizeButton"
import type { FrameMode, FrameView, SavingState } from "../types"
import { HistoryButton } from "./HistoryButton"
import { useFrameNarrow } from "./useFrameNarrow"
import "./TopBar.css"

/** A part of the bar its holder has not built yet: drawn off (Designer Spec rd-prod-w2 §2). */
export type TopBarOff = "design" | "preview" | "finish" | "size"

const NONE_OFF: readonly TopBarOff[] = []

export interface TopBarViewProps {
  view: FrameView
  mode: FrameMode
  onMode?: ((mode: FrameMode) => void) | undefined
  /** `‹ Books` on the whole book, `‹ Book` on a spread. */
  onBack?: (() => void) | undefined
  title: string
  onRename?: ((title: string) => void) | undefined
  /** Each letter typed in the title (`BookTitle`'s `onDraft`). */
  onTitleDraft?: ((title: string | null) => void) | undefined
  /** The title opens as the field, its text selected. */
  renaming?: boolean | undefined
  /** The page size ("28 × 21 cm"). */
  size: string
  /** The pages ("26 pages"); none: the size alone. */
  pagesText?: string | undefined
  onSize?: (() => void) | undefined
  /** The saving word; null: none (while the book is made). */
  saving: SavingState | null
  /** `Not saved` pressed. */
  onShowWhy?: (() => void) | undefined
  /** The step Undo takes back, Redo takes again; null: the button is off. */
  undo: string | null
  redo: string | null
  onUndo?: (() => void) | undefined
  onRedo?: (() => void) | undefined
  /** The book is made: the switch, Preview and Finish off; `Skip` stands first on the right when `onSkip` is given. */
  making?: boolean | undefined
  onSkip?: (() => void) | undefined
  /** The "…" menu: open from the start, its rows drawn off. */
  more?: { defaultOpen?: boolean | undefined; off?: readonly MoreAction[] | undefined } | undefined
  /** A row of the "…" menu; `from` is the "…" button (the focus goes back there when a sheet it opened closes). */
  onMore?: ((action: MoreAction, from: HTMLElement | null) => void) | undefined
  onPreview?: (() => void) | undefined
  /** The Finish button's state: at rest when not given. */
  finish?: FinishProps | undefined
  /** The bar draws this toast region itself (no frame around it). */
  toasts?: ToastQueue | undefined
  /** The Shortcuts sheet while it stands open: drawn into the frame's root (`.pk-frame`). When it goes, the focus
   *  goes back to `opener` if it is still on the page, else to the "…" button. */
  shortcuts?: { opener: HTMLElement | null; sheet: (holder: HTMLElement) => ReactNode } | null | undefined
  /** Parts not built yet, drawn off. */
  off?: readonly TopBarOff[] | undefined
}

/** The editor's top bar as it is drawn, every value by props (Studio editor.css `.bar`, kit.css `.bar-l.is-fit`,
 *  `.bar-r`, `#more`, `#preview`; board `30`): the way back, the title, the size and the saving word; the mode
 *  switch in the middle; Undo, Redo, More, Preview and Finish at the right. Narrow (spec 4.4, the frame's own
 *  width): under 1100 the size alone and no `Saved`; under 900 the way back is its arrow and Preview is the "…"
 *  menu's first row. The kit's `TopBar` feeds it from its demo. */
export function TopBarView({
  view,
  mode,
  onMode,
  onBack,
  title,
  onRename,
  onTitleDraft,
  renaming,
  size,
  pagesText,
  onSize,
  saving,
  onShowWhy,
  undo,
  redo,
  onUndo,
  onRedo,
  making = false,
  onSkip,
  more,
  onMore,
  onPreview,
  finish,
  toasts,
  shortcuts,
  off = NONE_OFF,
}: TopBarViewProps) {
  const { ref, narrow } = useFrameNarrow<HTMLElement>()
  // the Shortcuts sheet covers the frame: it stands in the frame's root, found from the bar
  const [holder, setHolder] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    setHolder(ref.current?.closest<HTMLElement>(".pk-frame") ?? null)
  }, [ref])
  const moreButton = () => ref.current?.querySelector<HTMLElement>('.pk-topbar-r > [aria-label="More"]') ?? null
  // closed: the focus goes back to the opener (the "…" button when it came from the menu or stood open)
  const open = shortcuts != null
  const wasOpen = useRef(open)
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (shortcuts) opener.current = shortcuts.opener
    if (wasOpen.current && !open) {
      const to = opener.current?.isConnected ? opener.current : moreButton()
      to?.focus()
    }
    wasOpen.current = open
  })
  const isOff = (part: TopBarOff) => off.includes(part)
  const previewOff = making || isOff("preview")
  return (
    <header className="pk-topbar" ref={ref}>
      <div className="pk-topbar-l">
        <BackButton to={view === "book" ? "books" : "book"} onPress={onBack} short={narrow.under900} />
        <BookTitle value={title} onRename={onRename} onDraft={onTitleDraft} defaultEditing={renaming} />
        <SizeButton
          size={size}
          pages={pagesText}
          onPress={onSize}
          isDisabled={isOff("size")}
          tip={narrow.under1100 ? `${size}${pagesText ? `, ${pagesText}` : ""}. Book settings` : undefined}
        />
        <SavingWord state={saving} onShowWhy={onShowWhy} />
      </div>
      <ModeSwitch mode={mode} onChange={onMode} isDisabled={making} off={isOff("design") ? ["design"] : undefined} />
      <div className="pk-topbar-r">
        {/* Skip (hand-off 4.1, spec 4.0): a standalone command as Preview, 6 px before Undo */}
        {making && onSkip ? (
          <Button className="pk-topbar-skip" onPress={onSkip}>
            Skip
          </Button>
        ) : null}
        <HistoryButton kind="undo" step={undo} onPress={onUndo} />
        <HistoryButton kind="redo" step={redo} onPress={onRedo} />
        <MoreMenu
          withPreview={narrow.under900}
          previewOff={previewOff}
          defaultOpen={more?.defaultOpen}
          off={more?.off}
          onAction={(action) => onMore?.(action, moreButton())}
        />
        <Button className="pk-topbar-preview" isDisabled={previewOff} {...(onPreview && { onPress: onPreview })}>
          Preview
        </Button>
        <FinishButton {...finish} state={making || isOff("finish") ? "off" : (finish?.state ?? "rest")} />
      </div>
      {toasts ? <ToastRegion queue={toasts} /> : null}
      {shortcuts && holder ? shortcuts.sheet(holder) : null}
    </header>
  )
}
