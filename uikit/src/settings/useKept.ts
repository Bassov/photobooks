import { useState } from "react"
import type { KeyboardEvent } from "react-aria-components"

export interface KeptOptions<T> {
  /** What is kept now. */
  kept: T
  /** Keeps a right value (called on leave and on Enter, only when the value changed). */
  onKeep: (value: T) => void
  /** What is wrong with a value, or `null` when it is right (spec 4.2: checked at the moment it would be kept). */
  check?: (value: T) => string | null
  /** A value that must hold something: left empty, it goes back to what was kept (spec 4.2). */
  isEmpty?: (value: T) => boolean
}

/** No Save (spec 4.2; hand-off 4.1): a value is kept when its field is left or Enter is pressed; Esc puts back
 *  what was kept and keeps focus. A wrong value is not kept: the field shows its message and is checked again on
 *  every change, so the message goes as soon as the value is right (it is kept at the next leave or Enter).
 *  Unmounting drops a value not kept (another section or shop picked, Settings left). */
export function useKept<T>({ kept, onKeep, check, isEmpty }: KeptOptions<T>) {
  const [value, setValue] = useState<T>(kept)
  const [message, setMessage] = useState<string | null>(null)
  const [base, setBase] = useState<T>(kept)
  // what was kept changed from outside (another field's keep, a command): show it
  if (!Object.is(base, kept)) {
    setBase(kept)
    setValue(kept)
    setMessage(null)
  }

  const keep = () => {
    const wrong = check?.(value) ?? null
    setMessage(wrong)
    if (wrong !== null) return
    if (isEmpty?.(value)) {
      setValue(kept)
      return
    }
    if (!Object.is(value, kept)) onKeep(value)
  }

  const putBack = () => {
    setValue(kept)
    setMessage(null)
  }

  return {
    value,
    message,
    /** Spread on the field: `value`, `onChange`, `onBlur`, `onKeyDown`, `message`. */
    field: {
      value,
      message: message ?? undefined,
      onChange: (next: T) => {
        setValue(next)
        if (message !== null) setMessage(check?.(next) ?? null)
      },
      onBlur: keep,
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault()
          keep()
        } else if (e.key === "Escape") {
          // React Aria's key events stop at the field unless they continue: the page's own Esc is not reached
          e.preventDefault()
          putBack()
        }
      },
    },
  }
}
