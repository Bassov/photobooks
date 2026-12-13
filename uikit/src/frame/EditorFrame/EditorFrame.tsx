import type { ReactNode, Ref } from "react"
import type { FrameMode, FrameView } from "../demo/state"
import "./EditorFrame.css"

export interface EditorFrameProps {
  mode: FrameMode
  view: FrameView | "cover"
  /** The top bar (56 tall). */
  bar: ReactNode
  /** What stands on the table, and the bars that float over it. */
  table?: ReactNode
  /** Design only: the inspector, 300 wide at the right of the table. */
  inspector?: ReactNode
  /** What stands beside the table at its right, in the body (Arrange's Layouts sheet); the table narrows. */
  beside?: ReactNode
  /** The photo tray: full (98) in Arrange, one line (40) in Design. */
  tray?: ReactNode
  /** The table's landmark (`main`): what is placed by its box (the toasts) reads it. */
  tableRef?: Ref<HTMLElement>
}

/** The editor's frame (Studio editor.css `.app`, kit.css `.screen .app`, `.k-body`, `.k-insp`, `.tray`,
 *  `.k-trayline`): the top bar, the table with the inspector in Design, the tray. It fills its holder; its
 *  width rules are container queries on its own root (`editor`). Later stages fill the slots. */
export function EditorFrame({ mode, view, bar, table, inspector, beside, tray, tableRef }: EditorFrameProps) {
  return (
    <div className="pk-frame" data-mode={mode} data-view={view}>
      {bar}
      <div className="pk-frame-body">
        <main ref={tableRef} className="pk-frame-table" aria-label="Table">
          {table}
        </main>
        {beside}
        {mode === "design" ? (
          <aside className="pk-frame-insp" aria-label="Inspector">
            {inspector}
          </aside>
        ) : null}
      </div>
      <footer className="pk-frame-tray" role="region" aria-label="Photos" data-tray={mode === "design" ? "line" : "full"}>
        {tray}
      </footer>
    </div>
  )
}
