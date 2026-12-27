import { APP_CONFIG } from './config/app'
import cases from './data/cases.json'
import { QUESTIONS } from './data/loader'

export interface Question {
  id: string
  domain: string
  prompt: string
  choices: string[]
  answer: number
  answers?: number[]
  explanation: string
  source?: { title: string; url: string }
  caseStudy?: {
    topicID: string
    topicTitle: string
    situation: string
    decidingFactor: string
    contrastWith: number
    comparisons: { choice: number; condition: string }[]
    previousCaseID?: string
    changeFromPrevious?: string
  }
}

export type State = 'unseen' | 'learning' | 'needsReview' | 'confirmedLater'
export type Confidence = 'sure' | 'unsure'
export type Answer = { id: string; choices: number[]; confidence: Confidence; isCorrect: boolean; date: number }
export type Session = { title: string; date: number; answers: Answer[] }

export const insightLabels = ['正解（自信あり）', '迷って正解', '不正解（自信あり）', '迷って不正解'] as const

export function insightLabel(answer: Answer) {
  return insightLabels[(answer.isCorrect ? 0 : 2) + (answer.confidence === 'sure' ? 0 : 1)]
}

export interface Progress {
  attempts: Record<string, Answer[]>
  history: Session[]
  legacy: Record<string, boolean>
}

export const domains = [
  'GitとGitHubの基礎',
  'リポジトリの操作',
  'GitHubでの共同作業',
  'モダンな開発手法',
  'プロジェクト管理',
  'プライバシー・セキュリティ・管理',
  'GitHubコミュニティ',
]

// Preserve the Web question files (including mock exam metadata), and use
// the same question identifiers and zero-based answer indices as iOS.
export const questions: Question[] = [
  ...QUESTIONS.map(q => {
    const answers = q.correctChoiceIds.map(id => q.choices.findIndex(choice => choice.id === id))
    const ref = q.references[0]
    return {
      id: 'gh900-study-' + q.id,
      domain: domains[Number(q.domainId.slice(1)) - 1],
      prompt: q.question,
      choices: q.choices.map(c => c.text),
      answer: answers[0],
      ...(answers.length > 1 && { answers }),
      explanation: q.explanation,
      source: { title: ref.source + ' · ' + ref.title, url: ref.url },
    }
  }),
  ...cases,
]

export const byId: ReadonlyMap<string, Question> = new Map(questions.map(q => [q.id, q]))

const day = 24 * 60 * 60 * 1000

export function emptyProgress(): Progress {
  return { attempts: {}, history: [], legacy: {} }
}

export function makeAnswer(q: Question, choices: number[], confidence: Confidence, now: number): Answer {
  const selected = [...new Set(choices)].sort((a, b) => a - b)
  if (!selected.length || selected.some(i => !Number.isInteger(i) || i < 0 || i >= q.choices.length)) {
    throw new RangeError('回答の選択肢が正しくありません')
  }
  const expected = q.answers ?? [q.answer]
  const isCorrect = expected.length === selected.length && expected.every(i => selected.includes(i))
  return { id: q.id, choices: selected, confidence, isCorrect, date: now }
}

export function addAnswer(progress: Progress, answer: Answer): Progress {
  const attempts = [...(progress.attempts[answer.id] ?? []), answer]
  const legacy = { ...progress.legacy }
  delete legacy[answer.id]
  return { ...progress, legacy, attempts: { ...progress.attempts, [answer.id]: attempts } }
}

export function completeSession(progress: Progress, session: Session): Progress {
  return { ...progress, history: [session, ...progress.history].slice(0, 30) }
}

// A wrong or hesitant answer starts a new cycle. Confident repeats within
// a day reset the interval but do not revoke an already confirmed result.
function retention(progress: Progress, id: string): { state: State; next: number | null } {
  const answers = progress.attempts[id]
  if (!answers?.length) {
    const prior = progress.legacy[id]
    return { state: prior === undefined ? 'unseen' : prior ? 'learning' : 'needsReview', next: null }
  }
  let previous: number | null = null
  let confirmed = false
  for (const answer of answers) {
    if (!answer.isCorrect || answer.confidence !== 'sure') {
      previous = null
      confirmed = false
    } else {
      if (previous !== null && answer.date - previous >= day) confirmed = true
      previous = Math.max(previous ?? answer.date, answer.date)
    }
  }
  if (confirmed) return { state: 'confirmedLater', next: null }
  if (previous === null) return { state: 'needsReview', next: null }
  return { state: 'learning', next: previous + day }
}

export function stateFor(progress: Progress, id: string): State {
  return retention(progress, id).state
}

export function nextConfirmation(progress: Progress, id: string): number | null {
  return retention(progress, id).next
}

export function countsFor(progress: Progress, bank: Question[]): Record<State, number> {
  const counts = { unseen: 0, learning: 0, needsReview: 0, confirmedLater: 0 }
  for (const q of bank) counts[stateFor(progress, q.id)]++
  return counts
}

function orderedReview(
  pool: Question[], answerFor: (id: string) => Answer | undefined, home?: { progress: Progress; now: number },
): Question[] {
  // Preserve the supplied order within each priority.
  const confidentErrors: Question[] = []
  const otherErrors: Question[] = []
  const uncertainCorrect: Question[] = []
  const due: Question[] = []
  for (const q of pool) {
    const answer = answerFor(q.id)
    if (!answer) {
      // Old records have neither a confidence rating nor a date.
      const prior = home?.progress.legacy[q.id]
      if (prior === false) otherErrors.push(q)
      if (prior === true) due.push(q)
    } else if (!answer.isCorrect) {
      if (answer.confidence === 'sure') confidentErrors.push(q)
      else otherErrors.push(q)
    } else if (answer.confidence === 'unsure') {
      uncertainCorrect.push(q)
    } else if (home) {
      const next = nextConfirmation(home.progress, q.id)
      if (next !== null && home.now >= next) due.push(q)
    }
  }
  return [...confidentErrors, ...otherErrors, ...uncertainCorrect, ...due]
}

export function reviewQuestions(progress: Progress, now: number, pool: Question[] = questions): Question[] {
  return orderedReview(pool, id => {
    const attempts = progress.attempts[id]
    return attempts?.[attempts.length - 1]
  }, { progress, now })
}

export type ReviewScope = 'mistakes' | 'all'

// A paused exam may span several days and overlap with other exercises.
export function sessionReview(session: Session, pool: Question[]) {
  const answers = new Map(session.answers.map(a => [a.id, a]))
  const review = orderedReview(pool, id => answers.get(id))
  const mistakes = review.filter(q => !answers.get(q.id)!.isCorrect)
  return { answers, review, mistakes }
}

// One observation per question for the all-time Web breakdown, as distinct
// from the seven-day activity chart, which counts every dated attempt.
export function latestScore(progress: Progress, pool: Question[]) {
  let answered = 0
  let correct = 0
  for (const q of pool) {
    const attempts = progress.attempts[q.id]
    const latest = attempts?.[attempts.length - 1]?.isCorrect ?? progress.legacy[q.id]
    if (latest !== undefined) answered++
    if (latest) correct++
  }
  return { answered, accuracy: answered ? Math.round(correct / answered * 100) : null }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(new Date(value).getTime())
}

export function isAnswer(value: unknown): value is Answer {
  if (!isRecord(value) || typeof value.id !== 'string') return false
  const q = byId.get(value.id)
  return !!q && typeof value.isCorrect === 'boolean' && isDate(value.date)
    && (value.confidence === 'sure' || value.confidence === 'unsure')
    && Array.isArray(value.choices) && value.choices.length > 0
    && (!!q.answers || value.choices.length === 1)
    && new Set(value.choices).size === value.choices.length
    && value.choices.every(i => Number.isInteger(i) && i >= 0 && i < q.choices.length)
}

function isProgress(value: unknown): value is Progress {
  return isRecord(value) && isRecord(value.attempts) && isRecord(value.legacy)
    && Object.entries(value.legacy).every(([id, correct]) => byId.has(id) && typeof correct === 'boolean')
    && Object.entries(value.attempts).every(([id, entries]) =>
      Array.isArray(entries) && entries.length > 0 && entries.every(a => isAnswer(a) && a.id === id))
    && Array.isArray(value.history) && value.history.every(session =>
      isRecord(session) && typeof session.title === 'string' && isDate(session.date)
      && Array.isArray(session.answers) && session.answers.length > 0 && session.answers.every(isAnswer))
}

export function loadProgress(): Progress {
  const saved = localStorage.getItem(APP_CONFIG.storageKey)
  if (saved !== null) {
    const data: unknown = JSON.parse(saved)
    if (!isProgress(data)) throw new Error('学習履歴の形式が正しくありません')
    return data
  }

  const progress = emptyProgress()
  const legacy: unknown = JSON.parse(localStorage.getItem(APP_CONFIG.legacyStorageKey) ?? '{}')
  if (!isRecord(legacy)) throw new Error('旧版の学習履歴の形式が正しくありません')
  for (const q of QUESTIONS) {
    const record = legacy[q.id]
    if (isRecord(record) && typeof record.lastCorrect === 'boolean') {
      progress.legacy['gh900-study-' + q.id] = record.lastCorrect
    }
  }
  return progress
}

export function saveProgress(progress: Progress): void {
  localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(progress))
}
