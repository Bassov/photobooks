import { Button as AriaButton } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { UNDER } from "../float"
import "./FolderName.css"

export interface FolderNameProps {
  /** The folder's own name: `Polka`. */
  name: string
  /** Its path line: `Pictures / Polka`. */
  path: string
  /** A click asks before the folder is changed (`ChangeFolderDialog`, stage item S6). */
  onPress?: (() => void) | undefined
}

/** The library folder's name in the heading row (spec rd-start 3, Studio `.k-libchip`): a field-form
 *  button 24 tall; under the pointer its tooltip stands 8 px under it, left edges in line. */
export function FolderName({ name, path, onPress }: FolderNameProps) {
  const tip = `${path}. Change the library folder…`
  return (
    <TooltipTrigger>
      <AriaButton className="pk-foldername" aria-label={tip} {...(onPress ? { onPress } : {})}>
        <Icon name="folder" />
        <span>{name}</span>
      </AriaButton>
      <Tooltip label={tip} placement="bottom start" offset={UNDER} />
    </TooltipTrigger>
  )
}
