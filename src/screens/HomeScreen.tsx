import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type TouchEvent } from 'react'
import { APP_CONFIG } from '../config/app'
import { useInstall } from '../hooks/useInstall'
import { countsFor, domains, questions, reviewQuestions, type Progress, type Question } from '../study'
import { EXAM_TOTAL } from '../utils/mockExam'
import { Chevron, displayOrder, domainTitle, labels, RetentionBar } from '../components/Shared'
import { byDomain, DomainShells, StudyBoat } from '../components/ProgressArt'
import { PixelArt } from '../components/PixelArt'
import { PixelIcon } from '../components/PixelIcon'
import { Records, type Detail } from './Records'
import { About, TopicMenu, Welcome } from './Sheets'
import './home.css'

type Study = {
  progress: Progress
  now: number
  start: (title: string, pool: Question[], mode?: 'review') => void
  open: (detail: Detail) => void
}
type HomeProps = Study & {
  tab: number
  select: (tab: number) => void
  mockExam: () => void
  exam?: { current: number, total: number, feedback: boolean }
  resume?: { title: string, count: number, total: number, action: () => void }
}

const cases = questions.filter(q => q.caseStudy)
const topicIDs = [...new Set(cases.map(q => q.caseStudy!.topicID))]
const topics = topicIDs.map(id => {
  const items = cases.filter(q => q.caseStudy!.topicID === id)
  return { title: items[0].caseStudy!.topicTitle, items }
})
const tabs = [
  { label: 'ホーム', icon: 'home' },
  { label: '分野別', icon: 'domains' },
  { label: '記録', icon: 'records' },
] as const

const tips = [
  '正解したら、24時間以上空けてもう一度解いてみましょう。',
  '「ケースで学ぶ」では、状況に合わせて機能を使い分ける練習ができます。',
  '「迷った」を選んだ問題は、正解しても復習の対象になります。',
]

function StudyTips() {
  const [index, setIndex] = useState(0)
  return (
    <aside className="study-tips">
      <PixelArt name="cup" />
      <strong>学習のヒント</strong>
      <p aria-live="polite">{tips[index]}</p>
      <button aria-label="次のヒント" onClick={() => setIndex((index + 1) % tips.length)}>
        <Chevron />
      </button>
    </aside>
  )
}

// Keep focus and reading order in sync with the visible panels on narrow screens.
const narrow = window.matchMedia?.('(max-width: 760px)')
function subscribeLayout(onChange: () => void) {
  narrow?.addEventListener('change', onChange)
  return () => narrow?.removeEventListener('change', onChange)
}

function firstVisit({ tab, progress, resume, exam }: HomeProps) {
  if (tab !== 0 || resume || exam || progress.history.length || Object.keys(progress.attempts).length ||
      Object.keys(progress.legacy).length) return false
  try {
    return localStorage.getItem(APP_CONFIG.installHintKey) === null
  } catch {
    return false
  }
}

function Dashboard({ progress, now, start, open, select, resume, mockExam, exam }: HomeProps) {
  const [choosing, setChoosing] = useState(false)
  const counts = countsFor(progress, questions)
  const recent = progress.history[0]
  const review = reviewQuestions(progress, now)
  const singleColumn = useSyncExternalStore(subscribeLayout, () => narrow?.matches ?? false)
  const overview = (
    <button className="retention-overview pixel-frame" onClick={() => open({ kind: 'retention' })}>
      <span className="panel-heading">
        <PixelArt name="sun" />
        定着の目安
        <span className="action-label">回答履歴<Chevron /></span>
      </span>
      <span className="overview-metric">
        <span className="overview-figure"><strong>{counts.confirmedLater}</strong> / {questions.length}問</span>
        <StudyBoat progress={progress} />
      </span>
      <RetentionBar counts={counts} />
      <span className="overview-legend">
        {displayOrder.map(state => (
          <span key={state}>
            <span className="state-dot" style={{ background: `var(--${state})` }} />
            {labels[state]} <span>{counts[state]}問</span>
          </span>
        ))}
      </span>
      {counts.learning > 0 && !counts.confirmedLater && (
        <span className="secondary retention-hint">自信を持って正解し、24時間以上空けてもう一度自信を持って正解すると「定着を確認」になります。</span>
      )}
    </button>
  )
  return (
    <div className="dashboard">
      <div className="study-scene pixel-frame">
        <div className="scene-title">
          <h2 lang="en">GH-900 <span>GitHub Foundations</span></h2>
          <p>自分のペースで、基礎から。</p>
        </div>
      </div>
      {!singleColumn && overview}
      <section className="exam-section pixel-frame" aria-labelledby="exam-heading">
        <h2 className="panel-heading" id="exam-heading"><PixelArt name="scroll" />模擬試験</h2>
        <p className="secondary">
          {exam
            ? `全${exam.total}問中、${exam.current}問目${exam.feedback ? 'の解説' : ''}から再開します。`
            : <>全{domains.length}分野から選んだ{EXAM_TOTAL}問で、<span>今の実力を確認しましょう。</span></>}
        </p>
        <button className="primary" onClick={mockExam}>
          <PixelIcon name="play" />
          {exam ? '模擬試験を再開する' : '模擬試験を始める'}
        </button>
        <div className="study-links">
          {review.length > 0 ? (
            <button onClick={() => start('復習', review, 'review')}>
              <PixelArt name="books" />{review.length}問を復習する
            </button>
          ) : (
            <button onClick={() => select(1)}>
              <PixelArt name="books" />分野別演習
            </button>
          )}
          <button onClick={() => setChoosing(true)} aria-haspopup="dialog">
            <PixelArt name="book" />ケースで学ぶ
          </button>
        </div>
      </section>
      {singleColumn && !resume && overview}
      {resume || recent ? (
        <div className="recent-study">
          {resume && (
            <button className="resume-study" onClick={resume.action}>
              <PixelArt name="book" />
              <span>前回の続き<span className="secondary">{resume.title} · {resume.count} / {resume.total}問</span></span>
              <span className="action-label">再開<Chevron /></span>
            </button>
          )}
          {recent && (
            <button className="last-result" onClick={() => select(2)}>
              <PixelArt name="trophy" />
              <span>
                前回の結果を見る
                <time>{new Date(recent.date).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' })}</time>
                <span className="secondary">{recent.answers.length}問中{recent.answers.filter(a => a.isCorrect).length}問正解</span>
              </span>
              <Chevron />
            </button>
          )}
        </div>
      ) : <StudyTips />}
      {singleColumn && resume && overview}
      {choosing && <TopicMenu topics={topics} close={() => setChoosing(false)} start={start} />}
    </div>
  )
}

function Domains({ progress, start }: HomeProps) {
  return (
    <div className="domain-screen">
      <div className="domain-summary pixel-frame">
        <h2 className="panel-heading"><PixelArt name="books" />分野別演習</h2>
        <DomainShells progress={progress} />
        <div className="domain-total">
          <span>定着を確認</span>
          <strong>{countsFor(progress, questions).confirmedLater} / {questions.length}問</strong>
          <button className="action-label" onClick={() => start('すべての問題', questions)}>全問演習<Chevron /></button>
        </div>
      </div>
      <div className="domain-list pixel-frame">
        <p className="secondary">定着を確認</p>
        {domains.map((domain, i) => {
          const group = byDomain[i]
          const counts = countsFor(progress, group)
          return (
            <button key={domain} onClick={() => start(domain, group)}
              aria-label={`${domainTitle(domain)}、D${i + 1}、${group.length}問、定着を確認${counts.confirmedLater}問、要復習${counts.needsReview}問`}>
              <span className="domain-id">D{i + 1}</span>
              <span>{domainTitle(domain)}{counts.needsReview > 0 && <small>復習 {counts.needsReview}</small>}</span>
              <span className="secondary">{counts.confirmedLater} / {group.length}</span><Chevron />
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function HomeScreen(props: HomeProps) {
  const { tab, select, progress, now, open } = props
  const install = useInstall()
  const [sheet, setSheet] = useState<'welcome' | 'about' | null>(() =>
    install && firstVisit(props) ? 'welcome' : null)
  useEffect(() => {
    if (sheet !== 'welcome') return
    try {
      localStorage.setItem(APP_CONFIG.installHintKey, '1')
    } catch {
      // Dismissal still works for this visit if storage is full.
    }
  }, [sheet])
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
        <div className="header-inner">
          <h1>
            <svg viewBox="0 0 32 32" aria-hidden="true" shapeRendering="crispEdges">
              <use href={import.meta.env.BASE_URL + 'favicon.svg#cat'} />
            </svg>
            GH-900 <span>Study</span>
          </h1>
          <div className="study-tabs" role="tablist" aria-label="画面の切り替え" onKeyDown={keyDown}>
            {tabs.map(({ label, icon }, i) => (
              <button role="tab" id={`study-tab-${i}`} aria-controls="study-panel" aria-selected={i === tab}
                tabIndex={tab === i ? 0 : -1} key={label} onClick={() => select(i)}>
                <PixelIcon name={icon} />{label}
              </button>
            ))}
          </div>
          <button className="study-info" onClick={() => setSheet('about')} aria-label="このアプリについて" aria-haspopup="dialog">
            <PixelIcon name="info" />
          </button>
        </div>
      </header>
      <main key={tab} role="tabpanel" id="study-panel" aria-labelledby={`study-tab-${tab}`} tabIndex={0}>
        {tab === 0 ? <Dashboard {...props} /> : tab === 1 ? <Domains {...props} /> :
          <div className="record-tab pixel-frame"><Records progress={progress} now={now} open={open} /></div>}
      </main>
      <footer className="study-footer">
        © 2026{' '}
        <a className="action-label" href="https://kouboyz.github.io/" target="_blank" rel="noopener noreferrer"
          aria-label="kouboyz の個人サイト（新しいタブで開く）">
          kouboyz
        </a>
      </footer>
      {sheet === 'welcome' && install && <Welcome install={install} close={() => setSheet(null)} />}
      {sheet === 'about' && <About progress={progress} install={install} close={() => setSheet(null)} />}
    </div>
  )
}
