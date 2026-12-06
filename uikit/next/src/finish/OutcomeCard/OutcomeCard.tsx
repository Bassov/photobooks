import { useId, type ReactNode } from "react"
import "./OutcomeCard.css"

export interface OutcomeCardProps {
  /** `Print-ready PDF`, `Publish online`, `Save website to a folder`. */
  title: string
  /** `stack`: the block, then the buttons under it (the PDF card). `row`: the block beside its button. */
  layout: "stack" | "row"
  /** The block between the title and the button: the check list, a line, later a run, a result, a failure. */
  children?: ReactNode
  /** The row card's button, at the right. A stack card puts its buttons in `ResultFoot` inside `children`. */
  action?: ReactNode
}

/** One outcome of the Finish sheet (Studio kit.css `.k-out`, `.k-out.is-row`; Designer spec rd-finish 3): 568
 *  wide in the sheet, padding 16 18, radius 12, a 1 px `--edge` ring, cards 10 apart; the title 15 / 600 / 21.
 *  A row card centres its button at rest. */
export function OutcomeCard({ title, layout, children, action }: OutcomeCardProps) {
  const id = useId()
  const head = (
    <h3 id={id} className="pk-out-title">
      {title}
    </h3>
  )
  return (
    <section className="pk-out" data-layout={layout} aria-labelledby={id}>
      {layout === "row" ? (
        <>
          <div className="pk-out-main">
            {head}
            {children}
          </div>
          {action}
        </>
      ) : (
        <>
          {head}
          {children}
        </>
      )}
    </section>
  )
}

/** A card's line at rest (Studio `.k-osub`): 12.5 / 400 `--ink-2`, 3 under the title. */
export function OutcomeLine({ children }: { children: ReactNode }) {
  return <p className="pk-out-line">{children}</p>
}
