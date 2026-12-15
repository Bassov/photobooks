import { TextField } from "../../ui/TextField/TextField"
import { SettingsRows, settingsRow } from "../SettingsRows/SettingsRows"
import { HOST, KEY_FIELDS, type KeyField, type KeyValues } from "../hosting"
import "./KeyForm.css"

/** What is copied letter for letter is set in the code face (hand-off 4.4); the address in the interface face. */
const FACE: Record<KeyField, string> = {
  account: "pk-set-code",
  bucket: "pk-set-code",
  key: "pk-set-code",
  secret: "pk-set-secret",
  site: "pk-set-text",
}

export interface KeyFormProps {
  values: KeyValues
  /** The message of each field of the wrong shape. */
  messages: Partial<Record<KeyField, string>>
  /** The fields a failed check outlines (no message). */
  outlined: readonly KeyField[]
  /** While checking: every field read only. */
  readOnly: boolean
  /** Each field's id (the secret is read from the page on `Connect`, never from state; focus after a failure). */
  idOf: (field: KeyField) => string
  /** The secret the field opens with (a scenario's). */
  secretAtStart?: string
  onChange: (field: KeyField, value: string) => void
  onLeave: (field: KeyField) => void
}

/** Keys typed by hand (Designer spec rd-settings 3, 4.4; hand-off 4.4; `14d`, `50` figs 3, 5): five rows. The
 *  secret is an uncontrolled password field (`autocomplete="off"`); its value never reaches the demo's state. */
export function KeyForm({
  values,
  messages,
  outlined,
  readOnly,
  idOf,
  secretAtStart,
  onChange,
  onLeave,
}: KeyFormProps) {
  return (
    <SettingsRows>
      {KEY_FIELDS.map((field) => {
        const row = HOST.rows[field]
        const look = {
          ...settingsRow,
          className: `${settingsRow.className} ${FACE[field]}`,
          label: row.label,
          placeholder: row.placeholder,
          hint: messages[field] ? undefined : row.hint,
          message: messages[field],
          isInvalid: messages[field] !== undefined || outlined.includes(field),
          isReadOnly: readOnly,
          autoComplete: "off",
          id: idOf(field),
          onBlur: () => {
            onLeave(field)
          },
          onChange: (value: string) => {
            onChange(field, value)
          },
        } as const
        return field === "secret" ? (
          <TextField key={field} {...look} type="password" {...(secretAtStart === undefined ? {} : { defaultValue: secretAtStart })} />
        ) : (
          <TextField key={field} {...look} value={values[field]} />
        )
      })}
    </SettingsRows>
  )
}
