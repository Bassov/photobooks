import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { Button as AriaButton } from "react-aria-components"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "./BookTitle.css"

export interface BookTitleProps {
  value: string
  /** A new title (never empty, never the same as `value`). */
  onRename?: ((title: string) => void) | undefined
  /** Open as the field with the text selected (scenario A08). */
  defaultEditing?: boolean | undefined
}

/** The book's title in the top bar (Studio editor.css `.title`, kit.css `.bar-l.is-fit > .title`, `.k-titlefld`):
 *  a button that gives way first (ellipsis, never under 56 px; the whole title in its tooltip when cut). A click,
 *  Enter or F2 turns it into a field in place (spec 4.3): Enter and leaving the field keep, Esc and an empty
 *  field leave the old title; focus comes back to the title. */
export function BookTitle({ value, onRename, defaultEditing = false }: BookTitleProps) {
  const [editing, setEditing] = useState(defaultEditing)
  const [cut, setCut] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const refocus = useRef(false)

  useEffect(() => {
    if (editing || !refocus.current) return
    refocus.current = false
    button.current?.focus()
  }, [editing])

  const measure = () => {
    const el = button.current
    if (el) setCut(el.scrollWidth > el.clientWidth)
  }

  if (editing)
    return (
      <TitleField
        value={value}
        onDone={(next, back) => {
          const title = next?.trim() ?? ""
          if (title !== "" && title !== value) onRename?.(title)
          refocus.current = back
          setEditing(false)
        }}
      />
    )

  return (
    <TooltipTrigger>
      <AriaButton
        ref={button}
        className="pk-title"
        onPress={() => setEditing(true)}
        onHoverStart={measure}
        onFocus={measure}
        onKeyDown={(e) => {
          if (e.key === "F2") setEditing(true)
        }}
      >
        {value}
      </AriaButton>
      <Tooltip label={cut ? value : "Rename"} placement="bottom" offset={12} />
    </TooltipTrigger>
  )
}

/** The field: `null` is Esc; `back` puts focus on the title again (not when the field was left). */
function TitleField({ value, onDone }: { value: string; onDone: (next: string | null, back: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  const finish = (next: string | null, back: boolean) => {
    if (done.current) return
    done.current = true
    onDone(next, back)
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
      className="pk-titlefld"
      aria-label="Book title"
      defaultValue={value}
      spellCheck={false}
      onKeyDown={onKeyDown}
      onBlur={(e) => finish(e.currentTarget.value, false)}
    />
  )
}
