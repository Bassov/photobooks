import { describe, expect, it } from 'vitest'
import { Crop } from './Crop'
import { Grid } from './Grid'
import { Guides } from './Guides'
import { MasterItems } from './MasterItems'
import { Menu } from './Menu'
import { Select } from './Select'
import { TrayLine } from './TrayLine'
import { Typing } from './Typing'

// Spec rd-prod-w3 §4: each slot stands in with nothing until its item replaces the file.
describe("Design's stand-in slots", () => {
  it.each([
    ['Select', Select],
    ['Menu', Menu],
    ['Grid', Grid],
    ['Guides', Guides],
    ['Typing', Typing],
    ['Crop', Crop],
    ['TrayLine', TrayLine],
    ['MasterItems', MasterItems],
  ])('%s draws nothing', (_, Slot) => {
    expect(Slot()).toBeNull()
  })
})
