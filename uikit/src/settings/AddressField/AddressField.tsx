import { type ReactNode, useId } from "react"
import { FieldMessage } from "../../ui/FieldMessage/FieldMessage"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { Select } from "../../ui/Select/Select"
import { TextField } from "../../ui/TextField/TextField"
import "../KeyForm/KeyForm.css"
import "./AddressField.css"

export interface AddressFieldProps {
  /** The words over the two fields (`Site address`). */
  label: string
  /** The two fields' own names, for a screen reader. */
  firstLabel: string
  domainLabel: string
  first: string
  domain: string
  domains: readonly string[]
  /** The lines under the fields, 4 apart (the address and the bucket it makes). */
  lines: readonly ReactNode[]
  /** What is wrong with the first part: said in the lines' place, the field outlined. */
  message?: string
  readOnly?: boolean
  /** The first part's id (focus when the step opens). */
  id?: string
  onFirst: (value: string) => void
  onLeave: () => void
  onDomain: (domain: string) => void
}

/** A site address in two parts (Designer spec rd-settings 3; Studio kit.css `.k-addr`, `.k-hints`; hand-off 4.5
 *  `51` fig 1): the first part typed (132, the code face), a full stop (`--font-code` 13 `--ink-2`), the domain
 *  picked (236); two lines under, 4 apart. Both fields are described by the lines (or the message). */
export function AddressField({
  label,
  firstLabel,
  domainLabel,
  first,
  domain,
  domains,
  lines,
  message,
  readOnly = false,
  id,
  onFirst,
  onLeave,
  onDomain,
}: AddressFieldProps) {
  const base = useId()
  const labelId = `${base}-label`
  const linesId = `${base}-lines`
  return (
    <div className="pk-set-addr-wf" role="group" aria-labelledby={labelId}>
      <span id={labelId} className="pk-set-addr-label">
        {label}
      </span>
      <div className="pk-set-addr">
        <TextField
          className="pk-set-code pk-set-addr-first"
          aria-label={firstLabel}
          aria-describedby={linesId}
          {...(id !== undefined && { id })}
          value={first}
          isInvalid={message !== undefined}
          isReadOnly={readOnly}
          autoComplete="off"
          spellCheck="false"
          onChange={onFirst}
          onBlur={onLeave}
        />
        <span className="pk-set-addr-dot" aria-hidden="true">
          .
        </span>
        <Select
          className="pk-set-addr-domain"
          aria-label={domainLabel}
          aria-describedby={linesId}
          selectedKey={domain}
          isDisabled={readOnly}
          onSelectionChange={(key) => {
            if (key !== null) onDomain(String(key))
          }}
        >
          {domains.map((d) => (
            <ListBoxItem key={d} id={d}>
              {d}
            </ListBoxItem>
          ))}
        </Select>
      </div>
      <div className="pk-set-hints" id={linesId}>
        {message !== undefined ? (
          <FieldMessage>{message}</FieldMessage>
        ) : (
          lines.map((line, i) => (
            <p key={i} className="pk-hint">
              {line}
            </p>
          ))
        )}
      </div>
    </div>
  )
}
