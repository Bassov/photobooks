import {
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react'
import { finishRuns } from '../../editor/finish/finishRuns'
import { getOpenLibrary } from '../../editor/projectSession'
import { startPublish } from '../../editor/publish/startPublish'
import { isBookOnlineAt } from '../../project'
import type { HostingSummary } from '../../publish/credentials'
import { Button } from '../kit'
import {
  COPIED,
  CopyLine,
  FailBlock,
  OutcomeCard,
  OutcomeLine,
  ResultList,
  RunBlock,
} from '../kitFinish'
import { Starts } from './cardParts'
import { hasHosting, publishShownOf, publishWordsOf } from './publishModel'
import { useFocusOnState } from './useFocusOnState'

function readRuns() {
  return finishRuns.getSnapshot()
}

/** The library records this book online at the hosting's address (written only when an upload there ends; a folder
 *  save never writes it), read again when the run changes state: a publish just shown makes it so. */
function useOnline(bookId: string, address: string, at: string): boolean {
  const [online, setOnline] = useState(false)
  useEffect(() => {
    const library = getOpenLibrary()
    if (library === null || address === '') return
    // a read that ends after the card closed is set on nothing (React drops it)
    void library.storage.getLibrary().then(
      (meta) => {
        if (meta.ok) {
          setOnline(isBookOnlineAt(meta.value, bookId, address))
        }
      },
      () => undefined,
    )
  }, [bookId, address, at])
  return online
}

/** A press of the copy link (a click, Enter or Space on it). */
function isCopyPress(e: Event): boolean {
  const on = (e.target as Element | null)?.closest('.pk-cline-a') ?? null
  if (on === null) return false
  return !(e instanceof KeyboardEvent) || e.key === 'Enter' || e.key === ' '
}

/**
 * The line to copy shows the address without its scheme; `Copy link` copies the whole address (Designer
 * decision, rd-prod-w6 §10). The kit's `CopyLine` copies what it shows, so the whole address is written right
 * after its copy, on the same press.
 */
function useCopiesWhole(card: RefObject<HTMLElement | null>, url: string) {
  useEffect(() => {
    const el = card.current
    if (el === null || url === '') return
    const copy = (e: Event) => {
      if (!isCopyPress(e)) return
      setTimeout(() => {
        navigator.clipboard.writeText(url).catch(() => undefined)
      }, 0)
    }
    el.addEventListener('click', copy, true)
    el.addEventListener('keyup', copy, true)
    return () => {
      el.removeEventListener('click', copy, true)
      el.removeEventListener('keyup', copy, true)
    }
  }, [card, url])
}

/**
 * Publish online on the Finish sheet (Spec rd-prod-w6 §7 P41, the kit's IP01–IP08) over today's publish run,
 * drawn as the kit's `Cards/PublishCardView` draws it from the door's closed parts (the view is held back from
 * the door until it passes the product's `exactOptionalPropertyTypes`). `Publish` starts a run, `Try again`
 * sends the rest; `Connect hosting` and `Open Hosting settings` call `onSettings`.
 */
export function PublishCard({
  title,
  bookId,
  hosting,
  onSettings,
}: {
  title: string
  bookId: string
  hosting: HostingSummary | null
  onSettings: () => void
}) {
  const runs = useSyncExternalStore(finishRuns.subscribe, readRuns, readRuns)
  const run = runs.publish
  const waits = runs.waits.publish
  const c = publishShownOf(run, hosting?.bucket ?? '')
  const W = publishWordsOf(title, hosting, run)
  const online = useOnline(bookId, hosting?.publicBaseUrl ?? '', run.at)
  const titleId = useId()
  const card = useFocusOnState(c.at)
  useCopiesWhole(card, run.at === 'done' ? run.bookUrl : '')
  const settings = (label: string) => (
    <Button data-autofocus="" onPress={onSettings}>
      {label}
    </Button>
  )
  const publish = () => {
    startPublish(run.at === 'fail')
  }
  let block: ReactNode
  let action: ReactNode
  if (c.at === 'run') {
    block = (
      <RunBlock step={c.step} pct={c.pct} note={W.note} labelledBy={titleId} />
    )
    action = (
      <Button data-autofocus="" isPending>
        {W.busy}
      </Button>
    )
  } else if (c.at === 'done') {
    const home = run.at === 'done' ? run.homeUrl : ''
    block = (
      <>
        <ResultList rows={[{ kind: 'fine', text: W.done }]} label={W.result} />
        <CopyLine text={W.address} action={W.copy} done={COPIED} />
        <p className="pk-run-note">{W.counts}</p>
      </>
    )
    action = (
      <Button
        data-autofocus=""
        onPress={() => {
          window.open(home, '_blank', 'noopener,noreferrer')
        }}
      >
        {W.open}
      </Button>
    )
  } else if (c.at === 'fail') {
    block = <FailBlock head={W.failed} reason={c.reason} />
    action = c.inSettings ? (
      settings(W.settings)
    ) : (
      <Starts waits={waits} tip={W.waits} onPress={publish}>
        {W.again}
      </Starts>
    )
  } else if (!hasHosting(hosting, run)) {
    block = <OutcomeLine>{W.none}</OutcomeLine>
    action = settings(W.connect)
  } else {
    block = <OutcomeLine>{online ? W.online : W.line}</OutcomeLine>
    action = (
      <Starts waits={waits} tip={W.waits} onPress={publish}>
        {W.go}
      </Starts>
    )
  }
  const status =
    c.at === 'run' ? W.status.run : c.at === 'done' ? W.status.done : ''
  return (
    <OutcomeCard
      ref={card}
      title={W.title}
      titleId={titleId}
      layout="row"
      inState={c.at !== 'rest'}
      status={status}
      action={action}
    >
      {block}
    </OutcomeCard>
  )
}
