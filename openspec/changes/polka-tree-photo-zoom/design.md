## Decisions

1. TS/JS files that hold `zoom` are parsed with `ts.createSourceFile` (syntax only: fast, no program). `zoom` belongs to the interface when the tree puts it on a style:
   - access `.zoom` / `?.zoom` / `['zoom']`, or a `{ zoom } =` destructuring, of a style value (`x.style`, a `*style` name, `getComputedStyle(…)`, or a local that holds one of those);
   - an object key `zoom` (also shorthand) of a style object (JSX `style={…}`, a `*style` property or variable, a CSS type through an annotation, `as` or `satisfies`, `Object.assign(<style>, …)`, `.animate(…)` keyframes), or of an untyped variable that does not name a crop (`const s = { zoom: 2 }`);
   - a string: CSS text `zoom:`, `'zoom'` passed to `setProperty` and its siblings, or a `zoom` value in a style object.
     Anything else is the book's (`crop?.zoom`, `{ zoom, center }` passed or returned, `const CROP = { zoom }`, a `zoom={…}` prop). Comments do not count.
2. Defaults: an object of unknown shape is red (`const s = { zoom: 2 }`). A read is green unless its receiver is a style, because reading a field is data. The extra style positions only add reds.
3. No excuse list and no disable comment: the verdict comes only from the code.

## Touch-set & Test Plan

| File                                | Why                                                              |
| ----------------------------------- | ---------------------------------------------------------------- |
| `scripts/check-polka-tree.mjs`      | T3 calls the zoom classifier; the regex drops its zoom spellings |
| `scripts/polka-tree-zoom.mjs`       | the syntax-tree classifier for `zoom`                            |
| `scripts/check-polka-tree.test.mjs` | case table: history spellings red, crop reads green              |

- Reuse: `typescript` (already a devDependency) parser only.
- Tests: a unit case table (`it.each`) through `checkPolkaFile`. No PBT and no e2e (a check only).
