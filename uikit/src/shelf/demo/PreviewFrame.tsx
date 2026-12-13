import type { KeyboardEvent, MouseEvent } from "react"
import { FrameDemo } from "../../frame/demo/FrameDemo"
import { PreviewHost } from "../../frame/Preview/PreviewHost"
import { TITLE } from "../../sample/book"
import { PreviewBook, type PreviewStart } from "../PreviewBook/PreviewBook"

const BAR_PREVIEW = ".pk-topbar-preview"

/** The frame's own PreviewHost (inside FrameDemo) still has the empty slot until rd-frame R10: a press of the bar's
 *  Preview is this host's alone, so the two never open together. */
function ours(e: MouseEvent | KeyboardEvent) {
  if ((e.target as Element).closest(BAR_PREVIEW)) e.stopPropagation()
}

/** The page `site-preview-mode` (spec rd-shelf 5): rd-frame's editor frame with its Preview open over it and the
 *  book (`books.ts` `hero`, the sample book; its title in the Preview's strip) in the Preview's slot; `designed`: its
 *  pages 7–8 as Design left them. The wiring into the frame itself is rd-frame's R10 (spec rd-shelf 4.7). */
export function PreviewFrame({ start, designed }: { start?: PreviewStart; designed?: boolean }) {
  return (
    <PreviewHost title={TITLE} defaultOpen book={<PreviewBook start={start} designed={designed} />}>
      <div style={{ display: "contents" }} onClickCapture={ours} onKeyDownCapture={ours} onKeyUpCapture={ours}>
        <FrameDemo start={{ mode: "arrange", view: "book" }} />
      </div>
    </PreviewHost>
  )
}
