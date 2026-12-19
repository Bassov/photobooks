import { type RefObject, useEffect, useMemo, useRef, useState } from "react"
import { hostingKept } from "../../demo/joinsSettings"
import { useWalk } from "../../demo/walk"
import { ChangeFolderDialog } from "../../start/ChangeFolderDialog/ChangeFolderDialog"
import { ALBUMS, folderPath, type LibraryFolder, POLKA } from "../../start/demo/library"
import { StartToasts } from "../../start/demo/state"
import { type ToastContent, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { hostIn } from "../OutLink/OutLink"
import { type OutGate, OutGateContext } from "../OutLink/outGate"
import { SectionList, SectionSelect } from "../SectionList/SectionList"
import { SettingsBar } from "../SettingsBar/SettingsBar"
import { SettingsPage } from "../SettingsPage/SettingsPage"
import { ShopCard } from "../ShopCard/ShopCard"
import { ShopList } from "../ShopList/ShopList"
import { type Hosting, type HostingStart, useHosting } from "./hosting"
import { hostingCard, HostingSection } from "./HostingSection"
import { LibrarySection } from "./LibrarySection"
import { GENERIC_SHOP, useShops, type ShopsStart } from "./shops"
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
function useFolderChange(asked: boolean, start: LibraryFolder, onFolder: (folder: LibraryFolder) => void) {
  const [folder, setTo] = useState<LibraryFolder>(start)
  const setFolder = (to: LibraryFolder) => {
    setTo(to)
    onFolder(to)
  }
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

/** Calls `onChange` when `value` changes from what it was (never at the start): a kept value told once, from its
 *  own change, so a Settings that leaves writes nothing back (rd-demo's RESUME lesson). */
function useChanged<T>(value: T, onChange: (now: T, was: T) => void) {
  const was = useRef(value)
  const told = useRef(onChange)
  useEffect(() => {
    told.current = onChange
  })
  useEffect(() => {
    if (Object.is(was.current, value)) return
    const prev = was.current
    was.current = value
    told.current(value, prev)
  }, [value])
}

/** A layer or a field holds the key: Esc is theirs (prod's rule, `SettingsScreen`). */
function escIsTaken(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return true
  const target = event.target
  if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) return true
  // a layer of a screen going out (inert) does not count
  return [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]')].some(
    (layer) => layer.closest("[inert]") === null,
  )
}

/** In the demo's walk Esc with no layer open and no field in hand is Back (M342, as prod); Settings going out
 *  (`inert` for the move) no longer listens. */
function useEscBack(host: RefObject<HTMLElement | null>, back: (() => void) | null): void {
  useEffect(() => {
    if (!back) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || escIsTaken(event) || host.current?.closest("[inert]")) return
      event.preventDefault()
      back()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
    }
  }, [host, back])
}

/** The Settings page in the kit (spec 4.1): picking a section swaps the column at once; `Back` takes the press
 *  and writes where it leads on the root (`data-shown`). What is kept (the library's access, the site's values)
 *  lives here, so it stays when another section is picked; a value not kept goes with its column. In the demo's
 *  walk (rd-demo X10) Back is `backFromSettings`, and the section, the site's values, the folder, the print shops
 *  and the hosting key are kept through `keepSettings`; a key checked says `hosting`. */
export function SettingsDemo({ start }: { start: SettingsStart & { shops?: ShopsStart } }) {
  const walk = useWalk()
  const [section, setSection] = useState<Section>(start.section)
  const [shown, setShown] = useState<Back | null>(null)
  const [access, setAccess] = useState<Access>(start.access ?? "ok")
  const [site, setSite] = useState<SiteValues>(start.site ?? SITE_VALUES)
  // the field in hand only while the scenario's own section stands
  const [typing, setTyping] = useState(start.typing)
  const folderChange = useFolderChange(start.changeFolder ?? false, start.folder ?? POLKA, (library) => {
    walk?.keepSettings({ library })
  })
  const sections = {
    sections: SECTIONS,
    current: section,
    onPick: (s: Section) => {
      setSection(s)
      setTyping(undefined)
      walk?.keepSettings({ section: s })
    },
  }
  // Print shops (T4): the list in the column, the picked shop's card in the page's card slot
  const shops = useShops(start.shops)
  const shopsKept = useMemo<ShopsStart>(
    () => ({ own: shops.own, picked: shops.picked?.id ?? null, forNew: shops.forNew }),
    [shops.own, shops.picked?.id, shops.forNew],
  )
  useChanged(shopsKept, (kept) => {
    walk?.keepSettings({ shops: kept })
  })
  const shopCard =
    section === "Print shops" && shops.picked ? (
      <ShopCard
        key={shops.picked.id}
        shop={shops.picked}
        fallback={GENERIC_SHOP.name}
        onKeep={(key, value) => {
          if (shops.picked) shops.keep(shops.picked.id, key, value)
        }}
      />
    ) : undefined
  // Hosting (T6): the key's machine lives here, so it stays when another section is picked
  const hosting = useHosting(start.hosting)
  const { phase, way, kept: hostKept } = hosting.state
  const hostingNow = useMemo(() => ({ phase, way, kept: hostKept }), [phase, way, hostKept])
  useChanged(hostingNow, (now, was) => {
    const kept = hostingKept(now)
    if (kept) walk?.keepSettings({ hosting: kept })
    if (was.phase === "checking" && now.phase === "connected") walk?.say("hosting")
  })
  const card = section === "Hosting" ? hostingCard(hosting) : shopCard
  useEscBack(folderChange.host, walk ? walk.backFromSettings : null)
  // in the walk (rd-demo X10) a link that leaves goes nowhere: the strip's line says `leaves` with its host
  const outGate = useMemo<OutGate | null>(
    () => (walk ? (href) => walk.say("leaves", { host: hostIn(href) }) : null),
    [walk],
  )
  return (
    <OutGateContext.Provider value={outGate}>
      <div className="pk-set-host" data-shown={shown ?? undefined} ref={folderChange.host}>
        <SettingsBar
          back={start.back}
          title={BAR.title}
          onBack={() => {
            if (walk) walk.backFromSettings()
            else setShown(start.back)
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
                onSite: (next) => {
                  setSite(next)
                  walk?.keepSettings({ site: next })
                },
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
    </OutGateContext.Provider>
  )
}
