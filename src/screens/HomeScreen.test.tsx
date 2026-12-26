import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addAnswer, emptyProgress, makeAnswer, questions } from '../study'
import { HomeScreen, recommendation } from './HomeScreen'

const day = 24 * 60 * 60 * 1000
const cases = questions.filter(q => q.caseStudy)
const collab = cases.slice(0, 3)

describe('次のおすすめ', () => {
  it('最初の3ケースから未回答のテーマに進み、すべて回答済みなら再挑戦できる', () => {
    let progress = emptyProgress()
    expect(recommendation(progress, 1).items).toEqual(collab)
    for (const q of cases) {
      progress = addAnswer(progress, makeAnswer(q, [q.answer], 'sure', 1))
      if (q === collab[2]) expect(recommendation(progress, 1).items).toEqual(cases.slice(3, 6))
    }
    expect(recommendation(progress, 1).title).toContain('もう一度')
    expect(recommendation(progress, 1).items).toEqual(collab)
    expect(recommendation(progress, day + 1).action).toBe('15問を確認する')
  })

  it('復習と再確認が混在したとき、表示件数と出題内容を合わせる', () => {
    let progress = emptyProgress()
    const [a,b,c] = collab
    progress = addAnswer(progress, makeAnswer(a, [a.answer], 'sure', 0))
    progress = addAnswer(progress, makeAnswer(b, [b.answer], 'unsure', day))
    progress = addAnswer(progress, makeAnswer(c, [(c.answer + 1) % 4], 'sure', day))
    const next = recommendation(progress, day)
    expect(next.items).toEqual([c,b,a])
    expect(next.reason).toContain('不正解1問・迷って正解1問')
    expect(next.reason).toContain('再確認1問')
    expect(next.action).toBe('3問を復習する')
  })

  it('日時を特定できない旧版の正解には時間経過を表示しない', () => {
    const progress = emptyProgress()
    progress.legacy[questions[0].id] = true
    expect(recommendation(progress, day).title).toBe('前に正解した1問を確認')
  })
})

describe('タブと演習の開始', () => {
  const props = () => ({
    tab: 0, progress: emptyProgress(), now: 0, start: vi.fn(), open: vi.fn(), mockExam: vi.fn(), select: vi.fn(),
  })

  it('ホームからケースと回答履歴を開く', () => {
    const p = props()
    render(<HomeScreen {...p} />)
    fireEvent.click(screen.getByRole('button', { name: '3ケースを始める' }))
    expect(p.start).toHaveBeenCalledWith('Issue・PR・Discussion', collab)
    fireEvent.click(screen.getByRole('button', { name: /定着の目安/ }))
    expect(p.open).toHaveBeenCalledWith({ kind: 'retention' })
  })

  it('分野別から全問・選択分野・模擬試験を開始し、キーとスワイプでタブを切り替える', () => {
    const p = props()
    render(<HomeScreen {...p} tab={1} />)
    fireEvent.click(screen.getByRole('button', { name: '全問演習' }))
    expect(p.start).toHaveBeenCalledWith('すべての問題', questions)
    fireEvent.click(screen.getByRole('button', { name: /GitとGitHubの基礎/ }))
    expect(p.start.mock.calls[1][1]).toHaveLength(65)
    fireEvent.click(screen.getByRole('button', { name: /模擬試験/ }))
    expect(p.mockExam).toHaveBeenCalledOnce()
    fireEvent.keyDown(screen.getByRole('tab', { name: '分野別' }), { key: 'ArrowRight' })
    expect(p.select).toHaveBeenCalledWith(2)
    const panel = screen.getByRole('tabpanel')
    fireEvent.touchStart(panel, { touches: [{ clientX: 90, clientY: 200 }] })
    fireEvent.touchEnd(panel, { touches: [], changedTouches: [{ clientX: 220, clientY: 230 }] })
    expect(p.select).toHaveBeenCalledWith(0)
    fireEvent.touchStart(panel, { touches: [{ clientX: 90, clientY: 200 }] })
    fireEvent.touchEnd(panel, { touches: [], changedTouches: [{ clientX: 170, clientY: 50 }] })
    expect(p.select).toHaveBeenCalledTimes(2)
  })
})
