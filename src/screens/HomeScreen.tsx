import { useRef, useState, type KeyboardEvent, type TouchEvent } from 'react'
import { countsFor, domains, questions, reviewQuestions, stateFor, type Progress, type Question } from '../study'
import { Chevron, displayOrder, domainTitle, labels, RetentionBar } from '../components/Shared'
import { byDomain, DomainConnections, KnowledgeBranch } from '../components/Branches'
import { Records, type Detail } from './Records'
import { About, TopicMenu } from './Sheets'
import './home.css'

type Study = {
  progress: Progress
  now: number
  start: (title: string, pool: Question[]) => void
  open: (detail: Detail) => void
}
type HomeProps = Study & {
  tab: number
  select: (tab: number) => void
  mockExam: () => void
  resume?: { title: string, count: number, total: number, action: () => void }
}

const cases = questions.filter(q => q.caseStudy)
const topicIDs = [...new Set(cases.map(q => q.caseStudy!.topicID))]
const topics = topicIDs.map(id => {
  const items = cases.filter(q => q.caseStudy!.topicID === id)
  return { title: items[0].caseStudy!.topicTitle, items }
})
const tabs = ['ホーム', '分野別', '記録']

export function recommendation(progress: Progress, now: number) {
  const review = reviewQuestions(progress, now)
  if (review.length) {
    const needs = review.filter(q => stateFor(progress, q.id) === 'needsReview')
    const unsure = needs.filter(q => {
      const attempts = progress.attempts[q.id]
      return attempts?.[attempts.length - 1]?.isCorrect
    }).length
    const due = review.length - needs.length
    const extra = due ? `正解した問題の再確認${due}問も出題します。` : '解説で判断の決め手を確かめましょう。'
    const legacy = review.some(q => !progress.attempts[q.id]?.length)
    return {
      title: needs.length ? '間違いや迷いのある問題を確認'
        : `${legacy ? '前に正解した' : '時間を空けた'}${review.length}問を確認`,
      reason: needs.length ? `不正解${needs.length - unsure}問・迷って正解${unsure}問を優先。${extra}`
        : '前に正解した問題を、もう一度確かめましょう。',
      action: `${review.length}問を${needs.length ? '復習' : '確認'}する`,
      menu: '新しいテーマを学ぶ',
      session: '復習',
      items: review,
    }
  }
  const unseen = (q: Question) => stateFor(progress, q.id) === 'unseen'
  const nextTopic = topics.find(topic => topic.items.some(unseen))
  const { title, items } = nextTopic ?? topics[0]
  const n = items.length
  return {
    title: questions.every(unseen) ? `まずは${n}ケース、使い分けを学ぼう`
      : nextTopic ? `次の${n}ケースで使い分けを学ぶ` : `${n}ケースでもう一度、使い分けを確認`,
    reason: `${title}。条件の違う相談から、使い分けを考えます。`,
    action: `${n}ケースを始める`,
    menu: '別のテーマを学ぶ',
    session: title,
    items,
  }
}

function Dashboard({ progress, now, start, open, select, resume }: HomeProps) {
  const [choosing, setChoosing] = useState(false)
  const counts = countsFor(progress, questions)
  const first = counts.unseen === questions.length
  const recent = progress.history[0]
  const next = recommendation(progress, now)
  return (
    <div className="dashboard">
      <button className="retention-overview" onClick={() => open({ kind: 'retention' })}>
        <span className="overview-metric">
          <span className="overview-value">
            <span className="secondary">定着の目安</span>
            <span className="overview-figure"><strong>{counts.confirmedLater}</strong> / {questions.length}問</span>
            <span>定着を確認</span>
          </span>
          <KnowledgeBranch progress={progress} />
        </span>
        <RetentionBar counts={counts} />
        <span className="overview-details">
          <span className="overview-legend">
            {displayOrder.map(state => (
              <span key={state}>
                <span className="state-dot" style={{ background: `var(--${state})` }} />
                {labels[state]} <span>{counts[state]}問</span>
              </span>
            ))}
          </span>
          <span className="action-label">回答履歴<Chevron /></span>
        </span>
      </button>
      <section className="recommendation">
        <h2 className="secondary">次のおすすめ</h2>
        <h3>{next.title}</h3>
        <p className="secondary">{next.reason}</p>
        <button className="primary" onClick={() => start(next.session, next.items)}>{next.action}</button>
        <button className="action-label more-topics" onClick={() => setChoosing(true)} aria-haspopup="dialog">
          {next.menu}<Chevron />
        </button>
      </section>
      <div className="recent-study">
        {resume && (
          <button className="resume-study" onClick={resume.action}>
            <span>前回の続き<span className="secondary">{resume.title} · {resume.count} / {resume.total}問</span></span>
            <span className="action-label">再開<Chevron /></span>
          </button>
        )}
        {recent ? (
          <button className="last-result" onClick={() => select(2)}>
            <span>
              <strong>前回の結果を見る</strong>
              <time>{new Date(recent.date).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' })}</time>
              <span className="secondary">{recent.answers.length}問中{recent.answers.filter(a => a.isCorrect).length}問正解</span>
            </span>
            <Chevron />
          </button>
        ) : !resume && (
          <div className="recent-note">
            <strong>{first ? '学習の進め方' : '完了した演習はありません'}</strong>
            <p className="secondary">{first ? '正解した問題は、時間を空けてもう一度確認します。' : '途中で終了しても、確定した回答は保存されています。'}</p>
          </div>
        )}
      </div>
      {choosing && <TopicMenu topics={topics} close={() => setChoosing(false)} start={start} />}
    </div>
  )
}

function Domains({ progress, start, mockExam }: HomeProps) {
  return (
    <div className="domain-screen">
      <div className="domain-summary">
        <DomainConnections progress={progress} />
        <div className="domain-total">
          <span>定着を確認</span>
          <strong>{countsFor(progress, questions).confirmedLater} / {questions.length}問</strong>
          <button className="action-label" onClick={() => start('すべての問題', questions)}>全問演習<Chevron /></button>
        </div>
      </div>
      <div className="domain-list">
        <p className="secondary">定着を確認</p>
        {domains.map((domain, i) => {
          const group = byDomain[i]
          const counts = countsFor(progress, group)
          return (
            <button key={domain} onClick={() => start(domain, group)}
              aria-label={`${domain}、${group.length}問、定着を確認${counts.confirmedLater}問、要復習${counts.needsReview}問`}>
              <span>{domainTitle(domain)}{counts.needsReview > 0 && <small>復習 {counts.needsReview}</small>}</span>
              <span className="secondary">{counts.confirmedLater} / {group.length}</span><Chevron />
            </button>
          )
        })}
        <button className="mock-exam" onClick={mockExam}>模擬試験を受ける<span className="secondary">50問</span><Chevron /></button>
      </div>
    </div>
  )
}

export function HomeScreen(props: HomeProps) {
  const { tab, select, progress, now, open } = props
  const [about, setAbout] = useState(false)
  const start = useRef<{x: number, y: number} | null>(null)
  function touchStart(e: TouchEvent) {
    const t = e.touches[0]
    // Leave browser edge gestures and pinch-to-zoom alone.
    start.current = e.touches.length === 1 && t.clientX > 24 && t.clientX < window.innerWidth - 24
      ? { x: t.clientX, y: t.clientY } : null
  }
  function touchEnd(e: TouchEvent) {
    const from = start.current
    start.current = null
    if (!from || e.touches.length || document.querySelector('dialog[open]')) return
    const dx = e.changedTouches[0].clientX - from.x
    const dy = e.changedTouches[0].clientY - from.y
    if (Math.abs(dx) > Math.max(56, Math.abs(dy) * 1.6)) {
      select(Math.min(2, Math.max(0, tab + (dx < 0 ? 1 : -1))))
    }
  }
  function keyDown(e: KeyboardEvent) {
    const next = { ArrowLeft: (tab + 2) % 3, ArrowRight: (tab + 1) % 3, Home: 0, End: 2 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    select(next)
    document.getElementById(`study-tab-${next}`)?.focus()
  }
  return (
    <div className="study" onTouchStart={touchStart} onTouchEnd={touchEnd} onTouchCancel={() => { start.current = null }}>
      <header className="study-header">
        <div className="study-heading">
          <h1>学習</h1>
          <button onClick={() => setAbout(true)} aria-label="このアプリについて" aria-haspopup="dialog">
            <svg viewBox="0 0 24 24" width="23" height="23" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9.6" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="12" cy="7.8" r="1.25" fill="currentColor" />
              <path d="M10.6 11.6h1.6v5M10.5 16.6h3.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="study-tabs" role="tablist" aria-label="画面の切り替え" onKeyDown={keyDown}>
          {tabs.map((label, i) => (
            <button role="tab" id={`study-tab-${i}`} aria-controls="study-panel" aria-selected={i === tab}
              tabIndex={tab === i ? 0 : -1} key={label} onClick={() => select(i)}>{label}</button>
          ))}
          <span style={{ transform: `translateX(${tab * 100}%)` }} />
        </div>
      </header>
      <main key={tab} role="tabpanel" id="study-panel" aria-labelledby={`study-tab-${tab}`} tabIndex={0}>
        {tab === 0 ? <Dashboard {...props} /> : tab === 1 ? <Domains {...props} /> :
          <div className="record-tab"><Records progress={progress} now={now} open={open} /></div>}
      </main>
      {about && <About progress={progress} close={() => setAbout(false)} />}
    </div>
  )
}
