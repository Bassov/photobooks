import { Button } from "../../ui/Button/Button"
import { IconButton } from "../../ui/IconButton/IconButton"
import { ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { BackButton } from "../BackButton/BackButton"
import { BookTitle } from "../BookTitle/BookTitle"
import { pagesWord } from "../demo/sampleBook"
import type { FrameMode, FrameView } from "../demo/state"
import { ModeSwitch } from "../ModeSwitch/ModeSwitch"
import { SavingWord } from "../SavingWord/SavingWord"
import { SizeButton } from "../SizeButton/SizeButton"
import { useBarDemo } from "./barDemo"
import { HistoryButton } from "./HistoryButton"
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
 *  Finish off; More, the title and the size live. Its states are the demo's (`useBarDemo`); the "…" menu comes
 *  with R3. */
export function TopBar({ view, mode, title, size, pages, onBack, onMode }: TopBarProps) {
  const d = useBarDemo({ title, size, pages })
  return (
    <header className="pk-topbar">
      <div className="pk-topbar-l">
        <BackButton to={view === "book" ? "books" : "book"} onPress={onBack} />
        <BookTitle value={d.title} onRename={d.rename} defaultEditing={d.renaming} />
        <SizeButton size={d.size} pages={pagesWord(d.pages)} />
        <SavingWord state={d.saving} onShowWhy={d.showWhy} />
      </div>
      <ModeSwitch mode={mode} onChange={onMode} isDisabled={d.making} />
      <div className="pk-topbar-r">
        <HistoryButton kind="undo" step={d.undoStep} onPress={d.undo} />
        <HistoryButton kind="redo" step={d.redoStep} onPress={d.redo} />
        <IconButton icon="more" label="More" aria-haspopup="menu" />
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
