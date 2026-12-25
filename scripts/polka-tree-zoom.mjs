/**
 * T3 one size, its `zoom` in TS/JS: tell the interface's zoom (the CSS
 * property: a style object's key, `el.style.zoom`, CSS text) from a photo's
 * (book data: `crop?.zoom`, `{ zoom, center }`). Decided on the syntax tree
 * (parser only, no type checker); comments do not count.
 */
import ts from 'typescript'

/** A name that holds a style: `style`, `rootStyle`, `labelStyle`. */
const STYLE_NAME_RE = /style$/i
/** A name that holds a photo's crop: `crop`, `CROP`, `coverCrop`. */
const CROP_NAME_RE = /crop/i
const CSS_TYPE_RE =
  /\b(?:CSSProperties|CSSStyleDeclaration|Keyframe|PropertyIndexedKeyframes)\b/
/** CSS text that sets the property: `'zoom: 2'`, `` `.a { zoom:1 }` ``. */
const CSS_TEXT_RE = /(?<![\w-])zoom\s*:/
/** The word in a style value: `'zoom'`, `'zoom 0.2s'` (not `pk-zoom`). */
const ZOOM_WORD_RE = /(?<![\w-])zoom(?![\w-])/
/** `CSSStyleDeclaration` methods that take a property name. */
const PROPERTY_CALLS = new Set([
  'setProperty',
  'getPropertyValue',
  'removeProperty',
  'getPropertyPriority',
])

/** @param {string} rel */
function scriptKind(rel) {
  if (rel.endsWith('.tsx')) return ts.ScriptKind.TSX
  if (rel.endsWith('.ts') || rel.endsWith('.mts')) return ts.ScriptKind.TS
  if (rel.endsWith('.mjs')) return ts.ScriptKind.JS
  return ts.ScriptKind.JSX
}

/** @param {ts.Node} node the expression without `( )`, `!`, `as`, `satisfies` */
function bare(node) {
  let n = node
  while (
    ts.isParenthesizedExpression(n) ||
    ts.isNonNullExpression(n) ||
    ts.isAsExpression(n) ||
    ts.isSatisfiesExpression(n) ||
    ts.isTypeAssertionExpression(n)
  ) {
    n = n.expression
  }
  return n
}

/** @param {ts.Node} node a string literal's text, else undefined */
const stringOf = (node) =>
  ts.isStringLiteralLike(bare(node))
    ? /** @type {ts.StringLiteralLike} */ (bare(node)).text
    : undefined

/** @param {ts.CallExpression} call the called name: `f` of `f()` and `a.f()` */
function calleeName(call) {
  const c = bare(call.expression)
  if (ts.isIdentifier(c)) return c.text
  if (ts.isPropertyAccessExpression(c)) return c.name.text
  return undefined
}

/**
 * Where `zoom` sits on a style, one `{ index, detail }` per place.
 * @param {string} rel repo-relative path (its extension picks the dialect)
 * @param {string} text
 * @returns {{ index: number, detail: string }[]}
 */
export function interfaceZooms(rel, text) {
  /** @type {{ index: number, detail: string }[]} */
  const out = []
  if (!text.includes('zoom')) return out
  const sf = ts.createSourceFile(
    rel,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(rel),
  )
  /** Locals that hold a style value (`const s = el.style`). @type {Set<string>} */
  const aliases = new Set()

  /** A style value: `x.style`, a `*style` name, `getComputedStyle(…)`, an alias. @param {ts.Node} node */
  function isStyleValue(node) {
    const e = bare(node)
    if (ts.isIdentifier(e))
      return STYLE_NAME_RE.test(e.text) || aliases.has(e.text)
    if (ts.isPropertyAccessExpression(e)) return STYLE_NAME_RE.test(e.name.text)
    if (ts.isElementAccessExpression(e))
      return STYLE_NAME_RE.test(stringOf(e.argumentExpression) ?? '')
    if (ts.isCallExpression(e)) return calleeName(e) === 'getComputedStyle'
    return false
  }

  /**
   * What an object literal is by where it sits: `style` (a style object),
   * `bare` (an untyped variable whose name says nothing of a crop), `data`.
   * @param {ts.ObjectLiteralExpression} obj
   * @returns {'style' | 'bare' | 'data'}
   */
  function objectKind(obj) {
    /** @type {ts.Node} */
    let node = obj
    for (;;) {
      const p = node.parent
      if (
        ts.isAsExpression(p) ||
        ts.isSatisfiesExpression(p) ||
        ts.isTypeAssertionExpression(p)
      ) {
        const type = p.type.getText(sf)
        if (CSS_TYPE_RE.test(type)) return 'style'
        // a named type says what the object is; `as const` says nothing
        if (type !== 'const') return 'data'
        node = p
      } else if (
        ts.isParenthesizedExpression(p) ||
        ts.isArrayLiteralExpression(p) ||
        (ts.isConditionalExpression(p) && p.condition !== node)
      ) {
        node = p
      } else if (ts.isSpreadAssignment(p)) {
        // `{ ...(on ? { zoom: 2 } : {}) }`: the outer object decides
        return objectKind(p.parent)
      } else return kindAt(p, node)
    }
  }

  /**
   * @param {ts.Node} p the parent of the object's outermost wrapper
   * @param {ts.Node} node that wrapper
   * @returns {'style' | 'bare' | 'data'}
   */
  function kindAt(p, node) {
    if (ts.isJsxExpression(p) && ts.isJsxAttribute(p.parent)) {
      return STYLE_NAME_RE.test(p.parent.name.getText(sf)) ? 'style' : 'data'
    }
    if (ts.isPropertyAssignment(p) && p.initializer === node) {
      return STYLE_NAME_RE.test(p.name.getText(sf)) ? 'style' : 'data'
    }
    if (ts.isVariableDeclaration(p) && p.initializer === node) {
      if (p.type) return CSS_TYPE_RE.test(p.type.getText(sf)) ? 'style' : 'data'
      if (!ts.isIdentifier(p.name)) return 'data'
      if (STYLE_NAME_RE.test(p.name.text)) return 'style'
      return CROP_NAME_RE.test(p.name.text) ? 'data' : 'bare'
    }
    if (
      ts.isCallExpression(p) &&
      p.arguments.includes(/** @type {ts.Expression} */ (node))
    ) {
      const name = calleeName(p)
      if (name === 'animate') return 'style'
      const first = p.arguments[0]
      if (name === 'assign' && first !== node && isStyleValue(first))
        return 'style'
      return 'data'
    }
    if (
      ts.isBinaryExpression(p) &&
      p.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      p.right === node
    ) {
      return isStyleValue(p.left) ? 'style' : 'data'
    }
    return 'data'
  }

  /** @param {ts.Node} node @param {string} detail */
  const report = (node, detail) =>
    out.push({ index: node.getStart(sf), detail })

  /** @param {ts.Node} node */
  function collectAliases(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      isStyleValue(node.initializer)
    ) {
      aliases.add(node.name.text)
    }
    ts.forEachChild(node, collectAliases)
  }

  /** @param {ts.StringLiteralLike | ts.TemplateLiteralLikeNode} node */
  function visitString(node) {
    const s = node.text
    if (CSS_TEXT_RE.test(s)) return report(node, 'zoom:')
    if (!ZOOM_WORD_RE.test(s)) return
    const p = node.parent
    if (
      s === 'zoom' &&
      ts.isCallExpression(p) &&
      p.arguments[0] === node &&
      PROPERTY_CALLS.has(calleeName(p) ?? '')
    ) {
      return report(node, "'zoom'")
    }
    // a style's value: `{ transition: 'zoom 0.2s' }`, `{ willChange: 'zoom' }`
    if (
      ts.isPropertyAssignment(p) &&
      p.initializer === node &&
      ts.isObjectLiteralExpression(p.parent) &&
      objectKind(p.parent) === 'style'
    ) {
      report(node, "'zoom'")
    }
  }

  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'zoom') {
      if (isStyleValue(node.expression)) report(node.name, '.zoom')
    } else if (
      ts.isElementAccessExpression(node) &&
      stringOf(node.argumentExpression) === 'zoom'
    ) {
      if (isStyleValue(node.expression))
        report(node.argumentExpression, "'zoom'")
    } else if (
      (ts.isPropertyAssignment(node) ||
        ts.isShorthandPropertyAssignment(node)) &&
      ts.isObjectLiteralExpression(node.parent) &&
      (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
      node.name.text === 'zoom'
    ) {
      if (objectKind(node.parent) !== 'data') report(node.name, 'zoom:')
    } else if (
      ts.isBindingElement(node) &&
      ts.isObjectBindingPattern(node.parent)
    ) {
      const key = node.propertyName ?? node.name
      const decl = node.parent.parent
      if (
        (ts.isIdentifier(key) || ts.isStringLiteral(key)) &&
        key.text === 'zoom' &&
        ts.isVariableDeclaration(decl) &&
        decl.initializer &&
        isStyleValue(decl.initializer)
      ) {
        report(key, '{ zoom } =')
      }
    } else if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      visitString(node)
    }
    ts.forEachChild(node, visit)
  }

  collectAliases(sf)
  visit(sf)
  return out
}
