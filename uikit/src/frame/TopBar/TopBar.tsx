import { useEffect, useRef } from "react"
import type { FinishProps } from "../FinishButton/FinishButton"
import { useWalk } from "../../demo/walk"
import type { MoreAction } from "../MoreMenu/MoreMenu"
import { ShortcutsSheet } from "../ShortcutsSheet/ShortcutsSheet"
import type { FrameMode, FrameView } from "../types"
import { useBarDemo } from "./barDemo"
import { useBarJoins } from "./barJoins"
import { TopBarView } from "./TopBarView"
import { pagesWord } from "./words"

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

/** The kit's editor top bar: `TopBarView` fed by its demo (`useBarDemo`), the demo's walk and the bar's joins. While
 *  the book is made: no saving word; the switch, Undo, Redo, Preview and Finish off; More, the title and the size
 *  live. The menu's Shortcuts row and `?` open the Shortcuts sheet over the frame (spec 4.6); Settings waits for
 *  `rd-settings`. */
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
  // the size button says the size alone until the making has planned the pages (hand-off rd-book 4.1)
  const pagesText = making?.on === true && making.planned === false ? undefined : pagesWord(d.pages)
  // the demo's walk (rd-demo X10): the menu's Settings opens Settings › Library, its way back the book; where the
  // bar's stage runs under no walk inside the demo (Design, Masters, a master), its joins (`BarJoinsContext`)
  const walk = useWalk()
  const joins = useBarJoins()
  const leave = () => {
    onBack?.()
  }
  const onMore = (action: MoreAction, from: HTMLElement | null) => {
    if (action === "shortcuts") d.openShortcuts(from)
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
    <TopBarView
      view={view}
      mode={mode}
      onMode={onModePress}
      onBack={onBackPress}
      title={d.title}
      onRename={d.rename}
      renaming={d.renaming}
      size={d.size}
      pagesText={pagesText}
      saving={d.saving}
      onShowWhy={d.showWhy}
      undo={d.undoStep}
      redo={d.redoStep}
      onUndo={d.undo}
      onRedo={d.redo}
      making={d.making}
      onSkip={making?.onSkip}
      more={{ defaultOpen: d.menuOpen }}
      onMore={onMore}
      onPreview={
        preview
          ? () => {
              preview(leave)
            }
          : undefined
      }
      finish={finishWith}
      toasts={d.ownToasts ? d.toasts : undefined}
      shortcuts={
        d.shortcuts
          ? {
              opener: d.opener.current,
              sheet: (holder) => <ShortcutsSheet holder={holder} onClose={d.closeShortcuts} />,
            }
          : null
      }
    />
  )
}
