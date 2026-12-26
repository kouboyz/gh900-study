import { useLayoutEffect, useRef, useState } from 'react'
import { stateFor, type Answer, type Confidence, type Progress, type Question } from '../study'
import { ExerciseFrame } from './ExerciseFrame'

type Props = {
  title: string
  questions: Question[]
  index: number
  answers: Answer[]
  progress: Progress
  onAnswer: (choices: number[], confidence: Confidence) => void
  onNext: () => void
  onExit: () => void
}

const confidenceLabels = { sure: '自信がある', unsure: '迷った' }
const letter = (i: number) => String.fromCharCode(65 + i)
const isMultiple = (q: Question) => (q.answers?.length ?? 1) > 1

export function QuizScreen({ questions, index, answers, progress, onAnswer, onNext, onExit }: Props) {
  const q = questions[index]
  const answer = answers[index]
  const multiple = isMultiple(q)
  const [choices, setChoices] = useState<number[]>([])
  const [confidence, setConfidence] = useState<Confidence>()
  const exitDialog = useRef<HTMLDialogElement>(null)
  const next = questions[index + 1]
  const change = next?.caseStudy?.previousCaseID === q.id ? next.caseStudy.changeFromPrevious : undefined

  function choose(i: number) {
    if (!multiple) setChoices([i])
    else setChoices(prev => prev.includes(i) ? prev.filter(n => n !== i) : [...prev, i])
  }

  const controls = answer ? (
    <button className="primary" onClick={onNext}>
      {!next ? '学習結果を見る' : change ? '次のケースへ' : '次の問題へ'}
    </button>
  ) : (
    <div className="quiz-submit">
      <div role="group" aria-labelledby="quiz-confidence">
        <p id="quiz-confidence" className="exercise-caption">回答への自信</p>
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
        {multiple ? choices.length + '件の回答を確定' : '回答を確定'}
      </button>
    </div>
  )

  return (
    <ExerciseFrame
      title={(q.caseStudy ? 'ケース ' : '問題 ') + (index + 1) + ' / ' + questions.length}
      closeLabel="終了"
      onClose={() => exitDialog.current?.showModal()}
      controls={controls}
    >
      <div className="exercise-scroll" role="region" aria-label={answer ? '回答と解説' : '問題文と選択肢'} tabIndex={0} key={answer ? 'feedback' : 'question'}>
        <div className="quiz-body">
          <progress aria-label="演習の進捗" value={index + 1} max={questions.length} />
          <div>
            <p className="exercise-caption">{q.caseStudy?.topicTitle ?? q.domain}</p>
            {multiple && <p className="quiz-badge">複数選択</p>}
          </div>
          {q.caseStudy && <p>{q.caseStudy.situation}</p>}
          {(!answer || multiple) && <h2>{q.prompt}</h2>}
          {answer ? (
            <Feedback q={q} answer={answer} progress={progress} change={change} />
          ) : (
            <>
              {multiple && (
                <div className="exercise-caption quiz-selection">
                  <span>当てはまるものをすべて選択</span>
                  <span aria-live="polite">{choices.length}件選択中</span>
                </div>
              )}
              <ChoiceList q={q} choices={choices} onChoose={choose} />
            </>
          )}
        </div>
      </div>
      <dialog id="quiz-exit" ref={exitDialog} aria-labelledby="quiz-exit-title" aria-describedby="quiz-exit-text"
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <h2 id="quiz-exit-title">学習を終了しますか？</h2>
        <p id="quiz-exit-text">確定した回答は保存されます。途中の学習は履歴には追加されません。</p>
        <button onClick={() => exitDialog.current?.close()}>続ける</button>
        <button className="quiz-stop" onClick={onExit}>学習を終了</button>
      </dialog>
    </ExerciseFrame>
  )
}

function ChoiceList({ q, choices, onChoose }: { q: Question; choices: number[]; onChoose?: (i: number) => void }) {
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
    ? '24時間以上空けて、もう一度正解できました。'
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

function Feedback({ q, answer, progress, change }: { q: Question; answer: Answer; progress: Progress; change?: string }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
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
          正解は {isMultiple(q) ? letters : correct}
        </h2>
      </div>
      {isMultiple(q)
        ? <ChoiceList q={q} choices={answer.choices} />
        : (
          <div className="quiz-answers">
            <AnswerRow label="あなたの回答" value={q.choices[selected]} correct={answer.isCorrect} />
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
      {q.source && (
        <a className="quiz-source" href={q.source.url} target="_blank" rel="noopener noreferrer">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <rect x="2" y="2" width="12" height="12" rx="2" />
            <path d="M5.5 10.5l5-5m-4 0h4v4" />
          </svg>
          {q.source.title}
        </a>
      )}
      <div className="exercise-caption quiz-insight">
        <p>回答時の自信：{confidenceLabels[answer.confidence]}</p>
        <p>{insightMessage(answer, progress)}</p>
      </div>
      {change && <p className="exercise-caption"><span aria-hidden="true">↳ </span>次の問題：{change}</p>}
    </div>
  )
}
