import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { APP_CONFIG, buildShareText } from '../config/app'
import { ShareButtons } from '../components/ShareButtons'
import { latestScore, questions, type Question, type Progress } from '../study'
import './sheets.css'

type Dismiss = { close: () => void }

function Sheet({ close, title, children, kind }: Dismiss & { title: string, children: ReactNode, kind: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog className={`study-sheet ${kind}`} ref={ref} aria-labelledby="sheet-title"
      onCancel={close} onClick={event => { if (event.target === ref.current) close() }}>
      <div>
        <header>
          <h2 id="sheet-title">{title}</h2>
          <button onClick={close}>閉じる</button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function TopicMenu({ topics, start, close }: Dismiss & {
  topics: { title: string, items: Question[] }[]
  start: (title: string, items: Question[]) => void
}) {
  return (
    <Sheet close={close} title="テーマを選択" kind="topics">
      {topics.map(topic => (
        <button key={topic.title} onClick={() => {
          close()
          start(topic.title, topic.items)
        }}>{topic.title}</button>
      ))}
    </Sheet>
  )
}

export function About({ progress, close }: Dismiss & { progress: Progress }) {
  const cases = questions.filter(q => q.caseStudy)
  const topicCount = new Set(cases.map(q => q.caseStudy?.topicID)).size
  const { answered, accuracy } = latestScore(progress, questions)
  return (
    <Sheet close={close} title="このアプリについて" kind="about">
      <article>
        <section>
          <h3>{APP_CONFIG.appName}</h3>
          <p className="secondary">GitHub Foundationsの基礎を学ぶ、非公式の学習アプリです。</p>
        </section>
        <hr />
        <section>
          <h4>問題について</h4>
          <p>基礎{questions.length - cases.length}問と{topicCount}テーマ・{cases.length}ケースを収録しています。すべて独自に作成した練習問題で、本試験の合否は判定できません。</p>
        </section>
        <hr />
        <section>
          <h4>学習記録の保存先</h4>
          <p>回答履歴や演習の再開位置は、このブラウザに保存されます。ほかの端末やブラウザ、iOSアプリには引き継がれません。このサイトのデータを削除すると、記録も消えます。</p>
        </section>
        <section>
          <h4>オフラインでの学習</h4>
          <p>初めてアプリを開くと、教材が自動で保存されます。保存後はオフラインでも学習できます。外部リンクや共有には通信が必要です。</p>
        </section>
        <details>
          <summary>公式資料</summary>
          {APP_CONFIG.officialLinks.map(link => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.title} ↗</a>
          ))}
        </details>
        {accuracy !== null && (
          <section>
            <h4>学習の進み具合を共有</h4>
            <ShareButtons text={buildShareText(answered, questions.length, accuracy)} />
          </section>
        )}
      </article>
    </Sheet>
  )
}
