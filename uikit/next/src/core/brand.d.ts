// Types for brand.js (copied from studio/photobooks/core/brand.js, generated there; one change:
// mountLogo sets the height as a style property, not markup, for CodeQL js/xss-through-dom).
export declare const NAME: string
export declare const YELLOW: string
export declare const logo: (height?: string, colours?: { letters?: string; dot?: string }) => string
export declare const logoInline: (height?: string) => string
export declare function mountLogo(root?: ParentNode): void
