import { useState } from "react"
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import "../../ui/Dialog/Dialog.css"
import { TextField } from "../../ui/TextField/TextField"
import "./SaveStyleDialog.css"

/* SaveStyleDialog (Designer spec rd-design 3 row SaveStyleDialog, 4.10 "Save as a style…"; mockup.html): rd-
   foundation's plain dialog, 400 wide, padding 22 22 18; the title `Save as a style`; 16 px under it `Name` over a
   356 × 28 field holding the proposed name, selected; `Cancel` and `Save style` (ink) 20 px under, at the right.
   An empty name turns `Save style` off; a name in use turns the field wrong with `A style with this name exists`
   under it. Enter saves, Esc cancels. Composed from React Aria's modal and `ui/Dialog`'s look because the kit's
   `Dialog` has a 34 field and a main button that is never off. */

export interface SaveStyleDialogProps {
  isOpen: boolean
  /** The name the field starts with (selected). */
  initialName: string
  /** Whether a name is taken already. */
  inUse: (name: string) => boolean
  /** Saved with this name (trimmed by the caller's state). */
  onSave: (name: string) => void
  onCancel: () => void
}

/** The field and buttons; mounted with the dialog, so each opening starts from the proposed name. */
function SaveStyleBody({ initialName, inUse, onSave, onCancel }: Omit<SaveStyleDialogProps, "isOpen">) {
  const [name, setName] = useState(initialName)
  const empty = name.trim() === ""
  const taken = !empty && inUse(name)
  const ok = !empty && !taken
  return (
    <>
      <Heading slot="title" className="pk-dlg-title">
        Save as a style
      </Heading>
      <div className="pk-dlg-mid pk-savestyle-mid">
        <TextField
          label="Name"
          value={name}
          onChange={setName}
          message={taken ? "A style with this name exists" : undefined}
          className="pk-savestyle-field"
          autoFocus
          onFocus={(e) => {
            e.target.select()
          }}
          onKeyDown={(e) => {
            // React Aria stops a key here by default: Esc goes on to the dialog, which cancels
            if (e.key === "Enter") {
              if (ok) onSave(name)
            } else e.continuePropagation()
          }}
        />
      </div>
      <div className="pk-dlg-foot">
        <Button onPress={onCancel} data-cancel="">
          Cancel
        </Button>
        <Button
          form="loss"
          isDisabled={!ok}
          onPress={() => {
            onSave(name)
          }}
        >
          Save style
        </Button>
      </div>
    </>
  )
}

/** `Save as a style…`: opened from the Style list; Esc and `Cancel` close it, focus goes back to the list's field. */
export function SaveStyleDialog({ isOpen, onCancel, ...props }: SaveStyleDialogProps) {
  return (
    <ModalOverlay
      className="pk-scrim"
      isOpen={isOpen}
      isDismissable={false}
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
    >
      <Modal className="pk-modal pk-savestyle-modal">
        <Dialog className="pk-dlg pk-savestyle" data-tone="plain">
          <SaveStyleBody {...props} onCancel={onCancel} />
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
