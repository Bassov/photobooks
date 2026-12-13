import { useEffect, useRef } from "react"
import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { List, ListRow } from "../../ui/List/List"
import { ListBoxItem, ListBoxSection } from "../../ui/ListBox/ListBox"
import { Select } from "../../ui/Select/Select"
import { CutTips } from "../CutText/CutText"
import { settingsRow } from "../SettingsRows/SettingsRows"
import { factsOf, SHOPS, type Shop } from "../demo/shops"
import "./ShopList.css"

export interface ShopListProps {
  builtIn: readonly Shop[]
  own: readonly Shop[]
  /** The picked shop of one's own (`null`: none). */
  picked: Shop | null
  /** The id of the shop new books start with. */
  forNew: string
  /** `For new books` stands open (a scenario's start). */
  forNewOpen?: boolean
  onPick: (id: string) => void
  onPickForNew: (id: string) => void
  onDuplicate: (shop: Shop) => void
  onCreate: () => void
}

/** The Print shops column (Designer spec rd-settings 3, 4.6; Studio `.k-list`, `.k-li`, `h2`, `.k-linone`):
 *  `For new books`, the built-in shops with `Duplicate` (not choosable), the shops of one's own (choosable; the
 *  picked one has the ink bar and the arrow), or the none line; then `New print shop`. */
export function ShopList({
  builtIn,
  own,
  picked,
  forNew,
  forNewOpen = false,
  onPick,
  onPickForNew,
  onDuplicate,
  onCreate,
}: ShopListProps) {
  const root = useRef<HTMLDivElement>(null)
  const before = useRef(own)
  const next = picked?.id ?? null
  // a shop deleted (spec 4.6): focus on the row picked after it, or on `New print shop` when none is left. The
  // question's dialog gives the focus back to the card's "…", which went with the shop: so once more a frame on
  useEffect(() => {
    const gone = before.current.some((s) => !own.some((o) => o.id === s.id))
    before.current = own
    if (!gone) return
    const land = () => {
      const to = next
        ? root.current?.querySelector<HTMLElement>(`[role="row"][data-key="${CSS.escape(next)}"]`)
        : root.current?.querySelector<HTMLElement>(":scope > button:last-child")
      to?.focus()
    }
    land()
    const frame = requestAnimationFrame(land)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [own, next])
  return (
    <div ref={root} className="pk-shops">
      <CutTips root={root} selector=".pk-shops-list .pk-li-name" />
      <Select
        {...settingsRow}
        label={SHOPS.forNew}
        selectedKey={forNew}
        defaultOpen={forNewOpen}
        onSelectionChange={(key) => {
          if (key !== null) onPickForNew(String(key))
        }}
      >
        <ListBoxSection title={SHOPS.builtIn}>
          {builtIn.map((s) => (
            <ListBoxItem key={s.id} id={s.id}>
              {s.name}
            </ListBoxItem>
          ))}
        </ListBoxSection>
        {own.length > 0 ? (
          <ListBoxSection title={SHOPS.own}>
            {own.map((s) => (
              <ListBoxItem key={s.id} id={s.id}>
                {s.name}
              </ListBoxItem>
            ))}
          </ListBoxSection>
        ) : null}
      </Select>
      <h2 className="pk-shops-head pk-shops-head-first">{SHOPS.builtIn}</h2>
      <List aria-label={SHOPS.builtInList} selectionMode="none" className="pk-shops-list">
        {builtIn.map((s) => (
          <ListRow
            key={s.id}
            id={s.id}
            name={s.name}
            facts={factsOf(s.numbers)}
            action={
              <Button
                size={28}
                aria-label={`${SHOPS.duplicate} ${s.name}`}
                onPress={() => {
                  onDuplicate(s)
                }}
              >
                {SHOPS.duplicate}
              </Button>
            }
          />
        ))}
      </List>
      <h2 className="pk-shops-head">{SHOPS.own}</h2>
      {own.length > 0 ? (
        <List
          aria-label={SHOPS.ownList}
          className="pk-shops-list"
          disallowEmptySelection
          selectedKeys={picked ? [picked.id] : []}
          onSelectionChange={(keys) => {
            const [key] = keys === "all" ? [] : [...keys]
            if (key !== undefined) onPick(String(key))
          }}
        >
          {own.map((s) => (
            <ListRow
              key={s.id}
              id={s.id}
              name={s.name}
              facts={factsOf(s.numbers)}
              action={s.id === picked?.id ? <Icon name="right" /> : undefined}
            />
          ))}
        </List>
      ) : (
        <div className="pk-shops-list pk-shops-none">
          <p>{SHOPS.none}</p>
        </div>
      )}
      <Button size={28} onPress={onCreate}>
        <Icon name="plus" />
        {SHOPS.newShop}
      </Button>
    </div>
  )
}
