import { describe, expect, it } from 'vitest'
import { Caption } from './Caption'
import { Frame } from './Frame'
import { Photo } from './Photo'
import { Several } from './Several'
import { Spread } from './Spread'
import { Text } from './Text'

// Spec rd-prod-w3 §4: each panel's body stands in with nothing (the panel shows its header) until its item
// replaces the file.
describe("Design panel's stand-in slots", () => {
  it.each([
    ['Photo', Photo],
    ['Frame', Frame],
    ['Caption', Caption],
    ['Several', Several],
    ['Text', Text],
    ['Spread', Spread],
  ])('%s draws nothing', (_, Slot) => {
    expect(Slot()).toBeNull()
  })
})
