declare global {
  interface Window {
    /**
     * e2e seam: called before each batch of a folder read (`batch` counts from 0); the read waits for the
     * promise it returns. A test holds the read here instead of racing it.
     */
    __pbHoldRead?: (batch: number) => Promise<void> | undefined
  }
}

/** Waits while an e2e test holds the folder read before `batch`; a no-op (folded out) in the deploy build. */
export async function readHold(batch: number): Promise<void> {
  // Literal `import.meta.env` check: Rollup folds it before tree-shaking.
  if (!(import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1')) {
    return
  }
  if (typeof window === 'undefined') {
    return
  }
  await window.__pbHoldRead?.(batch)
}
