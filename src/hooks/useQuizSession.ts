import { byId, isAnswer, type Answer, type Question } from '../study'

const v1 = 'gh900-quiz-session-v1'
const v2 = 'gh900-quiz-session-v2'
const sessionKey = (exam: boolean) => exam ? 'gh900-exam-session-v3' : 'gh900-quiz-session-v3'

export interface QuizSession {
  title: string
  questions: Question[]
  index: number
  answers: Answer[]
  isMockExam: boolean
}

function stored(key: string, exam: boolean) {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    return data && !!data.isMockExam === exam ? data : null
  } catch {
    return null
  }
}

export function readSession(exam = false): QuizSession | null {
  const data = stored(sessionKey(exam), exam) ?? stored(v2, exam)
  if (!data) {
    // v1 had no confidence. Resume the unanswered part without inventing
    // ratings or counting previously graded answers for a second time.
    const old = stored(v1, exam)
    if (!Array.isArray(old?.questionIds) || !Array.isArray(old.answers) || (!exam && !old.answers.length)) return null
    const left = old.questionIds.slice(old.answers.length)
    const questions = left.map((id: string) => byId.get('gh900-study-' + id))
    if (!questions.length || questions.includes(undefined)) return null
    const title = old.isMockExam ? '模擬試験' : old.domainId ? questions[0].domain : '演習'
    return { title: title + '（残りの問題）', questions, index: 0, answers: [], isMockExam: !!old.isMockExam }
  }
  if (!Array.isArray(data.questionIds) || !Array.isArray(data.answers)) return null
  const { index, answers, title, questionIds, isMockExam } = data
  if (typeof title !== 'string' || !Number.isInteger(index) || index < 0 || index >= questionIds.length
    || (answers.length !== index && answers.length !== index + 1)
    || !answers.every((a: unknown, i: number) => isAnswer(a) && a.id === questionIds[i])
    || !questionIds.every((id: string) => byId.has(id))) return null
  return { title, questions: questionIds.map((id: string) => byId.get(id)), index, answers, isMockExam: !!isMockExam }
}

export function saveSession(session: QuizSession | null, exam = session?.isMockExam ?? false) {
  const key = sessionKey(exam)
  if (session) {
    const { questions, ...rest } = session
    localStorage.setItem(key, JSON.stringify({ ...rest, questionIds: questions.map(q => q.id) }))
  } else {
    localStorage.removeItem(key)
  }
  // Older versions shared one slot. Only retire records for this mode.
  for (const old of [v1, v2]) {
    if (stored(old, exam)) localStorage.removeItem(old)
  }
}
