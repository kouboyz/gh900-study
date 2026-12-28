import { useId, type CSSProperties } from 'react'
import { countsFor, domains, questions, type Progress, type State } from '../study'

type Counts = Record<State, number>
const colors = ['learning', 'needsReview', 'confirmedLater'] as const

// Match the last stretch of GH-600 (108 of 156 questions) by ratio.
const tintStart = 108 / 156
const stops = {
  ink: [],
  light: [[.63, 'confirmedLater'], [.95, 'twig-green']],
  green: [[.22, 'confirmedLater'], [.68, 'twig-green']],
  warm: [[.43, 'confirmedLater'], [.58, 'twig-warm'], [.67, 'twig-warm'], [.86, 'twig-green']],
} as const
type Tone = keyof typeof stops
type Point = [number, number]

function tintPercent(counts: Counts[]) {
  const confirmed = counts.reduce((sum, group) => sum + group.confirmedLater, 0)
  return 100 * Math.max(0, (confirmed / questions.length - tintStart) / (1 - tintStart))
}

type BranchProps = {
  d: string
  counts: Counts
  tone: Tone
  from: Point
  to: Point
}

// Both illustrations use the iOS geometry. The unanswered length stays neutral,
// and the colored sections extend from each endpoint towards the root.
function Branch({ d, counts, tone, from, to }: BranchProps) {
  const id = useId()
  const tinted = tone !== 'ink' && counts.confirmedLater > 0
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  let end = 1
  const segments = colors.map(state => {
    const length = counts[state] / Math.max(1, total)
    end = Math.max(0, end - length)
    return length > 0 && (
      <path key={state} d={d} pathLength="1" className={state}
        stroke={state === 'confirmedLater' && tinted ? `url(#${id})` : `var(--${state})`}
        strokeDasharray={`0 ${end} ${length} 1`} />
    )
  })
  return (
    <g fill="none" strokeWidth=".65">
      {tinted && (
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse"
            x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}>
            {stops[tone].map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={`var(--${color})`} />
            ))}
          </linearGradient>
        </defs>
      )}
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
const tree: [x: number, y: number, parent: number, tone: Tone, leafAngle?: number][] = [
  [52,96,-1,'ink'], [49,72,0,'ink'], [43,51,1,'light'], [34,30,2,'warm'],
  [28,14,3,'ink',58], [38,8,3,'green',-65], [44,25,2,'ink'], [47,16,6,'green',-52],
  [62,48,1,'ink'], [71,29,8,'green'], [77,15,9,'ink'], [89,8,10,'light',-30],
  [94,26,9,'warm',20], [81,40,8,'light'], [97,38,13,'green',-19],
  [32,68,1,'ink'], [16,60,15,'green'], [7,49,16,'light',35], [5,64,16,'ink',-16],
  [21,77,15,'warm'], [12,82,19,'green',-30], [60,64,1,'ink'], [76,56,21,'green',-22],
]
const sorted = [...questions].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const groups = tree.slice(1).map((_, i) => sorted.filter((_, j) => j % (tree.length - 1) === i))

export function KnowledgeBranch({ progress }: { progress: Progress }) {
  const counts = groups.map(group => countsFor(progress, group))
  const tint = tintPercent(counts)
  return (
    <svg className="trace-art knowledge-branch" viewBox="0 0 130 144" aria-hidden="true"
      style={{ '--twig-tint': `${tint}%` } as CSSProperties}>
      {tree.map(([px, py, parent, tone, leafAngle], i) => {
        if (parent < 0) return null
        const x = px * 1.3, y = py * 1.44
        const sx = tree[parent][0] * 1.3, sy = tree[parent][1] * 1.44
        const group = counts[i - 1]
        return (
          <g key={i}>
            <Branch d={`M${sx} ${sy} Q${sx} ${y} ${x} ${y}`} counts={group}
              from={[sx, sy]} to={[x, y]} tone={tint ? tone : 'ink'} />
            {i > 3 && <Marker x={x} y={y} opacity={i % 3 ? .25 : .55} counts={group} leafAngle={leafAngle} />}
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
type DomainPath = [tone: Tone, first: number, second: number, ...rest: number[]]
const paths: DomainPath[][] = [
  [['ink',0,1,6]],
  [['green',1,2,4], ['ink',2,3], ['warm',2,5]],
  [['ink',6,7,9,10], ['green',7,8]],
  [['light',6,11,12,10]],
  [['warm',10,13,14,16,17], ['ink',14,15]],
  [['green',16,18,19], ['light',18,20]],
  [['ink',13,21,22], ['green',21,23]],
]

function domainPoint(i: number): Point {
  const [x, y] = nodes[i]
  return [x * 3.54, y * 1.4]
}

function curve(path: number[]) {
  return path.map((i, j) => {
    const [x, y] = domainPoint(i)
    if (!j) return `M${x} ${y}`
    const [px, py] = domainPoint(path[j - 1])
    const mid = (px + x) / 2
    return `C${mid} ${py} ${mid} ${y} ${x} ${y}`
  }).join(' ')
}

export const byDomain = domains.map(domain => questions.filter(q => q.domain === domain))

export function DomainConnections({ progress }: { progress: Progress }) {
  const counts = byDomain.map(group => countsFor(progress, group))
  const tint = tintPercent(counts)
  return (
    <svg className="trace-art domain-connections" viewBox="0 0 354 140" aria-hidden="true" preserveAspectRatio="none"
      style={{ '--twig-tint': `${tint}%` } as CSSProperties}>
      {paths.map((group, i) => group.map(([tone, ...path]) => (
        <Branch key={path.join('-')} d={curve(path)} counts={counts[i]} tone={tint ? tone : 'ink'}
          from={domainPoint(path[0])} to={domainPoint(path[path.length - 1])} />
      )))}
      {nodes.map(([x,y,domain,leafAngle], i) => (
        <Marker key={i} x={x * 3.54} y={y * 1.4} opacity={[6,10,13].includes(i) ? .44 : .25}
          counts={domain === undefined ? undefined : counts[domain]} leafAngle={leafAngle} />
      ))}
    </svg>
  )
}
