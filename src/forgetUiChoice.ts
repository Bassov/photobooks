/** Where the old `?ui=polka|old` switch remembered its choice. */
export const UI_CHOICE_KEY = 'photobooks.ui.tree.v1'

/**
 * Polka is the only interface: a choice the switch remembered is removed once
 * at start and never read. Storage that throws (blocked) changes nothing.
 */
export function forgetUiChoice(
  storage: () => Pick<Storage, 'removeItem'>,
): void {
  try {
    storage().removeItem(UI_CHOICE_KEY)
  } catch {
    // Storage blocked: there is nothing it could have remembered.
  }
}
