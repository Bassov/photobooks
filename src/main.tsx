import './lib/zodJitless'
import { createStaleChunkRecovery } from './lib/staleChunkReload'
import { holdUiScaleAtOne } from './ui/uiScale'
import { chooseUiTree, loadUiTree, windowUiTreeStorage } from './uiTree'

// One tree per load, chosen before any stylesheet: each tree is its own chunk
// with its own CSS (Spec rd-prod-w0 §4).
const tree = chooseUiTree(window.location.search, windowUiTreeStorage())
document.documentElement.dataset.ui = tree

const recovery = createStaleChunkRecovery({
  // Lazy: the `sessionStorage` getter itself throws when storage is blocked.
  storage: {
    getItem: (key) => window.sessionStorage.getItem(key),
    setItem: (key, value) => {
      window.sessionStorage.setItem(key, value)
    },
  },
  now: () => Date.now(),
  // Nothing is open before a tree mounts: there is nothing to save.
  flush: () => Promise.resolve(true),
  reload: () => {
    window.location.reload()
  },
})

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
        mountOldTree()
      },
  () => recovery.recover(),
)
