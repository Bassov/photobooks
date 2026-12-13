import type { HTMLAttributes, Ref } from "react"
import { Button } from "react-aria-components"
import { Icon } from "../Icon/Icon"
import { NumRange } from "../NumRange/NumRange"
import type { ToastAction, ToastMark } from "../ToastRegion/toastQueue"
import "./Toast.css"

export type { ToastAction, ToastMark }

export interface ToastProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "role"> {
  ref?: Ref<HTMLDivElement>
  text: string
  /** The second line: the two-line form, at most 380 wide. */
  more?: string | undefined
  /** `tick` (done) or `triangle` (trouble: the toast is `role="alert"`). */
  mark?: ToastMark | undefined
  /** One underlined word that answers the toast ("Undo", "Allow access"). */
  action?:
    | (ToastAction & {
        /** A specimen's forced state of the action: `hover`, `focus`, `pressed`. */
        force?: string
      })
    | undefined
}

/** One toast: ink, on-ink words 13 / 500, 36 tall, radius 10 (hand-off 4.5). Stands alone on a card;
 *  in a window it lives in a `ToastRegion`. */
export function Toast({ text, more, mark, action, className, ...rest }: ToastProps) {
  const act = action ? (
    <Button
      className="pk-toast-act"
      {...(action.onAction !== undefined && { onPress: action.onAction })}
      data-force={action.force}
    >
      {action.label}
    </Button>
  ) : null
  return (
    <div
      {...rest}
      className={className ? `pk-toast ${className}` : "pk-toast"}
      role={mark === "triangle" ? "alert" : "status"}
      data-long={more ? "" : undefined}
    >
      {mark ? <Icon name={mark === "tick" ? "tick" : "triInk"} /> : null}
      {more ? (
        <div className="pk-toast-words">
          <b>
            <NumRange>{text}</NumRange>
          </b>
          <span>
            <NumRange>{more}</NumRange>
          </span>
          {act}
        </div>
      ) : (
        <>
          <span>
            <NumRange>{text}</NumRange>
          </span>
          {act}
        </>
      )}
    </div>
  )
}
