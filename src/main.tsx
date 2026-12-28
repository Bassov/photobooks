import './lib/zodJitless'
import { forgetUiChoice } from './forgetUiChoice'
import { loadTree, treeChunkRecovery } from './treeChunk'
import { holdUiScaleAtOne } from './ui/uiScale'

// Polka is the only interface: `?ui=…` is not read, a remembered choice goes.
forgetUiChoice(() => window.localStorage)
holdUiScaleAtOne()

void loadTree(async () => {
  const { mountPolka } = await import('./polka/mountPolka')
  mountPolka()
}, treeChunkRecovery)
