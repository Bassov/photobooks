import { type ChangeEvent, useContext, useLayoutEffect, useRef } from "react"
import { Group, InputContext, TextField as AriaTextField, type TextFieldProps as AriaTextFieldProps } from "react-aria-components"
import { Field, rootClass, type FieldWords } from "../../ui/Field/Field"
import { Icon } from "../../ui/Icon/Icon"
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
          <SecretField key={field} {...look} type="password" atStart={secretAtStart} />
        ) : (
          <TextField key={field} {...look} value={values[field]} />
        )
      })}
    </SettingsRows>
  )
}

type SecretFieldProps = FieldWords &
  Omit<AriaTextFieldProps, "children" | "className" | "style" | "onChange" | "value" | "defaultValue"> & {
    className: string
    placeholder: string
    onChange: (value: string) => void
    /** The secret the field opens with: set on the element, never as its `value` attribute. */
    atStart: string | undefined
  }

/** The secret row: `TextField`'s look and wiring (label, hint, message, wrong, read only), but the input is a native
 *  uncontrolled one. React Aria's field keeps its value in state and React mirrors a controlled value into the
 *  `value` attribute, so the secret would sit in the markup; here it lives in the element only. */
function SecretField({ label, side, labelWidth, hint, message, className, placeholder, isInvalid, onChange, atStart, ...props }: SecretFieldProps) {
  const wrong = isInvalid ?? message != null
  return (
    <AriaTextField validationBehavior="aria" {...props} isInvalid={wrong} className={rootClass("pk-textfield", className)}>
      <Field label={label} side={side} labelWidth={labelWidth} hint={hint} message={message} size={28}>
        <Group role="presentation" className="pk-fld" data-size={28} isInvalid={wrong}>
          <SecretInput placeholder={placeholder} onChange={onChange} atStart={atStart} />
          {wrong ? <Icon name="tri" className="pk-fld-wrong" /> : null}
        </Group>
      </Field>
    </AriaTextField>
  )
}

/** The field's input props from React Aria without its value and its change handler (both would hold the secret). */
function SecretInput({ placeholder, onChange, atStart }: Pick<SecretFieldProps, "placeholder" | "onChange" | "atStart">) {
  const context = useContext(InputContext) as (Record<string, unknown> & { ref?: (el: HTMLInputElement | null) => void }) | null
  const { value: _value, defaultValue: _defaultValue, onChange: _onChange, ref: wire, ...aria } = context ?? {}
  const own = useRef<HTMLInputElement | null>(null)
  useLayoutEffect(() => {
    if (own.current && atStart !== undefined) own.current.value = atStart
  }, [atStart])
  return (
    <input
      {...aria}
      ref={(el) => {
        own.current = el
        wire?.(el)
      }}
      className="pk-fld-input"
      placeholder={placeholder}
      onChange={(e: ChangeEvent<HTMLInputElement>) => {
        onChange(e.target.value)
      }}
    />
  )
}
