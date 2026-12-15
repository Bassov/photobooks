import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { genericPrintProfile } from '../../core'
import {
  type Shop,
  ShopCard,
  type ShopEdit,
  type ShopNumber,
  type ShopOpening,
} from '../kitSettings'
import {
  deleteShop,
  keepShopNumber,
  NAME_MAX,
  renameShopById,
} from './shopEdit'
import { duplicateShop } from './shopModel'

export interface ShopCardHostProps {
  /** The picked shop of one's own. */
  shop: Shop
  /** One's own shops in saved order (Delete… picks the next). */
  own: readonly Shop[]
  /** The id of the shop new books start with. */
  forNew: string
  /** How the card opens (a new shop: its name in hand). */
  opening: ShopOpening
  /** Picks a shop (`null`: none). */
  onPick: (id: string | null) => void
}

/** The picked shop's card (Designer Spec rd-prod-w7 §6 P44b, kit `ShopCard`). There is no Save button: a number
 *  the kit's rules pass is written at once; one the schema still refuses is not, and the card is drawn again with
 *  the kept number, focus where it was. The card stands in the page's card column (the kit's `SettingsPage` `card`
 *  slot, `.pk-set-card`), which the Settings screen leaves empty. */
export function ShopCardHost({
  shop,
  own,
  forNew,
  opening,
  onPick,
}: ShopCardHostProps) {
  const [home, setHome] = useState<HTMLElement | null>(null)
  // how many times the card was drawn again, and the place of the field focus goes back to (-1: none)
  const [drawn, setDrawn] = useState({ n: 0, focus: -1 })
  const box = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    box.current?.querySelectorAll('input')[drawn.focus]?.focus()
  }, [drawn])

  // the page's grid, found from a mark in the section's column
  const mark = (el: HTMLElement | null) => {
    if (el) setHome(el.closest<HTMLElement>('.pk-set'))
  }

  const onKeep = (key: ShopNumber, value: number) => {
    if (keepShopNumber(shop.id, key, value)) return
    const focus = [
      ...document.querySelectorAll('.pk-set-card input'),
    ].findIndex((el) => el === document.activeElement)
    setDrawn({ n: drawn.n + 1, focus })
  }

  const edit: ShopEdit = {
    rename: (name) => {
      renameShopById(shop.id, name)
    },
    duplicate: () => {
      onPick(duplicateShop(shop.id))
    },
    remove: () => {
      onPick(deleteShop(shop.id, own))
    },
    isForNew: forNew === shop.id,
    // the opening is the first drawing's
    opening: drawn.n === 0 ? opening : {},
  }

  return (
    <>
      <span ref={mark} hidden />
      {home
        ? createPortal(
            <div ref={box} className="pk-set-card">
              <ShopCard
                key={drawn.n}
                shop={{ ...shop, edit }}
                onKeep={onKeep}
                fallback={genericPrintProfile().name}
                nameMax={NAME_MAX}
              />
            </div>,
            home,
          )
        : null}
    </>
  )
}
