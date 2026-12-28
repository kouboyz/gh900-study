import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addAnswer, emptyProgress, makeAnswer, questions, type Progress, type Question } from '../study'
import { byDomain, DomainConnections, KnowledgeBranch } from './Branches'

const day = 24 * 60 * 60 * 1000
const correct = (q: Question, date: number) => makeAnswer(q, q.answers ?? [q.answer], 'sure', date)

function confirm(progress: Progress, q: Question) {
  return addAnswer(addAnswer(progress, correct(q, 0)), correct(q, day))
}

describe('学習の定着を表す枝', () => {
  it('初回の正解では葉が付かず、全問定着すると両画面の枝先だけに葉が付く', () => {
    const artwork = (progress: Progress) => <>
      <KnowledgeBranch progress={progress} />
      <DomainConnections progress={progress} />
    </>
    const first = questions.map(q => correct(q, 0)).reduce(addAnswer, emptyProgress())
    const { container, rerender } = render(artwork(first))
    expect(container.querySelector('.branch-leaf')).toBeNull()
    expect(container.querySelector('path.confirmedLater')).toBeNull()

    rerender(artwork(questions.map(q => correct(q, day)).reduce(addAnswer, first)))
    expect(container.querySelectorAll('.knowledge-branch .branch-leaf')).toHaveLength(10)
    expect(container.querySelectorAll('.knowledge-branch circle.confirmedLater')).toHaveLength(9)
    expect(container.querySelectorAll('.domain-connections .branch-leaf')).toHaveLength(10)
    expect(container.querySelectorAll('.domain-connections circle')).toHaveLength(14)
  })

  it('同数なら線だけを変え、定着が単独で最多の分野にだけ葉を付ける', () => {
    const [a, b, c] = byDomain[6]
    let progress = confirm(emptyProgress(), a)
    progress = addAnswer(progress, correct(b, 0))
    const { container, rerender } = render(<DomainConnections progress={progress} />)
    expect(container.querySelectorAll('path.confirmedLater')).toHaveLength(2)
    expect(container.querySelector('.branch-leaf')).toBeNull()

    progress = confirm(progress, c)
    rerender(<DomainConnections progress={progress} />)
    expect(container.querySelectorAll('.branch-leaf')).toHaveLength(2)

    progress = addAnswer(progress, makeAnswer(a, [a.answer], 'unsure', 2 * day))
    rerender(<DomainConnections progress={progress} />)
    expect(container.querySelector('.branch-leaf')).toBeNull()
  })

  it.each([
    ['ホーム', KnowledgeBranch],
    ['分野別', DomainConnections],
  ] as const)('%sでは全体の定着率が108/156を超えると定着した線だけに色味を残す', (_, Artwork) => {
    const boundary = Math.floor(questions.length * 108 / 156)
    const before = questions.slice(0, boundary).reduce(confirm, emptyProgress())
    const { container, rerender } = render(<Artwork progress={before} />)
    const tinted = 'path.confirmedLater[stroke^="url(#"]'
    expect(container.querySelector('path.confirmedLater')).toBeInTheDocument()
    expect(container.querySelector(tinted)).toBeNull()

    const after = confirm(before, questions[boundary])
    const [a, b] = questions.slice(boundary + 1)
    const mixed = addAnswer(addAnswer(after, correct(a, 0)), { ...correct(b, 0), confidence: 'unsure' })
    rerender(<Artwork progress={mixed} />)
    expect(container.querySelector(tinted)).toBeInTheDocument()
    expect(container.querySelector('path.learning')).toHaveAttribute('stroke', 'var(--learning)')
    expect(container.querySelector('path.needsReview')).toHaveAttribute('stroke', 'var(--needsReview)')

    const complete = questions.slice(boundary + 1).reduce(confirm, after)
    rerender(<Artwork progress={complete} />)
    expect(container.querySelector('.learning, .needsReview')).toBeNull()
    const paths = container.querySelectorAll(tinted)
    expect(paths.length).toBeGreaterThan(0)
    const gradients = Array.from(container.querySelectorAll('linearGradient'), g => `url(#${g.id})`)
    for (const path of paths) expect(gradients).toContain(path.getAttribute('stroke'))
  })
})
