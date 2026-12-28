import './lib/zodJitless'
import { forgetUiChoice } from './forgetUiChoice'
import { loadTree, treeChunkRecovery } from './treeChunk'

// Polka is the only interface, at one size (D8): `?ui=…` is not read, a remembered choice goes.
forgetUiChoice(() => window.localStorage)

void loadTree(async () => {
  const { mountPolka } = await import('./polka/mountPolka')
  mountPolka()
}, treeChunkRecovery)
