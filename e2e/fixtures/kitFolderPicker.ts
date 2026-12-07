import type { Page } from '@playwright/test'
import { animationsSettled } from './animationsSettled'

/**
 * Old kit (`uikit/src`) folder picker: click its last button matching `name` once the dialog has
 * finished entering. The JollyUI DialogContent enters with zoom-in-95 plus slide-in-from-left-1/2 /
 * slide-in-from-top-[48%], which add to its -translate-1/2 centring, so the buttons start ~280 px
 * left and ~150 px up of their resting place. While that composited animation is still pending
 * (a slow first frame, e.g. 3840×2160 + backdrop blur on a loaded CI runner) the box holds at
 * frame 0 for several rAFs, so Playwright's stable check passes there; the press then starts on
 * the frame-0 spot and the button slides out from under it before pointerup, React Aria's usePress
 * cancels the press, and the dialog stays open (kit-filmstrip-resize-flake). A user aims at the
 * button where it comes to rest, so wait for the animation like they do.
 */
export async function clickFolderPicker(
  page: Page,
  name = /Choose|Select|Use|Add/i,
): Promise<void> {
  const button = page
    .locator('[role=dialog]')
    .getByRole('button', { name })
    .last()
  await animationsSettled(button)
  await button.click()
}
