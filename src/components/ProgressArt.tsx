import { useId } from 'react'
import { countsFor, domains, questions, type Progress, type State } from '../study'
import { PixelArt } from './PixelArt'
import { clusters, domainPaths, homeWaves, pearl, type ProgressPath } from './progressPaths'

type Counts = Record<State, number>
const colors = ['learning', 'needsReview', 'confirmedLater'] as const
const tintStart = 108 / 156

function ProgressLines({ paths, counts }: { paths: ProgressPath[], counts: Counts[] }) {
  const id = useId()
  const confirmed = counts.reduce((sum, group) => sum + group.confirmedLater, 0)
  const tint = 100 * Math.max(0, (confirmed / questions.length - tintStart) / (1 - tintStart))
  return (
    <g strokeWidth="3" fill="none">
      {tint > 0 && (
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x2="32" spreadMethod="reflect">
            <stop stopColor="var(--confirmedLater)" />
            <stop offset=".5" stopColor={`color-mix(in srgb, var(--wave-gold) ${tint}%, var(--confirmedLater))`} />
            <stop offset="1" stopColor={`color-mix(in srgb, var(--wave-jade) ${tint}%, var(--confirmedLater))`} />
          </linearGradient>
        </defs>
      )}
      {paths.map(({ group, d, width }) => {
        const tally = counts[group]
        const total = Object.values(tally).reduce((sum, n) => sum + n, 0)
        let end = 1
        return (
          <g key={d} strokeWidth={width}>
            <path className="track" d={d} stroke="currentColor" />
            {colors.map(state => {
              const length = tally[state] / Math.max(1, total)
              end = Math.max(0, end - length)
              return length > 0 && (
                <path key={state} d={d} pathLength="1" className={state}
                  stroke={state === 'confirmedLater' && tint > 0 ? `url(#${id})` : `var(--${state})`}
                  strokeDasharray={`0 ${end} ${length} 1`} />
              )
            })}
          </g>
        )
      })}
    </g>
  )
}

// In a tie, learning or review takes precedence over confirmed retention.
function progressColor(counts: Counts, initial: string) {
  const state = colors.reduce((a, b) => counts[b] > counts[a] ? b : a)
  return counts[state] ? `var(--${state})` : initial
}

function Boat({ x, y, counts }: { x: number, y: number, counts: Counts }) {
  const color = progressColor(counts, '#ff6445')
  return (
    <g transform={`translate(${x - 24} ${y - 48})`} fill="#143663">
      <path d="M24 0h2v38h-2zM12 0h12v8H12V6h2V2h-2z" />
      <path d="M22 8h2v28H2v-4h2v-4h4v-6h4v-4h4v-4h4v-4h2zM26 10h2v4h4v4h2v4h4v6h2v4h4v4H26z" />
      <path fill="white" d="M22 14v20H6v-4h4v-6h4v-4h4v-4h2v-2zM28 16h2v4h2v4h4v6h2v2h2v2H28z" />
      <path fill="#98dcff" d="M22 18v16H8v-2h8v-2h4V18zM28 20h2v10h2v2h6v2H28z" />
      <path d="M0 38h48v2h-2v2h-2v2h-2v2h-4v2H8v-2H4v-4H2v-2H0z" />
      <path fill="#ffca53" d="M4 40h38v2H6v-2z" />
      <path className="boat-stripe" fill={color} d="M16 2h8v4h-8zM8 42h32v2h-4v2H10v-2H8z" />
    </g>
  )
}

function Sun({ x, y }: { x: number, y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="#ffb52d" d="M-6-10H6v2h2v2h2V6H8v2H6v2H-6V8h-2V6h-2V-6h2v-2h2zM-2-16h4v4h-4zM-2 12h4v4h-4zM-16-2h4v4h-4zM12-2h4v4h-4zM-12-12h3v3h-3zM9-12h3v3H9zM-12 9h3v3h-3zM9 9h3v3H9z" />
      <path fill="#ffdf5c" d="M-4-8H4v2h2v2h2V4H6v2H4v2H-4V6h-2V4h-2V-4h2v-2h2z" />
    </g>
  )
}

const sorted = [...questions].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const homeGroups = homeWaves.map((_, i) => sorted.filter((_, j) => j % homeWaves.length === i))
export const byDomain = domains.map(domain => questions.filter(q => q.domain === domain))

export function StudyBoat({ progress }: { progress: Progress }) {
  return (
    <svg className="progress-art study-boat" viewBox="0 0 194 72" aria-hidden="true" shapeRendering="crispEdges">
      <Sun x={40} y={20} />
      <path fill="#318cb7" d="M134 21h6v3h4v3h3v-3h4v-3h6v3h-5v3h-3v3h-7v-3h-3v-3h-5zM162 10h6v3h4v-3h6v3h-4v3h-8v-3h-4z" />
      <path fill="#cbf4ff" d="M12 44h170v6h-14v8h-23v5H51v-4H24v-5H12z" />
      <ProgressLines paths={homeWaves} counts={homeGroups.map(group => countsFor(progress, group))} />
      <Boat x={97} y={52} counts={countsFor(progress, questions)} />
    </svg>
  )
}

export function DomainShells({ progress }: { progress: Progress }) {
  const counts = byDomain.map(group => countsFor(progress, group))
  return (
    <svg className="progress-art domain-shells" viewBox="0 0 354 148" aria-hidden="true">
      <ProgressLines paths={domainPaths} counts={counts} />
      <g transform={`translate(${pearl[0]} ${pearl[1]})`} shapeRendering="crispEdges">
        <path fill="#cd8b4e" d="M-11 9h22v4H7v2H-7v-2h-4z" />
        <path fill="#78403d" d="M-6-13H6v2h4v3h2v3h2V5h-2v3h-2v3H6v2H-6v-2h-4V8h-2V5h-2V-5h2v-3h2v-3h4z" />
        <path fill="#ffc866" d="M-5-11H5v2h4v3h2v3h1V4h-2v3H8v2H5v2H-5V9h-3V7h-2V4h-2v-8h2v-3h2v-2h3z" />
        <path fill="#dfc7fe" d="M-4-10H4v2h3v3h2V5H6v2H3v2H-3V7h-3V5h-3V-5h2v-3h3z" />
        <path fill="#fff7e6" d="M-4-10H4v2h3v3h1v6H5v3H1v2h-6V4h-2V2h-2v-7h2v-3h3z" />
        <path fill="white" d="M-4-8h4v4h-3v3h-4v-4h3z" />
      </g>
      {clusters.map(([[x, y], ...beads], i) => (
        <g key={domains[i]} className="shell" color={progressColor(counts[i], '#e36076')}>
          {beads.map(([cx, cy]) => (
            <circle key={cx} cx={cx} cy={cy} r="3" fill="#fffaf1" stroke="currentColor" strokeWidth="1.75" />
          ))}
          <g transform={`translate(${x - 16} ${y - 14})`}>
            <path fill="#d39651" d="M6 21h21v5h-4v2H10v-2H6z" />
            <PixelArt name="shell" />
          </g>
        </g>
      ))}
    </svg>
  )
}
