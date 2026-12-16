import type { ReactNode } from 'react'
import { Button } from 'react-aria-components'
import { Icon, Tooltip, TooltipTrigger } from '../../../kit'
import type { IconCommand } from './frameValues'

export interface IconGroupProps<Id extends string> {
  commands: readonly IconCommand<Id>[]
  onCommand: (id: Id) => void
  'aria-label'?: string
  'aria-labelledby'?: string
}

/** The kit's `IconGroup` (kit `design/Inspector/Inspector.tsx`, closed to this tree): icon buttons side by side in
 *  one box, 30 tall, the kit's tooltip on each. */
export function IconGroup<Id extends string>({
  commands,
  onCommand,
  ...aria
}: IconGroupProps<Id>) {
  return (
    <div className="pk-insp-iseg" role="group" {...aria}>
      {commands.map((c) => (
        <TooltipTrigger key={c.id}>
          <Button
            className="pk-insp-iseg-btn"
            aria-label={c.label}
            isDisabled={c.isDisabled}
            onPress={() => {
              onCommand(c.id)
            }}
          >
            <Icon name={c.icon} />
          </Button>
          <Tooltip label={c.label} />
        </TooltipTrigger>
      ))}
    </div>
  )
}

/** The kit's `InspRow`: the word 76 wide, the control after it. */
export function InspRow({
  label,
  labelId,
  children,
}: {
  label: string
  labelId: string
  children: ReactNode
}) {
  return (
    <div className="pk-insp-r">
      <span className="pk-insp-label" id={labelId}>
        {label}
      </span>
      {children}
    </div>
  )
}
