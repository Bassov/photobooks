import { type KeyboardEvent, useEffect, useRef } from "react"
import "./TitleField.css"

export interface TitleFieldProps {
  value: string
  /** The trimmed new title, or `null` (Esc, empty or unchanged); `back`: Enter or Esc, not a blur. */
  onDone: (next: string | null, back: boolean) => void
}

/** A book's title typed in place on its tile (spec rd-start 3 `TitleField`, 4.2 Rename; Studio
 *  `.k-tilefld`): the field lies over the title's own line, 9 px to its left so the words keep their
 *  place, and opens with the whole title selected. Enter and leaving it keep the trimmed text; Esc and
 *  an empty field keep the old title (the top bar's rule, rd-frame 4.3). */
export function TitleField({ value, onDone }: TitleFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  const finish = (text: string | null, back: boolean) => {
    if (done.current) return
    done.current = true
    const next = text?.trim() ?? ""
    onDone(next === "" || next === value ? null : next, back)
  }

  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      finish(e.currentTarget.value, true)
    } else if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      finish(null, true)
    }
  }

  return (
    <input
      ref={input}
      className="pk-tilefld"
      aria-label="Book title"
      defaultValue={value}
      spellCheck={false}
      autoComplete="off"
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        finish(e.currentTarget.value, false)
      }}
    />
  )
}
