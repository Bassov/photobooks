import { useBookTabTitle } from '../../editor/bookTabTitle'
import { EditorScreen as Editor } from '../editor/EditorScreen'

/** Surface `editor`: the new editor (Spec rd-prod-w2 §4); the tab names the open book while it stands. */
export function EditorScreen() {
  useBookTabTitle()
  return <Editor />
}
