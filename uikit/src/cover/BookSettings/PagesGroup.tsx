import { NumRange } from "../../ui/NumRange/NumRange"
import { Stepper } from "../../ui/Stepper/Stepper"
import { Switch } from "../../ui/Switch/Switch"
import { type BookSettingsValue, PAGES } from "../settings"
import type { Shop } from "../shop"
import { Group, Row } from "./parts"

/** The stepper's range: least, most and step (the kit's `PAGES`: 20 to 120 in twos). */
export interface PagesRange {
  least: number
  most: number
  step: number
}

export interface PagesGroupProps {
  value: BookSettingsValue
  onChange: (next: BookSettingsValue) => void
  /** The library's shops: the book's (or the first built in, as the book prints) gives the range beside the
   *  stepper; none: no range is written. */
  shops: readonly Shop[]
  /** The stepper's range; by default the kit's, whatever the shop. */
  pages?: PagesRange | undefined
  /** Fewer pages: the count before and after, after `onChange` (the stage takes the spreads that go and says the
   *  kit's sentence, `takenText`). */
  pagesTaken?: ((from: number, to: number) => void) | undefined
  /** The stepper's field takes the focus as the popover opens (it stands again after more or fewer pages). */
  autoFocus?: boolean | undefined
}

/** The shop the book names in the library, else the first built in (the book prints as Generic); none in an empty
 *  library. */
export const shopIn = (shops: readonly Shop[], id: string): Shop | undefined =>
  shops.find((s) => s.id === id) ?? shops.find((s) => !s.own)

/** Book settings' Pages group (Designer spec rd-cover 4.7, Studio `36` figure 3): the stepper from 20 to 120 in twos
 *  whatever the shop, its plus off at 120 and its minus at 20 (the sign at ink 22 %), the shop's range beside it;
 *  `Endpapers`. What more or fewer pages and the switch do to the book is the stage's (`SettingsDemo`). The shops,
 *  the range and what fewer pages tells are props (rd-prod-w5 KC4). */
export function PagesGroup({ value: v, onChange, shops, pages = PAGES, pagesTaken, autoFocus }: PagesGroupProps) {
  const shop = shopIn(shops, v.shop)
  return (
    <Group title="Pages">
      <Row label="Pages">
        <Stepper
          aria-label="Pages"
          {...(autoFocus !== undefined && { autoFocus })}
          minValue={pages.least}
          maxValue={pages.most}
          step={pages.step}
          value={v.pages}
          onChange={(next) => {
            if (Number.isNaN(next)) return
            onChange({ ...v, pages: next })
            if (next < v.pages) pagesTaken?.(v.pages, next)
          }}
        />
        {/* `20–120` with the wide digit dash (mock-ups `12`, `12b`, `36`; M230) */}
        {shop ? (
          <span className="pk-bs-note">
            <NumRange>{`${String(shop.pages.least)}–${String(shop.pages.most)}, in twos`}</NumRange>
          </span>
        ) : null}
      </Row>
      <Switch
        className="pk-bs-switch"
        isSelected={v.endpapers}
        onChange={(endpapers) => {
          onChange({ ...v, endpapers })
        }}
      >
        Endpapers
      </Switch>
    </Group>
  )
}
