// Screenshot kit pages over file:// and collect console errors per page.
// node scripts/shots.mjs <outdir> [slugs comma-separated | all] [theme procreate-light] [WxH, default 1440x900] [full]
//   "full" captures the whole page (header + notes + demo) instead of the viewport only.
// Without SHOTS_KIT it shoots the frozen old kit (dist/archive). SHOTS_KIT=next shoots the kit (dist, `pnpm uikit:build`): it waits for every picture (the sample book's come
// from its host) and also writes <id without "screen-">.webp at SHOTS_THUMB (default 300x188), the index's shot size:
//   SHOTS_KIT=next node uikit/scripts/shots.mjs uikit/next/public/shots screen-book,screen-cover,…
import { chromium } from "playwright-core"
import fs from "node:fs"
import { chromePath } from "./chrome.mjs"
const next = process.env.SHOTS_KIT === "next"
const url = "file://" + new URL(next ? "../dist/index.html" : "../dist/archive/index.html", import.meta.url).pathname
const [thumbW, thumbH] = (process.env.SHOTS_THUMB ?? "300x188").split("x").map(Number)
const out = process.argv[2] ?? "shots"; fs.mkdirSync(out, { recursive: true })
// The old kit's page lists, frozen with its source for the old-kit e2e specs when uikit/src went (switch-drop-old-source).
const oldKit = (f) => new URL("../../e2e/fixtures/kit-archive-src/kit/" + f, import.meta.url)
const pages = JSON.parse(fs.readFileSync(oldKit("pages.json")))
const all = pages.map((p) => p.slug)
const scr = JSON.parse(fs.readFileSync(oldKit("screens.json"))).map((s) => "screen-" + s.id)
const ids = (process.argv[3] ?? "all") === "all" ? ["_index", "_components", ...scr, ...all] : process.argv[3].split(",")
const theme = process.argv[4] ?? "procreate-light"
const [width, height] = (process.argv[5] ?? "1440x900").split("x").map(Number)
const fullPage = process.argv[6] === "full"
const browser = await chromium.launch({ executablePath: chromePath(), args: ["--no-sandbox"], ignoreDefaultArgs: ["--hide-scrollbars"] })
const page = await browser.newPage({ viewport: { width, height } })
let cur = ""; const errs = {}
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") (errs[cur] ??= []).push(`${m.type()}: ${m.text().slice(0, 300)}`) })
page.on("pageerror", (e) => (errs[cur] ??= []).push("pageerror: " + e.message))
page.on("requestfailed", (r) => (errs[cur] ??= []).push("reqfail: " + r.url()))
await page.goto(url + `?theme=${theme}#/`)
for (const id of ids) {
  cur = id
  const h = id === "_index" ? "#/" : id === "_components" ? "#/components" : id.startsWith("screen-") ? `#/screen/${id.slice(7)}` : `#/feature/${id}`
  await page.evaluate((h) => { location.hash = h; window.scrollTo(0, 0) }, h)
  await page.waitForTimeout(450)
  if (next) {
    await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(600)
  }
  const bad = await page.evaluate(() => ({ imgs: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length, notfound: !!document.querySelector("[data-testid=not-found]"), overflowX: document.documentElement.scrollWidth > window.innerWidth + 2 }))
  if (bad.imgs || bad.notfound || bad.overflowX) (errs[id] ??= []).push("layout: " + JSON.stringify(bad))
  if (!next) { await page.screenshot({ path: `${out}/${id}.png`, fullPage }); continue }
  // the index's shot: the viewport drawn down to the thumb in the page's own canvas, as WebP
  const png = (await page.screenshot({ fullPage })).toString("base64")
  const webp = await page.evaluate(async ([png, w, h]) => {
    const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode()
    const c = document.createElement("canvas"); c.width = w; c.height = h
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h)
    return c.toDataURL("image/webp", 0.8).split(",")[1]
  }, [png, thumbW, thumbH])
  fs.writeFileSync(`${out}/${id.replace(/^screen-/, "")}.webp`, Buffer.from(webp, "base64"))
}
// v0.7.2 (P2-6): editor scenario states, one shot per scenario tab + md5 list (reproducible: npm run shots)
if (!next && (process.argv[3] ?? "all") === "all") {
  const crypto = await import("node:crypto")
  cur = "editor-scenarios"
  await page.evaluate(() => { location.hash = "#/screen/editor" }); await page.waitForTimeout(900)
  const tabs = await page.$$eval("[data-testid=scenarios] [role=tab]", (ts) => ts.map((t) => ({ key: t.getAttribute("data-key") || t.textContent.trim().toLowerCase().replace(/\W+/g, "-"), text: t.textContent.trim() })))
  const md5 = []
  for (const t of tabs) {
    await page.locator("[data-testid=scenarios] [role=tab]", { hasText: t.text }).first().click(); await page.waitForTimeout(700)
    const f = `${out}/screen-editor--${t.key}.png`
    await page.locator("[data-testid=editor7]").screenshot({ path: f })
    md5.push(`${crypto.createHash("md5").update(fs.readFileSync(f)).digest("hex")}  screen-editor--${t.key}.png`)
  }
  fs.writeFileSync(`${out}/editor-scenarios.md5`, md5.join("\n") + "\n")
  // interaction states the designer asked to see
  await page.locator("[data-testid=scenarios] [role=tab]", { hasText: "Photo" }).first().click(); await page.waitForTimeout(500)
  await page.locator("[data-testid=demo] [data-testid=replace]").click().catch(() => {}); await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/screen-editor--replace-picker.png` }); await page.keyboard.press("Escape")
  await page.locator("[data-testid=demo] [data-testid=crop]").click().catch(() => {}); await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/screen-editor--crop-mode.png` }); await page.keyboard.press("Escape")
  for (const h of ["editor", "home"]) { cur = "full-" + h; await page.evaluate((h) => { location.hash = "#/full/" + h }, h); await page.waitForTimeout(900); await page.screenshot({ path: `${out}/full-${h}.png` }) }
}
fs.writeFileSync(`${out}/errors.json`, JSON.stringify(errs, null, 1))
console.log(Object.keys(errs).length ? JSON.stringify(errs, null, 1).slice(0, 6000) : "no errors", "\n", ids.length, "pages", `${width}x${height}`, theme)
await browser.close()
