import type { MasterItemData } from "../demo/spreads"
import "./MasterItem.css"

const pct = (f: number) => `${(f * 100).toFixed(4)}%`

export interface MasterTagProps {
  /** `A`, or spelled out: `from master A`. */
  text: string
  /** Changed on this spread (rd-masters M13): ink, a darker ring. */
  changed?: boolean
}

/** The tag of what comes from the master (Studio kit.css `.k-atag`, `.k-atag.is-on`): display only; its menu
 *  and the overrides are rd-masters'. Placed by its item, 11.1 px beside it, centred on its middle line. */
export function MasterTag({ text, changed = false }: MasterTagProps) {
  return (
    <span className="pk-master-tag" data-state={changed ? "changed" : undefined}>
      {text}
    </span>
  )
}

/** Something the master adds (Studio kit.css `.k-mhead`, `.k-mnum`, `.is-inh`): a running head or a page number
 *  set in the book's type, its dashed outline and its tag. Behind the photographs; nothing under the pointer here. */
export function MasterItem({ item }: { item: MasterItemData }) {
  return (
    <div
      className="pk-master-item"
      data-kind={item.kind}
      data-side={item.side}
      style={{ left: pct(item.x), top: pct(item.y) }}
    >
      {item.text}
      <MasterTag text={item.tag} changed={item.changed} />
    </div>
  )
}
