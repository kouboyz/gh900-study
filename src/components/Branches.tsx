import { countsFor, domains, questions, type Progress, type State } from '../study'

type Counts = Record<State, number>
const colors = ['learning', 'needsReview', 'confirmedLater'] as const

// Both illustrations use the iOS geometry. The unanswered length stays neutral,
// and the colored sections extend from each endpoint towards the root.
function Branch({ d, counts }: { d: string, counts: Counts }) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  let end = 1
  const segments = colors.map(state => {
    const length = counts[state] / Math.max(1, total)
    end = Math.max(0, end - length)
    return length > 0 && (
      <path key={state} d={d} pathLength="1" stroke={`var(--${state})`} className={state}
        strokeDasharray={`0 ${end} ${length} 1`} />
    )
  })
  return (
    <g fill="none" strokeWidth=".65">
      <path d={d} stroke="currentColor" opacity=".26" />
      {segments}
    </g>
  )
}

type MarkerProps = { x: number, y: number, opacity: number, counts?: Counts, leafAngle?: number }

function Marker({ x, y, opacity, counts, leafAngle }: MarkerProps) {
  // Ties favor learning or review, so only a clear lead earns a leaf.
  const state = counts && colors.reduce((a, b) => counts[b] > counts[a] ? b : a)
  if (state === 'confirmedLater' && leafAngle !== undefined) {
    return <path className="branch-leaf" transform={`translate(${x} ${y}) rotate(${leafAngle})`}
      d="M-4 0 C-2.35 -3.1 2.45 -3 4 0 C2.25 3 -2.2 3.05 -4 0 Z" />
  }
  return state && counts[state]
    ? <circle cx={x} cy={y} r={state === 'confirmedLater' ? 2 : 1.7} fill={`var(--${state})`} className={state} />
    : <circle cx={x} cy={y} r="1.7" fill="currentColor" opacity={opacity} />
}

// Coordinates are percentages. Only terminal nodes have a leaf angle (degrees).
const tree: [x: number, y: number, parent: number, leafAngle?: number][] = [
  [52,96,-1],[49,72,0],[43,51,1],[34,30,2],[28,14,3,58],[38,8,3,-65],[44,25,2],[47,16,6,-52],
  [62,48,1],[71,29,8],[77,15,9],[89,8,10,-30],[94,26,9,20],[81,40,8],[97,38,13,-19],
  [32,68,1],[16,60,15],[7,49,16,35],[5,64,16,-16],[21,77,15],[12,82,19,-30],[60,64,1],[76,56,21,-22],
]
const sorted = [...questions].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const groups = tree.slice(1).map((_, i) => sorted.filter((_, j) => j % (tree.length - 1) === i))

export function KnowledgeBranch({ progress }: { progress: Progress }) {
  return (
    <svg className="trace-art knowledge-branch" viewBox="0 0 130 144" aria-hidden="true">
      {tree.map(([px, py, parent, leafAngle], i) => {
        if (parent < 0) return null
        const x = px * 1.3, y = py * 1.44
        const sx = tree[parent][0] * 1.3, sy = tree[parent][1] * 1.44
        const counts = countsFor(progress, groups[i - 1])
        return (
          <g key={i}>
            <Branch d={`M${sx} ${sy} Q${sx} ${y} ${x} ${y}`} counts={counts} />
            {i > 3 && <Marker x={x} y={y} opacity={i % 3 ? .25 : .55} counts={counts} leafAngle={leafAngle} />}
          </g>
        )
      })}
    </svg>
  )
}

type DomainNode = [x: number, y: number] | [x: number, y: number, domain: number, leafAngle: number]
const nodes: DomainNode[] = [
  [3,47],[13,52],[17,34],[16,16,1,64],[28,9,1,-40],[27,29,1,17],[20,61],[32,42],
  [39,31,2,-32],[38,44],[50,61],[25,83],[37,86],[59,55],[68,34],[72,15,4,-65],
  [76,37],[87,7,4,-40],[84,48],[98,30,5,-31],[96,55,5,20],[70,77],[83,73,6,-19],[84,91,6,28],
]
// Each domain can have several paths meeting at the same node.
const paths = [
  [[0,1,6]], [[1,2,4],[2,3],[2,5]], [[6,7,9,10],[7,8]], [[6,11,12,10]],
  [[10,13,14,16,17],[14,15]], [[16,18,19],[18,20]], [[13,21,22],[21,23]],
]
function curve(path: number[]) {
  return path.map((i, j) => {
    const [x,y] = nodes[i]
    if (!j) return `M${x * 3.54} ${y * 1.4}`
    const [px,py] = nodes[path[j - 1]]
    const mid = (px + x) * 3.54 / 2
    return `C${mid} ${py * 1.4} ${mid} ${y * 1.4} ${x * 3.54} ${y * 1.4}`
  }).join(' ')
}

export const byDomain = domains.map(domain => questions.filter(q => q.domain === domain))

export function DomainConnections({ progress }: { progress: Progress }) {
  const counts = byDomain.map(group => countsFor(progress, group))
  return (
    <svg className="trace-art domain-connections" viewBox="0 0 354 140" aria-hidden="true" preserveAspectRatio="none">
      {paths.map((group, i) => group.map(path => (
        <Branch key={path.join('-')} d={curve(path)} counts={counts[i]} />
      )))}
      {nodes.map(([x,y,domain,leafAngle], i) => (
        <Marker key={i} x={x * 3.54} y={y * 1.4} opacity={[6,10,13].includes(i) ? .44 : .25}
          counts={domain === undefined ? undefined : counts[domain]} leafAngle={leafAngle} />
      ))}
    </svg>
  )
}
