import { useId, useSyncExternalStore, type ReactNode } from 'react'
import { finishRuns } from '../../editor/finish/finishRuns'
import { Button, Link } from '../kit'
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
import { siteRunAfterPick, siteShownOf, siteWordsOf } from './siteModel'
import { useFocusOnState } from './useFocusOnState'
import { useSiteFolder } from './useSiteFolder'

function readRuns() {
  return finishRuns.getSnapshot()
}

/**
 * Save website to a folder on the Finish sheet (Spec rd-prod-w6 §7 P41, the kit's SE01–SE07) over today's site
 * export, drawn as the kit's `Cards/SiteCardView` draws it from the door's closed parts (held back from the door
 * until it passes the product's `exactOptionalPropertyTypes`). The folder is the library's remembered one.
 */
export function SiteCard({ title, bookId }: { title: string; bookId: string }) {
  const runs = useSyncExternalStore(finishRuns.subscribe, readRuns, readRuns)
  const { folder, others, answered, choose, save } = useSiteFolder(bookId)
  const run = siteRunAfterPick(runs.site, answered)
  const waits = runs.waits.site
  const c = siteShownOf(run)
  const W = siteWordsOf(title, folder?.name ?? null, others, run)
  const titleId = useId()
  const card = useFocusOnState(c.at)
  let block: ReactNode
  let action: ReactNode = null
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
    block = (
      <>
        <ResultList rows={[{ kind: 'fine', text: W.done }]} label={W.result} />
        <p className="pk-run-note">{W.serve}</p>
        <CopyLine text={W.command} code action={W.copy} done={COPIED} />
      </>
    )
  } else if (c.at === 'fail') {
    block = <FailBlock head={W.failed} reason={c.reason} />
    action = (
      <Starts waits={waits} tip={W.waits} onPress={c.foreign ? choose : save}>
        {c.foreign ? W.pick : W.again}
      </Starts>
    )
  } else if (folder !== null) {
    block = (
      <>
        <OutcomeLine>{W.into}</OutcomeLine>
        <OutcomeLine>{W.books}</OutcomeLine>
        <OutcomeLine>
          <Link onPress={choose}>{W.change}</Link>
        </OutcomeLine>
      </>
    )
    action = (
      <Starts waits={waits} tip={W.waits} onPress={save}>
        {W.go}
      </Starts>
    )
  } else {
    block = <OutcomeLine>{W.line}</OutcomeLine>
    action = (
      <Starts waits={waits} tip={W.waits} onPress={choose}>
        {W.pick}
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
