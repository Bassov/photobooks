import type { ReactNode } from "react"
import "./SettingsRows.css"

/** The props that make a field a row of the page (spec 3, `SettingsRow`): the label beside it in 150, the
 *  control in what is left (262 in the column). Spread on `TextField`, `NumberField`, `Select` or `TextArea`; the
 *  page's numbers (label 13, hint 5 under the control, a row with a line under it aligned to the top, the area
 *  68 tall) come from `.pk-set-row`; `Field` is not changed. */
export const settingsRow = { side: "beside", labelWidth: 150, className: "pk-set-row" } as const

/** The page's rows, 10 apart (Studio kit.css `.k-setrows`). */
export function SettingsRows({ children }: { children: ReactNode }) {
  return <div className="pk-set-rows">{children}</div>
}
