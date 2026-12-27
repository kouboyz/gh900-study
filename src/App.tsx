import { useEffect, useRef, useState } from 'react'
import { HomeScreen } from './screens/HomeScreen'
import { QuizScreen } from './screens/QuizScreen'
import { SummaryScreen } from './screens/SummaryScreen'
import { RecordDetail, type Detail } from './screens/Records'
import { useQuiz, type QuizMode } from './hooks/useQuiz'
import { QUESTIONS } from './data/loader'
import { buildMockExam } from './utils/mockExam'
import { byId, type Question } from './study'

export function App() {
  const [detail, setDetail] = useState<Detail | null>(null)
  const { progress, quiz, result, saved, savedExam, warning, start, answer, next, exit,
    review, resume, resumeExam, preservePractice } = useQuiz(!!detail)
  const [now, setNow] = useState(Date.now)
  const [tab, setTab] = useState(0)

  useEffect(() => {
    // Reload starts at Home, even if the browser kept a previous sheet's state.
    // Going back from a resumed exercise must return to that same Home screen.
    if (history.state?.detail || history.state?.exercise) history.replaceState(null, '')
    const refresh = () => setNow(Date.now())
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  function select(i: number) {
    if (i !== tab) window.scrollTo(0, 0)
    setTab(i)
    setNow(Date.now())
  }

  const detailTrigger = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!detail && !quiz && detailTrigger.current) {
      detailTrigger.current.focus({ preventScroll: true })
      detailTrigger.current = null
    }
  }, [detail, quiz])

  function open(target: Detail) {
    if (!detail && document.activeElement instanceof HTMLElement) detailTrigger.current = document.activeElement
    history.pushState({ detail: target, depth: detail ? 2 : 1 }, '')
    setDetail(target)
  }

  function begin(title: string, pool: Question[], mode: QuizMode = 'practice') {
    if (!quiz) history.pushState({ exercise: true }, '')
    start(title, pool, mode)
  }

  function continueQuiz(restore: () => void) {
    history.pushState({ exercise: true }, '')
    restore()
  }

  function mockExam() {
    if (savedExam) return continueQuiz(resumeExam)
    const pool = buildMockExam(QUESTIONS).map(q => byId.get('gh900-study-' + q.id)!)
    begin('模擬試験', pool, 'exam')
  }

  // A sheet or an entire exercise occupies one history entry, so going back
  // from feedback cannot resubmit a question. No URL routing is needed on Pages.
  useEffect(() => {
    function pop(event: PopStateEvent) {
      if (quiz) {
        exit()
        setNow(Date.now())
        if (!detail) select(0)
      }
      setDetail(event.state?.detail ?? null)
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      event.preventDefault()
      if (quiz && !result) document.querySelector<HTMLDialogElement>('#quiz-exit')?.showModal()
      else if (detail || result) history.back()
    }
    window.addEventListener('popstate', pop)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('keydown', escape)
    }
  })

  return (
    <>
      <div hidden={!!quiz} inert={!!detail}>
        {!quiz && warning && <p role="alert" className="storage-warning">{warning}</p>}
        <HomeScreen progress={progress} now={now} tab={tab} select={select} start={begin} mockExam={mockExam}
          exam={savedExam ? {
            current: savedExam.index + 1, total: savedExam.questions.length, feedback: savedExam.answers.length > savedExam.index,
          } : undefined}
          open={open} resume={saved ? {
            title: saved.title, count: saved.index + 1, total: saved.questions.length,
            action: () => continueQuiz(resume),
          } : undefined} />
      </div>
      {detail && (
        <div hidden={!!quiz}>
          <RecordDetail active={!quiz} detail={detail} progress={progress} now={now} open={open}
            back={() => history.back()} close={() => history.go(-history.state.depth)}
            practice={q => begin(q.caseStudy?.topicTitle ?? q.domain, [q])} />
        </div>
      )}
      {quiz && (result ? (
        <SummaryScreen session={result} questions={quiz.questions} isMockExam={quiz.isMockExam} warning={warning}
          onReview={review} onRetry={() => begin(quiz.title, quiz.questions, quiz.isMockExam ? 'exam' : 'practice')}
          onHome={() => history.back()} returnTitle={detail ? '回答履歴に戻る' : undefined} />
      ) : (
        <QuizScreen key={quiz.index} {...quiz} progress={progress} warning={warning} onAnswer={answer}
          preservePractice={preservePractice} onNext={next} onExit={() => history.back()} />
      ))}
    </>
  )
}
