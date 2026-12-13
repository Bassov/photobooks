import { type CSSProperties, Fragment, type ReactNode, useRef, useState } from "react"
import type { Key } from "react-aria-components"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { EditorFrame } from "../EditorFrame/EditorFrame"
import type { FinishProps } from "../FinishButton/FinishButton"
import { PreviewBook, type PreviewBookHandle } from "../../shelf/PreviewBook/PreviewBook"
import { PreviewHost } from "../Preview/PreviewHost"
import { SpreadBar } from "../SpreadBar/SpreadBar"
import { TopBar } from "../TopBar/TopBar"
import { Tray } from "../Tray/Tray"
import { TrayLine } from "../TrayLine/TrayLine"
import { ZoomItem } from "../ZoomItem/ZoomItem"
import { useCheckRun, useMakingRun } from "./makingRun"
import { pagerLabel, SAMPLE_BOOK, SAMPLE_PHOTOS } from "./sampleBook"
import { back, withMode, type FrameStart } from "./state"
import { FrameToasts, useToastBottom, useToastDoor } from "./toasts"
import { useStatus } from "./useStatus"
import { viewTable } from "./viewTable"

export interface FrameDemoProps {
  start: FrameStart
  /** The zoom item's menu starts open (A14). */
  zoomMenuOpen?: boolean
  /** Rulers start on (A15): the status line stands under them. */
  rulers?: boolean
  /** The status line: the sentence held from the start and the samples a drag over the table shows in turn (A15). */
  status?: { held: ReactNode; samples: readonly ReactNode[] }
  /** The Preview starts open over the frame (A16). */
  previewOpen?: boolean
  /** The top bar's Finish button (rd-finish 4.5); at rest when not given. */
  finish?: FinishProps
  /** The frame's toast queue, when a caller outside the frame writes on its region (rd-finish's toasts). */
  toasts?: ToastQueue
}

const VIEWS = ["grid", "guides", "snap"]
const NO_SAMPLES: readonly ReactNode[] = []

/** The whole frame, live, from a scenario's starting state: the switch changes the mode, Back goes to the
 *  whole book; the table shows what the view names (`viewTable`), the camera zooms and pans Design's spread. The tray holds the sample folder: full in Arrange
 *  (hand-off `02`, `03`, `03b`), one line in Design (`05`, `Show photos` goes back to Arrange), its reading row
 *  while the book is made (`30` / `31` row 1). */
export function FrameDemo({ start, zoomMenuOpen, rulers, status, previewOpen, finish, toasts: given }: FrameDemoProps) {
  const [s, setS] = useState(start)
  const [views, setViews] = useState<Set<Key>>(() => new Set(rulers ? [...VIEWS, "rulers"] : VIEWS))
  const [toasts] = useState(() => given ?? new ToastQueue())
  usePhotoTrouble(toasts)
  const spread = s.view === "spread"
  const toastBottom = useToastBottom(s.mode, s.view)
  const line = useStatus(status?.held ?? null, status?.samples ?? NO_SAMPLES)
  useToastDoor(toasts)
  const preview = useRef<PreviewBookHandle>(null)
  const book = SAMPLE_BOOK
  const making = useMakingRun()
  const check = useCheckRun(book.folder, toasts)
  const run = making ?? check.run
  return (
    <FrameToasts.Provider value={toasts}>
      {/* rd-shelf 4.7: the slot holds the shelf's book (the sample hero, the same title); it draws its own hint
          under the book, so the strip's `hint` stays empty */}
      <PreviewHost
        title={book.title}
        defaultOpen={previewOpen}
        book={<PreviewBook ref={preview} />}
        onOpenBook={() => preview.current?.open()}
      >
        <EditorFrame
          mode={s.mode}
          view={s.view}
          bar={
            <TopBar
              view={s.view}
              mode={s.mode}
              title={book.title}
              size={book.size}
              pages={book.pages}
              onBack={() => setS(back)}
              onMode={(m) => setS((x) => withMode(x, m))}
              finish={finish}
            />
          }
          table={
            <Fragment key={`${s.view} ${s.mode}`}>
              {viewTable(s.view, s.mode, {
                views,
                onOpen: () => setS({ mode: "arrange", view: "spread" }),
                status: line.status,
                statusTop: s.mode === "design" && views.has("rulers") ? 34 : 12,
                onDrag: status ? line.onDrag : undefined,
                bars: spread ? (
                  <SpreadBar
                    mode={s.mode}
                    pager={pagerLabel(book.spread, book.pages)}
                    zoom={<ZoomItem defaultOpen={zoomMenuOpen} />}
                    views={views}
                    onViews={setViews}
                  />
                ) : null,
              })}
            </Fragment>
          }
          tray={
            s.mode === "design" ? (
              <TrayLine photos={SAMPLE_PHOTOS} run={run} onShow={() => setS((x) => withMode(x, "arrange"))} />
            ) : (
              <Tray photos={SAMPLE_PHOTOS} folder={book.folder} run={run} onCheck={check.onCheck} />
            )
          }
        />
      </PreviewHost>
      <ToastRegion queue={toasts} style={{ "--pk-toast-bottom": `${String(toastBottom)}px` } as CSSProperties} />
    </FrameToasts.Provider>
  )
}
