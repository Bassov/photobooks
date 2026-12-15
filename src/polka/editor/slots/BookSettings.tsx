import { BookSettingsHost } from '../../cover/BookSettingsHost'

/** Book settings, opened by the size button (Spec rd-prod-w5 §8 P37b); `onClose` closes it. */
export function BookSettings({ onClose }: { onClose: () => void }) {
  return <BookSettingsHost onClose={onClose} />
}
