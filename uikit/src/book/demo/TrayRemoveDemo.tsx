import { type CSSProperties, useState } from "react"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { back, type FrameStart, withMode } from "../../frame/demo/state"
import { TopBar } from "../../frame/TopBar/TopBar"
import { Tray } from "../../frame/Tray/Tray"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { TrayLine } from "../../frame/TrayLine/TrayLine"
import { viewTable } from "../../frame/demo/viewTable"
import { isStill } from "../../start/demo/state"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { Flatplan } from "../Flatplan/Flatplan"
import { RemovePhotosDialog } from "../RemovePhotosDialog/RemovePhotosDialog"
import { TileCross } from "../TileCross/TileCross"
import type { BookStart } from "./BookDemo"
import { type RemoveStart, useTrayRemove } from "./useTrayRemove"

/** The scenarios of removing photos from the tray (rd-book B15, hand-off 4.9): the whole book in Arrange with
 *  rd-frame's frame, the tray removing through its cross and Del, the dialog and the toast. BookDemo (open beside
 *  this item) takes no removing, so this frame is the demo's own; a click on a spread does not open it here.
 *  Under `&still=1` the toast stays for the checks. */
export function trayRemoveDemo(remove: RemoveStart) {
  return function TrayRemoveDemo({ start }: { start: BookStart }) {
    const [s, setS] = useState<FrameStart>(start)
    const [queue] = useState(() => new ToastQueue(isStill() ? { timeout: Infinity } : {}))
    usePhotoTrouble(queue)
    const r = useTrayRemove(remove, queue)
    const trayH = useTrayHeight(s.mode)
    const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY[s.view])}px` } as CSSProperties
    return (
      <>
        <EditorFrame
          mode={s.mode}
          view={s.view}
          bar={
            <TopBar
              view={s.view}
              mode={s.mode}
              title={r.book.title}
              size={r.book.size}
              pages={r.book.pages}
              onBack={() => setS(back)}
              onMode={(m) => setS((x) => withMode(x, m))}
            />
          }
          table={
            s.view === "book" ? (
              <Flatplan book={r.book} onOpen={() => undefined} />
            ) : (
              viewTable(s.view, s.mode, { book: r.book })
            )
          }
          tray={
            s.mode === "arrange" ? (
              <Tray
                photos={r.photos}
                folder={r.folder}
                picked={remove.picked}
                hovered={remove.hovered}
                onRemove={r.remove}
                cross={TileCross}
                leaving={r.leaving}
              />
            ) : (
              <TrayLine photos={r.photos} onShow={() => setS((x) => withMode(x, "arrange"))} />
            )
          }
        />
        <ToastRegion queue={queue} style={region} />
        <RemovePhotosDialog folder={r.folder} {...r.dialog} />
      </>
    )
  }
}
