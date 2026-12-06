import { hasScenarios, scenariosOf, settingsDemo } from "../settings/scenarios"
import type { KitFeature, KitNotes, KitScreen } from "./types"

/* Stage rd-settings (Designer spec rd-settings 2 and 5; Studio hand-off rd-settings 4). Written once, by T1: the
   stage's items bring scenario files under `src/settings/scenarios/<slug>/` and leave this manifest alone. A page
   is built when it has a scenario file; until then it lists the scenarios spec 5 names. The screen is built by
   T10. No Interface section and no interface size (D8). */

const page: KitNotes = {
  what: "The Settings page: the sections at the left (Library, Hosting, Print shops, Site), the picked one's column, and a card beside it where the section has one.",
  where: "The “…” menu of the editor and of Start, Settings; Finish's Connect hosting opens it on Hosting.",
  why: "What belongs to the computer and the site, not to one book, stands in one place. Nothing needs a Save.",
  keys: [
    [["Enter"], "Keep what is typed"],
    [["Esc"], "Put back what was kept"],
  ],
  edges: [
    "A text or a number is kept when its field is left; a wrong value is not kept and keeps its message.",
    "The bar stands; everything under it scrolls, 40 px under the last thing.",
    "Under 1072 px the page is 16 px from each side; under 980 the card goes under the column; under 720 the sections are a select.",
  ],
}

const hosting: KitNotes = {
  what: "The hosting key typed by hand: five fields, Connect, and the card with how to get the keys.",
  where: "Settings, Hosting.",
  why: "One key for one bucket; Polka checks it with Cloudflare before it keeps it.",
  keys: [
    [["Enter"], "Keep what is typed"],
    [["Esc"], "Put back what was kept"],
  ],
  edges: [
    "Connect is off until the five values have their shapes.",
    "A failed check says why in words and outlines the fields it is about.",
    "Replace and Forget are commands of the connected key.",
  ],
}

const setup: KitNotes = {
  what: "Setting hosting up in three steps: the Cloudflare account, the site address, then the setup itself.",
  where: "Settings, Hosting, when no key is kept.",
  why: "A setup token makes the bucket, the domain and the key, and is deleted after.",
  keys: [[["Esc"], "Put back what was kept"]],
  edges: [
    "An existing bucket of the same name is used as it is.",
    "A step that stops says why and what to do, with its commands.",
    "Trying again goes on from the step that failed.",
  ],
}

const shops: KitNotes = {
  what: "Print shops: the built-in shops and your own, the picked shop's numbers in a card beside the list.",
  where: "Settings, Print shops.",
  why: "A book takes its page sizes, bleed and page counts from its print shop.",
  keys: [
    [["Enter"], "Keep a number or a name"],
    [["Esc"], "Put back what was kept"],
  ],
  edges: [
    "A built-in shop is not opened; Duplicate makes one of your own from it.",
    "A wrong number keeps its message and is not kept.",
    "Deleting a shop picks the next of your own; new books fall back to Generic.",
  ],
}

function feature(
  slug: string,
  name: string,
  milestone: string | null,
  planned: readonly string[],
  notes: KitNotes,
): KitFeature {
  const built = hasScenarios(slug)
  return {
    slug,
    name,
    kind: "interactive",
    milestone,
    scenarios: built ? scenariosOf(slug).map((s) => s.name) : planned,
    built,
    notes,
    ...(built ? { demo: settingsDemo(slug) } : {}),
  }
}

const features: readonly KitFeature[] = [
  feature(
    "site-settings",
    "Settings",
    "M8",
    [
      "Library",
      "Library, Chrome asks again",
      "Library, folder not found",
      "Library, being read",
      "Change folder",
      "Site",
      "Site, no values",
      "Site, near the end",
      "From Start",
      "Window 1024",
      "Window 900",
      "Window 480",
    ],
    page,
  ),
  feature(
    "settings-hosting",
    "Hosting key",
    null,
    [
      "Not connected, the keys",
      "Five right values",
      "Wrong shapes",
      "Checking",
      "Check failed",
      "Check failed, uploads blocked",
      "Check failed, no bucket",
      "Connected",
      "Checking a kept key",
      "Re-check failed",
      "Replace key",
      "Forget key",
    ],
    hosting,
  ),
  feature(
    "settings-hosting-setup",
    "Setting hosting up",
    null,
    [
      "Not connected",
      "Checking the token",
      "Wrong token",
      "Token refused",
      "R2 is off",
      "Choose the address",
      "Wrong address",
      "No domain",
      "Setting up",
      "Setup failed",
      "Set up",
      "Set up, token left",
    ],
    setup,
  ),
  feature(
    "settings-print-shops",
    "Print shops",
    null,
    [
      "A shop of your own",
      "None of your own",
      "Wrong values",
      "The card's menu",
      "Rename",
      "New print shop",
      "Delete",
      "Three of your own",
      "For new books",
    ],
    shops,
  ),
]

export const screens: readonly KitScreen[] = [
  {
    id: "settings",
    title: "Settings",
    stage: "rd-settings",
    shot: "./shots/settings.webp",
    built: false,
    features,
  },
]
