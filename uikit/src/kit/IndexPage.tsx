import { useEffect, useLayoutEffect, useState } from "react"
import { LISTED, type KitFeature, type KitScreen } from "../pages"
import { Button } from "../ui/Button/Button"
import { Icon } from "../ui/Icon/Icon"
import { Kbd } from "../ui/Kbd/Kbd"
import { Link } from "../ui/Link/Link"
import { SearchField } from "../ui/SearchField/SearchField"
import { href } from "./router"
import "./IndexPage.css"

/** `Open the demo`: the demo opens where its session is, or on the first run (hand-off rd-demo 4.3). */
const openDemo = () => {
  location.hash = "#/demo"
}

/* `#/`: the screens of Polka with the features on each (Studio 15, 15b; spec 6.5 and rd-foundation-1
   1.2). Search and counts only (D10): no kind or milestone filter, no fold. */

const FEATURES = LISTED.reduce((n, s) => n + s.features.length, 0)

/* The search and the scroll position come back after Back (as in the old kit): kept for the tab. */
const KEY = "pk-next-index"
type Memory = { q: string; y: number }
let memory: Memory = { q: "", y: 0 }
try {
  const raw = sessionStorage.getItem(KEY)
  if (raw) memory = { ...memory, ...(JSON.parse(raw) as Partial<Memory>) }
} catch {
  /* storage unavailable: keep it in memory */
}
function remember(next: Partial<Memory>) {
  memory = { ...memory, ...next }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(memory))
  } catch {
    /* ignore */
  }
}

/** Screen titles, feature names and slugs, case-blind. A screen whose title matches keeps all its
 *  features; a screen with no matching feature is not shown. */
function narrow(q: string): { screen: KitScreen; features: readonly KitFeature[] }[] {
  const needle = q.trim().toLowerCase()
  const hit = (s: string) => s.toLowerCase().includes(needle)
  return LISTED.map((screen) => ({
    screen,
    features: hit(screen.title) ? screen.features : screen.features.filter((f) => hit(f.name) || hit(f.slug)),
  })).filter((g) => g.features.length > 0)
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`

function Row({ f, stage }: { f: KitFeature; stage: string }) {
  const right = !f.built ? stage : f.kind === "static" ? "static" : plural(f.scenarios.length, "scenario")
  return (
    <a className="pk-idx-row" href={href.feature(f.slug)} data-built={f.built}>
      <span className="pk-idx-row-name">{f.name}</span>
      <code className="pk-idx-row-slug">{f.slug}</code>
      <span className="pk-idx-row-cell">{right}</span>
    </a>
  )
}

function Group({ screen, features }: { screen: KitScreen; features: readonly KitFeature[] }) {
  return (
    <section className="pk-idx-g" aria-label={screen.title} data-screen={screen.id}>
      <a className="pk-idx-shot" href={href.screen(screen.id)} aria-label={`${screen.title} screen`}>
        <img src={screen.shot} alt="" />
      </a>
      <div className="pk-idx-g-b">
        <div className="pk-idx-g-h">
          <b className="pk-idx-g-name">{screen.title}</b>
          <span className="pk-idx-g-count">{plural(screen.features.length, "feature")}</span>
          <Link href={href.screen(screen.id)}>Open the screen</Link>
        </div>
        <div className="pk-idx-rows">
          {features.map((f) => (
            <Row key={f.slug} f={f} stage={screen.stage} />
          ))}
        </div>
      </div>
    </section>
  )
}

export function IndexPage() {
  const [query, setQuery] = useState(memory.q)
  const groups = narrow(query)
  const narrowed = query.trim() !== ""
  const shown = groups.reduce((n, g) => n + g.features.length, 0)

  useLayoutEffect(() => {
    if (memory.y > 0) window.scrollTo(0, memory.y)
  }, [])
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => remember({ y: Math.round(window.scrollY) }))
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", onScroll)
    }
  }, [])
  const search = (q: string) => {
    setQuery(q)
    remember({ q })
  }

  return (
    <div className="pk-col pk-idx">
      <div className="pk-idx-h">
        <div className="pk-idx-h-t">
          <h1 className="pk-h1">UI kit</h1>
          <p className="pk-lead">
            Every screen of Polka as a live demo, in each state it can be in. A feature page holds the demo, its
            scenarios and its notes.
          </p>
        </div>
        <SearchField
          className="pk-idx-search"
          aria-label="Search screens and features"
          placeholder="Search by name or slug"
          shortcut="/"
          value={query}
          onChange={search}
        />
        {/* The whole product as one demo (Designer spec rd-demo 5): live since rd-demo X3. */}
        <Button form="main" className="pk-idx-demo" onPress={openDemo}>
          Open the demo
          <Icon name="arrow" />
        </Button>
      </div>
      {/* The tools line holds the count alone (rd-foundation-1 1.2, D10). */}
      <div className="pk-idx-tools">
        <span className="pk-idx-count" role="status">
          {narrowed ? `${shown} of ${FEATURES} features` : `${LISTED.length} screens, ${FEATURES} features`}
        </span>
      </div>
      {groups.length === 0 ? (
        <div className="pk-idx-none">
          <b>Nothing matches “{query.trim()}”</b>
          <p>The search looks at the names of screens and features and at their slugs.</p>
          <Link onPress={() => search("")}>Clear the search</Link>
        </div>
      ) : (
        <>
          <div className="pk-idx-groups">
            {groups.map((g) => (
              <Group key={g.screen.id} screen={g.screen} features={g.features} />
            ))}
            {narrowed ? null : (
              <section className="pk-idx-g is-arch" aria-label="Archive">
                <span />
                <div className="pk-idx-g-b">
                  <div className="pk-idx-g-h">
                    <b className="pk-idx-g-name">Archive</b>
                    <Link href={href.archive}>Open the archive</Link>
                  </div>
                  <p className="pk-idx-arch-p">
                    The kit and the bookcase site as they were before the redesign, kept as a frozen copy.
                  </p>
                </div>
              </section>
            )}
          </div>
          <p className="pk-idx-foot">
            Feature names follow docs/roadmap.md. Typefaces: Schibsted Grotesk, Newsreader and Geist Mono, SIL Open Font
            License 1.1. Photographs from Wikimedia Commons, CC0 and CC BY. <Link href={href.credits}>Credits</Link>
            <br />
            Keys: <Kbd>/</Kbd> search, <Kbd>Esc</Kbd> clear, <Kbd>Alt</Kbd> <Kbd>←</Kbd> <Kbd>→</Kbd> previous and
            next page.
          </p>
        </>
      )}
    </div>
  )
}
