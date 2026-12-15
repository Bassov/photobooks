import './lib/zodJitless'
import { holdUiScaleAtOne } from './ui/uiScale'
import {
  chooseUiTree,
  loadUiTree,
  treeChunkRecovery,
  windowUiTreeStorage,
} from './uiTree'

// One tree per load, chosen before any stylesheet: each tree is its own chunk
// with its own CSS (Spec rd-prod-w0 §4).
const tree = chooseUiTree(window.location.search, windowUiTreeStorage())
document.documentElement.dataset.ui = tree

if (tree === 'polka') {
  holdUiScaleAtOne()
}

void loadUiTree(
  tree === 'polka'
    ? async () => {
        const { mountPolka } = await import('./polka/mountPolka')
        mountPolka()
      }
    : async () => {
        const { mountOldTree } = await import('./oldTree')
        await mountOldTree()
      },
  treeChunkRecovery,
)
