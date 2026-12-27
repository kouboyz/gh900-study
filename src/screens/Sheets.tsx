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
          <p>基礎{questions.length - cases.length}問と、{topicCount}テーマ・{cases.length}ケースを収録しています。本試験の問題や合否判定ではありません。</p>
        </section>
        <section>
          <h4>自信と復習</h4>
          <p>回答と一緒に、自信があったかを記録します。自信の有無は点数に影響しません。</p>
          <p>学習結果から、間違えた問題だけを解き直せます。迷って正解した問題もまとめて復習するときは、間違えた問題から出題します。</p>
          <p>自信を持って正解したあと、24時間以上空けてもう一度自信を持って正解すると「定着を確認」になります。</p>
        </section>
        <hr />
        <section>
          <h4>このブラウザだけに保存</h4>
          <p>回答と自信の記録はこのブラウザに保存されます。サイトデータを消去すると記録も削除されます。iOSアプリとは同期しません。</p>
          <p>初回の読み込みと保存が完了すると、オフラインでも学習できます。外部リンクや共有には通信が必要です。</p>
        </section>
        <section>
          <h4>アクセス解析</h4>
          <p>公開版では Cloudflare Web Analytics で訪問回数とページ表示回数を集計します。回答内容や学習履歴は Cloudflare に送信しません。</p>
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
