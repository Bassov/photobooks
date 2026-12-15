import { Link } from "react-aria-components"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { Select } from "../../ui/Select/Select"
import "./SectionList.css"

export interface SectionListProps<S extends string> {
  sections: readonly S[]
  current: S
  onPick: (section: S) => void
}

/** The page's sections at the left (spec 3; Studio kit.css `.k-set-nav`): rows 160 × 34, 2 apart; the picked one on
 *  `--fill`. Rows are links: Tab goes row by row, Enter opens; focus stays on the list. Under the pointer and in
 *  focus as the components page's side list (spec 4.1). */
export function SectionList<S extends string>({ sections, current, onPick }: SectionListProps<S>) {
  return (
    <nav className="pk-set-nav" aria-label="Settings">
      {sections.map((s) => (
        <Link
          key={s}
          className="pk-set-nav-row"
          {...(s === current ? { "aria-current": "page" as const } : {})}
          onPress={() => {
            onPick(s)
          }}
        >
          {s}
        </Link>
      ))}
    </nav>
  )
}

/** The list's place under 720 (spec 4.1): a select 240 × 28 named by its label, above the title. */
export function SectionSelect<S extends string>({
  sections,
  current,
  onPick,
  label,
}: SectionListProps<S> & { label: string }) {
  return (
    <div className="pk-set-pick">
      <Select
        aria-label={label}
        selectedKey={current}
        onSelectionChange={(key) => {
          const s = sections.find((x) => x === key)
          if (s !== undefined) onPick(s)
        }}
      >
        {sections.map((s) => (
          <ListBoxItem key={s} id={s}>
            {s}
          </ListBoxItem>
        ))}
      </Select>
    </div>
  )
}
