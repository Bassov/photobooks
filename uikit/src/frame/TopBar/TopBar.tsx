import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Button } from "../../ui/Button/Button"
import { ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { BackButton } from "../BackButton/BackButton"
import { BookTitle } from "../BookTitle/BookTitle"
import { FinishButton, type FinishProps } from "../FinishButton/FinishButton"
import { useWalk } from "../../demo/walk"
import { pagesWord } from "../demo/sampleBook"
import type { FrameMode, FrameView } from "../demo/state"
import { ModeSwitch } from "../ModeSwitch/ModeSwitch"
import { MoreMenu, type MoreAction } from "../MoreMenu/MoreMenu"
import { SavingWord } from "../SavingWord/SavingWord"
import { ShortcutsSheet } from "../ShortcutsSheet/ShortcutsSheet"
import { SizeButton } from "../SizeButton/SizeButton"
import { useBarDemo } from "./barDemo"
import { useBarJoins } from "./barJoins"
import { HistoryButton } from "./HistoryButton"
import { useFrameNarrow } from "./useFrameNarrow"
import "./TopBar.css"

export interface TopBarProps {
  view: FrameView
  mode: FrameMode
  /** The sample book; a scenario may start with another (`BarStart.book`). */
  title: string
  size: string
  pages: number
  onBack?: () => void
  onMode?: (mode: FrameMode) => void
  /** The Finish button's state (rd-finish 4.5): at rest when not given; off while the book is made. */
  finish?: FinishProps
  /** The making driven by its caller (rd-book 4.1): while `on`, `Skip` stands first on the right; when it goes
   *  off the bar wakes with the toast. Without it the bar's demo makes the book in 6 s (A04), with no `Skip`. */
  making?: { on: boolean; onSkip: () => void; planned?: boolean }
  /** The title as the bar now reads it (a rename, its Undo or Redo), when it is not `title` (the demo's walk keeps
   *  it: Designer spec rd-demo 4.5 `keepBook`). */
  onTitle?: (title: string) => void
}

/** The editor's top bar (Studio editor.css `.bar`, kit.css `.bar-l.is-fit`, `.bar-r`, `#more`, `#preview`; board
 *  `30`): the way back, the title, the size and the saving word; the mode switch in the middle; Undo, Redo, More,
 *  Preview and Finish at the right. While the book is made: no saving word; the switch, Undo, Redo, Preview and
 *  Finish off; More, the title and the size live. Its states are the demo's (`useBarDemo`). Narrow (spec 4.4, the
 *  frame's own width): under 1100 the size alone and no `Saved`; under 900 the way back is its arrow and Preview
 *  is the "…" menu's first row. The menu's Shortcuts row and `?` open the Shortcuts sheet over the frame
 *  (spec 4.6); Settings waits for `rd-settings`. */
export function TopBar({ view, mode, title, size, pages, onBack, onMode, finish, making, onTitle }: TopBarProps) {
  const d = useBarDemo({ title, size, pages }, making?.on)
  // only the bar's own change of title is told: the effect follows `d.title` alone
  const told = useRef({ title, onTitle })
  useEffect(() => {
    told.current = { title, onTitle }
  }, [title, onTitle])
  useEffect(() => {
    if (d.title !== told.current.title) told.current.onTitle?.(d.title)
  }, [d.title])
  const { ref, narrow } = useFrameNarrow<HTMLElement>()
  // the size button says the size alone until the making has planned the pages (hand-off rd-book 4.1)
  const pagesText = making?.on === true && making.planned === false ? undefined : pagesWord(d.pages)
  // the Shortcuts sheet covers the frame: it stands in the frame's root, found from the bar
  const [holder, setHolder] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    setHolder(ref.current?.closest<HTMLElement>(".pk-frame") ?? null)
  }, [ref])
  const moreButton = () => ref.current?.querySelector<HTMLElement>('.pk-topbar-r > [aria-label="More"]') ?? null
  // closed: the focus goes back to the opener (the "…" button when it came from the menu or stood open)
  const wasOpen = useRef(d.shortcuts)
  useEffect(() => {
    if (wasOpen.current && !d.shortcuts) {
      const to = d.opener.current?.isConnected ? d.opener.current : moreButton()
      to?.focus()
    }
    wasOpen.current = d.shortcuts
  })
  // the demo's walk (rd-demo X10): the menu's Settings opens Settings › Library, its way back the book; where the
  // bar's stage runs under no walk inside the demo (Design, Masters, a master), its joins (`BarJoinsContext`)
  const walk = useWalk()
  const joins = useBarJoins()
  const leave = () => {
    onBack?.()
  }
  const onMore = (action: MoreAction) => {
    if (action === "shortcuts") d.openShortcuts(moreButton())
    if (action === "settings") {
      if (walk) walk.toSettings("Library", "book")
      else joins?.toSettings(leave)
    }
  }
  const onBackPress = joins && view === "book" ? () => joins.toBooks(leave) : onBack
  const joinedMode = joins?.mode
  const onModePress = joinedMode ? (m: FrameMode) => joinedMode(m, leave) : onMode
  const finishWith = finish ?? (joins ? { state: "rest" as const, onPress: () => joins.finish(leave) } : undefined)
  const preview = joins?.preview
  return (
    <header className="pk-topbar" ref={ref}>
      <div className="pk-topbar-l">
        <BackButton to={view === "book" ? "books" : "book"} onPress={onBackPress} short={narrow.under900} />
        <BookTitle value={d.title} onRename={d.rename} defaultEditing={d.renaming} />
        <SizeButton
          size={d.size}
          pages={pagesText}
          tip={narrow.under1100 ? `${d.size}${pagesText ? `, ${pagesText}` : ""}. Book settings` : undefined}
        />
        <SavingWord state={d.saving} onShowWhy={d.showWhy} />
      </div>
      <ModeSwitch mode={mode} onChange={onModePress} isDisabled={d.making} />
      <div className="pk-topbar-r">
        {/* Skip (hand-off 4.1, spec 4.0): a standalone command as Preview, 6 px before Undo */}
        {d.making && making ? (
          <Button className="pk-topbar-skip" onPress={making.onSkip}>
            Skip
          </Button>
        ) : null}
        <HistoryButton kind="undo" step={d.undoStep} onPress={d.undo} />
        <HistoryButton kind="redo" step={d.redoStep} onPress={d.redo} />
        <MoreMenu
          withPreview={narrow.under900}
          previewOff={d.making}
          defaultOpen={d.menuOpen}
          onAction={onMore}
        />
        <Button
          className="pk-topbar-preview"
          isDisabled={d.making}
          onPress={
            preview
              ? () => {
                  preview(leave)
                }
              : undefined
          }
        >
          Preview
        </Button>
        <FinishButton {...finishWith} state={d.making ? "off" : (finishWith?.state ?? "rest")} />
      </div>
      {d.ownToasts ? <ToastRegion queue={d.toasts} /> : null}
      {d.shortcuts && holder ? <ShortcutsSheet holder={holder} onClose={d.closeShortcuts} /> : null}
    </header>
  )
}
