import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import { addAnswer, emptyProgress, makeAnswer, questions, type Question } from '../study'
import { QuizScreen } from './QuizScreen'
import { SummaryScreen } from './SummaryScreen'

const first = questions.find(q => q.caseStudy && !q.caseStudy.previousCaseID)!
const second = questions.find(q => q.caseStudy?.previousCaseID === first.id)!
const third = questions.find(q => q.caseStudy?.previousCaseID === second.id)!
const cases = [first, second, third]
const single = questions.find(q => !q.caseStudy && !q.answers)!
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
  const item = first.caseStudy!
  const letter = String.fromCharCode(65 + first.answer)
  const { rerender } = render(<QuizScreen {...props} />)
  expect(screen.getByText('4択から1つ選択')).toBeVisible()
  expect(button('回答を確定')).toBeDisabled()
  fireEvent.click(button(letter + ' ' + first.choices[first.answer]))
  expect(button('回答を確定')).toBeDisabled()
  fireEvent.click(button('迷った'))
  fireEvent.click(button('回答を確定'))
  expect(props.onAnswer).toHaveBeenCalledWith([first.answer], 'unsure')

  const answer = makeAnswer(first, [first.answer], 'unsure', 1)
  rerender(<QuizScreen {...props} answers={[answer]} progress={addAnswer(progress, answer)} />)
  expect(screen.getByRole('heading', { name: new RegExp('正解です.*正解は ' + letter) })).toHaveFocus()
  expect(screen.queryByText('あなたの回答')).not.toBeInTheDocument()
  expect(screen.getByText(first.choices[first.answer], { selector: 'p' })).toBeVisible()
  expect(screen.getByText(item.decidingFactor)).toBeVisible()
  expect(screen.getByRole('link')).toHaveAttribute('href', first.source!.url)
  expect(screen.getByText('迷った問題として、復習に追加しました。')).toBeVisible()
  expect(screen.getByText(/次の問題：/)).toHaveTextContent(second.caseStudy!.changeFromPrevious!)
  fireEvent.click(screen.getByText('機能の使い分け'))
  expect(screen.getByText(item.comparisons.find(c => c.choice === item.contrastWith)!.condition)).toBeVisible()
  fireEvent.click(button('次のケースへ'))
  expect(props.onNext).toHaveBeenCalledTimes(1)
})

it('解説を再開したときも正誤の見出しにフォーカスし、正解の選択肢を一度だけ表示する', () => {
  const answer = makeAnswer(single, [single.answer], 'sure', 1)
  render(<QuizScreen {...initialProps([single])} answers={[answer]} progress={addAnswer(progress, answer)} />)
  expect(screen.getByRole('heading', { name: /正解です/ })).toHaveFocus()
  expect(screen.getByText(single.choices[single.answer])).toBeVisible()
  expect(screen.getByText(single.explanation)).toBeVisible()
})

it('ページ全体をスクロールする横向き表示でも、解説と次の問題を先頭から表示する', () => {
  const props = initialProps(cases)
  const answer = makeAnswer(first, [first.answer], 'sure', 1)
  const scrollTo = vi.fn()
  vi.stubGlobal('scrollY', 457)
  vi.stubGlobal('scrollTo', scrollTo)
  try {
    const { rerender } = render(<QuizScreen {...props} answers={[answer]} />)
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    expect(screen.getByRole('heading', { name: /正解です/ })).toHaveFocus()
    scrollTo.mockClear()
    rerender(<QuizScreen {...props} key={1} index={1} answers={[answer]} />)
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    expect(screen.getByRole('heading', { name: 'ケース 2 / 3' })).toHaveFocus()
  } finally {
    vi.unstubAllGlobals()
  }
})

it('shows a scroll hint only while the end of the choices is out of view', () => {
  const props = initialProps([single])
  let reportVisibility: (visible: boolean) => void
  const disconnect = vi.fn()
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      reportVisibility = isIntersecting => callback([{ isIntersecting }])
    }
    observe = vi.fn()
    disconnect = disconnect
  })
  try {
    const { rerender } = render(<QuizScreen {...props} />)
    act(() => reportVisibility(false))
    expect(screen.getByText(/下に選択肢があります/)).toBeVisible()
    act(() => reportVisibility(true))
    expect(screen.queryByText(/下に選択肢があります/)).not.toBeInTheDocument()
    act(() => reportVisibility(false))
    const answer = makeAnswer(single, [single.answer], 'sure', 1)
    rerender(<QuizScreen {...props} answers={[answer]} progress={addAnswer(progress, answer)} />)
    expect(disconnect).toHaveBeenCalled()
    expect(screen.queryByText(/下に選択肢があります/)).not.toBeInTheDocument()
    act(() => reportVisibility(false))
    expect(screen.getByText(/下に続きがあります/)).toBeVisible()
    act(() => reportVisibility(true))
    expect(screen.queryByText(/下に続きがあります/)).not.toBeInTheDocument()
  } finally {
    vi.unstubAllGlobals()
  }
})

it('keeps multiple selections visible and distinguishes extra and missed choices', () => {
  const q = questions.find(item => item.id === 'gh900-study-D1-025')!
  const props = initialProps([q])
  const { rerender } = render(<QuizScreen {...props} />)
  fireEvent.click(button('A uncommitted'))
  fireEvent.click(button('C staged'))
  fireEvent.click(button('A uncommitted'))
  expect(screen.getByText('6択から3つ選択')).toBeVisible()
  expect(button(/回答を確定/)).toHaveTextContent('1/3件選択中')
  fireEvent.click(button('A uncommitted'))
  fireEvent.click(button('自信がある'))
  fireEvent.click(button(/回答を確定.*2\/3件選択中/))
  expect(props.onAnswer).toHaveBeenCalledWith([2, 0], 'sure')

  const answer = makeAnswer(q, [2, 0], 'sure', 2)
  rerender(<QuizScreen {...props} answers={[answer]} progress={addAnswer(progress, answer)} />)
  expect(screen.getByRole('heading', { name: /不正解です.*正解は C・E・F/ })).toHaveFocus()
  expect(screen.getByText(q.explanation)).toAppearBefore(button(/uncommitted、誤って選択/))
  expect(button(/uncommitted、誤って選択/)).toBeDisabled()
  expect(button(/staged、正しく選択/)).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getAllByText('選び忘れ')).toHaveLength(2)
  fireEvent.click(button('学習結果を見る'))
  expect(props.onNext).toHaveBeenCalledTimes(1)
})

it('limits review to the current session and includes hesitant correct answers', () => {
  const answers = [
    makeAnswer(first, [first.answer], 'unsure', 1),
    makeAnswer(second, [second.caseStudy!.contrastWith], 'sure', 2),
    makeAnswer(third, [third.answer], 'sure', 3),
  ]
  const session = { title: 'ケース', date: 3, answers }
  const onReview = vi.fn()
  render(<SummaryScreen session={session} questions={cases}
    onHome={vi.fn()} onRetry={vi.fn()} onReview={onReview} />)

  expect(screen.getByText('正答率 67%')).toBeVisible()
  const matrix = screen.getByRole('table', { name: '自信と正誤' })
  expect(within(matrix).getAllByText('復習')).toHaveLength(2)
  const rows = document.querySelectorAll('details')
  expect(rows).toHaveLength(2)
  expect(rows[0]).toHaveTextContent('不正解（自信あり）')
  expect(rows[1]).toHaveTextContent('迷って正解')
  for (const [i, q] of [second, first].entries()) {
    const summary = rows[i].querySelector('summary')!
    expect(summary).toHaveTextContent('解説を見る')
    expect(summary).not.toHaveTextContent(q.choices[q.answer])
    expect(within(rows[i]).getByText(q.choices[q.answer])).not.toBeVisible()
  }
  fireEvent.click(rows[0].querySelector('summary')!)
  const detail = within(rows[0].querySelector('div')!)
  expect(within(rows[0]).getByText(second.caseStudy!.situation)).toBeVisible()
  expect(detail.getByRole('link')).toHaveAttribute('href', second.source!.url)
  expect(detail.getByText(second.prompt)).toBeVisible()
  expect(detail.getByText(second.choices[second.answer])).toBeVisible()
  expect(detail.getByText(second.explanation)).toBeVisible()
  fireEvent.click(button('間違えた1問を復習する'))
  expect(onReview).toHaveBeenCalledWith('mistakes')
  fireEvent.click(button('まとめて2問を復習する'))
  expect(onReview).toHaveBeenCalledWith('all')
})

it.each([
  { choice: single.answer, label: '迷った1問を復習する', scope: 'all' },
  { choice: (single.answer + 1) % single.choices.length, label: '間違えた1問を復習する', scope: 'mistakes' },
])('対象が1種類のときは「$label」だけを表示する', ({ choice, label, scope }) => {
  const onReview = vi.fn()
  const answer = makeAnswer(single, [choice], 'unsure', 1)
  render(<SummaryScreen session={{ title: single.domain, date: 1, answers: [answer] }} questions={[single]}
    onHome={vi.fn()} onReview={onReview} onRetry={vi.fn()} />)
  expect(screen.getAllByRole('button', { name: /問を復習する/ })).toHaveLength(1)
  fireEvent.click(button(label))
  expect(onReview).toHaveBeenCalledWith(scope)
})

it('offers replay without adding a confident correct answer to review after 24 hours', () => {
  const answer = makeAnswer(single, [single.answer], 'sure', 0)
  const onRetry = vi.fn()
  const onHome = vi.fn()
  render(<SummaryScreen session={{ title: single.domain, date: 86400000, answers: [answer] }}
    questions={[single]} onHome={onHome}
    onReview={vi.fn()} onRetry={onRetry} returnTitle="回答履歴に戻る" />)
  expect(screen.queryByText('復習する問題')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /問を復習する/ })).not.toBeInTheDocument()
  expect(screen.getByText('今回は、すべて自信を持って正解しました。')).toBeVisible()
  expect(screen.getByText('正答率 100%')).toBeVisible()
  fireEvent.click(button('もう一度解く'))
  expect(onRetry).toHaveBeenCalledTimes(1)
  fireEvent.click(button('回答履歴に戻る'))
  expect(onHome).toHaveBeenCalledTimes(1)
})

it('模試の目標正答率を示し、開いた復習項目に設問を重複させず公式資料を表示する', () => {
  const answer = makeAnswer(single, [single.answer], 'unsure', 1)
  render(<SummaryScreen session={{ title: '模擬試験', date: 1, answers: [answer] }}
    questions={[single]} isMockExam onHome={vi.fn()} onReview={vi.fn()} onRetry={vi.fn()} />)
  expect(screen.getByText('目標正答率70%を達成しました。')).toBeVisible()
  const row = document.querySelector('details')!
  const scroll = vi.fn()
  row.scrollIntoView = scroll
  fireEvent.click(row.querySelector('summary')!)
  fireEvent(row, new Event('toggle'))
  expect(scroll).toHaveBeenCalledWith({ block: 'start' })
  expect(within(row).getByText(single.prompt)).toBeVisible()
  expect(within(row).getByRole('link')).toHaveAttribute('href', single.source!.url)
  expect(within(row).queryByText(/選んだ回答/)).not.toBeInTheDocument()
})

it.each([
  { resume: false, bottom: 500 },
  { resume: false, bottom: 1200 },
  { resume: true, bottom: 500 },
  { resume: true, bottom: 1200 },
])('解説の長さにかかわらず問題文から表示する（再開=$resume、末尾=$bottom）', ({ resume, bottom }) => {
  const props = initialProps([single])
  const answer = makeAnswer(single, [single.answer], 'sure', 1)
  const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.matches('.exercise-scroll')) return new DOMRect(0, 0, 360, 600)
    if (this.matches('.quiz-insight')) return new DOMRect(0, bottom - 60, 360, 60)
    return new DOMRect(0, 160, 360, 40)
  })
  const original = HTMLElement.prototype.scrollIntoView
  const scrollIntoView = vi.fn()
  HTMLElement.prototype.scrollIntoView = scrollIntoView
  try {
    const feedback = <QuizScreen {...props} answers={[answer]} />
    if (resume) {
      render(feedback)
    } else {
      const { rerender } = render(<QuizScreen {...props} />)
      screen.getByRole('region', { name: '問題文と選択肢' }).scrollTop = 300
      rerender(feedback)
    }
    const region = screen.getByRole('region', { name: '回答と解説' })
    const verdict = within(region).getByRole('heading', { name: /正解です/ })
    expect(within(region).getByText(single.prompt)).toAppearBefore(verdict)
    expect(region.scrollTop).toBe(0)
    expect(verdict).toHaveFocus()
    expect(scrollIntoView).not.toHaveBeenCalled()
  } finally {
    rect.mockRestore()
    HTMLElement.prototype.scrollIntoView = original
  }
})
