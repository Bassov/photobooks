import { useId, useState } from "react"
import { NumberField } from "../../ui/NumberField/NumberField"
import { SettingsCard } from "../SettingsCard/SettingsCard"
import { settingsRow } from "../SettingsRows/SettingsRows"
import { GROUPS, type Shop, type ShopNumber } from "../demo/shops"
import "./ShopCard.css"

export interface ShopCardProps {
  /** The picked shop of one's own. */
  shop: Shop
  /** A number is kept: when its field is left or Enter is pressed (spec 4.2). */
  onKeep: (key: ShopNumber, value: number) => void
}

/** The picked shop's card at rest (Designer spec rd-settings 3, 4.6; Studio `.k-shead`, `.k-grp`): the name in a
 *  head 30 tall, one line cut with an ellipsis; then four groups of number rows, label 150, field 194. The "…" at
 *  the head's right end and the wrong values are item T5's. */
export function ShopCard({ shop, onKeep }: ShopCardProps) {
  // a field left empty is not kept: it is drawn again with the kept number
  const [drawn, setDrawn] = useState(0)
  const ids = useId()
  return (
    <SettingsCard label={shop.name} className="pk-shop-card">
      <div className="pk-shop-head">
        <h2 className="pk-shop-name" title={shop.name}>
          {shop.name}
        </h2>
      </div>
      {GROUPS.map((group, i) => (
        <div key={group.title} className="pk-shop-group" role="group" aria-labelledby={`${ids}-${String(i)}`}>
          <h3 className="pk-shop-group-head" id={`${ids}-${String(i)}`}>
            {group.title}
          </h3>
          {group.rows.map((row) => (
            <NumberField
              key={`${row.key}-${String(drawn)}`}
              {...settingsRow}
              label={row.label}
              unit={row.unit}
              value={shop.numbers[row.key]}
              onChange={(value) => {
                if (Number.isNaN(value)) setDrawn(drawn + 1)
                else onKeep(row.key, value)
              }}
            />
          ))}
        </div>
      ))}
    </SettingsCard>
  )
}
