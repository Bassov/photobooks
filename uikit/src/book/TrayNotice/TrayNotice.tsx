import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import "./TrayNotice.css"

/** Why the book's photo folder cannot be read (rd-book hand-off 4.10): Chrome asks again (`ask`), the ask was
 *  refused and can be asked again (`refused`), or the folder is not found, a drive not plugged in (`gone`). */
export type FolderWithheld = "ask" | "refused" | "gone"

/** The two sentences of the line. */
export function noticeWords(why: FolderWithheld, folder: string): readonly [string, string] {
  if (why === "ask") {
    return [`Chrome asks again before Polka can read ${folder}.`, "The pages are shown from saved previews."]
  }
  if (why === "refused") {
    return [`Access to ${folder} was refused.`, "The files are still there. Allow access to read them."]
  }
  return [`Polka cannot find the folder ${folder}.`, "If it is on a drive that is not plugged in, connect the drive."]
}

/** Finish's tooltip while the folder is withheld (Finish needs the files themselves). */
export function finishTip(why: FolderWithheld, folder: string): string {
  return why !== "gone"
    ? `Finish needs the photos. Allow access to ${folder} first`
    : `Finish needs the photos. Polka cannot find ${folder}`
}

/** The tray's line while the folder is withheld (Studio kit.css `.k-traynone.is-warn`, `02j`): the 14 px triangle,
 *  the first sentence 600 ink, the second `--ink-2`, 8 apart. Too long for the tray: the second sentence leaves
 *  first, then the first ends in an ellipsis (spec 4.10); the tooltip is both sentences. Goes into the `Tray`'s
 *  `withheld.notice`, in the strip's place. */
export function TrayNotice({ why, folder }: { why: FolderWithheld; folder: string }) {
  const [lead, more] = noticeWords(why, folder)
  return (
    <p className="pk-traynotice" title={`${lead} ${more}`}>
      <Icon name="tri" className="pk-traynotice-tri" />
      <b>{lead}</b>
      <span>{more}</span>
    </p>
  )
}

/** The tray's one yellow button while the folder is withheld, in `Fill empty frames`'s place: `Allow access to
 *  <folder>` with the folder mark (today's wording; also after a refused ask), or `Try again` when the folder is not found. It keeps its
 *  words up to 320 px, then cuts the folder's name. */
export function TrayNoticeButton({
  why,
  folder,
  onPress,
}: {
  why: FolderWithheld
  folder: string
  onPress?: () => void
}) {
  return (
    <Button form="main" className="pk-traynotice-go" {...(onPress ? { onPress } : {})}>
      {why !== "gone" ? (
        <>
          <Icon name="folder" className="pk-traynotice-mark" />
          <span className="pk-traynotice-words">
            <span>Allow access to&nbsp;</span>
            <span className="pk-traynotice-name">{folder}</span>
          </span>
        </>
      ) : (
        "Try again"
      )}
    </Button>
  )
}
