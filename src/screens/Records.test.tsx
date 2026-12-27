import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addAnswer, completeSession, emptyProgress, makeAnswer, questions } from '../study'
import { RecordDetail, Records } from './Records'

const now = new Date(2026, 2, 11, 12).getTime()
const firstDay = new Date(2026, 2, 5).getTime()
const question = questions[0]
const correct = makeAnswer(question, [question.answer], 'sure', now)
const uncertain = makeAnswer(question, [question.answer], 'unsure', now - 100)
const session = { date: now, title: '復習', answers: [uncertain] }
const callbacks = () => ({ open: vi.fn(), back: vi.fn(), close: vi.fn(), practice: vi.fn() })

describe('記録', () => {
  it('counts attempts once across seven local dates, including retries but excluding future answers', () => {
    const progress = completeSession(emptyProgress(), session)
    progress.attempts[question.id] = [
      { ...correct, date: firstDay - 1 },
      { ...correct, date: firstDay },
      { ...uncertain, isCorrect: false },
      correct,
      { ...correct, date: now + 1 },
    ]
    const open = vi.fn()
    render(<Records open={open} progress={progress} now={now} />)
    expect(screen.getByText('3')).toBeVisible()
    expect(screen.getByText('67%')).toBeVisible()
    const days = screen.getAllByRole('img')
    expect(days).toHaveLength(7)
    expect(days[0]).toHaveAccessibleName(/回答1問、正解1問/)
    expect(days[6]).toHaveAccessibleName(/回答2問、正解1問/)
    fireEvent.click(screen.getByRole('button', { name: /1問中1問正解/ }))
    expect(open).toHaveBeenCalledWith({ kind: 'session', session })
    fireEvent.click(screen.getByRole('button', { name: /回答履歴を見る/ }))
    expect(open).toHaveBeenCalledWith({ kind: 'answers' })
  })

  it('keeps the session snapshot distinct from the latest attempt and permits single-question practice', () => {
    const progress = addAnswer(addAnswer(emptyProgress(), uncertain), correct)
    const props = { ...callbacks(), progress, now }
    const view = render(<RecordDetail {...props} detail={{ kind: 'session', session }} />)
    fireEvent.click(screen.getByRole('button', { name: /迷って正解/ }))
    const detail = { kind: 'question' as const, id: question.id }
    expect(props.open).toHaveBeenCalledWith(detail)
    view.rerender(<RecordDetail {...props} detail={detail} />)
    expect(screen.getByText('学習中')).toBeVisible()
    expect(screen.getByText('2件')).toBeVisible()
    const latest = document.querySelector<HTMLElement>('.rec-past-choice')!
    expect(within(latest).getByText(question.choices[question.answer])).not.toBeVisible()
    fireEvent.click(within(latest).getByText('選んだ回答'))
    expect(within(latest).getByText(question.choices[question.answer])).toBeVisible()
    expect(screen.getByText('次の確認の目安')).toBeVisible()
    fireEvent.click(screen.getByText('解答と解説を見る'))
    expect(screen.getByText(question.explanation)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'この問題を解く' }))
    expect(props.practice).toHaveBeenCalledWith(question)
  })

  it('separates repeated answers in reverse time order and opens the selected question', () => {
    const progress = addAnswer(addAnswer(emptyProgress(), uncertain), correct)
    const props = { ...callbacks(), progress, now }
    render(<RecordDetail {...props} detail={{ kind: 'answers' }} />)
    const [, latest, prior] = screen.getAllByRole('button')
    expect(latest).toHaveTextContent('正解（自信あり）')
    expect(prior).toHaveTextContent('迷って正解')
    fireEvent.click(prior)
    expect(props.open).toHaveBeenCalledWith({ kind: 'question', id: question.id })
  })

  it('does not fabricate dated attempts or accuracy from legacy progress', () => {
    const progress = emptyProgress()
    progress.legacy[question.id] = true
    const props = { ...callbacks(), progress, now }
    const view = render(<Records {...props} />)
    expect(screen.getByText('—')).toBeVisible()
    view.rerender(<RecordDetail {...props} detail={{ kind: 'question', id: question.id }} />)
    expect(screen.getByText('0件')).toBeVisible()
    expect(screen.getByText('以前の回答には詳しい履歴がありません。')).toBeVisible()
    expect(screen.queryByText('次の確認の目安')).not.toBeInTheDocument()
  })

  it('filters by retention state and keeps the filter on back', () => {
    const props = { ...callbacks(), progress: addAnswer(emptyProgress(), uncertain), now }
    const detail = { kind: 'retention' as const }
    const view = render(<RecordDetail {...props} detail={detail} />)
    const filters = () => within(screen.getByRole('group', { name: '問題の状態で絞り込み' }))
    fireEvent.click(filters().getByRole('button', { name: '定着を確認' }))
    expect(screen.getByText('この状態の問題はありません。')).toBeVisible()
    fireEvent.click(filters().getByRole('button', { name: '要復習' }))
    fireEvent.click(screen.getByText(question.prompt))
    expect(props.open).toHaveBeenCalledWith({ kind: 'question', id: question.id })
    view.rerender(<RecordDetail {...props} detail={{ kind: 'question', id: question.id }} />)
    fireEvent.click(screen.getByRole('button', { name: '一覧へ' }))
    expect(props.back).toHaveBeenCalledOnce()
    expect(props.close).not.toHaveBeenCalled()
    view.rerender(<RecordDetail {...props} detail={detail} />)
    expect(filters().getByRole('button', { name: '要復習' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(questions[1].prompt)).not.toBeInTheDocument()
    expect(screen.getByText(question.prompt).closest('button')).toHaveFocus()
  })
})
