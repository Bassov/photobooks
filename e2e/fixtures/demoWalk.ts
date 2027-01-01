import type { Page } from '@playwright/test'
import { expect } from './coverage'
import { NEXT } from './demoWindow'

// Presses every control of a `#/demo` place and says which change nothing (Owner review 2026-12-10, "The traps":
// a check that presses each control in each place). A control is alive when the page outside its own widget
// changes: the DOM, an aria state, the address or a field's value. React Aria's hover / focus / press marks,
// tooltips and roving tabindex are not a change. A press that changed something is followed by a fresh page,
// so one press never hides the next control.

/** `press`: any change counts. `popup`: opens a menu or a select, whose rows are walked too. `self` (a switch, a
 *  radio, a tab, a toggle) and `slider`: a change of their own widget alone does not count. */
type Kind = 'press' | 'popup' | 'self' | 'slider'

export interface Control {
  role: string
  name: string
  kind: Kind
  /** A toggle that is on (`aria-pressed`). */
  on: boolean
}

/** `dead`: nothing changes. `self`: only the control's own widget changes. `blocked`: it cannot be pressed.
 *  `current`: a toggle that is on and stays on (the chosen one of a set). `broken`: after it the place has no
 *  content (the demo blanked) or the page logged an error; no list excuses it. */
export type Outcome =
  'alive' | 'dead' | 'self' | 'blocked' | 'current' | 'broken'

export interface Pressed {
  role: string
  name: string
  /** The menu or select the row was opened from, or '' for a control of the place itself. */
  from: string
  outcome: Outcome
  /** What broke, for `broken`. */
  error?: string
}

/** A place of the walk: how to stand in it on a fresh page. */
export interface Place {
  name: string
  open: (page: Page) => Promise<void>
  /** Opens a menu that is not a control's (a frame's context menu): the walk presses its rows only. */
  menu?: (page: Page) => Promise<void>
  /** CSS of controls kept inside the demo's strip (the site's `Back to Polka`); the rest of the strip is left out. */
  keep?: string
  /** CSS of the part whose controls are walked (an opened fold), when not the whole page. */
  scope?: string
  /** CSS of a run of one control repeated (the reader strip's tab per spread, one click handler for all): of its
   *  controls, one per kind (the name less its numbers) is pressed, as one menu of each kind is walked. */
  once?: string
}

const PART = '.pk-demo-product > .pk-demo-part'
const STRIP = 'header.pk-demo-strip, .pk-demo-layer'
const POPUPS = '[role=menu], [role=listbox]'
const QUIET = 120
const SETTLE_MS = 8000
const EFFECT_MS = 2000

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** A fresh page at `#/demo?scenario=<scenario>`, still. */
export async function freshDemo(page: Page, scenario: string): Promise<void> {
  await page.goto('about:blank')
  await page.goto(
    `${NEXT}#/demo?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator(PART)).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready)
}

/** Tags every pressable control under `scope` (`data-walk`) and its own widget (`data-walk-self`); lists them.
 *  Left out: disabled, hidden or inert controls, and the chosen row of a set (pressing it is no change). */
function tag(page: Page, scope: string, keep: string): Promise<Control[]> {
  return page.evaluate(
    ([scope, strip, keep]) => {
      const SEL =
        'button, a[href], [role=button], [role=link], [role=menuitem], [role=menuitemradio], [role=menuitemcheckbox], ' +
        '[role=switch], [role=checkbox], [role=radio], [role=tab], [role=option], input[type=checkbox], ' +
        'input[type=radio], input[type=range]'
      for (const e of document.querySelectorAll(
        '[data-walk], [data-walk-self]',
      )) {
        e.removeAttribute('data-walk')
        e.removeAttribute('data-walk-self')
      }
      const text = (e: Element | null) =>
        (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
      const nameOf = (e: HTMLElement) => {
        const by = e.getAttribute('aria-labelledby')
        const ids = by === null ? [] : by.split(' ')
        const label =
          e.getAttribute('aria-label') ??
          ids.map((id) => text(document.getElementById(id))).join(' ')
        return (label || text(e.closest('label') ?? e)).slice(0, 60)
      }
      const roleOf = (e: HTMLElement) => {
        const role = e.getAttribute('role')
        if (role) return role
        if (e instanceof HTMLInputElement)
          return e.type === 'range' ? 'slider' : e.type
        return e.tagName === 'A' ? 'link' : 'button'
      }
      const chosen = (e: HTMLElement) =>
        e.getAttribute('aria-checked') === 'true' ||
        e.getAttribute('aria-selected') === 'true' ||
        e.hasAttribute('data-selected') ||
        (e instanceof HTMLInputElement && e.type === 'radio' && e.checked)
      const out: { role: string; name: string; kind: string; on: boolean }[] =
        []
      for (const root of document.querySelectorAll(scope)) {
        for (const e of root.querySelectorAll<HTMLElement>(SEL)) {
          if (e.closest(strip) && !(keep && e.matches(keep))) continue
          if (e.closest('[inert], [aria-hidden="true"], [data-walk]')) continue
          if (e.matches(':disabled, [aria-disabled="true"], [data-disabled]'))
            continue
          const role = roleOf(e)
          if (/^(radio|tab|option|menuitem)/.test(role) && chosen(e)) continue
          if ((e.getAttribute('aria-current') ?? 'false') !== 'false') continue
          const target =
            (e instanceof HTMLInputElement ? e.closest('label') : null) ?? e
          const seen =
            role === 'slider' ? (e.closest('[role=group]') ?? e) : target
          const box = seen.getBoundingClientRect()
          if (
            !seen.checkVisibility({ visibilityProperty: true }) ||
            box.width < 1 ||
            box.height < 1
          )
            continue
          const popup = e.getAttribute('aria-haspopup')
          const toggles =
            ['switch', 'checkbox', 'radio', 'tab'].includes(role) ||
            e.hasAttribute('aria-pressed')
          const kind =
            role === 'slider'
              ? 'slider'
              : popup !== null && popup !== 'false' && popup !== 'dialog'
                ? 'popup'
                : toggles
                  ? 'self'
                  : 'press'
          const own =
            role === 'radio'
              ? (e.closest('[role=radiogroup]') ?? e.parentElement)
              : role === 'tab'
                ? e.closest('[role=tablist]')
                : role === 'slider'
                  ? e.closest('[role=group]')
                  : kind === 'self'
                    ? target
                    : null
          const i = String(out.length)
          ;(role === 'slider' ? e : target).setAttribute('data-walk', i)
          // a group is the own widget of each of its radios
          own?.setAttribute(
            'data-walk-self',
            `${own.getAttribute('data-walk-self') ?? ''} ${i}`,
          )
          out.push({
            role,
            name: nameOf(e),
            kind,
            on: e.getAttribute('aria-pressed') === 'true',
          })
        }
      }
      return out
    },
    [scope, STRIP, keep] as const,
  ) as Promise<Control[]>
}

/** What a person can see, less hover / focus marks, tooltips and, for `self` ≥ 0, that control's own widget. */
function snap(page: Page, self: number): Promise<string> {
  return page.evaluate((self) => {
    const own =
      self < 0
        ? null
        : document.querySelector(`[data-walk-self~="${String(self)}"]`)
    const clone = document.body.cloneNode(true) as HTMLElement
    const drop =
      self < 0
        ? '[role=tooltip]'
        : `[role=tooltip], [data-walk-self~="${String(self)}"]`
    for (const e of clone.querySelectorAll(drop)) e.remove()
    const marks = [
      'data-hovered',
      'data-focused',
      'data-focus-visible',
      'data-focus-within',
      'data-pressed',
      'aria-describedby',
      'tabindex',
      'data-walk',
      'data-walk-self',
    ]
    for (const e of clone.querySelectorAll('*'))
      for (const m of marks) e.removeAttribute(m)
    const values = [
      ...document.querySelectorAll<HTMLInputElement>('input, textarea, select'),
    ]
      .filter((e) => !own?.contains(e))
      .map((e) => `${e.value}:${String(e.checked)}`)
    return `${location.hash}\n${values.join(';')}\n${clone.innerHTML}`
  }, self)
}

/** Waits until the page stops changing on its own (a note fading, a popover opening). */
async function settled(page: Page, self: number): Promise<string> {
  let last = await snap(page, self)
  for (let t = 0; t < SETTLE_MS; t += QUIET) {
    await sleep(QUIET)
    const now = await snap(page, self)
    if (now === last) return now
    last = now
  }
  return last
}

/** True when the page differs from `before` within the effect window. */
async function changed(
  page: Page,
  before: string,
  self: number,
): Promise<boolean> {
  for (let t = 0; t < EFFECT_MS; t += QUIET) {
    if ((await snap(page, self)) !== before) return true
    await sleep(QUIET)
  }
  return false
}

/** Presses tagged control `i` as a person would; false when it cannot be pressed (covered, gone). */
async function press(page: Page, i: number, kind: Kind): Promise<boolean> {
  const c = page.locator(`[data-walk="${String(i)}"]`)
  try {
    if (kind === 'slider') {
      await c.focus({ timeout: 2000 })
      const top = await c.evaluate(
        (e) => (e as HTMLInputElement).value === (e as HTMLInputElement).max,
      )
      await page.keyboard.press(top ? 'ArrowLeft' : 'ArrowRight')
    } else {
      // A keyboard stand-in under the thing it names (the cover's photo) takes Enter, as a keyboard user presses it.
      const hit = await c.click({ timeout: 2000 }).then(
        () => true,
        () => false,
      )
      if (!hit) {
        await c.focus({ timeout: 2000 })
        await page.keyboard.press('Enter')
      }
    }
    return true
  } catch {
    return false
  }
}

/** Console errors and uncaught page errors since the last `health` check. */
function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`)
  })
  page.on('pageerror', (e) => {
    errors.push(`pageerror: ${e.message}`)
  })
  return errors
}

/** What is wrong with the place now, or '': no place body, an empty one, or an error logged since the last
 *  check (the log is drained). A blanked demo (React #185 unmounts the root) changes the page too, so a
 *  change alone does not say a control works. */
async function health(page: Page, errors: string[]): Promise<string> {
  const blank = await page
    .evaluate((sel) => {
      const parts = [...document.querySelectorAll(sel)]
      if (parts.length === 0) return 'the place has no body'
      const full = parts.some((e) => {
        const box = e.getBoundingClientRect()
        return e.childElementCount > 0 && box.width >= 1 && box.height >= 1
      })
      return full ? '' : 'the place body is empty'
    }, PART)
    .catch((e: unknown) => `the page is gone: ${String(e)}`)
  return [blank, ...errors.splice(0).map((e) => e.slice(0, 300))]
    .filter(Boolean)
    .join('; ')
}

/** The press as found, or `broken` when the place broke after it (`alive` waits one beat for a late crash). */
async function checked(
  page: Page,
  errors: string[],
  done: Pressed,
): Promise<Pressed> {
  if (done.outcome === 'alive') await sleep(QUIET)
  const error = await health(page, errors)
  return error ? { ...done, outcome: 'broken', error } : done
}

/** Presses control `i` of the page as it stands; the page is compared before and after. */
async function pressAt(
  page: Page,
  i: number,
  c: Control,
  from: string,
  errors: string[],
): Promise<Pressed> {
  const own = c.kind === 'self' || c.kind === 'slider' ? i : -1
  if (c.kind !== 'slider') {
    await page
      .locator(`[data-walk="${String(i)}"]`)
      .hover({ timeout: 2000 })
      .catch(() => undefined)
  }
  const outside = await settled(page, own)
  const whole = own < 0 ? outside : await snap(page, -1)
  const done = { role: c.role, name: c.name, from }
  errors.splice(0)
  const outcome = async (): Promise<Outcome> => {
    if (!(await press(page, i, c.kind))) return 'blocked'
    if (await changed(page, outside, own)) return 'alive'
    if (own < 0 || !(await changed(page, whole, -1)))
      return c.on ? 'current' : 'dead'
    return 'self'
  }
  return checked(page, errors, { ...done, outcome: await outcome() })
}

/** Opens the menu (a control's, or the place's own) and presses its row `row`; compared with the place at rest. */
async function pressRow(
  page: Page,
  open: () => Promise<void>,
  row: number,
  from: string,
  errors: string[],
): Promise<Pressed | null> {
  const before = await settled(page, -1)
  errors.splice(0)
  await open()
  await expect(page.locator(POPUPS).first()).toBeVisible()
  const r = (await tag(page, POPUPS, ''))[row]
  if (!r) return null
  await settled(page, -1)
  const done = { role: r.role, name: r.name, from }
  if (!(await press(page, row, r.kind)))
    return checked(page, errors, { ...done, outcome: 'blocked' })
  await expect(page.locator(POPUPS))
    .toHaveCount(0, { timeout: 2000 })
    .catch(() => undefined)
  const outcome = (await changed(page, before, -1)) ? 'alive' : 'dead'
  return checked(page, errors, { ...done, outcome })
}

/** A menu trigger's name with its numbers left out: menus of the same kind (each book's `More`) are walked once. */
const kindOf = (name: string) => name.replace(/\d+/g, '#')

/** Presses every control of the place, and every row of each kind of menu or select it opens. */
export async function walk(place: Place, page: Page): Promise<Pressed[]> {
  const out: Pressed[] = []
  const keep = place.keep ?? ''
  const scope = place.scope ?? 'body'
  const errors = watchErrors(page)
  let fresh = false
  let opened = false
  const at = async () => {
    if (!fresh) {
      errors.splice(0)
      await place.open(page)
      const error = await health(page, errors)
      // a place that opens broken is named once
      if (error && !opened)
        out.push({
          role: 'place',
          name: 'opening the place',
          from: '',
          outcome: 'broken',
          error,
        })
      opened = true
    }
    fresh = false
  }
  const rows = async (open: () => Promise<void>, from: string) => {
    for (let row = 0; ; row += 1) {
      await at()
      const r = await pressRow(page, open, row, from, errors)
      if (!r) return
      out.push(r)
    }
  }
  const menu = place.menu
  if (menu) {
    await rows(() => menu(page), place.name)
    return out
  }
  const walked = new Set<string>()
  for (let i = 0; ; i += 1) {
    await at()
    const c = (await tag(page, scope, keep))[i]
    if (!c) return out
    const once = place.once
    if (
      once &&
      (await page
        .locator(`[data-walk="${String(i)}"]`)
        .evaluate((e, once) => e.matches(once), once))
    ) {
      const kind = `once ${c.role} ${kindOf(c.name)}`
      // a control left unpressed leaves the page as it was: the next one needs no fresh page
      fresh = walked.has(kind)
      if (fresh) continue
      walked.add(kind)
    }
    const p = await pressAt(page, i, c, '', errors)
    out.push(p)
    fresh = p.outcome === 'dead' || p.outcome === 'current'
    if (
      c.kind !== 'popup' ||
      p.outcome !== 'alive' ||
      walked.has(kindOf(c.name))
    )
      continue
    walked.add(kindOf(c.name))
    await rows(async () => {
      await tag(page, scope, keep)
      await press(page, i, c.kind)
    }, c.name)
  }
}

/** A control the walk may find changing nothing: pending in an open PR, found and not yet fixed, or quiet at rest. */
export interface Listed {
  place: string
  /** The accessible name; a menu row as `<menu button> › <row>`. */
  control: string
  /** The open PR that fixes it. */
  pr?: number
  /** Why it is quiet, when nothing is to be fixed. */
  why?: string
}

export const labelOf = (p: Pressed) =>
  p.from ? `${p.from} › ${p.name}` : p.name

/** Each place × control as a `Listed` row. */
export const rows = (
  places: readonly string[],
  controls: readonly string[],
  more: Partial<Listed> = {},
): Listed[] =>
  places.flatMap((place) =>
    controls.map((control) => ({ place, control, ...more })),
  )

/** What the walk of `place` found against the list: quiet controls the list does not name (each a new dead
 *  control) and every broken one (blanked the place or logged an error; no list excuses it), and listed ones
 *  that now change something (to be dropped from the list). */
export function sortOut(
  place: string,
  done: readonly Pressed[],
  listed: readonly Listed[],
) {
  const mine = listed.filter((l) => l.place === place)
  const quiet = done.filter(
    (p) => p.outcome !== 'alive' && p.outcome !== 'current',
  )
  return {
    unlisted: quiet
      .filter(
        (p) =>
          p.outcome === 'broken' || !mine.some((l) => l.control === labelOf(p)),
      )
      .map(
        (p) => `${labelOf(p)}: ${p.outcome}${p.error ? ` (${p.error})` : ''}`,
      ),
    stale: mine
      .filter((l) => !quiet.some((p) => labelOf(p) === l.control))
      .map((l) => l.control),
    pending: mine
      .filter((l) => l.pr !== undefined)
      .map((l) => `${l.control} (#${String(l.pr)})`),
  }
}
