import { createFlagStore } from './flagStore'

export type EditorTool = 'select' | 'frame' | 'text' | 'hand'

const tool = createFlagStore<EditorTool>('select')

export const getEditorTool = tool.get
export const setEditorTool = tool.set
export const subscribeEditorTool = tool.subscribe
export const resetEditorToolForTests = tool.reset
