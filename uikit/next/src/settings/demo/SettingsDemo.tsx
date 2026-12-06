import { useEffect, useRef, useState } from "react"
import { ChangeFolderDialog } from "../../start/ChangeFolderDialog/ChangeFolderDialog"
import { ALBUMS, folderPath, type LibraryFolder, POLKA } from "../../start/demo/library"
import { StartToasts } from "../../start/demo/state"
import { type ToastContent, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { SectionList, SectionSelect } from "../SectionList/SectionList"
import { SettingsBar } from "../SettingsBar/SettingsBar"
import { SettingsPage } from "../SettingsPage/SettingsPage"
import { ShopCard } from "../ShopCard/ShopCard"
import { ShopList } from "../ShopList/ShopList"
import { type Hosting, type HostingStart, useHosting } from "./hosting"
import { hostingCard, HostingSection } from "./HostingSection"
import { LibrarySection } from "./LibrarySection"
import { useShops, type ShopsStart } from "./shops"
import { SiteSection } from "./SiteSection"
import { type Access, type Back, CHANGED_MS, type SettingsStart } from "./state"
import { BAR, LEAD, PICK, SECTIONS, SITE_VALUES, type Section, type SiteValues } from "./words"
import "./SettingsDemo.css"

interface Kept {
  hosting: Hosting
  hostingStart: HostingStart | undefined
  folder: LibraryFolder
  access: Access
  site: SiteValues
  onAccess: (access: Access) => void
  onChangeFolder: () => void
  onSite: (site: SiteValues) => void
  typing?: "intro"
}

/** A section's column (Print shops brings its list in the page's children). */
function Column({ section, kept }: { section: Section; kept: Kept }) {
  if (section === "Hosting") return <HostingSection hosting={kept.hosting} start={kept.hostingStart} />
  if (section === "Library")
    return (
      <LibrarySection
        folder={kept.folder}
        access={kept.access}
        onAccess={kept.onAccess}
        onChange={kept.onChangeFolder}
      />
    )
  if (section === "Site") return <SiteSection site={kept.site} onKeep={kept.onSite} typing={kept.typing} />
  return null
}

/** `Change folder…` (spec 4.3, rd-start 4.2): rd-start's question; `Choose a folder…` takes the other sample folder
 *  at once (in the product Chrome's folder dialog) and brings rd-start's toast with `Switch back` for 10 s. Once
 *  the question's scrim has gone, the focus is back on `Change folder…`. */
function useFolderChange(asked: boolean) {
  const [folder, setFolder] = useState<LibraryFolder>(POLKA)
  const [changing, setChanging] = useState(asked)
  const [toasts] = useState(() => new StartToasts())
  const host = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)
  useEffect(() => {
    if (changing || !refocus.current) return
    refocus.current = false
    let frame = 0
    const wait = () => {
      const scrim = holder.current?.querySelector(":scope > .pk-scrim")
      frame = requestAnimationFrame(
        scrim ? wait : () => host.current?.querySelector<HTMLElement>(".pk-set-folder-row button")?.focus(),
      )
    }
    frame = requestAnimationFrame(wait)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [changing])

  const changed = (to: LibraryFolder, from: LibraryFolder): ToastContent => ({
    text: `Books are now kept in ${to.name}`,
    key: "library-changed",
    action: {
      label: "Switch back",
      onAction: () => {
        setFolder(from)
      },
    },
  })
  return {
    folder,
    changing,
    toasts,
    host,
    holder,
    ask: () => {
      setChanging(true)
    },
    choose: () => {
      const to = folder.name === ALBUMS.name ? POLKA : ALBUMS
      setFolder(to)
      toasts.addFor(changed(to, folder), CHANGED_MS)
    },
    close: () => {
      refocus.current = true
      setChanging(false)
    },
  }
}

/** The Settings page in the kit (spec 4.1): picking a section swaps the column at once; `Back` takes the press
 *  and writes where it leads on the root (`data-shown`; the flow is joined in rd-demo). What is kept (the
 *  library's access, the site's values) lives here, so it stays when another section is picked; a value not
 *  kept goes with its column. */
export function SettingsDemo({ start }: { start: SettingsStart & { shops?: ShopsStart } }) {
  const [section, setSection] = useState<Section>(start.section)
  const [shown, setShown] = useState<Back | null>(null)
  const [access, setAccess] = useState<Access>(start.access ?? "ok")
  const [site, setSite] = useState<SiteValues>(start.site ?? SITE_VALUES)
  // the field in hand only while the scenario's own section stands
  const [typing, setTyping] = useState(start.typing)
  const folderChange = useFolderChange(start.changeFolder ?? false)
  const sections = {
    sections: SECTIONS,
    current: section,
    onPick: (s: Section) => {
      setSection(s)
      setTyping(undefined)
    },
  }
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
  // Hosting (T6): the key's machine lives here, so it stays when another section is picked
  const hosting = useHosting(start.hosting)
  const card = section === "Hosting" ? hostingCard(hosting) : shopCard
  return (
    <div className="pk-set-host" data-shown={shown ?? undefined} ref={folderChange.host}>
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
        card={card}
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
          <Column
            section={section}
            kept={{
              hosting,
              hostingStart: start.hosting,
              folder: folderChange.folder,
              access,
              site,
              onAccess: setAccess,
              onChangeFolder: folderChange.ask,
              onSite: setSite,
              typing,
            }}
          />
        )}
      </SettingsPage>
      {/* rd-start's question, as it is: its scrim stands in the closest `.pk-start`, here a holder with no box
          (SettingsDemo.css), absolute over the whole Settings frame */}
      <div className="pk-start pk-set-ask" ref={folderChange.holder}>
        <ChangeFolderDialog
          open={folderChange.changing}
          count={folderChange.folder.books.length}
          path={folderPath(folderChange.folder)}
          onChoose={folderChange.choose}
          onClose={folderChange.close}
        />
      </div>
      <ToastRegion queue={folderChange.toasts} />
    </div>
  )
}
