import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadProgress, makeAnswer, questions } from '../study'
import { useQuiz } from './useQuiz'
import { readSession } from './useQuizSession'

const cases = questions.slice(250, 253)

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
      act(() => result.current.answer([i === 1 ? (q.answer + 1) % 4 : q.answer], i ? 'sure' : 'unsure'))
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
    act(() => result.current.start('模擬試験', exam, true))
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

  it('模擬試験の解説から再開し、完了後も中断中のケースを残す', () => {
    const { result, unmount } = renderHook(() => useQuiz())
    act(() => result.current.start('ケース', cases))
    act(() => result.current.answer([0], 'sure'))
    act(() => result.current.next())
    act(() => result.current.exit())
    act(() => result.current.start('模擬試験', [questions[0]], true))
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
    act(() => result.current.start('模擬試験', questions.slice(0, 2), true))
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
