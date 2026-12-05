import type { CSSProperties, ReactNode } from "react"

/* The pieces a card lays its specimens out with (Studio screens/_ks.js `mx`, `line`, `cell`).
   Looks in ComponentsPage.css. */

/** A state matrix: variants down, states across. `first` = the name column's width at 1100 and
 *  wider; a row's missing cell (`null`) reads "–". */
export function Matrix({
  first,
  heads,
  rows,
}: {
  first: number
  heads: readonly string[]
  rows: readonly (readonly [string, ...(ReactNode | null)[]])[]
}) {
  const style = { "--mx-first": `${first}px`, "--mx-n": heads.length } as CSSProperties
  return (
    <div className="pk-mx" style={style}>
      <span />
      {heads.map((t) => (
        <span key={t} className="pk-mx-th">
          {t}
        </span>
      ))}
      {rows.map(([label, ...cells]) => [
        <span key={label} className="pk-mx-name">
          {label}
        </span>,
        ...cells.map((c, i) =>
          c === null ? (
            <span key={`${label}-${i}`} className="pk-mx-th">
              –
            </span>
          ) : (
            <span key={`${label}-${i}`} className="pk-mx-cell" data-row={label} data-state={heads[i]}>
              {c}
            </span>
          ),
        ),
      ])}
    </div>
  )
}

/** A line of cells, bottoms aligned, wrapping. */
export function Line({ children }: { children: ReactNode }) {
  return <div className="pk-line">{children}</div>
}

/** One specimen with its label under it. */
export function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pk-cell" data-label={label}>
      {children}
      <small>{label}</small>
    </div>
  )
}
