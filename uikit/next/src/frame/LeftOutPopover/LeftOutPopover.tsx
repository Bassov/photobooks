import { Button as AriaButton, Dialog as AriaDialog, type PressEvent } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { MenuHeading } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { leftOutGroups, leftOutHelp, leftOutTitle, type LeftOutFile } from "../Tray/trayModel"
import "../../ui/Popover/Popover.css"
import "./LeftOutPopover.css"

export interface LeftOutPopoverProps {
  folder: string
  files: readonly LeftOutFile[]
  /** How many of the folder's photos are in the tray (the help's "The other 38"). */
  inTray: number
  /** × on a row: the file leaves the list. */
  onTakeOff: (file: string) => void
  /** `Clear the list`. */
  onClear: () => void
}

/** The files a folder held that are not in the tray (Studio `02b`, kit.css `.k-pop.is-list`, `.k-frow`,
 *  `.k-pop-f`; spec 4.2): above its link, 10 px away, left edges in line; 344 wide, padding 14 8 8; the title,
 *  one line of help, a heading per reason and a row per file with its ×, then `Clear the list` under a hairline.
 *  A dialog: focus goes to the first row's ×, Esc and a click outside close it, focus goes back to the link.
 *  More files than fit: it scrolls inside. Use inside the link's `DialogTrigger`. */
export function LeftOutPopover({ folder, files, inTray, onTakeOff, onClear }: LeftOutPopoverProps) {
  const groups = leftOutGroups(files)
  const first = groups[0]?.files[0]?.file
  // the × in focus leaves with its row: focus goes on to the next row's ×, else the one before
  const takeOff = (file: string) => (e: PressEvent) => {
    const all = [...(e.target.closest(".pk-leftout-pop")?.querySelectorAll<HTMLElement>(".pk-leftout-x") ?? [])]
    const at = all.indexOf(e.target as HTMLElement)
    ;(all[at + 1] ?? all[at - 1])?.focus()
    onTakeOff(file)
  }
  return (
    // React Aria floors the popover's edge to a whole pixel: 10.5 keeps the gap within half a pixel of 10
    <FloatingPopover placement="top start" offset={10.5} className="pk-pop pk-leftout-pop">
      <AriaDialog className="pk-pop-dialog" aria-label="Files not added">
        <b className="pk-leftout-title">{leftOutTitle(files.length, folder)}</b>
        <p className="pk-leftout-help">{leftOutHelp(files, inTray)}</p>
        {groups.map((g) => (
          <div key={g.id} role="group" aria-label={g.label}>
            <MenuHeading>{g.label}</MenuHeading>
            {g.files.map((f) => (
              <div key={f.file} className="pk-leftout-row">
                <span className="pk-leftout-file" title={f.file}>
                  {f.file}
                </span>
                {/* the word as the Studio's `title`: a kit tooltip would open with the focus the list gives
                    the first × and take the first Esc for itself */}
                <span className="pk-leftout-xwrap" title="Take off the list">
                  <AriaButton
                    className="pk-leftout-x"
                    aria-label={`Take ${f.file} off the list`}
                    autoFocus={f.file === first}
                    onPress={takeOff(f.file)}
                  >
                    <Icon name="x" />
                  </AriaButton>
                </span>
              </div>
            ))}
          </div>
        ))}
        <div className="pk-leftout-foot">
          <Link onPress={onClear}>Clear the list</Link>
        </div>
      </AriaDialog>
    </FloatingPopover>
  )
}
