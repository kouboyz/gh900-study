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
    <svg width="8" height="12" viewBox="0 0 8 12" aria-hidden="true" fill="none">
      <path d="M1.5 1.5 6.1 6l-4.6 4.5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
