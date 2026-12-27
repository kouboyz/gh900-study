import type { Question } from '../study'

export function QuestionSource({ source }: Pick<Question, 'source'>) {
  if (!source) return null
  return (
    <a className="quiz-source" href={source.url} target="_blank" rel="noopener noreferrer">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" rx="2" />
        <path d="M5.5 10.5l5-5m-4 0h4v4" />
      </svg>
      {source.title}
    </a>
  )
}
