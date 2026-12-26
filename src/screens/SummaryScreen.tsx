import { domains, insightLabel, insightLabels, reviewQuestions, type Answer, type Progress, type Question, type Session } from '../study'
import { ExerciseFrame } from './ExerciseFrame'

type Props = {
  session: Session
  questions: Question[]
  progress: Progress
  onReview: () => void
  onRetry: () => void
  onHome: () => void
  returnTitle?: string
  isMockExam?: boolean
}

function ConfidenceMatrix({ answers }: { answers: Answer[] }) {
  const counts = insightLabels.map(label => answers.filter(a => insightLabel(a) === label).length)
  return (
    <>
      <table className="summary-matrix" aria-labelledby="confidence-heading">
        <thead>
          <tr><td /><th scope="col">正解</th><th scope="col">不正解</th></tr>
        </thead>
        <tbody>
          {['自信あり', '迷った'].map((label, row) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {[row, row + 2].map(i => {
                const review = i !== 0 && counts[i] > 0
                return (
                  <td key={i} className={!counts[i] ? 'empty' : review ? 'review' : ''}>
                    <b>{counts[i]}</b>問
                    <span>{review && '復習'}</span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="summary-list" aria-labelledby="confidence-heading">
        {insightLabels.map((label, i) => (
          <div className={i !== 0 && counts[i] ? 'review' : ''} key={label}>
            <dt>{label}</dt><dd>{counts[i]}問</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function ReviewItem({ q, answer }: { q: Question; answer: Answer }) {
  const prompt = q.caseStudy?.situation ?? q.prompt
  const choiceText = (indices: number[]) => indices.map(i => q.choices[i]).join('、')
  const correct = choiceText(q.answers ?? [q.answer])
  return (
    <details className="summary-review">
      <summary>
        <span>
          <span className="review">{insightLabel(answer)}</span>
          <span className="summary-prompt">{prompt}</span>
          <span>{correct}</span>
        </span>
      </summary>
      <div>
        <p>{prompt}</p>
        <p className="summary-choice">選んだ回答：{choiceText(answer.choices)}</p>
        <p><strong>正解：{correct}</strong></p>
        <p>{q.explanation}</p>
      </div>
    </details>
  )
}

function DomainResults({ questions, answers }: { questions: Question[]; answers: Map<string, Answer> }) {
  return (
    <section>
      <h2>分野別の結果</h2>
      <dl className="summary-list">
        {domains.map(domain => {
          const items = questions.filter(q => q.domain === domain)
          if (!items.length) return null
          const correct = items.filter(q => answers.get(q.id)?.isCorrect).length
          return (
            <div key={domain}>
              <dt>{domain}</dt>
              <dd>{correct} / {items.length}問（{Math.round(correct / items.length * 100)}%）</dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

export function SummaryScreen({
  session, questions, progress, onReview, onRetry, onHome, returnTitle = 'ホームに戻る', isMockExam,
}: Props) {
  const answers = new Map(session.answers.map(a => [a.id, a]))
  const total = session.answers.length
  const correct = session.answers.filter(a => a.isCorrect).length
  const accuracy = Math.round(correct / Math.max(total, 1) * 100)
  const review = reviewQuestions(progress, session.date, questions)
  const hasReview = review.length > 0

  const controls = (
    <div className="summary-controls">
      {hasReview && <button className="primary" onClick={onReview}>{review.length}問を復習する</button>}
      <button className={hasReview ? 'summary-retry' : 'primary'} onClick={onRetry}>もう一度解く</button>
      <button className="plain-link" onClick={onHome}>{returnTitle}</button>
    </div>
  )

  return (
    <ExerciseFrame title="学習結果" closeLabel="閉じる" onClose={onHome} controls={controls}>
      <div className="exercise-scroll" role="region" aria-label="結果の内訳" tabIndex={0}>
        <div className="summary-body">
          <div className="summary-score">
            <p className="exercise-caption">{session.title}</p>
            <p className="summary-total">{correct} / {total}問正解</p>
            <p>正答率 {accuracy}%</p>
            {isMockExam && <p>{accuracy >= 70 ? '目標の70%を達成しました。' : '目標の70%まであと' + (70 - accuracy) + '%です。'}</p>}
          </div>
          <section className="summary-confidence">
            <h2 id="confidence-heading">自信と正誤</h2>
            <ConfidenceMatrix answers={session.answers} />
            {hasReview && <p className="exercise-caption">間違えた問題と、迷って正解した問題を復習します。</p>}
          </section>
          {isMockExam && <DomainResults questions={questions} answers={answers} />}
          {hasReview ? (
            <section>
              <div className="summary-heading">
                <h2>復習する問題</h2>
                <span className="exercise-caption">{review.length}問</span>
              </div>
              {review.map(q => <ReviewItem key={q.id} q={q} answer={answers.get(q.id)!} />)}
            </section>
          ) : <p className="summary-perfect">今回は、すべて自信を持って正解しました。</p>}
        </div>
      </div>
    </ExerciseFrame>
  )
}
