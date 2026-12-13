import { useEffect, useRef } from "react"
import {
  Button as AriaButton,
  Group,
  Input,
  SearchField as AriaSearchField,
  type SearchFieldProps as AriaSearchFieldProps,
} from "react-aria-components"
import { Field, rootClass, type FieldWords } from "../Field/Field"
import { Icon } from "../Icon/Icon"
import "./SearchField.css"

export interface SearchFieldProps extends Omit<AriaSearchFieldProps, "children" | "className" | "style">, FieldWords {
  placeholder?: string
  /** A key that focuses the field from anywhere on the page (not while typing elsewhere); shown
   *  at the right end while the field is empty: "/". */
  shortcut?: string
  /** A specimen's forced state: `hover`, `open` (typing). */
  "data-force"?: string
  className?: string
}

function typingElsewhere(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
}

/** Search (Studio kit.css `.k-search`): 34 tall, the magnifier, the key at the right; with a value
 *  the clear × stands in the key's place. Esc clears (React Aria). */
export function SearchField({
  label,
  side,
  labelWidth,
  hint,
  message,
  placeholder,
  shortcut,
  className,
  isInvalid,
  "data-force": force,
  ...props
}: SearchFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!shortcut) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== shortcut || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const el = input.current
      if (!el || el.disabled || typingElsewhere(e.target)) return
      e.preventDefault()
      el.focus()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [shortcut])
  const wrong = isInvalid ?? message != null
  return (
    <AriaSearchField
      validationBehavior="aria"
      {...props}
      isInvalid={wrong}
      className={rootClass("pk-searchfield", className)}
    >
      {({ isEmpty, isDisabled }) => (
        <Field label={label} side={side} labelWidth={labelWidth} hint={hint} message={message} size={34}>
          <Group
            role="presentation"
            className="pk-fld pk-search"
            data-size={34}
            data-force={force}
            data-empty={isEmpty || undefined}
            isDisabled={isDisabled}
            isInvalid={wrong}
          >
            <Icon name="search" className="pk-search-icon" />
            <Input ref={input} className="pk-fld-input" {...(placeholder !== undefined && { placeholder })} />
            {!isEmpty ? (
              <AriaButton className="pk-search-x" aria-label="Clear">
                <Icon name="x" />
              </AriaButton>
            ) : shortcut && !isDisabled ? (
              <kbd className="pk-search-key">{shortcut}</kbd>
            ) : null}
          </Group>
        </Field>
      )}
    </AriaSearchField>
  )
}
