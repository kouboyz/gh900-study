import { useState } from 'react'
import { addAnswer, completeSession, emptyProgress, loadProgress, makeAnswer, saveProgress, sessionReview,
  type Confidence, type Progress, type Question, type ReviewScope, type Session } from '../study'
import { readSession, saveSession, type QuizSession } from './useQuizSession'

export type QuizMode = 'practice' | 'exam' | 'review'

function init() {
  try {
    return { progress: loadProgress(), warning: '' }
  } catch {
    return { progress: emptyProgress(), warning: '学習履歴を読み込めません。今回の記録はこの画面でのみ保持されます。' }
  }
}

export function useQuiz(practicingFromHistory = false) {
  const [initial] = useState(init)
  const [warning, setWarning] = useState(initial.warning)
  const [progress, setProgress] = useState(initial.progress)
  const [saved, setSaved] = useState(() => readSession())
  const [savedExam, setSavedExam] = useState(() => readSession(true))
  const [quiz, setQuiz] = useState<QuizSession | null>(null)
  const [result, setResult] = useState<Session | null>(null)
  const [preservePractice, setPreservePractice] = useState(false)

  // Save at the interaction boundary, never inside a React state updater.
  function persist(next: Progress, active: QuizSession | null) {
    setProgress(next)
    const exam = active?.isMockExam ?? quiz?.isMockExam ?? false
    const savePosition = !practicingFromHistory && (exam || !preservePractice)
    if (savePosition) {
      if (exam) setSavedExam(active)
      else setSaved(active)
    }
    if (initial.warning) return
    try {
      saveProgress(next)
      if (savePosition) saveSession(active, exam)
      setWarning('')
    } catch {
      setWarning('ブラウザに記録を保存できませんでした。空き容量や設定を確認してください。')
    }
  }

  function start(title: string, questions: Question[], mode: QuizMode = 'practice') {
    if (!questions.length) return
    const isMockExam = mode === 'exam'
    // Home reviews and reviews or retries from results share the practice slot.
    // Keep any unrelated exercise already saved there.
    setPreservePractice(!isMockExam && saved !== null && (mode === 'review' || result !== null))
    setResult(null)
    const active = { title, questions, answers: [], index: 0, isMockExam }
    setQuiz(active)
    // A mock exam is randomly drawn; keep its order even before answer one.
    if (isMockExam) persist(progress, active)
  }

  function answer(choices: number[], confidence: Confidence) {
    if (!quiz || quiz.answers[quiz.index]) return
    const response = makeAnswer(quiz.questions[quiz.index], choices, confidence, Date.now())
    const active = { ...quiz, answers: [...quiz.answers, response] }
    setQuiz(active)
    persist(addAnswer(progress, response), active)
  }

  function next() {
    if (!quiz || !quiz.answers[quiz.index] || result) return
    if (quiz.index + 1 === quiz.questions.length) {
      const session = { title: quiz.title, date: Date.now(), answers: quiz.answers }
      setResult(session)
      persist(completeSession(progress, session), null)
    } else {
      const active = { ...quiz, index: quiz.index + 1 }
      setQuiz(active)
      persist(progress, active)
    }
  }

  function review(scope: ReviewScope = 'all') {
    if (!quiz || !result) return
    const pool = sessionReview(result, quiz.questions)
    start('復習', scope === 'mistakes' ? pool.mistakes : pool.review, 'review')
  }

  function exit() {
    setQuiz(null)
    setResult(null)
    setPreservePractice(false)
  }

  return {
    quiz, progress, saved, savedExam, warning, result, start, answer, next, review, exit, preservePractice,
    resume: () => setQuiz(saved), resumeExam: () => setQuiz(savedExam),
  }
}
