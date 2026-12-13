import "./Kbd.css"

/** One key: `<Kbd>Esc</Kbd>`. */
export function Kbd({ children }: { children: string }) {
  return <kbd className="pk-kbd">{children}</kbd>
}

/** A chord, one key after another 3 px apart: `<Keys keys={["Ctrl", "Z"]} />`. */
export function Keys({ keys }: { keys: readonly string[] }) {
  return (
    <span className="pk-keys">
      {keys.map((k, i) => (
        <Kbd key={i}>{k}</Kbd>
      ))}
    </span>
  )
}
