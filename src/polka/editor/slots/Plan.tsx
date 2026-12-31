import { startTransition, useEffect, useState } from 'react'
import { getBookStoreSnapshot } from '../../../editor/bookStore'
import { PlanHost } from '../../plan/PlanHost'
import { CarryLayer } from '../spread/CarryLayer'

/** The whole book on the table (Spec rd-prod-w2 §4, §7 P11b); photos carried into a gap of it (§9 P13). A book
 *  view that mounts while a folder is read (the editor's first paint after Start) has its plan in its own render
 *  after the editor's: the plan's mount (its cells, their buttons and the layout they read) in the editor's mount
 *  made one task far longer than a frame at 4x CPU (big-folder-4x-longest-task). A transition, in slices; a book
 *  view opened outside a read draws its plan at once, as before. */
export function Plan() {
  const [planOn, setPlanOn] = useState(
    () => !getBookStoreSnapshot().importRunning,
  )
  useEffect(() => {
    if (planOn) return
    startTransition(() => {
      setPlanOn(true)
    })
  }, [planOn])
  return (
    <>
      {planOn ? <PlanHost /> : null}
      <CarryLayer />
    </>
  )
}
