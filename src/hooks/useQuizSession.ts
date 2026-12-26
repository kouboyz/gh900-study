import { byId, isAnswer, type Answer, type Question } from '../study'

const key = 'gh900-quiz-session-v2'
const previousKey = 'gh900-quiz-session-v1'

export interface QuizSession {
  title: string
  questions: Question[]
  index: number
  answers: Answer[]
  isMockExam: boolean
}

export function readSession(): QuizSession | null {
  const raw = localStorage.getItem(key)
  if (!raw) {
    // v1 had no confidence. Resume the unanswered part without inventing
    // ratings or counting previously graded answers for a second time.
    const old = JSON.parse(localStorage.getItem(previousKey) ?? 'null')
    if (!old || !Array.isArray(old.questionIds) || !old.answers?.length) return null
    const left = old.questionIds.slice(old.answers.length)
    const questions = left.map((id: string) => byId.get('gh900-study-' + id))
    if (!questions.length || questions.includes(undefined)) return null
    const title = old.isMockExam ? '模擬試験' : old.domainId ? questions[0].domain : '演習'
    return { title: title + '（残りの問題）', questions, index: 0, answers: [], isMockExam: !!old.isMockExam }
  }
  const data = JSON.parse(raw)
  if (!data || !Array.isArray(data.questionIds) || !Array.isArray(data.answers)) return null
  const { index, answers, title, questionIds, isMockExam } = data
  if (typeof title !== 'string' || !Number.isInteger(index) || index < 0 || index >= questionIds.length
    || (answers.length !== index && answers.length !== index + 1)
    || !answers.every((a: unknown, i: number) => isAnswer(a) && a.id === questionIds[i])
    || !questionIds.every((id: string) => byId.has(id))) return null
  return { title, questions: questionIds.map((id: string) => byId.get(id)), index, answers, isMockExam: !!isMockExam }
}

export function saveSession(session: QuizSession | null) {
  if (session) {
    const { questions, ...rest } = session
    localStorage.setItem(key, JSON.stringify({ ...rest, questionIds: questions.map(q => q.id) }))
  } else {
    localStorage.removeItem(key)
  }
  localStorage.removeItem(previousKey)
}
