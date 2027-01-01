type Point = [x: number, y: number]
type Ripple = [x: number, y: number, length: number]
export type ProgressPath = { group: number, d: string, width?: number }

// One ripple for each of the original 22 groups of question IDs.
const ripples: Ripple[] = [
  [8, 44, 27], [41, 44, 14], [58, 44, 12], [126, 44, 21], [151, 44, 11], [168, 44, 19],
  [2, 50, 13], [24, 50, 18], [48, 50, 27], [118, 50, 14], [137, 50, 28], [173, 50, 19],
  [15, 57, 27], [55, 57, 14], [78, 57, 35], [117, 57, 10], [145, 57, 29],
  [36, 64, 25], [64, 69, 14], [87, 64, 18], [112, 66, 19], [138, 63, 13],
]
export const homeWaves = ripples.map(([x, y, length], group) => ({ group, d: `M${x} ${y}h${length}` }))

// D1–3 on the left, D4 at the top, D5–7 on the right.
// Each shell joins the central pearl and four small beads in the sand.
export const pearl: Point = [177, 71]
export const clusters: [Point, Point, Point, Point, Point][] = [
  [[99, 31], [57, 15], [23, 26], [126, 14], [64, 41]],
  [[67, 65], [35, 51], [12, 70], [35, 82], [92, 54]],
  [[104, 99], [65, 107], [29, 99], [83, 118], [135, 113]],
  [[177, 25], [155, 11], [137, 27], [200, 11], [214, 31]],
  [[255, 31], [295, 15], [328, 23], [231, 13], [288, 42]],
  [[287, 65], [318, 51], [341, 67], [320, 84], [261, 54]],
  [[250, 99], [286, 110], [324, 99], [273, 120], [221, 113]],
]

// Start and end each progress segment near the visible edges of its markers.
// Otherwise a small amount of progress disappears behind the shell.
function line(group: number, from: Point, to: Point, start: number, end: number, width = 1.5): ProgressPath {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy)
  const point = ([x, y]: Point, offset: number) =>
    `${x + dx * offset / length} ${y + dy * offset / length}`
  return { group, d: `M${point(from, start)}L${point(to, -end)}`, width }
}

const beadRadius = 3
const shellRadius = 10
export const domainPaths = clusters.flatMap(([shell, a, b, c, d], group) => [
  line(group, pearl, shell, 12, shellRadius, 2.5),
  line(group, shell, a, shellRadius, beadRadius),
  line(group, a, b, beadRadius, beadRadius),
  line(group, shell, c, shellRadius, beadRadius),
  line(group, shell, d, shellRadius, beadRadius),
])
