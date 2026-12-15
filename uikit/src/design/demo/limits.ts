/* The Inspector's numbers live in `design/Inspector/limits.ts` (pure); re-exported here so the demo's callers keep
   their path. */
export {
  BUILT_IN_STYLES,
  KEEP_MM,
  STRAIGHTEN_LIMIT,
  STRAIGHTEN_STEP,
  STYLE_RANGES,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
} from "../Inspector/limits"

/* A frame style's numbers and colours live with the paper (Designer spec rd-demo-1 2): the whole book and Arrange
   draw them too. */
export { LINE_COLOR, MAT_COLOR, type StyleLook } from "../../book/demo/paper"
