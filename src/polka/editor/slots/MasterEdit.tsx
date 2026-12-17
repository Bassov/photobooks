import type { ReactNode } from 'react'
import { MasterEditHost } from '../masters/edit/MasterEditHost'
import { useMasterEdit } from '../masters/state/edit'

/** The master's page on the table (Spec rd-prod-w4 §5, §7 P32a) while a master is open, else none. `over` floats
 *  over the table as on Design's. */
export function MasterEdit({ over }: { over?: ReactNode }) {
  const edit = useMasterEdit()
  if (edit === null) return null
  return (
    <MasterEditHost
      key={edit.parentId}
      parentId={edit.parentId}
      picked={edit.picked}
      over={over}
    />
  )
}
