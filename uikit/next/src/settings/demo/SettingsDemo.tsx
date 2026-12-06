import { useState } from "react"
import { SectionList, SectionSelect } from "../SectionList/SectionList"
import { SettingsBar } from "../SettingsBar/SettingsBar"
import { SettingsPage } from "../SettingsPage/SettingsPage"
import { ShopCard } from "../ShopCard/ShopCard"
import { ShopList } from "../ShopList/ShopList"
import { LibrarySection } from "./LibrarySection"
import { useShops, type ShopsStart } from "./shops"
import { SiteSection } from "./SiteSection"
import type { Back, SettingsStart } from "./state"
import { BAR, LEAD, PICK, SECTIONS, type Section } from "./words"
import "./SettingsDemo.css"

/** A section's column. Hosting (T6–T9) and Print shops (T4, T5) bring theirs; until then the title stands alone. */
function Column({ section }: { section: Section }) {
  if (section === "Library") return <LibrarySection />
  if (section === "Site") return <SiteSection />
  return null
}

/** The Settings page in the kit (spec 4.1): picking a section swaps the column at once; `Back` takes the press
 *  and writes where it leads on the root (`data-shown`; the flow is joined in rd-demo). */
export function SettingsDemo({ start }: { start: SettingsStart & { shops?: ShopsStart } }) {
  const [section, setSection] = useState<Section>(start.section)
  const [shown, setShown] = useState<Back | null>(null)
  const sections = { sections: SECTIONS, current: section, onPick: setSection }
  // Print shops (T4): the list in the column, the picked shop's card in the page's card slot
  const shops = useShops(start.shops)
  const shopCard =
    section === "Print shops" && shops.picked ? (
      <ShopCard
        key={shops.picked.id}
        shop={shops.picked}
        onKeep={(key, value) => {
          if (shops.picked) shops.keep(shops.picked.id, key, value)
        }}
      />
    ) : undefined
  return (
    <div className="pk-set-host" data-shown={shown ?? undefined}>
      <SettingsBar
        back={start.back}
        title={BAR.title}
        onBack={() => {
          setShown(start.back)
        }}
      />
      <SettingsPage
        nav={<SectionList {...sections} />}
        pick={<SectionSelect {...sections} label={PICK.label} />}
        title={section}
        lead={LEAD[section]}
        card={shopCard}
      >
        {section === "Print shops" ? (
          <ShopList
            builtIn={shops.builtIn}
            own={shops.own}
            picked={shops.picked}
            forNew={shops.forNew}
            forNewOpen={shops.forNewOpen}
            onPick={shops.pick}
            onPickForNew={shops.pickForNew}
            onDuplicate={shops.duplicate}
            onCreate={shops.create}
          />
        ) : (
          <Column section={section} />
        )}
      </SettingsPage>
    </div>
  )
}
