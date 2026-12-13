import { useId, type ReactNode, type Ref } from "react"
import "./OutcomeCard.css"

export interface OutcomeCardProps {
  /** `Print-ready PDF`, `Publish online`, `Save website to a folder`. */
  title: string
  /** The title's id, when a block inside is named by it (a run's progress bar); else its own. */
  titleId?: string
  /** `stack`: the block, then the buttons under it (the PDF card). `row`: the block beside its button. */
  layout: "stack" | "row"
  /** The block between the title and the button: the check list, a line, a run, a result, a failure. */
  children?: ReactNode
  /** The row card's button, at the right. A stack card puts its buttons in `ResultFoot` inside `children`. */
  action?: ReactNode
  /** The card's hidden status line (spec 4.4): what its state says once (`Saving the PDF`, `The PDF is ready`). */
  status?: string
  /** A row card running, done or failed: its block and button align to the top (the button 1 px down). */
  inState?: boolean
  ref?: Ref<HTMLElement>
}

/** One outcome of the Finish sheet (Studio kit.css `.k-out`, `.k-out.is-row`; Designer spec rd-finish 3): 568
 *  wide in the sheet, padding 16 18, radius 12, a 1 px `--edge` ring, cards 10 apart; the title 15 / 600 / 21.
 *  A row card centres its button at rest; in a state it aligns to the top, the button 1 px down. A button off while
 *  the other upload runs keeps the disabled command's look (it stays in the Tab order for its tooltip). Each card
 *  has one hidden `role="status"` line, there from the start so a state is said when it comes. */
export function OutcomeCard({ title, titleId, layout, children, action, status = "", inState, ref }: OutcomeCardProps) {
  const ownId = useId()
  const id = titleId ?? ownId
  const head = (
    <h3 id={id} className="pk-out-title">
      {title}
    </h3>
  )
  return (
    <section
      ref={ref}
      className="pk-out"
      data-layout={layout}
      data-in-state={inState === true ? "" : undefined}
      aria-labelledby={id}
    >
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
      <p className="pk-out-status" role="status">
        {status}
      </p>
    </section>
  )
}

/** A card's line at rest (Studio `.k-osub`): 12.5 / 400 `--ink-2`, 3 under the title. */
export function OutcomeLine({ children }: { children: ReactNode }) {
  return <p className="pk-out-line">{children}</p>
}
