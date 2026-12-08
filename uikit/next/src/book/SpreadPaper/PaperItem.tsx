import type { HTMLAttributes, ReactNode, Ref } from "react"
import type { PaperItem as Item } from "../demo/paper"
import "./SpreadPaper.css"

const pct = (f: number) => `${(f * 100).toFixed(4)}%`

export interface PaperItemProps extends HTMLAttributes<HTMLDivElement> {
  /** The item: its kind, side, anchor (fractions of the spread) and text. */
  item: Item
  ref?: Ref<HTMLDivElement>
  /** What a host adds after the text (Design: the selection's portal, the tag). */
  children?: ReactNode
}

/** Something the master adds, on the paper (Designer spec rd-demo-1 3 `PaperItem`; Studio kit.css `.k-mhead`,
 *  `.k-mnum`, `.is-r`): a running head or a page number in the book's type, anchored by its left edge (its right
 *  one on the `r` side) and its middle line. The display part of Design's `MasterItem`, which adds its dashes, tag
 *  and handlers. */
export function PaperItem({ item, ref, children, style, ...rest }: PaperItemProps) {
  return (
    <div
      ref={ref}
      className="pk-master-item"
      data-item={item.id}
      data-kind={item.kind}
      data-side={item.side}
      style={{ left: pct(item.x), top: pct(item.y), ...style }}
      {...rest}
    >
      {item.text}
      {children}
    </div>
  )
}
