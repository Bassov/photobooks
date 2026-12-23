import { expect, test } from './fixtures/coverage'
import {
  clearReactCommits,
  installReactCommitProbe,
  reactCommitsOutside,
} from './fixtures/reactCommits'
import { PERF_BUDGETS } from './perf/budgets'
import {
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  clearPerfScenario,
} from './perf/perfFixture'

// e2e-publish-polka, the old tree's `site-settings` perf part on Polka's Settings › Site: typing 20 characters in
// Intro brings no long animation frame and renders nothing outside the Site rows. The fields' keep, reload, Esc and
// export are `polka-settings` I1–I6.

interface SettingsWindow {
  __polkaSettings?: {
    open: (section: string | undefined, back: string) => void
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

test.describe('frame-budget gates', () => {
  test('typing 20 characters in Intro: zero LoAF, only the Site rows commit', async ({
    page,
  }) => {
    await installReactCommitProbe(page)
    // the painter book (its photos placed and drawn) under Settings, the old spec's load
    await page.goto('/?ui=polka&fixture=painter&perf=1')
    await expect(page.locator('main.po-root')).toHaveAttribute(
      'data-surface',
      'editor',
    )
    await page.evaluate(() => {
      ;(window as unknown as SettingsWindow).__polkaSettings?.open(
        undefined,
        'book',
      )
    })
    const settings = page.locator('.po-settings')
    await settings
      .getByRole('navigation', { name: 'Settings' })
      .getByRole('link', { name: 'Site' })
      .click()
    const intro = settings.getByRole('textbox', { name: 'Intro' })
    const count = settings.locator('.pk-set-count')
    await expect(count).toHaveText('0 / 160')
    await intro.click()
    // the first edit of a Site field re-renders the editor's photo strip under Settings once, in a commit of its
    // own (a Gap of e2e-publish-polka; later keys render nothing outside the rows): make it before the window,
    // then wait for a 300 ms window with no commit, so the count below is the typing's alone
    await intro.press('A')
    await expect(count).toHaveText('1 / 160')
    await expect
      .poll(async () => {
        await clearReactCommits(page)
        await page.evaluate(
          () => new Promise((resolve) => setTimeout(resolve, 300)),
        )
        return (await reactCommitsOutside(page, 'body')).commits
      })
      .toBe(0)

    await clearPerfScenario(page)
    await page.evaluate(browserStartLoafScripts)
    await page.evaluate(browserBeginLoafScenarioWindow)
    await clearReactCommits(page)
    await intro.pressSequentially('Twenty chars of text')
    await expect(intro).toHaveValue('ATwenty chars of text')
    await expect(count).toHaveText('21 / 160')
    // a late LoAF lands after the last frame: give it time to arrive
    await page.evaluate(
      () => new Promise((resolve) => setTimeout(resolve, 500)),
    )
    const rows = await page.evaluate(browserTakeLoafScripts)
    console.log(
      `polka site-intro typing: ${String(rows.length)} LoAF ${JSON.stringify(rows)}`,
    )
    await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)

    const commits = await reactCommitsOutside(page, '.po-settings .pk-set-rows')
    console.log(`polka site-intro typing commits: ${JSON.stringify(commits)}`)
    expect(commits.commits).toBeGreaterThanOrEqual(20)
    expect(commits.rendered).toBeGreaterThanOrEqual(20)
    expect(commits.outside).toEqual([])
  })
})
