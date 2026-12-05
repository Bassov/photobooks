import { Button } from "../../ui/Button/Button"
import { IconButton } from "../../ui/IconButton/IconButton"
import { BackButton } from "../BackButton/BackButton"
import { BookTitle } from "../BookTitle/BookTitle"
import { pagesWord } from "../demo/sampleBook"
import type { FrameMode, FrameView } from "../demo/state"
import { ModeSwitch } from "../ModeSwitch/ModeSwitch"
import { SizeButton } from "../SizeButton/SizeButton"
import "./TopBar.css"

export interface TopBarProps {
  view: FrameView
  mode: FrameMode
  title: string
  size: string
  pages: number
  onBack?: () => void
  onMode?: (mode: FrameMode) => void
}

/** The editor's top bar at rest (Studio editor.css `.bar`, kit.css `.bar-l.is-fit`, `.bar-r`, `#more`,
 *  `#preview`): the way back, the title, the size; the mode switch in the middle; Undo, Redo, More,
 *  Preview and Finish at the right. Saving word, Undo states and the "…" menu come with R2 and R3. */
export function TopBar({ view, mode, title, size, pages, onBack, onMode }: TopBarProps) {
  return (
    <header className="pk-topbar">
      <div className="pk-topbar-l">
        <BackButton to={view === "book" ? "books" : "book"} onPress={onBack} />
        <BookTitle value={title} />
        <SizeButton size={size} pages={pagesWord(pages)} />
      </div>
      <ModeSwitch mode={mode} onChange={onMode} />
      <div className="pk-topbar-r">
        <IconButton icon="undo" label="Undo" keys="Ctrl Z" aria-keyshortcuts="Control+Z" />
        <IconButton icon="redo" label="Redo" keys="Ctrl Shift Z" aria-keyshortcuts="Control+Shift+Z" isDisabled />
        <IconButton icon="more" label="More" aria-haspopup="menu" />
        <Button className="pk-topbar-preview">Preview</Button>
        <Button form="main">Finish</Button>
      </div>
    </header>
  )
}
