import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Chevron } from '../components/Shared'
import { PixelIcon } from '../components/PixelIcon'
import { APP_CONFIG, buildShareText } from '../config/app'
import { ShareButtons } from '../components/ShareButtons'
import type { Install } from '../hooks/useInstall'
import { latestScore, questions, type Question, type Progress } from '../study'
import { EXAM_TOTAL } from '../utils/mockExam'
import './sheets.css'

type Dismiss = { close: () => void }

function Sheet({ close, title, children, kind }: Dismiss & { title: ReactNode, children: ReactNode, kind: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog className={`study-sheet pixel-frame ${kind}`} ref={ref} aria-labelledby="sheet-title"
      onCancel={close} onClick={event => { if (event.target === ref.current) close() }}>
      <header className="sheet-header">
        <h2 id="sheet-title" tabIndex={kind === 'welcome' ? -1 : undefined}>{title}</h2>
        <button onClick={close} aria-label="閉じる">{kind === 'welcome' ? <PixelIcon name="close" /> : '閉じる'}</button>
      </header>
      <div>{children}</div>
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
        }}>{topic.title}<Chevron /></button>
      ))}
    </Sheet>
  )
}

function InstallGuide({ install }: { install: Install }) {
  const ios = install.platform === 'ios'
  return (
    <div className="install-guide">
      {install.prompt && <button className="primary" onClick={install.prompt}>インストール</button>}
      {ios ? (
        <ol>
          <li>Safariでこのページを開き、<strong><PixelIcon name="share" /> 共有</strong>をタップします。見当たらないときは、ページメニューを開きます。</li>
          <li>下にスクロールして「<strong>ホーム画面に追加</strong>」を選びます。</li>
          <li>「ウェブアプリとして開く」があればオンにし、「<strong>追加</strong>」をタップします。</li>
        </ol>
      ) : (
        <ol>
          <li>Chromeでこのページを開き、アドレスバー横のメニュー（<strong>︙</strong>）をタップします。</li>
          <li>「<strong>ホーム画面に追加</strong>」または「インストールしてショートカットを作成」を選びます。</li>
          <li>「<strong>インストール</strong>」をタップします。</li>
        </ol>
      )}
      <p className="secondary">
        {ios && 'ブラウザとアプリの学習記録は別々です。'}
        初回はオンラインでアプリを開いてください。教材の保存後はオフラインでも学習できます。
      </p>
    </div>
  )
}

export function Welcome({ install, close }: Dismiss & { install: Install }) {
  const [guide, setGuide] = useState(false)
  async function add() {
    if (install.prompt && await install.prompt() !== 'unavailable') close()
    else setGuide(true)
  }
  if (guide) {
    return (
      <Sheet key="guide" close={close} title="ホーム画面に追加" kind="install">
        <InstallGuide install={install} />
      </Sheet>
    )
  }
  const title = (
    <>
      <svg viewBox="0 0 32 32" aria-hidden="true" shapeRendering="crispEdges">
        <use href={import.meta.env.BASE_URL + 'favicon.svg#cat'} />
      </svg>
      {APP_CONFIG.appName}へようこそ！
    </>
  )
  return (
    <Sheet close={close} title={title} kind="welcome">
      <p>分野を選んで、まずは1問。<br />全{EXAM_TOTAL}問の模擬試験にも挑戦できます。</p>
      <button className="primary" onClick={close}><PixelIcon name="play" />学習を始める</button>
      <button className="welcome-add" onClick={add}><PixelIcon name="home" />ホーム画面に追加</button>
      <p className="secondary">
        ホーム右上の <PixelIcon name="info" /><span className="sr-only">「このアプリについて」</span> からも追加できます。
      </p>
    </Sheet>
  )
}

export function About({ progress, close, install }: Dismiss & { progress: Progress, install: Install | null }) {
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
        {install && (
          <details>
            <summary>ホーム画面に追加</summary>
            <InstallGuide install={install} />
          </details>
        )}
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
