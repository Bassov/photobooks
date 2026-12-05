/** "8 px under its button" for what floats on Start (the tile's menu, the sort's list, the folder's
 *  tooltip; spec rd-start 3, 4.2). React Aria places a float under its trigger at
 *  `Math.floor(bottom + offset)`: 8.5 makes that the nearest whole pixel to `bottom + 8`, never more
 *  than half a pixel away, where 8 would land up to a pixel high. */
export const UNDER = 8.5
