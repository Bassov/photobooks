import { type CSSProperties, useMemo, useRef, useState } from "react"
import { type OverlayTriggerState, OverlayTriggerStateContext } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { Dialog } from "../../ui/Dialog/Dialog"
import { Icon } from "../../ui/Icon/Icon"
import { Menu, MenuItem, MenuTrigger } from "../../ui/Menu/Menu"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { changeFolderWords, checkNote, nextTrayFolder, trayFolders } from "./trayFolder"

export interface TrayFolderProps {
  /** The book's photo folder as the page gives it. */
  folder: string
  /** A run in progress: `Check for new photos` waits. */
  busy: boolean
  /** The page's own check; without it the tray notes `No new photos in <folder>` itself. */
  onCheck?: () => void
  /** The page's own folder change; without it the tray asks, and `Choose a folder…` takes the other sample folder. */
  onChangeFolder?: () => void
}

/** The folder button and its menu (Studio kit.css `.k-folderbtn`). A page that passes no handlers still gets a
 *  working menu (the demo's trays): the check's note in a toast above the tray, and the folder question. */
export function TrayFolder({ folder, busy, onCheck, onChangeFolder }: TrayFolderProps) {
  const [chosen, setChosen] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [queue] = useState(() => new ToastQueue())
  const [bottom, setBottom] = useState(26)
  const anchor = useRef<HTMLSpanElement>(null)
  const shown = chosen ?? folder

  const check = () => {
    if (onCheck) {
      onCheck()
      return
    }
    // above the tray, as the pages' own toasts stand
    const tray = anchor.current?.closest(".pk-tray")
    if (tray) setBottom(Math.max(26, window.innerHeight - tray.getBoundingClientRect().top + 12))
    queue.add({ text: checkNote(shown) })
  }

  const question = useMemo<OverlayTriggerState>(
    () => ({
      isOpen: asking,
      setOpen: setAsking,
      open: () => setAsking(true),
      close: () => setAsking(false),
      toggle: () => setAsking((a) => !a),
      point: null,
      setPoint: () => undefined,
    }),
    [asking],
  )

  return (
    <>
      <span ref={anchor} hidden />
      <MenuTrigger>
        <Button form="field" className="pk-tray-folder">
          <Icon name="folder" className="pk-tray-folder-icon" />
          <span>{shown}</span>
        </Button>
        <Menu
          placement="top end"
          width={216}
          onAction={(key) => {
            if (key === "check" && !busy) check()
            if (key === "change") {
              if (onChangeFolder) onChangeFolder()
              else setAsking(true)
            }
          }}
        >
          <MenuItem id="check" mark="reset">
            Check for new photos
          </MenuItem>
          <MenuItem id="change" mark="folder">
            Change photo folder…
          </MenuItem>
        </Menu>
      </MenuTrigger>
      {onChangeFolder ? null : (
        <OverlayTriggerStateContext.Provider value={question}>
          <Dialog
            title="Change the photo folder?"
            confirm="Choose a folder…"
            onConfirm={() => {
              setChosen(nextTrayFolder(shown, trayFolders(folder)))
            }}
          >
            {changeFolderWords(shown)}
          </Dialog>
        </OverlayTriggerStateContext.Provider>
      )}
      {onCheck ? null : <ToastRegion queue={queue} style={{ "--pk-toast-bottom": `${String(bottom)}px` } as CSSProperties} />}
    </>
  )
}
