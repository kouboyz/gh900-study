import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addAnswer, byId, completeSession, countsFor, domains, emptyProgress, isAnswer, latestScore, loadProgress,
  makeAnswer, nextConfirmation, questions, reviewQuestions, saveProgress, sessionReview, stateFor,
} from './study'

const day = 24 * 60 * 60 * 1000
const [a, b, c, d, e] = questions
const sure = (date: number) => makeAnswer(a, [a.answer], 'sure', date)

describe('問題と採点', () => {
  it('7分野の基礎問題の後に5テーマのケースを並べる', () => {
    expect(byId.size).toBe(265)
    expect(questions).toHaveLength(265)
    expect(domains.map(domain => questions.filter(q => q.domain === domain).length))
      .toEqual([65, 30, 39, 39, 28, 41, 23])
    expect(questions.filter(q => q.answers)).toHaveLength(14)
    expect(questions.slice(0, 250).every(q => !q.caseStudy)).toBe(true)
    const cases = questions.slice(250)
    expect(cases.every(q => q.caseStudy)).toBe(true)
    expect(new Set(cases.map(q => q.caseStudy?.topicID)).size).toBe(5)
    expect(cases[0].id).toBe('case-collab-01')
    expect(byId.get('gh900-study-D3-039')?.answer).toBe(3)
  })

  it('複数選択は順序にかかわらず正答集合と完全一致した場合のみ正解', () => {
    const q = questions.find(q => q.choices.length === 6)!
    const correct = q.answers!
    const extra = q.choices.findIndex((_, i) => !correct.includes(i))
    const answer = makeAnswer(q, [...correct].reverse(), 'unsure', 100)
    expect(answer.isCorrect).toBe(true)
    expect(answer.choices).toEqual([...correct].sort())
    expect(makeAnswer(q, correct.slice(1), 'sure', 100).isCorrect).toBe(false)
    expect(makeAnswer(q, [...correct, extra], 'sure', 100).isCorrect).toBe(false)
    expect(() => makeAnswer(q, [], 'sure', 100)).toThrow()
    expect(() => makeAnswer(q, [-1], 'sure', 100)).toThrow()
  })
})

describe('復習と定着', () => {
  it('自信のある誤答、その他の誤答、迷った正解、再確認の順に出題する', () => {
    const progress = [
      sure(0),
      makeAnswer(b, [(b.answer + 1) % 4], 'unsure', 1),
      makeAnswer(c, [c.answer], 'unsure', 2),
      makeAnswer(d, [(d.answer + 1) % 4], 'sure', 3),
      makeAnswer(e, [(e.answer + 1) % 4], 'sure', 4),
    ].reduce(addAnswer, emptyProgress())
    expect(reviewQuestions(progress, day - 1)).toEqual([d, e, b, c])
    expect(reviewQuestions(progress, day)).toEqual([d, e, b, c, a])
    expect(reviewQuestions(progress, day, [b, e, d])).toEqual([e, d, b])
    expect(countsFor(progress, questions)).toEqual({
      learning: 1, confirmedLater: 0, needsReview: 4, unseen: 260,
    })
  })

  it('模試の復習はその回の誤答と迷った正解に限定し、同じ優先度では出題順を保つ', () => {
    const answers = [
      sure(0),
      makeAnswer(c, [c.answer], 'unsure', 1),
      makeAnswer(b, [(b.answer + 1) % 4], 'unsure', 2),
      makeAnswer(e, [(e.answer + 1) % 4], 'sure', 3),
      makeAnswer(d, [(d.answer + 1) % 4], 'sure', 4),
    ]
    const result = sessionReview({ title: '模擬試験', date: day, answers }, [a, c, b, e, d])
    expect(result.review).toEqual([e, d, b, c])
    expect(result.mistakes).toEqual([e, d, b])
  })

  it('旧版の誤答を迷った正解より先に出し、旧版の正解は再確認に含める', () => {
    const progress = emptyProgress()
    progress.legacy[a.id] = true
    progress.legacy[b.id] = false
    const next = addAnswer(progress, makeAnswer(c, [c.answer], 'unsure', 1))
    expect(reviewQuestions(next, 1)).toEqual([b, c, a])
  })

  it('24時間未満の再回答は起点を更新し、定着後の迷いは状態をリセットする', () => {
    let progress = addAnswer(emptyProgress(), sure(0))
    expect(nextConfirmation(progress, a.id)).toBe(day)
    progress = addAnswer(progress, sure(day - 1))
    progress = addAnswer(progress, sure(day))
    expect(stateFor(progress, a.id)).toBe('learning')
    expect(nextConfirmation(progress, a.id)).toBe(day * 2)
    progress = addAnswer(progress, sure(day * 2))
    progress = addAnswer(progress, sure(day * 2 + 1))
    expect(stateFor(progress, a.id)).toBe('confirmedLater')
    expect(nextConfirmation(progress, a.id)).toBeNull()
    expect(reviewQuestions(progress, day * 10)).toEqual([])
    progress = addAnswer(progress, makeAnswer(a, [a.answer], 'unsure', day * 3))
    expect(stateFor(progress, a.id)).toBe('needsReview')
    progress = addAnswer(progress, sure(day * 4))
    expect(stateFor(progress, a.id)).toBe('learning')
  })

  it('端末の時刻が戻っても24時間経過とみなさない', () => {
    const progress = [sure(day), sure(0), sure(day)].reduce(addAnswer, emptyProgress())
    expect(nextConfirmation(progress, a.id)).toBe(day * 2)
  })
})

describe('ブラウザへの保存', () => {
  beforeEach(() => {
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('旧Web版の直近の正誤を残し、自信や回答日時を補完しない', () => {
    const source = JSON.stringify({
      'D1-001': { lastCorrect: true, attempts: 7, lastAnsweredAt: '2025-05-04' },
      'D1-002': { lastCorrect: false, attempts: 4 },
      deleted: { lastCorrect: false },
    })
    localStorage.setItem('gh900-history-v1', source)
    const progress = loadProgress()
    expect(progress.attempts).toEqual({})
    expect(progress.history).toEqual([])
    expect(progress.legacy).toEqual({ [a.id]: true, [b.id]: false })
    expect(nextConfirmation(progress, a.id)).toBeNull()
    expect(reviewQuestions(progress, 0)).toEqual([b, a])
    saveProgress(addAnswer(progress, sure(10)))
    expect(loadProgress().legacy).toEqual({ [b.id]: false })
    expect(localStorage.getItem('gh900-history-v1')).toBe(source)
    expect(reviewQuestions(loadProgress(), 10)).toEqual([b])
  })

  it('分野別正答率は旧版の記録も含め各問の最新回答のみを数える', () => {
    const progress = emptyProgress()
    progress.legacy[a.id] = false
    progress.legacy[b.id] = true
    const next = addAnswer(addAnswer(progress, sure(2)), makeAnswer(a, [1], 'sure', 3))
    expect(latestScore(next, [a, b, c])).toEqual({ answered: 2, accuracy: 50 })
    expect(latestScore(next, [c])).toEqual({ answered: 0, accuracy: null })
  })

  it('確定済み回答と完了履歴を区別し、完了履歴のみ最新30件に制限する', () => {
    let progress = addAnswer(emptyProgress(), sure(0))
    saveProgress(progress)
    expect(loadProgress().history).toEqual([])
    for (let i = 1; i <= 31; i++) {
      const answer = sure(i)
      progress = completeSession(addAnswer(progress, answer), { title: a.domain, date: i, answers: [answer] })
    }
    saveProgress(progress)
    const restored = loadProgress()
    expect(restored.history).toHaveLength(30)
    expect(restored.history[0].date).toBe(31)
    expect(restored.history[29].date).toBe(2)
    expect(restored.attempts[a.id]).toHaveLength(32)
  })

  it('壊れた回答や履歴の読み込みに失敗しても元データを上書きしない', () => {
    expect(isAnswer(sure(1))).toBe(true)
    for (const value of [null, { choices: [500] }, { date: 1e100 }, { confidence: 'none' }]) {
      const answer = value && { ...sure(1), ...value }
      expect(isAnswer(answer)).toBe(false)
      const raw = JSON.stringify({ ...emptyProgress(), attempts: { [a.id]: [answer] } })
      localStorage.setItem('gh900-learning-v2', raw)
      expect(() => loadProgress()).toThrow()
      expect(localStorage.getItem('gh900-learning-v2')).toBe(raw)
    }
  })
})
