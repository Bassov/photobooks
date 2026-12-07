import type { ReactNode } from "react"
import {
  GridList,
  GridListItem,
  type GridListItemProps,
  type GridListProps,
} from "react-aria-components"
import { NumRange } from "../NumRange/NumRange"
import "./List.css"

export interface ListProps<T extends object> extends Omit<GridListProps<T>, "className" | "style"> {
  className?: string
}

/** A list of rows, one choosable (React Aria grid list): arrows move, Space or Enter selects,
 *  Tab leaves. Default `selectionMode="single"`. Needs `aria-label` or `aria-labelledby`. */
export function List<T extends object>({ className, selectionMode = "single", ...props }: ListProps<T>) {
  return (
    <GridList
      {...props}
      selectionMode={selectionMode}
      className={className ? `pk-rows ${className}` : "pk-rows"}
    />
  )
}

export interface ListRowProps extends Omit<GridListItemProps, "children" | "className" | "style" | "textValue"> {
  /** The row's name, 14 / 600. */
  name: string
  /** One line of facts under the name, 11.5 `--ink-2`. */
  facts?: ReactNode
  /** One thing to do, or a mark (an `Icon`), at the row's right end. */
  action?: ReactNode
  className?: string
  /** A specimen's forced state: `hover`, `focus` (space-separated). */
  "data-force"?: string
}

/** A row: its name, one line of facts, one thing to do (Studio kit.css `.k-li`). Selected: an ink
 *  bar 12 px left of the row; disabled: name and facts `--ink-3`. */
export function ListRow({ name, facts, action, className, ...props }: ListRowProps) {
  return (
    <GridListItem
      {...props}
      textValue={name}
      className={className ? `pk-li ${className}` : "pk-li"}
    >
      <div className="pk-li-words">
        <span className="pk-li-name">{name}</span>
        {facts === undefined ? null : (
          <span className="pk-li-facts">{typeof facts === "string" ? <NumRange>{facts}</NumRange> : facts}</span>
        )}
      </div>
      {action === undefined ? null : <div className="pk-li-end">{action}</div>}
    </GridListItem>
  )
}
