import '../styles/app.css'
import { configureProjectSession } from './editor/projectSession'
import { createBrowserProjectSessionDeps } from './editor/session/browserProjectSessionPlatform'
import { mountPhotobooks } from './ui/mountPhotobooks'

/** The present interface: its own chunk with its own CSS (`app.css`). */
export function mountOldTree(): void {
  mountPhotobooks({
    configureSession: configureProjectSession,
    createSessionDeps: createBrowserProjectSessionDeps,
  })
}
