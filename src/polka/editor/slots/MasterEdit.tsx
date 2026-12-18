import type { ReactNode } from 'react'
import { MasterEditHost } from '../masters/edit/MasterEditHost'
import type { MasterEdit as Open } from '../masters/state/edit'

/** The master's page on the table (Spec rd-prod-w4 §5, §7 P32a) while a master is open. `over` floats over the
 *  table as on Design's. */
export function MasterEdit({ edit, over }: { edit: Open; over?: ReactNode }) {
  return (
    <MasterEditHost
      key={edit.parentId}
      parentId={edit.parentId}
      picked={edit.picked}
      over={over}
    />
  )
}
