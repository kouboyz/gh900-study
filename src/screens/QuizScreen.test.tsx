import { fireEvent, render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import { addAnswer, emptyProgress, makeAnswer, questions, type Question } from '../study'
import { QuizScreen } from './QuizScreen'
import { SummaryScreen } from './SummaryScreen'

const cases = questions.filter(q => q.caseStudy?.topicID === 'collaboration')
const progress = emptyProgress()
const button = (name: string | RegExp) => screen.getByRole('button', { name })

function initialProps(pool: Question[]) {
  return {
    questions: pool, title: '演習', index: 0, answers: [], progress,
    onAnswer: vi.fn(), onNext: vi.fn(), onExit: vi.fn(),
  }
}

it('requires a choice and confidence, then shows the case rationale and next change', () => {
  const props = initialProps(cases)
  const { rerender } = render(<QuizScreen {...props} />)
  expect(button('回答を確定')).toBeDisabled()
  fireEvent.click(button('A Issue'))
  expect(button('回答を確定')).toBeDisabled()
  fireEvent.click(button('迷った'))
  fireEvent.click(button('回答を確定'))
  expect(props.onAnswer).toHaveBeenCalledWith([0], 'unsure')

  const answer = makeAnswer(cases[0], [0], 'unsure', 1)
  rerender(<QuizScreen {...props} answers={[answer]} progress={addAnswer(progress, answer)} />)
  expect(screen.getByRole('heading', { name: /正解です.*正解は Issue/ })).toHaveFocus()
  expect(screen.getByText(cases[0].caseStudy!.decidingFactor)).toBeVisible()
  expect(screen.getByText('迷った問題として、復習に追加しました。')).toBeVisible()
  expect(screen.getByText(/次の問題：/)).toHaveTextContent(cases[1].caseStudy!.changeFromPrevious!)
  fireEvent.click(screen.getByText('機能の使い分け'))
  expect(screen.getByText(cases[0].caseStudy!.comparisons[1].condition)).toBeVisible()
  fireEvent.click(button('次のケースへ'))
  expect(props.onNext).toHaveBeenCalledTimes(1)
})

it('keeps multiple selections visible and distinguishes extra and missed choices', () => {
  const q = questions.find(item => item.id === 'gh900-study-D1-025')!
  const props = initialProps([q])
  const { rerender } = render(<QuizScreen {...props} />)
  fireEvent.click(button('A uncommitted'))
  fireEvent.click(button('C staged'))
  fireEvent.click(button('A uncommitted'))
  expect(screen.getByText('1件選択中')).toBeVisible()
  fireEvent.click(button('A uncommitted'))
  fireEvent.click(button('自信がある'))
  fireEvent.click(button('2件の回答を確定'))
  expect(props.onAnswer).toHaveBeenCalledWith([2, 0], 'sure')

  const answer = makeAnswer(q, [2, 0], 'sure', 2)
  rerender(<QuizScreen {...props} answers={[answer]} progress={addAnswer(progress, answer)} />)
  expect(screen.getByRole('heading', { name: /不正解です.*正解は C・E・F/ })).toHaveFocus()
  expect(button(/uncommitted、誤って選択/)).toBeDisabled()
  expect(button(/staged、正しく選択/)).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getAllByText('選び忘れ')).toHaveLength(2)
  fireEvent.click(button('学習結果を見る'))
  expect(props.onNext).toHaveBeenCalledTimes(1)
})

it('limits review to the current session and includes hesitant correct answers', () => {
  const answers = [
    makeAnswer(cases[0], [0], 'unsure', 1),
    makeAnswer(cases[1], [0], 'sure', 2),
    makeAnswer(cases[2], [cases[2].answer], 'sure', 3),
  ]
  const prior = addAnswer(progress, makeAnswer(questions[0], [0], 'unsure', 0))
  const session = { title: 'ケース', date: 3, answers }
  const onReview = vi.fn()
  render(<SummaryScreen session={session} questions={cases} progress={answers.reduce(addAnswer, prior)}
    onHome={vi.fn()} onRetry={vi.fn()} onReview={onReview} />)

  expect(screen.getByText('正答率 67%')).toBeVisible()
  const matrix = screen.getByRole('table', { name: '自信と正誤' })
  expect(within(matrix).getAllByText('復習')).toHaveLength(2)
  const rows = document.querySelectorAll('details')
  expect(rows).toHaveLength(2)
  expect(rows[0]).toHaveTextContent('不正解（自信あり）')
  expect(rows[1]).toHaveTextContent('迷って正解')
  fireEvent.click(button('2問を復習する'))
  expect(onReview).toHaveBeenCalledTimes(1)
})

it('offers replay and a return to question history when a drill needs no review', () => {
  const q = questions[0]
  const answer = makeAnswer(q, [q.answer], 'sure', 7)
  const onRetry = vi.fn()
  const onHome = vi.fn()
  render(<SummaryScreen session={{ title: q.domain, date: 7, answers: [answer] }}
    questions={[q]} progress={addAnswer(progress, answer)} onHome={onHome}
    onReview={vi.fn()} onRetry={onRetry} returnTitle="回答履歴に戻る" />)
  expect(screen.queryByText('復習する問題')).not.toBeInTheDocument()
  expect(screen.getByText('正答率 100%')).toBeVisible()
  fireEvent.click(button('もう一度解く'))
  expect(onRetry).toHaveBeenCalledTimes(1)
  fireEvent.click(button('回答履歴に戻る'))
  expect(onHome).toHaveBeenCalledTimes(1)
})
