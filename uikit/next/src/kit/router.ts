import { useSyncExternalStore } from "react"

/* Hash routing, so the kit opens from file://. The old kit's grammar, so every reference stays valid
   after the switch: #/ · #/screen/<id> · #/feature/<slug> (alias #/f/<slug>) · #/full/<id> ·
   #/components[/<section>] · #/credits · #/archive · #/demo. A query after the path belongs to the page
   (`?scenario=<name>`). Any other path is the unknown-page state. */
export type Route =
  | { name: "index" }
  | { name: "components"; section?: string }
  | { name: "credits" }
  | { name: "archive" }
  | { name: "demo"; scenario?: string }
  | { name: "feature"; slug: string; scenario?: string }
  | { name: "screen"; id: string; scenario?: string }
  | { name: "full"; id: string; scenario?: string }
  | { name: "unknown"; path: string }

const decode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export function parse(hash: string): Route {
  const h = hash.replace(/^#\/?/, "")
  const q = h.indexOf("?")
  const path = q < 0 ? h : h.slice(0, q)
  const scenario = new URLSearchParams(q < 0 ? "" : h.slice(q + 1)).get("scenario") ?? undefined
  if (path === "") return { name: "index" }
  if (path === "components") return { name: "components" }
  if (path === "credits") return { name: "credits" }
  if (path === "archive") return { name: "archive" }
  if (path === "demo") return { name: "demo", scenario }
  const m = /^(feature|f|screen|full|components)\/(.+)$/.exec(path)
  if (!m) return { name: "unknown", path: decode(path) }
  const arg = decode(m[2])
  if (m[1] === "screen") return { name: "screen", id: arg, scenario }
  if (m[1] === "full") return { name: "full", id: arg, scenario }
  if (m[1] === "components") return { name: "components", section: arg }
  return { name: "feature", slug: arg, scenario }
}

const subscribe = (f: () => void) => {
  window.addEventListener("hashchange", f)
  return () => window.removeEventListener("hashchange", f)
}
const snapshot = () => location.hash

export function useRoute(): Route {
  return parse(useSyncExternalStore(subscribe, snapshot))
}

export const href = {
  index: "#/",
  components: (section?: string) => (section ? `#/components/${section}` : "#/components"),
  credits: "#/credits",
  feature: (slug: string) => `#/feature/${slug}`,
  screen: (id: string) => `#/screen/${id}`,
  full: (id: string) => `#/full/${id}`,
  // The Archive page (Designer spec switch-1 3.1); the frozen kit is `./archive/`. No walkthrough in phase K (D10).
  archive: "#/archive",
  /** A page of the frozen kit, relative, so it holds before and after the switch's move. */
  frozen: (to: string) => "./archive/index.html" + to,
}
