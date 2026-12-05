import { useEffect, useRef, useState } from "react"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { FirstRun } from "../FirstRun/FirstRun"
import { SampleLine } from "../SampleLine/SampleLine"
import { scenarioOf } from "../scenarios"
import { StartBar } from "../StartBar/StartBar"
import { StartScreen } from "../StartScreen/StartScreen"
import { Step, StepLine, Steps } from "../Steps/Steps"
import { ALBUMS, folderPath, type LibraryFolder, POLKA } from "./library"
import { isStill } from "./state"

const SLUG = "open-save-project"

/** Making a book (spec rd-start 4.2 "Opening"): in the kit, the frame's page in the state of making. */
const MAKING_BOOK = "#/feature/editor-chrome-toolbar?scenario=Making%20the%20book"

/** The page `open-save-project` "First run and the library folder" (spec rd-start 4.1, 5): Start, live.
 *  A scenario sets where it begins; a new scenario starts again from its own state. */
export function FirstRunDemo({ scenario }: { scenario: string }) {
  const s = scenarioOf(SLUG, scenario)
  return <Live key={s?.name ?? ""} library={s?.state.library ?? null} />
}

function Live({ library: first }: { library: LibraryFolder | null }) {
  const [library, setLibrary] = useState(first)
  const [moved, setMoved] = useState(false)
  const page = useRef<HTMLDivElement>(null)
  const makeBook = () => {
    location.hash = MAKING_BOOK
  }
  // A choice replaces the step that had the focus: the focus goes on to the next yellow button.
  useEffect(() => {
    if (moved) page.current?.querySelector<HTMLElement>('.pk-btn[data-form="main"]')?.focus()
  }, [moved, library])
  const choose = (f: LibraryFolder) => {
    setLibrary(f)
    setMoved(true)
  }
  return (
    <StartScreen bar={<StartBar />} still={isStill()}>
      <FirstRun
        headline="Give it a folder of photos and get back a book, already laid out."
        line="Change the pages you care about and leave the rest as they are."
        facts="Your photos and books stay on this computer, and there is no account to make. Works in Chrome and Edge."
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
                  <Button form="main" onPress={() => choose(POLKA)}>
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
                <Step
                  n={1}
                  state="done"
                  title={`Books are kept in ${library.name}`}
                >
                  <StepLine>
                    <span>{folderPath(library)}</span>
                    {/* No question: the screen already says that nothing is moved (hand-off 4.3). */}
                    <Link onPress={() => choose(ALBUMS)}>Change</Link>
                  </StepLine>
                </Step>
                <Step
                  n={2}
                  title="Choose the photos for your first book"
                  text="One folder of photos. They are read where they are. You can also drop the folder anywhere in this window."
                >
                  <Button form="main" onPress={makeBook}>
                    Choose a photo folder…
                  </Button>
                </Step>
              </>
            )}
          </Steps>
          <SampleLine>
            <Link onPress={makeBook}>Try the sample trip</Link>
            <span>38 photos, nothing is saved</span>
          </SampleLine>
        </div>
      </FirstRun>
    </StartScreen>
  )
}
