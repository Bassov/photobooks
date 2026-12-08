import { NumRange } from "../../ui/NumRange/NumRange"
import { Stepper } from "../../ui/Stepper/Stepper"
import { Switch } from "../../ui/Switch/Switch"
import { type BookSettingsValue, PAGES } from "../demo/settings"
import { GENERIC, shopOf } from "../demo/shops"
import { Group, Row } from "./parts"

export interface PagesGroupProps {
  value: BookSettingsValue
  onChange: (next: BookSettingsValue) => void
  /** The stepper's field takes the focus as the popover opens (it stands again after more or fewer pages). */
  autoFocus?: boolean
}

/** Book settings' Pages group (Designer spec rd-cover 4.7, Studio `36` figure 3): the stepper from 20 to 120 in twos
 *  whatever the shop, its plus off at 120 and its minus at 20 (the sign at ink 22 %), the shop's range beside it;
 *  `Endpapers`. What more or fewer pages and the switch do to the book is the stage's (`SettingsDemo`). */
export function PagesGroup({ value: v, onChange, autoFocus }: PagesGroupProps) {
  const shop = shopOf(v.shop) ?? GENERIC
  return (
    <Group title="Pages">
      <Row label="Pages">
        <Stepper
          aria-label="Pages"
          autoFocus={autoFocus}
          minValue={PAGES.least}
          maxValue={PAGES.most}
          step={PAGES.step}
          value={v.pages}
          onChange={(pages) => {
            if (!Number.isNaN(pages)) onChange({ ...v, pages })
          }}
        />
        {/* `20–120` with the wide digit dash (mock-ups `12`, `12b`, `36`; M230) */}
        <span className="pk-bs-note">
          <NumRange>{`${String(shop.pages.least)}–${String(shop.pages.most)}, in twos`}</NumRange>
        </span>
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
