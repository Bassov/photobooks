import '../styles/app.css'
import { configureProjectSession } from './editor/projectSession'
import { createBrowserProjectSessionDeps } from './editor/session/browserProjectSessionPlatform'
import { mountPhotobooks } from './ui/mountPhotobooks'

/**
 * The present interface's graph, stylesheets included: one chunk, so its
 * CSS keeps the order one import gives it. `oldTree` warms the parts of it
 * that carry no CSS first.
 */
export function mountOldTreeNow(): void {
  mountPhotobooks({
    configureSession: configureProjectSession,
    createSessionDeps: createBrowserProjectSessionDeps,
  })
}
