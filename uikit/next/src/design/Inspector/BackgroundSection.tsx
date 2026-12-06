import { ToggleButton, ToggleButtonGroup } from "react-aria-components"
import { Section } from "../../ui/Section/Section"

/* The Background section of a spread (Designer spec rd-design 3 row BackgroundSection; Studio kit.js `swatches`,
   kit.css `.k-swatches`, `.k-swatch`; `06`): one row of swatches, 24 round, 8 apart, the chosen one ringed in ink
   2 px clear of it; 73 tall. One is always chosen. */

export interface BackgroundSectionProps {
  swatches: readonly { color: string; name: string }[]
  /** Index of the chosen swatch. */
  value: number
  onChange: (index: number) => void
}

export function BackgroundSection({ swatches, value, onChange }: BackgroundSectionProps) {
  return (
    <Section title="Background">
      <ToggleButtonGroup
        className="pk-insp-swatches"
        aria-label="Background"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[String(value)]}
        onSelectionChange={(keys) => {
          const [k] = [...keys]
          if (k !== undefined) onChange(Number(k))
        }}
      >
        {swatches.map((s, i) => (
          <ToggleButton
            key={s.color}
            id={String(i)}
            className="pk-insp-swatch"
            aria-label={`Background ${s.name}`}
            style={{ background: s.color }}
          />
        ))}
      </ToggleButtonGroup>
    </Section>
  )
}
