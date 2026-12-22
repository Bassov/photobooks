import { Component, type ReactNode } from 'react'
import { staleChunkRecovery } from '../../editor/staleChunkSession'
import { isChunkLoadError } from '../../lib/staleChunkReload'
import { say } from '../editor/state/toasts'

/** One toast for the part that failed to load: the second words replace the first. */
export const STALE_CHUNK_TOAST = 'stale-chunk'

function offerDiscard(): void {
  say({
    key: STALE_CHUNK_TOAST,
    text: 'Your changes could not be saved',
    more: 'Reloading now loses them.',
    action: {
      label: 'Reload anyway',
      onAction: () => {
        void staleChunkRecovery().reloadNow(true)
      },
    },
  })
}

/** The manual Reload when the save-then-reload-once recovery declines (a reload was just used, or no save). */
function offerReload(): void {
  say({
    key: STALE_CHUNK_TOAST,
    text: 'Preview could not load',
    more: 'Polka may have been updated: reload to get the new version.',
    action: {
      label: 'Reload',
      onAction: () => {
        void staleChunkRecovery()
          .reloadNow()
          .then((outcome) => {
            if (outcome === 'failed') offerDiscard()
          })
      },
    },
  })
}

interface Props {
  /** The part is given up: the Preview closes, the editor stays. */
  onFailed: () => void
  children: ReactNode
}

/**
 * Keeps the editor when the lazy Preview's chunk cannot load (a stale chunk after a redeploy): the open book is
 * saved and the page reloads once; when the recovery declines, a toast offers the Reload. Any other error is not
 * this boundary's: it goes on up.
 */
export class PreviewChunkBoundary extends Component<
  Props,
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: unknown): { error: Error } {
    return {
      error:
        error instanceof Error
          ? error
          : new Error('The Preview failed', { cause: error }),
    }
  }

  // only a chunk error commits here: any other one is thrown on up by `render`
  componentDidCatch(): void {
    this.props.onFailed()
    void staleChunkRecovery()
      .recover()
      .then((outcome) => {
        if (outcome === 'failed') offerReload()
      })
  }

  render(): ReactNode {
    const { error } = this.state
    if (error === null) return this.props.children
    if (!isChunkLoadError(error)) throw error
    return null
  }
}
