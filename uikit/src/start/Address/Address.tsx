import "./Address.css"

/** An address in a sentence (spec rd-start 3; Studio kit.css `.k-unsup code`): the code face at 0.92 em, ink,
 *  never broken inside. */
export function Address({ children }: { children: string }) {
  return <code className="pk-addr">{children}</code>
}
