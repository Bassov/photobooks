import { useContext, useEffect, useRef, useState } from 'react'
import {
  changeLibraryFolder,
  chooseLibraryFolder,
  regrantLibrary,
  retryLibrary,
} from '../../editor/projectSession'
import { prefetchEditorOpening } from '../../editor/prefetchEditorOpening'
import { Button, Icon, Link, ToastQueue } from '../kit'
import {
  FirstRun,
  LookingLine,
  SampleLine,
  Step,
  StepLine,
  Steps,
  useFolderDrop,
} from '../kitStart'
import { NoPhotos } from './NoPhotos'
import { FIRST_RUN_PRINTS } from './prints'
import { StartFrame } from './StartFrame'
import {
  firstRunStep,
  focusIsFree,
  oweFocus,
  payFocus,
  ShownSurface,
  StartToasts,
  stepOwesFocus,
  useProjectSnapshot,
} from './startState'
import { useMakeBook } from './useMakeBook'
import { SAMPLE_FACTS, useSample } from './useSample'

/** Today's fallback when the folder's name is not known. */
const LIBRARY_FOLDER = 'library folder'

const run = (action: () => Promise<unknown>) => () => {
  void action()
}

/** A yellow button's action: its focus is owed back when the action ends. */
const runOwing = (action: () => Promise<unknown>) => () => {
  oweFocus()
  void action()
}

export interface FirstRunScreenProps {
  /** The screen waits for a reading (the library's first listing): the bar alone. */
  pending?: boolean
}

/** Start before a book is made, from the session (Designer Spec rd-prod-w1 §5). */
export function FirstRunScreen({ pending = false }: FirstRunScreenProps) {
  const project = useProjectSnapshot()
  const step = firstRunStep(project)
  const busy = pending || project.restorePending
  const off = project.actionBusy
  const name = project.libraryLabel ?? LIBRARY_FOLDER
  const page = useRef<HTMLDivElement>(null)
  const [own] = useState(() => new ToastQueue())
  const toasts = useContext(StartToasts) ?? own
  const make = useMakeBook(toasts)
  const sample = useSample(toasts)
  // a drop makes a book only into a library that is open and not asking
  const drop = useFolderDrop({
    library: step === 'library-chosen',
    onMakeBook: make.dropped,
    toasts,
  })

  // The surface on screen trails the session's: a screen whose surface is
  // leaving draws the next step but must not take its focus (T-80).
  const host = useContext(ShownSurface)
  const leaving = host !== null && host !== project.surface
  const reading = make.reading

  // the library is known: what a photo folder's choice needs is fetched while the page is idle
  useEffect(() => {
    if (step === 'library-chosen') {
      prefetchEditorOpening()
    }
  }, [step])

  // None on load; a press or a choice that replaces the step owes the focus:
  // it goes on to the yellow button once that can be pressed (the kit's
  // `moved` rule), unless the person has put it elsewhere meanwhile.
  useEffect(() => {
    if (busy || leaving || !stepOwesFocus(step)) {
      return
    }
    const button = page.current?.querySelector<HTMLButtonElement>(
      '.pk-btn[data-form="main"]',
    )
    if (!button || button.disabled) {
      return
    }
    if (focusIsFree(document.activeElement)) {
      button.focus()
    }
    payFocus()
  }, [busy, leaving, step, off, reading])

  const another = (
    <SampleLine flush>
      <Link isDisabled={off} onPress={run(changeLibraryFolder)}>
        Use another folder…
      </Link>
    </SampleLine>
  )

  const screen =
    make.noPhotos !== null && step === 'library-chosen' ? (
      <NoPhotos found={make.noPhotos} make={make} />
    ) : step === 'asks-again' ? (
      <FirstRun
        headline={`Your books are in the folder ${name}.`}
        line="Chrome asks again when you come back to the site."
        facts="Nothing is moved or deleted when you allow access or choose another folder."
        prints={FIRST_RUN_PRINTS}
      >
        <div ref={page}>
          <Steps one>
            <Step
              n={1}
              title="Let Chrome open the folder"
              text="Your books come back as you left them. Choose “Allow on every visit” in Chrome’s question and it will not ask again."
            >
              <Button
                form="main"
                isDisabled={off}
                onPress={runOwing(regrantLibrary)}
              >
                <Icon name="folder" />
                <span>Allow access to {name}</span>
              </Button>
            </Step>
          </Steps>
          {another}
        </div>
      </FirstRun>
    ) : step === 'not-found' ? (
      <FirstRun
        headline={`Polka cannot find the folder ${name}.`}
        line="If it is on a drive that is not plugged in, connect the drive."
        facts="Nothing is moved or deleted when you choose another folder."
        prints={FIRST_RUN_PRINTS}
      >
        <div ref={page}>
          <Steps one>
            <Step
              n={1}
              title="Look for it again"
              text="Your books are where you left them. Nothing was deleted."
            >
              <Button
                form="main"
                isDisabled={off}
                onPress={runOwing(retryLibrary)}
              >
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
        prints={FIRST_RUN_PRINTS}
        lifted={drop.over}
      >
        <div ref={page}>
          <Steps>
            {step === 'first-run' ? (
              <>
                <Step
                  n={1}
                  title="Choose where your books are kept"
                  text="One folder on this computer, your library. Chrome asks once for permission to save there, and every book is saved into it as you work."
                >
                  <Button
                    form="main"
                    isDisabled={off}
                    onPress={runOwing(chooseLibraryFolder)}
                  >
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
                <Step n={1} state="done" title={`Books are kept in ${name}`}>
                  <StepLine>
                    <span>{name}</span>
                    {/* No question: the screen already says that nothing is moved. */}
                    <Link isDisabled={off} onPress={run(changeLibraryFolder)}>
                      Change
                    </Link>
                  </StepLine>
                </Step>
                <Step
                  n={2}
                  title="Choose the photos for your first book"
                  text="One folder of photos. They are read where they are. You can also drop the folder anywhere in this window."
                >
                  {/* off while a folder is read (§8: nothing else changes) */}
                  <Button
                    form="main"
                    isDisabled={off || make.reading}
                    onPress={make.choose}
                  >
                    Choose a photo folder…
                  </Button>
                  {make.looking !== null ? (
                    <LookingLine folder={make.looking} />
                  ) : null}
                </Step>
              </>
            )}
          </Steps>
          <SampleLine>
            <Link isDisabled={off || sample.opening} onPress={sample.open}>
              Try the sample trip
            </Link>
            <span>{SAMPLE_FACTS}</span>
          </SampleLine>
        </div>
      </FirstRun>
    )

  return (
    <StartToasts.Provider value={toasts}>
      <StartFrame busy={busy} drop={drop}>
        {screen}
      </StartFrame>
    </StartToasts.Provider>
  )
}
