import { Section } from "../../ui/Section/Section"
import { TextField } from "../../ui/TextField/TextField"

/* The Caption section of a photo frame (Designer spec rd-design 3 row CaptionSection; Studio `captionSec`; `05`):
   77 tall, one field 268 × 28 with `Add a caption under the photo` in `--ink-3`. */

export interface CaptionSectionProps {
  value: string
  onChange: (value: string) => void
}

export function CaptionSection({ value, onChange }: CaptionSectionProps) {
  return (
    <Section title="Caption">
      <TextField aria-label="Caption" placeholder="Add a caption under the photo" value={value} onChange={onChange} />
    </Section>
  )
}
