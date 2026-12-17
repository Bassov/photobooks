import { dispatchBookOp } from '../../../../editor/bookStore'
import { nameInUse, SaveStyleDialog, type OwnStyle } from '../../../kitDesign'

export interface SaveStyleHostProps {
  spreadId: string
  frameId: string
  /** The book's own styles, whose names (with `None` and the built-in three) are taken. */
  own: readonly OwnStyle[]
  /** The name the dialog proposes; null while it is closed. */
  name: string | null
  onClose: () => void
}

/**
 * `Save as a style…` (Spec rd-prod-w3 §9 P25c): the kit's `SaveStyleDialog` over `newFrameStyle`. An empty name turns
 * `Save style` off and a name in use turns the field wrong (the kit's rules); Save copies the frame's numbers to a new
 * style under the name (trimmed by `newFrameStyle`) and gives the frame that style, one undo step. The dialog's body
 * mounts with each opening, so it starts from the proposed name.
 */
export function SaveStyleHost(props: SaveStyleHostProps) {
  const { own, onClose } = props
  return (
    <SaveStyleDialog
      isOpen={props.name !== null}
      initialName={props.name ?? ''}
      inUse={(name) => nameInUse(name, own)}
      onSave={(name) => {
        dispatchBookOp({
          type: 'newFrameStyle',
          spreadId: props.spreadId,
          frameId: props.frameId,
          name,
        })
        onClose()
      }}
      onCancel={onClose}
    />
  )
}
