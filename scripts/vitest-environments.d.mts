/** Words that mean a test file itself needs a DOM or another browser API. */
export const DOM_TOKENS: RegExp

/** Test files whose imports reach the DOM. */
export const DOM_BY_IMPORT: string[]

/** Whether a test file needs the DOM environment. */
export function needsDom(file: string, source: string): boolean

/** Test files of the suite under `root`, repository-relative with `/`. */
export function suiteFiles(root: string): string[]

/** Test files under `root` that run without a DOM. */
export function nodeTestFiles(root: string): string[]
