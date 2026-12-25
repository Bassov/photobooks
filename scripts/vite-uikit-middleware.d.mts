import type { Plugin } from 'vite'

/** The nested kit server's own base: its modules, client and HMR socket. */
export const KIT_BASE: string

/** Where a request goes: the root server, the kit server (at `url`), or a redirect. */
export function routeUikit(
  url: string,
  inPublic: (rel: string) => boolean,
):
  | { to: 'root' }
  | { to: 'kit'; url: string }
  | { to: 'redirect'; url: string }

/** Mount the uikit Vite app under /uikit/ in the root dev server. */
export function uikitDevMiddleware(): Plugin
