import { useEffect, useRef, useState } from "react"
import { useWalk } from "../../demo/walk"
import { FACTS } from "../../sample/book"
import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { FirstRun } from "../FirstRun/FirstRun"
import { LookingLine } from "../LookingLine/LookingLine"
import { SampleLine } from "../SampleLine/SampleLine"
import { scenarioOf } from "../scenarios"
import { StartScreen } from "../StartScreen/StartScreen"
import { Step, StepLine, Steps } from "../Steps/Steps"
import { useFolderDrop } from "../useFolderDrop"
import { DemoStartBar } from "./DemoStartBar"
import { ALBUMS, folderPath, type LibraryFolder, POLKA, PRINTS } from "./library"
import { barMenuOf, isStill, makeBook, startMenuOff, type StartState } from "./state"

const SLUG = "open-save-project"

/** Making a book (spec rd-start 4.2 "Opening"): in the kit, the frame's page in the state of making. */
const MAKING_BOOK = "#/feature/editor-chrome-toolbar?scenario=Making%20the%20book"
/** The library is open again (spec 4.1 "→ Books"): in the kit, the page of your books. */
const BOOKS = "#/feature/recents-home?scenario=Books"

const FIRST_RUN: StartState = { library: null }

/** The page `open-save-project` "First run and the library folder" (spec rd-start 4.1, 5): Start, live.
 *  A scenario sets where it begins; a new scenario starts again from its own state. */
export function FirstRunDemo({ scenario }: { scenario: string }) {
  const s = scenarioOf(SLUG, scenario)
  return <FirstRunStart key={s?.name ?? ""} first={s?.state ?? FIRST_RUN} />
}

/** The hidden page `start-looking` (A08): Start while a chosen folder is looked through, live. */
export function LookingDemo({ scenario }: { scenario: string }) {
  const s = scenarioOf("start-looking", scenario)
  return <FirstRunStart key={s?.name ?? ""} first={s?.state ?? FIRST_RUN} />
}

export interface FirstRunStartProps {
  first: StartState
  /** The toasts of the screen this one replaces (the books screen after its last book was removed). */
  toasts?: ToastQueue
  /** The focus on the yellow button at the start (spec 4.2: no book is left). */
  focusMain?: boolean
}

/** Start before a book is made, live: the first run, "Library chosen", "Chrome asks again", "Folder not
 *  found" (spec 4.1). The books screen shows it when its last book is removed (spec 4.2 "Remove"). */
export function FirstRunStart({ first, toasts: given, focusMain = false }: FirstRunStartProps) {
  const [library, setLibrary] = useState(first.library)
  const [access, setAccess] = useState(first.access)
  const [moved, setMoved] = useState(focusMain)
  const page = useRef<HTMLDivElement>(null)
  const [toasts] = useState(() => given ?? new ToastQueue())
  // the empty book's loose prints that did not arrive (Designer hand-off rd-demo-book-1 3, 4.6)
  usePhotoTrouble(toasts)
  // in the demo's window the walk's joins stand for the kit's links (Designer spec rd-demo 4.5)
  const walk = useWalk()
  // a drop makes a book only once a library is open; before that it is refused (spec 4.2)
  const drop = useFolderDrop({
    library: library !== null && access === undefined,
    onMakeBook: walk ? () => walk.makeBook("drop") : makeBook,
    toasts,
    shown: first.drop,
  })
  const go = (hash: string) => () => {
    location.hash = hash
  }
  const making = (from: "folder" | "sample") => (walk ? () => walk.makeBook(from) : go(MAKING_BOOK))
  // A08: the chosen folder looked through, no photo found yet (the demo's folders give one at once, so the
  // book opens at the press, as the product's does at a folder's first photo).
  const looking = first.looking ?? null
  // A choice replaces the step that had the focus: the focus goes on to the next yellow button.
  useEffect(() => {
    if (moved) page.current?.querySelector<HTMLElement>('.pk-btn[data-form="main"]')?.focus()
  }, [moved, library])
  const choose = (f: LibraryFolder) => {
    setLibrary(f)
    setAccess(undefined)
    setMoved(true)
  }
  // The demo's library: Pictures / Polka at once (note `library`); `Change` leads back to no library.
  const chooseLibrary = () => {
    choose(POLKA)
    walk?.libraryChosen()
  }
  const change = () => {
    if (!walk) {
      choose(ALBUMS)
      return
    }
    setLibrary(null)
    setAccess(undefined)
    setMoved(true)
    walk.libraryForgotten()
  }
  // Chrome's permission question: in the demo it is answered Allow (note `allow`)
  const allow = () => {
    if (!walk) {
      location.hash = BOOKS
      return
    }
    setAccess(undefined)
    walk.say("allow")
  }
  // In the product Chrome's folder dialog; in the kit the other sample folder at once.
  const another = (
    <SampleLine flush>
      <Link onPress={() => choose(ALBUMS)}>Use another folder…</Link>
    </SampleLine>
  )
  const screen =
    library !== null && access === "ask" ? (
      <FirstRun
        headline={`Your books are in the folder ${library.name}.`}
        line="Chrome asks again when you come back to the site."
        facts="Nothing is moved or deleted when you allow access or choose another folder."
        prints={PRINTS}
      >
        <div ref={page}>
          <Steps one>
            <Step
              n={1}
              title="Let Chrome open the folder"
              text="Your books come back as you left them. Choose “Allow on every visit” in Chrome’s question and it will not ask again."
            >
              <Button form="main" onPress={allow}>
                <Icon name="folder" />
                <span>Allow access to {library.name}</span>
              </Button>
            </Step>
          </Steps>
          {another}
        </div>
      </FirstRun>
    ) : library !== null && access === "missing" ? (
      <FirstRun
        headline={`Polka cannot find the folder ${library.name}.`}
        line="If it is on a drive that is not plugged in, connect the drive."
        facts="Nothing is moved or deleted when you choose another folder."
        prints={PRINTS}
      >
        <div ref={page}>
          <Steps one>
            <Step n={1} title="Look for it again" text="Your books are where you left them. Nothing was deleted.">
              <Button form="main" onPress={go(BOOKS)}>
                Try again
              </Button>
            </Step>
          </Steps>
          {another}
        </div>
      </FirstRun>
    ) : (
      <FirstRun
        headline="Give it a folder of photos and make a book of them."
        line="Place the photos you want, or let Polka fill the pages for you."
        facts="Your photos and books stay on this computer, and there is no account to make. Works in Chrome and Edge."
        lifted={drop.over}
        prints={PRINTS}
      >
        <div ref={page}>
          <Steps>
            {library === null ? (
              <>
                <Step
                  n={1}
                  title="Choose where your books are kept"
                  text="One folder on this computer, your library. Chrome asks once for permission to save there, and every book is saved into it as you work."
                >
                  {/* In the product Chrome's folder dialog; in the kit the sample's folder at once. */}
                  <Button form="main" onPress={chooseLibrary}>
                    Choose the library folder…
                  </Button>
                </Step>
                <Step
                  n={2}
                  state="later"
                  title="Choose the photos for your first book"
                  text="One folder of photos. They are read where they are."
                />
              </>
            ) : (
              <>
                <Step n={1} state="done" title={`Books are kept in ${library.name}`}>
                  <StepLine>
                    <span>{folderPath(library)}</span>
                    {/* No question: the screen already says that nothing is moved (hand-off 4.3). */}
                    <Link onPress={change}>Change</Link>
                  </StepLine>
                </Step>
                <Step
                  n={2}
                  title="Choose the photos for your first book"
                  text="One folder of photos. They are read where they are. You can also drop the folder anywhere in this window."
                >
                  <Button form="main" isDisabled={looking !== null} onPress={making("folder")}>
                    Choose a photo folder…
                  </Button>
                  {looking !== null ? <LookingLine folder={looking} /> : null}
                </Step>
              </>
            )}
          </Steps>
          <SampleLine>
            <Link onPress={making("sample")}>Try the sample trip</Link>
            <span>{`${String(FACTS.photographs)} photos, nothing is saved`}</span>
          </SampleLine>
        </div>
      </FirstRun>
    )
  return (
    <StartScreen bar={<DemoStartBar onMenu={barMenuOf(walk)} off={startMenuOff(library)} />} still={isStill()} size={first.root} drop={drop} toasts={toasts}>
      {screen}
    </StartScreen>
  )
}
