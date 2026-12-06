import { Button } from "../../ui/Button/Button"
import { ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { BackButton } from "../BackButton/BackButton"
import { BookTitle } from "../BookTitle/BookTitle"
import { pagesWord } from "../demo/sampleBook"
import type { FrameMode, FrameView } from "../demo/state"
import { ModeSwitch } from "../ModeSwitch/ModeSwitch"
import { MoreMenu } from "../MoreMenu/MoreMenu"
import { SavingWord } from "../SavingWord/SavingWord"
import { SizeButton } from "../SizeButton/SizeButton"
import { useBarDemo } from "./barDemo"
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
}

/** The editor's top bar (Studio editor.css `.bar`, kit.css `.bar-l.is-fit`, `.bar-r`, `#more`, `#preview`; board
 *  `30`): the way back, the title, the size and the saving word; the mode switch in the middle; Undo, Redo, More,
 *  Preview and Finish at the right. While the book is made: no saving word; the switch, Undo, Redo, Preview and
 *  Finish off; More, the title and the size live. Its states are the demo's (`useBarDemo`). Narrow (spec 4.4, the
 *  frame's own width): under 1100 the size alone and no `Saved`; under 900 the way back is its arrow and Preview
 *  is the "…" menu's first row. The menu's Shortcuts and Settings rows wait for R4 and `rd-settings`. */
export function TopBar({ view, mode, title, size, pages, onBack, onMode }: TopBarProps) {
  const d = useBarDemo({ title, size, pages })
  const { ref, narrow } = useFrameNarrow<HTMLElement>()
  const pagesText = pagesWord(d.pages)
  return (
    <header className="pk-topbar" ref={ref}>
      <div className="pk-topbar-l">
        <BackButton to={view === "book" ? "books" : "book"} onPress={onBack} short={narrow.under900} />
        <BookTitle value={d.title} onRename={d.rename} defaultEditing={d.renaming} />
        <SizeButton
          size={d.size}
          pages={pagesText}
          tip={narrow.under1100 ? `${d.size}, ${pagesText}. Book settings` : undefined}
        />
        <SavingWord state={d.saving} onShowWhy={d.showWhy} />
      </div>
      <ModeSwitch mode={mode} onChange={onMode} isDisabled={d.making} />
      <div className="pk-topbar-r">
        <HistoryButton kind="undo" step={d.undoStep} onPress={d.undo} />
        <HistoryButton kind="redo" step={d.redoStep} onPress={d.redo} />
        <MoreMenu withPreview={narrow.under900} previewOff={d.making} defaultOpen={d.menuOpen} />
        <Button className="pk-topbar-preview" isDisabled={d.making}>
          Preview
        </Button>
        <Button form="main" isDisabled={d.making}>
          Finish
        </Button>
      </div>
      <ToastRegion queue={d.toasts} />
    </header>
  )
}
