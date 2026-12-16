import { RemovePhotosDialog } from '../../kitBook'
import type { RemoveDialog } from './useRemove'

/** The question before photos in frames leave the book (Spec rd-prod-w2 §8 P19): the kit's `RemovePhotosDialog`;
 *  the files stay in the book's photo folder. */
export function RemoveHost({
  folder,
  dialog,
}: {
  folder: string
  dialog: RemoveDialog
}) {
  return <RemovePhotosDialog folder={folder} {...dialog} />
}
