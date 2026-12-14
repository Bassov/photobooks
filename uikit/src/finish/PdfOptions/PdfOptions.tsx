import { Disclosure } from "../../ui/Disclosure/Disclosure"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Switch } from "../../ui/Switch/Switch"
import { BOOKLETS, OPTIONS_WORDS, summary, type Booklet, type PdfOptionsValue } from "../options"
import "./PdfOptions.css"

export interface PdfOptionsProps {
  value: PdfOptionsValue
  onChange: (value: PdfOptionsValue) => void
  /** The shop's bleed beside the switch when it is on (`OPTIONS_WORDS.bleedOn(3, "Generic")`). */
  bleedNote: string
  /** The line under the open rows: what will be made (`makes(value, …)` with the book's numbers). */
  makes: string
}

const ITEMS = BOOKLETS.map((b) => ({ id: b, label: b }))

/** The PDF card's Options (Designer spec rd-finish 3, 4.3; Studio kit.css `.k-opts`, `.k-out .k-disc`,
 *  `.k-disc-b`, `.k-optnote`). Closed: the row with its summary at the right. Open: `Booklet` as a segmented
 *  control filling the row, one switch for bleed and crop marks with the shop's bleed beside it, and one line that
 *  says what will be made. No radio, no tick box (D10.1). */
export function PdfOptions({ value, onChange, bleedNote, makes }: PdfOptionsProps) {
  return (
    <div className="pk-finish-opts">
      <Disclosure
        title={OPTIONS_WORDS.title}
        summary={summary(value)}
        isExpanded={value.open}
        onExpandedChange={(open) => {
          onChange({ ...value, open })
        }}
      >
        <div className="pk-finish-opts-r">
          <span className="pk-finish-opts-l" aria-hidden="true">
            {OPTIONS_WORDS.booklet}
          </span>
          <Segmented
            aria-label={OPTIONS_WORDS.booklet}
            items={ITEMS}
            selectedKey={value.booklet}
            onSelectionChange={(key) => {
              onChange({ ...value, booklet: key as Booklet })
            }}
          />
        </div>
        <div className="pk-finish-opts-r">
          <Switch
            className="pk-finish-opts-sw"
            isSelected={value.bleed}
            onChange={(bleed) => {
              onChange({ ...value, bleed })
            }}
          >
            {OPTIONS_WORDS.bleed}
          </Switch>
          <span className="pk-finish-opts-v">{value.bleed ? bleedNote : OPTIONS_WORDS.bleedOff}</span>
        </div>
        <p className="pk-finish-optnote">{makes}</p>
      </Disclosure>
    </div>
  )
}
