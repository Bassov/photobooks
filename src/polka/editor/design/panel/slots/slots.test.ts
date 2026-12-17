import { describe, expect, it } from 'vitest'
import { Photo } from './Photo'
import { Spread } from './Spread'
import { Text } from './Text'

// Spec rd-prod-w3 §4: each panel's body stands in with nothing (the panel shows its header) until its item
// replaces the file. Frame, Caption and Several are P25b's (their tests beside FramePanel, CaptionPanel,
// SeveralPanel).
describe("Design panel's stand-in slots", () => {
  it.each([
    ['Photo', Photo],
    ['Text', Text],
    ['Spread', Spread],
  ])('%s draws nothing', (_, Slot) => {
    expect(Slot()).toBeNull()
  })
})
