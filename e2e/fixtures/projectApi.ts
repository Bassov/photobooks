import type { Page } from '@playwright/test'

type ProjectApi = NonNullable<Window['__photobooksProject']>

/** A member of the session test API (`window.__photobooksProject`). */
export type ProjectApiMethod = keyof ProjectApi

/**
 * Wait until the mounted app has installed `window.__photobooksProject` with
 * `method`. The API is set in a mount effect (`startProductSession`), after
 * the tree's dynamic import, so a visible welcome screen does not prove it
 * exists; an optional-chained call before it is a silent no-op.
 */
export async function waitForProjectApi(
  page: Page,
  method: ProjectApiMethod,
  timeout = 15_000,
): Promise<void> {
  await page.waitForFunction(
    (name) => {
      const api = window.__photobooksProject
      return api !== undefined && typeof api[name] === 'function'
    },
    method,
    { timeout },
  )
}

/**
 * Session-only editor entry (`startSessionEditor`, no library): waits for the
 * API, then calls it; throws when the API is missing. The caller waits for
 * the editor surface it needs.
 */
export async function startSessionEditor(page: Page): Promise<void> {
  await waitForProjectApi(page, 'startSessionEditor')
  await page.evaluate(() => {
    const api = window.__photobooksProject
    if (!api) {
      throw new Error('window.__photobooksProject missing')
    }
    api.startSessionEditor()
  })
}
