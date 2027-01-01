import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addAnswer, emptyProgress, makeAnswer, questions, type Progress, type Question } from '../study'
import { byDomain, DomainShells, StudyBoat } from './ProgressArt'

const day = 24 * 60 * 60 * 1000
const correct = (q: Question, date: number) => makeAnswer(q, q.answers ?? [q.answer], 'sure', date)

function confirm(progress: Progress, q: Question) {
  return addAnswer(addAnswer(progress, correct(q, 0)), correct(q, day))
}

describe('学習の定着を表すヨットと貝殻', () => {
  it('初回の正解と全問定着でホームのヨットと7分野すべての貝殻の色が変わる', () => {
    const artwork = (progress: Progress) => <>
      <StudyBoat progress={progress} />
      <DomainShells progress={progress} />
    </>
    const first = questions.map(q => correct(q, 0)).reduce(addAnswer, emptyProgress())
    const { container, rerender } = render(artwork(first))
    expect(container.querySelector('.study-boat .boat-stripe')).toHaveAttribute('fill', 'var(--learning)')
    expect(container.querySelectorAll('.study-boat path.learning')).toHaveLength(22)
    expect(container.querySelectorAll('.domain-shells .shell[color="var(--learning)"]')).toHaveLength(7)
    expect(container.querySelector('path.confirmedLater')).toBeNull()

    rerender(artwork(questions.map(q => correct(q, day)).reduce(addAnswer, first)))
    expect(container.querySelector('.study-boat .boat-stripe')).toHaveAttribute('fill', 'var(--confirmedLater)')
    expect(container.querySelectorAll('.study-boat path.confirmedLater')).toHaveLength(22)
    expect(container.querySelectorAll('.domain-shells .shell[color="var(--confirmedLater)"]')).toHaveLength(7)
    expect(container.querySelector('.learning, .needsReview')).toBeNull()
  })

  it('同数なら学習中を優先し、定着が単独で最多の分野だけ貝殻を定着色にする', () => {
    const [a, b, c] = byDomain[6]
    let progress = confirm(emptyProgress(), a)
    progress = addAnswer(progress, correct(b, 0))
    const { container, rerender } = render(<DomainShells progress={progress} />)
    const confirmed = '.shell[color="var(--confirmedLater)"]'
    expect(container.querySelectorAll('path.confirmedLater')).toHaveLength(5)
    expect(container.querySelector(confirmed)).toBeNull()
    expect(container.querySelectorAll('.shell[color="var(--learning)"]')).toHaveLength(1)

    progress = confirm(progress, c)
    rerender(<DomainShells progress={progress} />)
    expect(container.querySelectorAll(confirmed)).toHaveLength(1)

    progress = addAnswer(progress, makeAnswer(a, [a.answer], 'unsure', 2 * day))
    rerender(<DomainShells progress={progress} />)
    expect(container.querySelector(confirmed)).toBeNull()
  })

  it('分野別では回答した分野の線だけを、その分野の問題数に応じて塗る', () => {
    const { container, rerender } = render(<DomainShells progress={emptyProgress()} />)
    const paths = (selector: string) =>
      new Set(Array.from(container.querySelectorAll(selector), p => p.getAttribute('d')))
    const shells = () => container.querySelectorAll('.shell')
    expect(shells()).toHaveLength(byDomain.length)
    const remaining = paths('path.track')
    for (const [index, group] of byDomain.entries()) {
      const [a, b] = group
      const first = addAnswer(emptyProgress(), makeAnswer(a, a.answers ?? [a.answer], 'sure', 0))
      const progress = addAnswer(first, makeAnswer(b, b.answers ?? [b.answer], 'unsure', 0))
      rerender(<DomainShells progress={progress} />)
      const learning = paths('path.learning')
      expect(learning.size).toBe(5)
      expect(container.querySelector('.shell[color="var(--learning)"]')).toBe(shells()[index])
      expect(container.querySelectorAll('.shell[color="var(--learning)"]')).toHaveLength(1)
      expect(learning).toEqual(paths('path.needsReview'))
      for (const d of learning) expect(remaining.delete(d)).toBe(true)
      for (const p of container.querySelectorAll('path.learning, path.needsReview')) {
        const length = p.getAttribute('stroke-dasharray')!.split(' ')[2]
        expect(Number(length)).toBeCloseTo(1 / group.length)
      }
    }
    expect(remaining.size).toBe(0)
  })

  it.each([
    ['ホーム', StudyBoat],
    ['分野別', DomainShells],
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
