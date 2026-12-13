import { FirstRun } from "../../start/FirstRun/FirstRun"
import { SampleLine } from "../../start/SampleLine/SampleLine"
import { Step, Steps } from "../../start/Steps/Steps"
import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import "./NoPhotosScreen.css"

/** What the folder holds: its files and how many of them are HEIC. `null`: nothing at all. */
export interface FolderFiles {
  count: number
  heic: number
}

export interface NoPhotosScreenProps {
  /** The folder's name, as the h1 says it. */
  folder: string
  /** The folder's files; `null` when the folder is empty. */
  files: FolderFiles | null
  /** `Choose a folder…`: Chrome's folder dialog. */
  onChoose: () => void
  /** `Back to your books`. */
  onBack: () => void
}

const KINDS = "A book is made from JPEG, PNG and WebP photos."

/** The line under the h1 (hand-off rd-book 4.2): an empty folder, or files none of which is a photo. */
export function noPhotosLine(files: FolderFiles | null): string {
  return files === null
    ? "The folder is empty."
    : `Polka found ${String(files.count)} files in the folder, and none of them is a photo it can open.`
}

/** The right page's text: the kinds a book is made from, and the HEIC sentence when HEIC files are there. */
export function noPhotosText(files: FolderFiles | null): string {
  const heic = files?.heic ?? 0
  return heic > 0
    ? `${KINDS} ${String(heic)} of the files here are HEIC, which Chrome cannot open: saved as JPEG, they will come in.`
    : KINDS
}

/** The folder chosen for a new book holds no photo Polka can open (Studio `01g`, hand-off rd-book 4.2, program
 *  D10.7): no book is made, so Start's screen stands, laid out as rd-start's allow screen, without the prints.
 *  The left page says what is in the way, the right page the way on. */
export function NoPhotosScreen({ folder, files, onChoose, onBack }: NoPhotosScreenProps) {
  return (
    <div className="pk-nophotos">
      <FirstRun
        headline={`No photos in ${folder}.`}
        line={noPhotosLine(files)}
        facts="No book was made, and nothing was saved or changed in the folder."
      >
        <Steps one>
          <Step n={1} title="Choose another folder" text={noPhotosText(files)}>
            <Button form="main" onPress={onChoose}>
              <Icon name="folder" />
              <span>Choose a folder…</span>
            </Button>
          </Step>
        </Steps>
        <SampleLine flush>
          <Link onPress={onBack}>Back to your books</Link>
        </SampleLine>
      </FirstRun>
    </div>
  )
}
