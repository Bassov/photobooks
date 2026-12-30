import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import {
  Dialog as AriaDialog,
  Heading as AriaHeading,
  Input as AriaInput,
  Label as AriaLabel,
  Modal as AriaModal,
  ModalOverlay as AriaModalOverlay,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from "react-aria-components"
import { Button } from "../Button/Button"
import "./Dialog.css"

/** `plain`: the main button is yellow. `loss`: it confirms a loss, the button is ink and the
 *  dialog is `role="alertdialog"` (spec 3). */
export type DialogTone = "plain" | "loss"

export interface DialogContentProps {
  title: string
  tone?: DialogTone
  /** Everything between the title and the buttons: the words, a field. It scrolls when the
   *  dialog is taller than the window (rd-foundation-1 section 3). */
  children?: ReactNode
  /** The main button's words ("Rename", "Remove book"). */
  confirm: string
  cancel?: string
  onConfirm?: () => void
  /** A press on the Cancel button (then the dialog closes). Esc closes without it: a dialog whose Cancel
   *  drops something tells the two apart. */
  onCancel?: () => void
  /** The first focus goes to the main button, not Cancel: for a dialog whose Cancel drops something. */
  focusConfirm?: boolean
}

/** Which edges of the middle part have content beyond them, and whether it scrolls at all. */
function useEdges(ref: RefObject<HTMLDivElement | null>) {
  const [edges, setEdges] = useState({ above: false, below: false, scrolls: false })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const max = el.scrollHeight - el.clientHeight
      const next = { above: el.scrollTop > 0.5, below: el.scrollTop < max - 0.5, scrolls: max > 0.5 }
      setEdges((was) =>
        was.above === next.above && was.below === next.below && was.scrolls === next.scrolls ? was : next,
      )
    }
    update()
    const watch = new ResizeObserver(update)
    watch.observe(el)
    for (const child of el.children) watch.observe(child)
    el.addEventListener("scroll", update, { passive: true })
    return () => {
      watch.disconnect()
      el.removeEventListener("scroll", update)
    }
  }, [ref])
  return edges
}

/** Title, middle part, button row: Studio kit.css .k-dlg, .k-dlg-f. */
function Layout({
  title,
  tone = "plain",
  children,
  confirm,
  cancel = "Cancel",
  onCancel,
  onConfirm,
  focusConfirm = false,
  floating,
  titleId,
}: DialogContentProps & { floating: boolean; titleId?: string }) {
  const middle = useRef<HTMLDivElement>(null)
  const edges = useEdges(middle)
  // Focus to the first field, else to Cancel (spec 3), or to the main button when asked. A child's
  // effect runs before React Aria's dialog effect, so the dialog finds the focus inside and leaves it there.
  useEffect(() => {
    if (!floating) return
    const box = middle.current?.parentElement
    const first =
      middle.current?.querySelector<HTMLElement>("input, textarea, select, [contenteditable='true']") ??
      box?.querySelector<HTMLElement>(focusConfirm ? "[data-confirm]" : "[data-cancel]")
    first?.focus()
  }, [floating, focusConfirm])
  return (
    <>
      {floating ? (
        <AriaHeading slot="title" className="pk-dlg-title">
          {title}
        </AriaHeading>
      ) : (
        <h3 id={titleId} className="pk-dlg-title">
          {title}
        </h3>
      )}
      <div
        ref={middle}
        className="pk-dlg-mid"
        data-above={edges.above ? "" : undefined}
        data-below={edges.below ? "" : undefined}
        // focusable only while it scrolls, so the keyboard can scroll it (rd-foundation-1 section 3)
        tabIndex={edges.scrolls ? 0 : undefined}
        role={edges.scrolls ? "group" : undefined}
        aria-label={edges.scrolls ? title : undefined}
      >
        {children}
      </div>
      <div className="pk-dlg-foot">
        <Button {...(onCancel !== undefined && { onPress: onCancel })} data-cancel="">
          {cancel}
        </Button>
        <Button
          form={tone === "loss" ? "loss" : "main"}
          {...(onConfirm !== undefined && { onPress: onConfirm })}
          data-confirm=""
        >
          {confirm}
        </Button>
      </div>
    </>
  )
}

/** The dialog for a question that cannot wait: 400 wide on the Finish sheet's scrim, no ×. Use
 *  inside React Aria's `DialogTrigger`: Tab is trapped, Esc and Cancel close, focus returns to the
 *  opener. Never taller than the window less 16 px above and below: the middle part scrolls, the
 *  title and the buttons stay. */
export function Dialog({ tone = "plain", onConfirm, onCancel, ...props }: DialogContentProps) {
  return (
    <AriaModalOverlay className="pk-scrim" isDismissable={false}>
      <AriaModal className="pk-modal">
        <AriaDialog className="pk-dlg" role={tone === "loss" ? "alertdialog" : "dialog"} data-tone={tone}>
          {({ close }) => (
            <Layout
              {...props}
              tone={tone}
              floating
              onCancel={() => {
                onCancel?.()
                close()
              }}
              onConfirm={() => {
                onConfirm?.()
                close()
              }}
            />
          )}
        </AriaDialog>
      </AriaModal>
    </AriaModalOverlay>
  )
}

/** The same dialog standing on the page (a components-page specimen; its well is the scrim). */
export function DialogSpecimen({ tone = "plain", ...props }: DialogContentProps) {
  const id = useId()
  return (
    <section
      className="pk-dlg"
      data-static=""
      data-tone={tone}
      role={tone === "loss" ? "alertdialog" : "dialog"}
      aria-labelledby={id}
    >
      <Layout {...props} tone={tone} floating={false} titleId={id} />
    </section>
  )
}

export interface DialogFieldProps extends Omit<AriaTextFieldProps, "className" | "style" | "children"> {
  label: string
  /** A specimen's forced state: `typing`. */
  "data-force"?: string
}

/** A dialog's one field: a 34 px field with its label above (Studio .k-wf, .k-fld.is-lg). The
 *  fields item (F4) brings the kit's `TextField`; this one stays inside the dialog's folder. */
export function DialogField({ label, "data-force": force, ...props }: DialogFieldProps) {
  return (
    <AriaTextField {...props} className="pk-dlg-field">
      <AriaLabel className="pk-dlg-label">{label}</AriaLabel>
      <AriaInput className="pk-dlg-input" data-force={force} />
    </AriaTextField>
  )
}
