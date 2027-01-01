import type { State } from '../study'

export const labels: Record<State, string> = {
  confirmedLater: '定着を確認',
  learning: '学習中',
  needsReview: '要復習',
  unseen: '未学習',
}
export const displayOrder = Object.keys(labels) as State[]

export function RetentionBar({ counts }: { counts: Record<State, number> }) {
  return (
    <span className="retention-bar" role="img"
      aria-label={displayOrder.map(state => `${labels[state]} ${counts[state]}問`).join('、')}>
      {displayOrder.map(state => (
        <span key={state} style={{ flex: counts[state], background: `var(--${state})` }} />
      ))}
    </span>
  )
}

export function domainTitle(domain: string) {
  switch (domain) {
    case 'GitHubでの共同作業': return 'チームでの共同作業'
    case 'プライバシー・セキュリティ・管理': return 'セキュリティと管理'
    default: return domain
  }
}

export function Chevron() {
  return (
    <svg width="10" height="14" viewBox="0 0 5 7" aria-hidden="true" fill="currentColor" shapeRendering="crispEdges">
      <path d="M0 0h2v1h1v1h1v1h1v1H4v1H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z" />
    </svg>
  )
}
