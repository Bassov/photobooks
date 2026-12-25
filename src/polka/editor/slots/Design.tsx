import type { ReactNode } from 'react'
import { DesignHost } from '../design/DesignHost'
import { changedHeaderOf } from '../masters/items/changedHeader'
import { useMode } from '../state/mode'
import { useView } from '../state/view'

/** Design's table (Spec rd-prod-w3 §4): `DesignHost` on the open spread while the mode is `design`, else none.
 *  `over` floats over the table as on Arrange's. */
export function Design({ over }: { over?: ReactNode }) {
  const mode = useMode()
  const { spreadId } = useView()
  if (mode !== 'design' || spreadId === null) return null
  return (
    <DesignHost
      turnKey={spreadId}
      spreadId={spreadId}
      over={over}
      headerOf={changedHeaderOf}
    />
  )
}
