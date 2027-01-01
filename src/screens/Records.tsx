import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  byId, countsFor, domains, latestScore, insightLabel, insightLabels, nextConfirmation, questions, stateFor,
  type Answer, type Progress, type Question, type Session, type State,
} from '../study'
import { domainTitle, RetentionBar, Chevron, displayOrder as states, labels } from '../components/Shared'
import { ShareButtons } from '../components/ShareButtons'
import './sheets.css'
import './records.css'

export type Detail =
  | { kind: 'retention' }
  | { kind: 'answers' }
  | { kind: 'session'; session: Session }
  | { kind: 'question'; id: string }

interface RecordsProps {
  progress: Progress
  now: number
  open: (detail: Detail) => void
}

interface DetailProps extends RecordsProps {
  active?: boolean
  detail: Detail
  back: () => void
  close: () => void
  practice: (question: Question) => void
}

const titles = { retention: '定着の目安', answers: '回答履歴', session: '学習の記録', question: '回答履歴' }
const formatDate = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' })
const monthDay = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric' })
const formatTime = new Intl.DateTimeFormat('ja-JP', { hour: 'numeric', minute: '2-digit' })
const weekday = new Intl.DateTimeFormat('ja-JP', { weekday: 'narrow' })

function dateTime(date: number, withYear = true) {
  return (withYear ? formatDate : monthDay).format(date) + ' ' + formatTime.format(date)
}

// Use local calendar days, including on clocks that change for daylight saving.
function midnight(timestamp: number, offset = 0) {
  const date = new Date(timestamp)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset).getTime()
}

function activity(progress: Progress, now: number) {
  const days = Array.from({ length: 7 }, (_, i) => ({ date: midnight(now, i - 6), count: 0, correct: 0 }))
  let count = 0
  let correct = 0
  for (const attempts of Object.values(progress.attempts)) {
    for (const answer of attempts) {
      if (answer.date < days[0].date || answer.date > now) continue
      const date = midnight(answer.date)
      const day = days.find(item => item.date === date)
      if (!day) continue
      day.count++
      count++
      if (answer.isCorrect) {
        day.correct++
        correct++
      }
    }
  }
  return { days, count, accuracy: count ? Math.round(correct * 100 / count) + '%' : '—' }
}

function Mark({ type }: { type: 'correct' | 'incorrect' | 'retry' | 'circle' }) {
  return <svg className="rec-mark" viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
    {type === 'retry' && <path d="M2 1h6v1h1v1h1V1h2v5H7V4h1V3H3v1H2v4h1v1h5V8h2V7h2v2h-2v1H9v1H2v-1H1V9H0V3h1V2h1z" />}
    {type === 'circle' && <path fillRule="evenodd" d="M3 0h6v1h2v2h1v6h-1v2H9v1H3v-1H1V9H0V3h1V1h2zM3 2v1H2v6h1v1h6V9h1V3H9V2z" />}
    {type === 'correct' &&
      <path d="M0 5h2v1h1v1h1v1h1V6h1V5h1V4h1V3h1V2h1V1h2v3h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H3v-1H2V9H1V8H0z" />}
    {type === 'incorrect' && <path d="M1 1h2v1h1v1h1v1h2V3h1V2h1V1h2v2h-1v1H9v1H8v2h1v1h1v1h1v2H9v-1H8V9H7V8H5v1H4v1H3v1H1V9h1V8h1V7h1V5H3V4H2V3H1z" />}
  </svg>
}

function StateLabel({ state }: { state: State }) {
  return <span className="rec-state" style={{ color: state === 'unseen' ? 'var(--muted)' : 'var(--' + state + ')' }}>
    <Mark type={state === 'confirmedLater' ? 'correct' : state === 'needsReview' ? 'retry' : 'circle'} />
    {labels[state]}
  </span>
}

function SessionRow({ session, open }: { session: Session; open: RecordsProps['open'] }) {
  const correct = session.answers.filter(a => a.isCorrect).length
  const review = session.answers.filter(a => !a.isCorrect || a.confidence === 'unsure').length
  return <button className="rec-row" onClick={() => open({ kind: 'session', session })}>
    <Mark type="correct" />
    <span className="rec-row-text">
      <strong>{session.title}</strong>
      <span className="rec-caption">{session.answers.length}問中{correct}問正解</span>
      {review > 0 && <span className="rec-caption rec-review">復習 {review}問</span>}
    </span>
    <span className="rec-caption rec-time">{formatTime.format(session.date)}</span>
    <Chevron />
  </button>
}

export function Records({ progress, now, open }: RecordsProps) {
  const { days, count, accuracy } = activity(progress, now)
  const max = Math.max(1, ...days.map(d => d.count))
  const groups = new Map<number, Session[]>()
  for (const session of [...progress.history].sort((a, b) => b.date - a.date)) {
    const date = midnight(session.date)
    const group = groups.get(date)
    if (group) group.push(session)
    else groups.set(date, [session])
  }
  return <section className="rec rec-overview">
    <h2>この7日間</h2>
    <div className="rec-week">
      <div className="rec-metrics">
        <div><strong>{count}</strong><span className="rec-caption">回答した問題</span></div>
        <div><strong>{accuracy}</strong><span className="rec-caption">正答率</span></div>
      </div>
      <div className="rec-chart" role="group" aria-label="日ごとの回答数">
        {days.map(day =>
          <div key={day.date} role="img" aria-label={formatDate.format(day.date) + '、回答' + day.count + '問、正解' + day.correct + '問'}>
            <span className="rec-daily-count">{day.count}</span>
            <span className="rec-track">
              <span className="rec-bar" style={{ height: day.count ? Math.max(4, 100 * day.count / max) + '%' : 0 }} />
            </span>
            {weekday.format(day.date)}
          </div>)}
      </div>
    </div>
    <p className="rec-note">解き直し・途中で終了した回答も含みます。</p>
    {!groups.size && <div className="rec-empty">
      <h3>まだ学習履歴はありません</h3>
      <p className="rec-muted">最後まで解くと、ここに結果が残ります。</p>
    </div>}
    {Array.from(groups, ([date, sessions]) => <section key={date}>
      <h3 className="rec-day">{date === days[6].date ? '今日' : date === days[5].date ? '昨日' : formatDate.format(date)}</h3>
      {sessions.map((session, i) => <SessionRow key={i} session={session} open={open} />)}
    </section>)}
    <button className="rec-all" onClick={() => open({ kind: 'answers' })}>回答履歴を見る<Chevron /></button>
    <details className="rec-disclosure rec-domain-scores">
      <summary>分野別の正答率<Chevron /></summary>
      <p className="rec-note">各問題の最新の回答で集計します。以前のWeb版の記録も含みます。</p>
      {['全分野', ...domains].map((name, i) => {
        const pool = i ? questions.filter(q => q.domain === name) : questions
        const { answered, accuracy } = latestScore(progress, pool)
        return <div key={name} className="rec-breakdown">
          <span>{domainTitle(name)}</span>
          <span className="rec-caption">{answered} / {pool.length}問</span>
          <span className={accuracy !== null && accuracy < 60 ? 'rec-review' : ''}>
            {accuracy === null ? '未回答' : accuracy + '%'}
          </span>
        </div>
      })}
    </details>
    <p className="rec-note">完了した学習は最新30件まで表示します。日時のない以前の回答はグラフに含めません。</p>
  </section>
}

function QuestionRow({ q, open, before, after, rowKey = q.id }: {
  q: Question; rowKey?: string; open: (detail: Detail, rowKey: string) => void; before?: ReactNode; after?: ReactNode
}) {
  return <button className="rec-row rec-question" data-row={rowKey} onClick={() => open({ kind: 'question', id: q.id }, rowKey)}>
    <span className="rec-row-text">
      {before}
      <span className="rec-preview">{q.caseStudy?.situation ?? q.prompt}</span>
      {after}
    </span>
    <Chevron />
  </button>
}

function SessionDetail({ session, open }: { session: Session; open: RecordsProps['open'] }) {
  const correct = session.answers.filter(a => a.isCorrect).length
  const total = session.answers.length
  return <div className="rec-snapshot">
    <div className="rec-score">
      <p>{session.title}</p>
      <strong>{correct} / {total}問正解</strong>
      <p className="rec-muted">正答率 {Math.round(correct * 100 / Math.max(1, total))}%</p>
      <p className="rec-caption">{dateTime(session.date)}</p>
    </div>
    <h2>回答の内訳</h2>
    <div>
      {insightLabels.map((label, index) => {
        const count = session.answers.filter(a => insightLabel(a) === label).length
        return <div key={label} className={'rec-breakdown' + (index && count ? ' rec-review' : '')}>
          <span>{label}</span><span>{count}問</span>
        </div>
      })}
    </div>
    <p className="rec-caption">学習を終えた時点の内訳です。現在の復習対象とは異なる場合があります。</p>
    <details className="rec-disclosure">
      <summary>結果を共有<Chevron /></summary>
      <ShareButtons text={`GH-900 Study ${session.title}で${total}問中${correct}問正解（正答率${Math.round(correct / total * 100)}%）`} />
    </details>
    <h2>この学習の問題</h2>
    <div>
      {session.answers.map(a => {
        const q = byId.get(a.id)
        return q && <QuestionRow key={q.id} q={q} open={open}
          before={<span className={'rec-caption' + (a.isCorrect && a.confidence === 'sure' ? '' : ' rec-review')}>{insightLabel(a)}</span>} />
      })}
    </div>
  </div>
}

function AnswerList({ progress, open }: Pick<RecordsProps, 'progress' | 'open'>) {
  const entries = questions.flatMap(q => (progress.attempts[q.id] ?? []).map((answer, i) => ({
    q, answer, key: q.id + '-' + i,
  }))).sort((a, b) => b.answer.date - a.answer.date || a.key.localeCompare(b.key))
  return <div className="rec-entries">
    {!entries.length && <p className="rec-muted rec-empty">日時のある回答記録はまだありません。</p>}
    {entries.map(({ key, q, answer }) => <QuestionRow key={key} rowKey={key} q={q} open={open}
      before={<span className="rec-caption">{dateTime(answer.date, false)}</span>}
      after={<span className={answer.isCorrect ? 'rec-answer' : 'rec-answer rec-review'}>{insightLabel(answer)}</span>} />)}
  </div>
}

function Retention({ progress, open, filter, setFilter }: Pick<RecordsProps, 'progress' | 'open'> & {
  filter: State | null; setFilter: (state: State | null) => void
}) {
  const counts = countsFor(progress, questions)
  return <div className="rec-retention">
    <div className="rec-overall">
      <p><strong>{counts.confirmedLater} / {questions.length}</strong> <span className="rec-muted">問</span></p>
      <p>定着を確認</p>
      <RetentionBar counts={counts} />
      <div className="rec-legend rec-caption">
        {states.map(state => <span key={state}>
          <i style={{ background: 'var(--' + state + ')' }} />{labels[state]} {counts[state]}問
        </span>)}
      </div>
    </div>
    <details className="rec-disclosure">
      <summary>確認のルール<Chevron /></summary>
      <p>自信を持って正解したあと、24時間以上空けてもう一度自信を持って正解すると「定着を確認」になります。</p>
      <p>途中で解き直した場合は、その回答から24時間を数え直します。間違えたり迷ったりした問題は「要復習」に戻ります。</p>
      <p className="rec-muted">学習記録から確認できた状態です。記憶の強さや合否を予測するものではありません。</p>
    </details>
    <div className="rec-filters" role="group" aria-label="問題の状態で絞り込み">
      {[null, ...states].map(state => <button key={state ?? 'all'} aria-pressed={filter === state}
        onClick={() => setFilter(state)}>{state ? labels[state] : 'すべて'}</button>)}
    </div>
    {filter && !counts[filter] && <p className="rec-muted rec-empty">この状態の問題はありません。</p>}
    {domains.map(domain => {
      const items = questions.filter(q => q.domain === domain && (!filter || stateFor(progress, q.id) === filter))
      return items.length > 0 && <section key={domain}>
        <h2 className="rec-caption">{domain}</h2>
        {items.map(q => <QuestionRow key={q.id} q={q} open={open}
          after={<StateLabel state={stateFor(progress, q.id)} />} />)}
      </section>
    })}
  </div>
}

function Attempt({ q, answer }: { q: Question; answer: Answer }) {
  return <div className="rec-attempt">
    <p className="rec-caption">{dateTime(answer.date)}</p>
    <p className={'rec-state' + (answer.isCorrect && answer.confidence === 'sure' ? '' : ' rec-review')}>
      <Mark type={answer.isCorrect ? 'correct' : 'incorrect'} />{insightLabel(answer)}
    </p>
    <details className="rec-past-choice">
      <summary>選んだ回答</summary>
      <p>{answer.choices.map(i => q.choices[i]).join('、')}</p>
    </details>
  </div>
}

function QuestionHistory({ q, progress, now }: Pick<RecordsProps, 'progress' | 'now'> & { q: Question }) {
  const attempts = progress.attempts[q.id] ?? []
  const state = stateFor(progress, q.id)
  const next = nextConfirmation(progress, q.id)
  return <div className="rec-question-history">
    <div className="rec-intro">
      <p className="rec-caption">{q.domain}</p>
      {q.caseStudy && <p>{q.caseStudy.situation}</p>}
      <h2>{q.prompt}</h2>
      <StateLabel state={state} />
      {next !== null && (next <= now
        ? <p className="rec-caption">時間を空けた確認ができます。</p>
        : <div><p className="rec-caption">次の確認の目安</p>{dateTime(next, false)}</div>)}
      {state === 'learning' && !attempts.length &&
        <p className="rec-caption">以前の正解には日時の記録がありません。次の回答から確認を始めます。</p>}
    </div>
    <details className="rec-disclosure">
      <summary>解答と解説を見る<Chevron /></summary>
      <p><strong>正解：{(q.answers ?? [q.answer]).map(i => q.choices[i]).join('、')}</strong></p>
      <p>{q.explanation}</p>
      {q.source && <a href={q.source.url} target="_blank" rel="noopener noreferrer">↗ {q.source.title}</a>}
    </details>
    <div className="rec-count"><h2>回答履歴</h2><span className="rec-caption">{attempts.length}件</span></div>
    {!attempts.length && <p className="rec-muted">
      {state === 'unseen' ? 'まだ回答していません。' : '以前の回答には詳しい履歴がありません。'}
    </p>}
    {attempts.slice().reverse().map((answer, i) => <Attempt key={attempts.length - 1 - i} q={q} answer={answer} />)}
  </div>
}

export function RecordDetail({ active = true, detail, progress, now, open, back, close, practice }: DetailProps) {
  const [filter, setFilter] = useState<State | null>(null)
  const question = detail.kind === 'question' ? byId.get(detail.id) : null
  const title = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const listScroll = useRef(0)
  const origin = useRef<string | undefined>(undefined)

  useLayoutEffect(() => {
    if (!active || !body.current) return
    body.current.scrollTop = detail.kind === 'question' ? 0 : listScroll.current
    const row = detail.kind !== 'question' && origin.current
      ? Array.from(body.current.querySelectorAll<HTMLButtonElement>('[data-row]'))
          .find(item => item.dataset.row === origin.current)
      : undefined
    if (row) {
      row.focus({ preventScroll: true })
      row.scrollIntoView?.({ block: 'nearest' })
    } else title.current?.focus({ preventScroll: true })
  }, [detail.kind, active])

  function showQuestion(target: Detail, rowKey?: string) {
    origin.current = rowKey
    listScroll.current = body.current?.scrollTop ?? 0
    open(target)
  }

  return <div className="rec rec-curtain" onClick={e => { if (e.target === e.currentTarget) close() }}>
    <section className="rec-sheet pixel-frame" role="dialog" aria-modal="true" aria-labelledby="record-title">
      <div className="sheet-header">
        {detail.kind === 'question' && <button onClick={back}><Chevron />一覧へ</button>}
        <h1 ref={title} id="record-title" tabIndex={-1}>{titles[detail.kind]}</h1>
        <button onClick={close}>閉じる</button>
      </div>
      <div className="rec-body" ref={body}>
        {detail.kind === 'retention' && <Retention progress={progress} open={showQuestion} filter={filter} setFilter={setFilter} />}
        {detail.kind === 'answers' && <AnswerList progress={progress} open={showQuestion} />}
        {detail.kind === 'session' && <SessionDetail session={detail.session} open={showQuestion} />}
        {detail.kind === 'question' && (question
          ? <QuestionHistory q={question} progress={progress} now={now} />
          : <p className="rec-muted rec-empty">この問題は現在の問題集に含まれていません。</p>)}
      </div>
      {question && <div className="rec-action">
        <button className="primary" onClick={() => practice(question)}>この問題を解く</button>
      </div>}
    </section>
  </div>
}
