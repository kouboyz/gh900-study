import { QuestionSource } from './QuestionSource'
import { useCallback, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { stateFor, type Answer, type Confidence, type Progress, type Question } from '../study'
import { ExerciseFrame } from './ExerciseFrame'

type Props = {
  title: string
  questions: Question[]
  index: number
  answers: Answer[]
  progress: Progress
  warning?: string
  preservePractice?: boolean
  onAnswer: (choices: number[], confidence: Confidence) => void
  onNext: () => void
  onExit: () => void
}

const confidenceLabels = { sure: '自信がある', unsure: '迷った' }
const letter = (i: number) => String.fromCharCode(65 + i)
const isMultiple = (q: Question) => (q.answers?.length ?? 1) > 1

export function QuizScreen({ questions, index, answers, progress, warning, preservePractice, onAnswer, onNext, onExit }: Props) {
  const q = questions[index]
  const answer = answers[index]
  const required = q.answers?.length ?? 1
  const [choices, setChoices] = useState<number[]>([])
  const [confidence, setConfidence] = useState<Confidence>()
  const [more, setMore] = useState<'choices' | 'feedback' | null>(null)
  // Observe the very end, even when the last choice is taller than the scroll area.
  const observeEnd = useCallback((end: HTMLSpanElement | null) => {
    if (!end || typeof IntersectionObserver === 'undefined') return
    const content = end.closest('.quiz-insight') ? 'feedback' : 'choices'
    const observer = new IntersectionObserver(([entry]) => setMore(entry.isIntersecting ? null : content))
    observer.observe(end)
    return () => observer.disconnect()
  }, [])
  const exitDialog = useRef<HTMLDialogElement>(null)
  const next = questions[index + 1]
  const change = next?.caseStudy?.previousCaseID === q.id ? next.caseStudy.changeFromPrevious : undefined

  function choose(i: number) {
    if (required === 1) setChoices([i])
    else setChoices(prev => prev.includes(i) ? prev.filter(n => n !== i) : [...prev, i])
  }

  const controls = answer ? (
    <>
      {more === 'feedback' && <p className="exercise-caption quiz-more quiz-more-feedback">↓ 下に続きがあります</p>}
      <button className="primary" onClick={onNext}>
        {!next ? '学習結果を見る' : change ? '次のケースへ' : '次の問題へ'}
      </button>
    </>
  ) : (
    <div className="quiz-submit">
      <div role="group" aria-labelledby="quiz-confidence">
        <div className="exercise-caption quiz-selection">
          <span id="quiz-confidence">回答への自信</span>
          {more === 'choices' && <span className="quiz-more">↓ 下に選択肢があります</span>}
        </div>
        <div className="quiz-confidence">
          {(['sure', 'unsure'] as const).map(value => (
            <button key={value} aria-pressed={confidence === value} onClick={() => setConfidence(value)}>
              {confidenceLabels[value]}
            </button>
          ))}
        </div>
      </div>
      <button
        className="primary"
        disabled={!choices.length || !confidence}
        onClick={() => confidence && onAnswer(choices, confidence)}
      >
        回答を確定{required > 1 && <span aria-live="polite">（{choices.length}/{required}件選択中）</span>}
      </button>
    </div>
  )

  return (
    <ExerciseFrame
      title={(q.caseStudy ? 'ケース ' : '問題 ') + (index + 1) + ' / ' + questions.length}
      focusTitle={!answer}
      closeLabel="終了"
      onClose={() => exitDialog.current?.showModal()}
      controls={controls}
    >
      <div className={answer ? 'exercise-scroll feedback-scroll' : 'exercise-scroll'} role="region"
        aria-label={answer ? '回答と解説' : '問題文と選択肢'} tabIndex={0} key={answer ? 'feedback' : 'question'}>
        <div className="quiz-body">
          {!answer && warning && <p role="alert" className="storage-warning">{warning}</p>}
          <progress aria-label="演習の進捗" value={index + 1} max={questions.length} />
          <div className="exercise-caption quiz-selection">
            <span>{q.caseStudy?.topicTitle ?? q.domain}</span>
            {!answer && <span className="quiz-badge">{q.choices.length}択から{required}つ選択</span>}
          </div>
          {q.caseStudy && <p>{q.caseStudy.situation}</p>}
          <h2>{q.prompt}</h2>
          {answer ? (
            <Feedback q={q} answer={answer} progress={progress} change={change} warning={warning} endRef={observeEnd} />
          ) : (
            <ChoiceList q={q} choices={choices} onChoose={choose} endRef={observeEnd} />
          )}
        </div>
      </div>
      <dialog id="quiz-exit" ref={exitDialog} aria-labelledby="quiz-exit-title" aria-describedby="quiz-exit-text"
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <h2 id="quiz-exit-title">学習を終了しますか？</h2>
        <p id="quiz-exit-text">
          {warning ? <strong>{warning}</strong> : '確定した回答は保存されます。'}
          {preservePractice
            ? '中断中の演習の再開位置を残すため、この復習の途中位置は保存されません。'
            : '途中の学習は履歴には追加されません。'}
        </p>
        <button onClick={() => exitDialog.current?.close()}>続ける</button>
        <button className="quiz-stop" onClick={onExit}>学習を終了</button>
      </dialog>
    </ExerciseFrame>
  )
}

function ChoiceList({ q, choices, onChoose, endRef }: {
  q: Question; choices: number[]; onChoose?: (i: number) => void; endRef?: Ref<HTMLSpanElement>
}) {
  const correct = q.answers ?? [q.answer]
  return (
    <div className="quiz-choices" role="group" aria-label="選択肢">
      {q.choices.map((text, i) => {
        const selected = choices.includes(i)
        const missed = !onChoose && !selected && correct.includes(i)
        const wrong = !onChoose && selected && !correct.includes(i)
        const result = selected ? (wrong ? '誤って選択' : '正しく選択') : missed ? '選び忘れ' : '未選択'
        return (
          <button key={i}
            className={'quiz-choice' + (missed ? ' missed' : wrong ? ' wrong' : '')}
            disabled={!onChoose}
            aria-label={onChoose ? letter(i) + ' ' + text : [letter(i), text, result].join('、')}
            aria-pressed={selected}
            onClick={() => onChoose?.(i)}
          >
            <span className="quiz-letter">{letter(i)}</span>
            <span>{text}{missed && <span className="quiz-missed-label">選び忘れ</span>}</span>
            <span className={isMultiple(q) ? 'quiz-square' : 'quiz-circle'} aria-hidden="true">
              {isMultiple(q) && selected && (
                <svg viewBox="0 0 16 16">
                  <path d="M4 8l3 3.5L12 4" fill="none" stroke="var(--bg)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
          </button>
        )
      })}
      {endRef && <span className="quiz-end" aria-hidden="true" ref={endRef} />}
    </div>
  )
}

function ResultMark({ correct }: { correct: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="quiz-mark" aria-hidden="true">
      <circle cx="10" cy="10" r="9.5" fill="currentColor" />
      <path d={correct ? 'M6 10l3 3.5L14 6' : 'M7 7l6 6M13 7l-6 6'} stroke="var(--bg)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

function insightMessage(answer: Answer, progress: Progress) {
  if (!answer.isCorrect) return answer.confidence === 'sure'
    ? '自信があった問題なので、復習では先に出題します。'
    : 'この問題を復習に追加しました。'
  if (answer.confidence === 'unsure') return '迷った問題として、復習に追加しました。'
  return stateFor(progress, answer.id) === 'confirmedLater'
    ? 'この問題はすでに定着を確認できています。'
    : '時間を空けた復習で、もう一度確認します。'
}

function AnswerRow({ label, value, correct }: { label: string; value: string; correct: boolean }) {
  return (
    <div className={correct ? 'quiz-answer-row' : 'quiz-answer-row wrong'}>
      <div><p className="exercise-caption">{label}</p>{value}</div>
      <ResultMark correct={correct} />
    </div>
  )
}

function Feedback({ q, answer, progress, change, warning, endRef }: {
  q: Question; answer: Answer; progress: Progress; change?: string; warning?: string; endRef: Ref<HTMLSpanElement>
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const verdict = heading.current
    if (!verdict) return
    verdict.focus({ preventScroll: true })
    // Small landscape screens scroll the whole page. On larger screens,
    // keep the prompt visible when the entire explanation already fits.
    const end = verdict.closest('.quiz-feedback')?.lastElementChild
    const region = verdict.closest('.exercise-scroll')?.getBoundingClientRect()
    if (!end || !region) return
    if (verdict.getBoundingClientRect().top < Math.max(region.top, 0)
      || end.getBoundingClientRect().bottom > Math.min(region.bottom, window.innerHeight)) {
      verdict.scrollIntoView?.({ block: 'start' })
    }
  }, [])
  const item = q.caseStudy
  const selected = answer.choices[0]
  const correct = q.choices[q.answer]
  const letters = q.answers?.slice().sort((a, b) => a - b).map(letter).join('・')

  return (
    <div className="quiz-feedback">
      <div>
        <h2 ref={heading} tabIndex={-1}>
          <span className={'quiz-verdict ' + (answer.isCorrect ? 'correct' : 'incorrect')}>
            <ResultMark correct={answer.isCorrect} />
            {answer.isCorrect ? '正解です' : '不正解です'}
          </span>
          正解は {letters ?? letter(q.answer)}
        </h2>
      </div>
      {warning && <p role="alert" className="storage-warning">{warning}</p>}
      {!isMultiple(q) && (answer.isCorrect
        ? <p>{correct}</p>
        : <div className="quiz-answers">
            <AnswerRow label="あなたの回答" value={q.choices[selected]} correct={false} />
            <AnswerRow label="正解" value={correct} correct />
          </div>
      )}
      <section className="quiz-reason">
        <h3>解説</h3>
        {item && <>
          <p className="exercise-caption">正解の理由</p>
          <p className="quiz-factor">{item.decidingFactor}</p>
        </>}
        <p>{q.explanation}</p>
      </section>
      {isMultiple(q) && <ChoiceList q={q} choices={answer.choices} />}
      {item && (
        <details className="quiz-compare">
          <summary>機能の使い分け</summary>
          {[q.answer, answer.isCorrect ? item.contrastWith : selected].map(i => (
            <div key={i}>
              <strong>{q.choices[i]}</strong>
              <p>{item.comparisons.find(c => c.choice === i)?.condition}</p>
            </div>
          ))}
        </details>
      )}
      <QuestionSource source={q.source} />
      <div className="exercise-caption quiz-insight">
        <p>回答時の自信：{confidenceLabels[answer.confidence]}</p>
        <p>{insightMessage(answer, progress)}</p>
        {change && <p><span aria-hidden="true">↳ </span>次の問題：{change}</p>}
        <span className="quiz-end" aria-hidden="true" ref={endRef} />
      </div>
    </div>
  )
}
