import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addAnswer, emptyProgress, makeAnswer, questions } from '../study'
import { HomeScreen } from './HomeScreen'

const day = 24 * 60 * 60 * 1000
const cases = questions.filter(q => q.caseStudy)
const collab = cases.slice(0, 3)

describe('タブと演習の開始', () => {
  const props = () => ({
    tab: 0, progress: emptyProgress(), now: 0, start: vi.fn(), open: vi.fn(), mockExam: vi.fn(), select: vi.fn(),
  })

  it.each([0, 1, 2])('タブ %i の見出しにアプリ名を表示する', tab => {
    render(<HomeScreen {...props()} tab={tab} />)
    expect(screen.getByRole('heading', { level: 1, name: 'GH-900 Study' })).toBeVisible()
  })

  it.each([0, 1, 2])('タブ %i のフッターに著作権を表示し、作者の個人サイトを別タブで開く', tab => {
    render(<HomeScreen {...props()} tab={tab} />)
    const footer = screen.getByRole('contentinfo')
    expect(footer).toHaveTextContent(/^© 2026 kouboyz$/)
    const link = within(footer).getByRole('link', { name: /kouboyz/ })
    expect(link).toHaveAttribute('href', 'https://kouboyz.github.io/')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('ホームでは模擬試験を開始でき、対象のない復習と旧おすすめは表示しない', () => {
    const p = props()
    render(<HomeScreen {...p} />)
    expect(screen.queryByText('次のおすすめ')).not.toBeInTheDocument()
    expect(screen.getByText(/50問で/)).toBeVisible()
    expect(screen.queryByRole('button', { name: /問を復習する/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '模擬試験を始める' }))
    expect(p.mockExam).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: /定着の目安/ }))
    expect(p.open).toHaveBeenCalledWith({ kind: 'retention' })
  })

  it('ホームで学習のヒントを切り替え、演習を開始せずに分野を選びに行ける', () => {
    const p = props()
    render(<HomeScreen {...p} />)
    const next = screen.getByRole('button', { name: '次のヒント' })
    expect(screen.getByText(/24時間以上/)).toBeVisible()
    fireEvent.click(next)
    expect(screen.getByText(/状況に合わせて/)).toBeVisible()
    fireEvent.click(next)
    expect(screen.getByText(/「迷った」/)).toBeVisible()
    fireEvent.click(next)
    expect(screen.getByText(/24時間以上/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '分野別演習' }))
    expect(p.select).toHaveBeenCalledWith(1)
    expect(p.start).not.toHaveBeenCalled()
    expect(p.mockExam).not.toHaveBeenCalled()
  })

  it('中断中の模擬試験はメインボタンから再開し、通常演習の続きと区別する', () => {
    const p = props()
    const resume = { title: 'ケース', count: 2, total: 3, action: vi.fn() }
    const exam = { current: 12, total: 50, feedback: true }
    const view = render(<HomeScreen {...p} exam={exam} resume={resume} />)
    expect(screen.getByText(/12問目の解説から再開/)).toBeVisible()
    expect(screen.queryByText('模擬試験を始める')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '模擬試験を再開する' }))
    expect(p.mockExam).toHaveBeenCalledOnce()
    expect(resume.action).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /前回の続き/ }))
    expect(resume.action).toHaveBeenCalledOnce()
    view.rerender(<HomeScreen {...p} exam={{ ...exam, feedback: false }} />)
    expect(screen.getByText(/12問目から再開/)).toBeVisible()
    expect(screen.queryByText('前回の続き')).not.toBeInTheDocument()
  })

  it('復習があっても模擬試験を主操作に保ち、再確認を含めた件数と順序で復習する', () => {
    const p = props()
    const [a,b,c] = collab
    let progress = addAnswer(p.progress, makeAnswer(a, [a.answer], 'sure', 0))
    progress = addAnswer(progress, makeAnswer(b, [b.answer], 'unsure', day))
    progress = addAnswer(progress, makeAnswer(c, [(c.answer + 1) % 4], 'sure', day))
    render(<HomeScreen {...p} progress={progress} now={day} />)
    expect(screen.getByRole('button', { name: '模擬試験を始める' })).toHaveClass('primary')
    fireEvent.click(screen.getByRole('button', { name: '3問を復習する' }))
    expect(p.start).toHaveBeenCalledWith('復習', [c,b,a], 'review')
  })

  it('ケースで学ぶからテーマを選んで3ケースを開始する', () => {
    // jsdom has no native modal behavior.
    HTMLDialogElement.prototype.showModal ??= function () { this.open = true }
    HTMLDialogElement.prototype.close ??= function () { this.open = false }
    const p = props()
    render(<HomeScreen {...p} />)
    fireEvent.click(screen.getByRole('button', { name: 'ケースで学ぶ' }))
    fireEvent.click(screen.getByRole('button', { name: 'Issue・PR・Discussion' }))
    expect(p.start).toHaveBeenCalledWith('Issue・PR・Discussion', collab)
  })

  it('分野別に模擬試験を重複表示せず、全問・選択分野を開始し、キーとスワイプでタブを切り替える', () => {
    const p = props()
    render(<HomeScreen {...p} tab={1} />)
    for (const name of ['チームでの共同作業', 'セキュリティと管理']) {
      expect(screen.getByRole('button', { name: new RegExp('^' + name) })).toHaveTextContent(name)
    }
    fireEvent.click(screen.getByRole('button', { name: '全問演習' }))
    expect(p.start).toHaveBeenCalledWith('すべての問題', questions)
    fireEvent.click(screen.getByRole('button', { name: /GitとGitHubの基礎/ }))
    expect(p.start.mock.calls[1][1]).toHaveLength(65)
    expect(screen.queryByRole('button', { name: /模擬試験/ })).not.toBeInTheDocument()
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
