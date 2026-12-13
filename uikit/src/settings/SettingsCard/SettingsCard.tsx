import type { ReactNode } from "react"
import "./SettingsCard.css"

/** The card at the right of a section (Designer spec rd-settings 3; Studio kit.css `.k-set-side`): the surface,
 *  radius `--r-float`, a hairline ring and the contact shadow, padding 6 20 8, 12.5. It stands in the page's
 *  `card` slot, which places it 48 under the column's top. */
export function SettingsCard({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section className={className ? `pk-set-sheet ${className}` : "pk-set-sheet"} aria-label={label}>
      {children}
    </section>
  )
}
