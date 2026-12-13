import { type KeyboardEvent, useEffect, useRef } from "react"
import "./NameInPlace.css"

export interface NameInPlaceProps {
  value: string
  /** What the field is for, read by a screen reader (`Name of master B`). */
  label: string
  /** The trimmed new name, or `null` (Esc, empty or unchanged); `back`: Enter or Esc, not a press elsewhere. */
  onDone: (next: string | null, back: boolean) => void
}

/** A master's name typed where it stands (rd-masters Spec 3 `NameInPlace`, 4.1 Rename; Studio kit.css `.k-mfld`):
 *  rd-start's in-place title (`start/TitleField`) by its pattern, on the name's own line. It opens with the whole
 *  name selected; Enter and a press elsewhere keep the trimmed text; Esc and an empty field leave the old name. */
export function NameInPlace({ value, label, onDone }: NameInPlaceProps) {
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
    // the row's keys (arrows, Del, F2) are the field's own while it is open
    e.stopPropagation()
    if (e.key === "Enter") {
      e.preventDefault()
      finish(e.currentTarget.value, true)
    } else if (e.key === "Escape") {
      e.preventDefault()
      finish(null, true)
    }
  }

  return (
    <input
      ref={input}
      className="pk-mfld"
      aria-label={label}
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
