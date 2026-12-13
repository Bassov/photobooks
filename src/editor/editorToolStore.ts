import { createFlagStore } from './flagStore'

export type EditorTool = 'select' | 'frame' | 'text' | 'hand'

export const EDITOR_TOOLS: readonly EditorTool[] = [
  'select',
  'frame',
  'text',
  'hand',
]

/** Hotkey (lower-case key) → tool. */
export const EDITOR_TOOL_KEYS: Readonly<Record<string, EditorTool>> = {
  v: 'select',
  f: 'frame',
  t: 'text',
  h: 'hand',
}

const tool = createFlagStore<EditorTool>('select')

export const getEditorTool = tool.get
export const setEditorTool = tool.set
export const subscribeEditorTool = tool.subscribe
export const resetEditorToolForTests = tool.reset
