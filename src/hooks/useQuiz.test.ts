import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadProgress, makeAnswer, questions, reviewQuestions, type Question } from '../study'
import { useQuiz } from './useQuiz'
import { readSession } from './useQuizSession'

const cases = questions.filter(q => q.caseStudy).slice(0, 3)
const singles = questions.filter(q => !q.caseStudy && !q.answers)
const wrong = (q: Question) => (q.answer + 1) % q.choices.length

beforeEach(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  })
})

afterEach(() => vi.unstubAllGlobals())

describe('演習の進行', () => {
  it('空の問題は開始しない。出題順を維持し、確定前は次に進まない', () => {
    const { result } = renderHook(() => useQuiz())
    act(() => result.current.start('空', []))
    expect(result.current.quiz).toBeNull()
    act(() => result.current.start('ケース', cases))
    act(() => result.current.next())
    expect(result.current.quiz).toMatchObject({ index: 0, questions: cases, answers: [] })
    expect(result.current.result).toBeNull()
  })

  it('確定した回答は解説を開いた時点で1回だけ保存し、途中終了を完了扱いしない', () => {
    const { result } = renderHook(() => useQuiz())
    act(() => result.current.start('ケース', cases))
    act(() => result.current.answer([0], 'unsure'))
    act(() => result.current.answer([1], 'sure'))
    expect(result.current.quiz?.answers).toHaveLength(1)
    expect(result.current.quiz?.answers[0]).toMatchObject({ isCorrect: true, confidence: 'unsure' })
    act(() => result.current.exit())
    expect(loadProgress().attempts[cases[0].id]).toHaveLength(1)
    expect(loadProgress().history).toHaveLength(0)
    expect(result.current.quiz).toBeNull()
  })

  it('解説と次の設問のどちらからも再開できる', () => {
    const { result, unmount } = renderHook(() => useQuiz())
    act(() => result.current.start('ケース', cases))
    act(() => result.current.answer([0], 'sure'))
    unmount()
    const second = renderHook(() => useQuiz())
    act(() => second.result.current.resume())
    expect(second.result.current.quiz).toMatchObject({ index: 0, title: 'ケース', questions: cases })
    expect(second.result.current.quiz?.answers).toHaveLength(1)
    act(() => second.result.current.next())
    expect(readSession()?.index).toBe(1)
    expect(second.result.current.quiz?.questions[1]).toEqual(cases[1])
  })

  it('最後の結果操作で1件の履歴を残し、自信ありの誤答と迷った正解を復習する', () => {
    const { result } = renderHook(() => useQuiz())
    act(() => result.current.start('ケース', cases))
    for (const [i, q] of cases.entries()) {
      act(() => result.current.answer([i === 1 ? wrong(q) : q.answer], i ? 'sure' : 'unsure'))
      expect(result.current.result).toBeNull()
      act(() => result.current.next())
    }
    expect(result.current.result?.answers.map(a => a.isCorrect)).toEqual([true, false, true])
    expect(readSession()).toBeNull()
    expect(loadProgress().history).toEqual([result.current.result])
    act(() => result.current.review())
    expect(result.current.quiz).toMatchObject({ title: '復習', questions: [cases[1], cases[0]], index: 0, answers: [] })
    expect(result.current.result).toBeNull()
  })

  it('模擬試験の出題順は未回答でも保存し、演習を完了しても保持する', () => {
    const exam = questions.slice(0, 50).reverse()
    const { result, unmount } = renderHook(() => useQuiz())
    act(() => result.current.start('模擬試験', exam, 'exam'))
    act(() => result.current.exit())
    act(() => result.current.start('復習', [cases[0]]))
    act(() => result.current.answer([0], 'sure'))
    act(() => result.current.next())
    expect(result.current.saved).toBeNull()
    expect(result.current.savedExam?.questions).toEqual(exam)
    unmount()
    const second = renderHook(() => useQuiz())
    act(() => second.result.current.resumeExam())
    expect(second.result.current.quiz).toMatchObject({ questions: exam, isMockExam: true, index: 0, answers: [] })
    expect(loadProgress().history.map(item => item.title)).toEqual(['復習'])
  })

  it('模試の中断中に同じ問題を解き直しても、結果からは模試で間違えた問題だけを復習する', () => {
    const [a, b, c] = singles
    const { result } = renderHook(() => useQuiz())
    act(() => result.current.start('模擬試験', [a, b, c], 'exam'))
    act(() => result.current.answer([wrong(a)], 'sure'))
    act(() => result.current.next())
    act(() => result.current.answer([b.answer], 'sure'))
    act(() => result.current.next())
    act(() => result.current.exit())

    act(() => result.current.start('演習', [a, b]))
    act(() => result.current.answer([a.answer], 'sure'))
    act(() => result.current.next())
    act(() => result.current.answer([wrong(b)], 'sure'))
    act(() => result.current.next())
    act(() => result.current.exit())

    act(() => result.current.resumeExam())
    act(() => result.current.answer([c.answer], 'unsure'))
    act(() => result.current.next())
    expect(result.current.result?.answers.map(answer => answer.isCorrect)).toEqual([false, true, true])
    expect(reviewQuestions(result.current.progress, Date.now())).toEqual([b, c])
    act(() => result.current.review('mistakes'))
    expect(result.current.quiz).toMatchObject({ title: '復習', questions: [a], isMockExam: false })
  })

  it('模擬試験の解説から再開し、完了後も中断中のケースを残す', () => {
    const { result, unmount } = renderHook(() => useQuiz())
    act(() => result.current.start('ケース', cases))
    act(() => result.current.answer([0], 'sure'))
    act(() => result.current.next())
    act(() => result.current.exit())
    act(() => result.current.start('模擬試験', [questions[0]], 'exam'))
    act(() => result.current.answer([0], 'unsure'))
    unmount()
    const second = renderHook(() => useQuiz())
    act(() => second.result.current.resumeExam())
    expect(second.result.current.quiz?.answers[0].confidence).toBe('unsure')
    act(() => second.result.current.next())
    expect(second.result.current.savedExam).toBeNull()
    expect(readSession(true)).toBeNull()
    expect(readSession()?.index).toBe(1)
    act(() => second.result.current.exit())
    act(() => second.result.current.resume())
    expect(second.result.current.quiz).toMatchObject({ title: 'ケース', index: 1, questions: cases })
    expect(loadProgress().history.map(item => item.title)).toEqual(['模擬試験'])
  })

  it.each(['mistakes', 'all'] as const)('模試の復習（%s）・再復習・再挑戦を記録しつつ、中断した演習を再開できる', scope => {
    const { result, unmount } = renderHook(() => useQuiz())
    act(() => result.current.start('ケース', cases))
    act(() => result.current.answer([cases[0].answer], 'sure'))
    act(() => result.current.next())
    const paused = result.current.quiz
    act(() => result.current.exit())

    const [hesitant, missed] = singles
    const exam = [hesitant, missed]
    act(() => result.current.start('模擬試験', exam, 'exam'))
    for (const q of exam) {
      act(() => result.current.answer([q === missed ? wrong(q) : q.answer], 'unsure'))
      act(() => result.current.next())
    }
    const target = scope === 'mistakes' ? [missed] : [missed, hesitant]
    for (const action of ['復習', '再復習', '再挑戦']) {
      if (action === '再挑戦') {
        const quiz = result.current.quiz!
        act(() => result.current.start(quiz.title, quiz.questions, quiz.isMockExam ? 'exam' : 'practice'))
      } else {
        act(() => result.current.review(action === '復習' ? scope : 'all'))
      }
      expect(result.current.quiz).toMatchObject({ title: '復習', questions: target, index: 0, answers: [], isMockExam: false })
      for (const q of target) {
        act(() => result.current.answer([q.answer], 'unsure'))
        expect(result.current.saved).toEqual(paused)
        expect(readSession()).toEqual(paused)
        act(() => result.current.next())
        expect(result.current.saved).toEqual(paused)
        expect(readSession()).toEqual(paused)
      }
    }
    unmount()

    const reloaded = renderHook(() => useQuiz())
    expect(reloaded.result.current.progress.history.map(s => s.title)).toEqual(['復習', '復習', '復習', '模擬試験'])
    for (const q of exam) expect(reloaded.result.current.progress.attempts[q.id]).toHaveLength(target.includes(q) ? 4 : 1)
    expect(reloaded.result.current.savedExam).toBeNull()
    act(() => reloaded.result.current.resume())
    expect(reloaded.result.current.quiz).toEqual(paused)
    act(() => reloaded.result.current.answer([cases[1].answer], 'sure'))
    expect(readSession()?.answers).toHaveLength(2)
  })

  it('中断中の通常演習がなければ、模試の復習も再読み込み後に解説から再開できる', () => {
    const { result, unmount } = renderHook(() => useQuiz())
    const [q] = singles
    act(() => result.current.start('模擬試験', [q], 'exam'))
    act(() => result.current.answer([wrong(q)], 'sure'))
    act(() => result.current.next())
    act(() => result.current.review())
    act(() => result.current.answer([q.answer], 'sure'))
    const paused = result.current.quiz
    unmount()

    const reloaded = renderHook(() => useQuiz())
    act(() => reloaded.result.current.resume())
    expect(reloaded.result.current.quiz).toEqual(paused)
    expect(reloaded.result.current.quiz?.title).toBe('復習')
    act(() => reloaded.result.current.next())
    expect(readSession()).toBeNull()
    expect(loadProgress().history.map(s => s.title)).toEqual(['復習', '模擬試験'])
  })

  it('ホームの復習が完了しても中断した通常演習と模試の両方を残す', () => {
    const { result } = renderHook(() => useQuiz())
    act(() => result.current.start('模擬試験', singles.slice(0, 3), 'exam'))
    act(() => result.current.exit())
    act(() => result.current.start('演習', cases))
    act(() => result.current.answer([wrong(cases[0])], 'sure'))
    act(() => result.current.next())
    act(() => result.current.exit())
    const paused = readSession()
    const exam = readSession(true)
    act(() => result.current.start('復習', [cases[0]], 'review'))
    act(() => result.current.answer([cases[0].answer], 'sure'))
    expect(readSession()).toEqual(paused)
    act(() => result.current.next())
    expect(readSession()).toEqual(paused)
    expect(readSession(true)).toEqual(exam)
    expect(loadProgress().attempts[cases[0].id]).toHaveLength(2)
    act(() => result.current.exit())
    act(() => result.current.resume())
    expect(result.current.quiz).toMatchObject({ title: '演習', index: 1 })
  })

  it.each([1, 2])('v%iの模擬試験は通常演習と分けて読み込み、完了したら再表示しない', version => {
    const old = version === 1
      ? { questionIds: ['D1-001', 'D1-002'], answers: [{ isCorrect: true }] }
      : { title: '模擬試験', questionIds: questions.slice(0, 2).map(q => q.id),
          answers: [makeAnswer(questions[0], [0], 'sure', 1)] }
    const key = 'gh900-quiz-session-v' + version
    localStorage.setItem(key, JSON.stringify({ ...old, index: 1, isMockExam: true }))
    const { result } = renderHook(() => useQuiz())
    expect(result.current.saved).toBeNull()
    act(() => result.current.start('ケース', cases))
    act(() => result.current.answer([0], 'sure'))
    act(() => result.current.exit())
    expect(readSession(true)?.answers.length).toBe(version === 1 ? 0 : 1)
    act(() => result.current.resumeExam())
    const exam = result.current.quiz!
    expect(exam.questions[exam.index].id).toBe('gh900-study-D1-002')
    act(() => result.current.answer([1], 'sure'))
    act(() => result.current.next())
    expect(localStorage.getItem(key)).toBeNull()
    expect(readSession(true)).toBeNull()
    expect(readSession()?.title).toBe('ケース')
  })

  it('旧版の中断した演習は未回答の問題だけで再開する', () => {
    localStorage.setItem('gh900-quiz-session-v1', JSON.stringify({
      questionIds: ['D1-001', 'D1-003', 'D1-002'], domainId: 'D1', index: 1, answers: [{ isCorrect: true }],
    }))
    const { result } = renderHook(() => useQuiz())
    act(() => result.current.resume())
    expect(result.current.quiz).toMatchObject({ questions: [{ id: 'gh900-study-D1-003' }, { id: 'gh900-study-D1-002' }], answers: [], index: 0 })
  })

  it('回答履歴からの単問演習で別の中断中の演習を上書きしない', () => {
    const { result, rerender } = renderHook((drill: boolean) => useQuiz(drill), { initialProps: false })
    act(() => result.current.start('模擬試験', questions.slice(0, 2), 'exam'))
    act(() => result.current.exit())
    act(() => result.current.start('ケース', cases))
    act(() => result.current.answer([0], 'sure'))
    act(() => result.current.exit())
    rerender(true)
    act(() => result.current.start('単問', [questions[0]]))
    act(() => result.current.answer([1], 'sure'))
    act(() => result.current.next())
    expect(readSession()?.title).toBe('ケース')
    expect(readSession(true)?.title).toBe('模擬試験')
    expect(loadProgress().history[0].title).toBe('単問')
  })

  it('破損した保存データを上書きせず、メモリー上で学習を継続できる', () => {
    localStorage.setItem('gh900-learning-v2', 'invalid')
    const { result } = renderHook(() => useQuiz())
    act(() => result.current.start('ケース', cases))
    act(() => result.current.answer([1], 'sure'))
    expect(result.current.warning).toBeTruthy()
    expect(result.current.quiz?.answers[0].isCorrect).toBe(false)
    expect(localStorage.getItem('gh900-learning-v2')).toBe('invalid')
  })
})
