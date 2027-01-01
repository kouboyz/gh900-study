import { StrictMode } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { APP_CONFIG } from '../config/app'
import { QUESTIONS } from '../data/loader'
import { App } from '../App'
import { saveSession } from '../hooks/useQuizSession'
import { addAnswer, emptyProgress, makeAnswer, questions, saveProgress } from '../study'

HTMLDialogElement.prototype.showModal ??= function () { this.open = true }
HTMLDialogElement.prototype.close ??= function () { this.open = false }

const title = 'ホーム画面に追加'
const welcome = () => screen.getByRole('dialog', { name: /ようこそ/ })
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile Safari/604.1'
const android = 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36'

function visit(userAgent: string, standalone = false) {
  vi.stubGlobal('navigator', { userAgent, standalone })
  return render(<StrictMode><App /></StrictMode>)
}

function expectHome() {
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^ホーム画面に追加/ })).not.toBeInTheDocument()
  expect(screen.getByRole('tab', { name: 'ホーム' })).toHaveAttribute('aria-selected', 'true')
}

function offerInstall(prompt: () => Promise<unknown>) {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt })
  fireEvent(window, event)
  return event
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

it('初回の歓迎画面からSafariの手順に切り替え、閉じるとホームに戻る', () => {
  visit(iphone)
  expect(welcome()).toHaveAccessibleName('GH-900 Studyへようこそ！')
  const choices = within(welcome())
  expect(choices.getByRole('button', { name: '学習を始める' })).toBeEnabled()
  fireEvent.click(choices.getByRole('button', { name: title }))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveAccessibleName(title)
  expect(dialog).toHaveTextContent(/Safari.*共有.*ホーム画面に追加.*ウェブアプリとして開く/)
  expect(dialog).toHaveTextContent(/学習記録.*別/)
  click('閉じる')
  expectHome()
})

it('初回に操作しなくても次回は案内を繰り返さない', () => {
  const first = visit(iphone)
  expect(welcome()).toBeVisible()
  first.unmount()
  visit(iphone)
  expectHome()
})

it('歓迎画面をキャンセルしても通常のホームを使える', () => {
  visit(iphone)
  fireEvent(welcome(), new Event('cancel', { cancelable: true }))
  expectHome()
})

it('案内の表示済み状態を保存できなくても閉じて学習できる', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => { throw new DOMException('Storage full', 'QuotaExceededError') },
  })
  visit(iphone)
  click('学習を始める')
  expectHome()
  expect(screen.getByRole('button', { name: '模擬試験を始める' })).toBeEnabled()
})

it('「学習を始める」でホームに進み、再訪後も「このアプリについて」から追加方法を確認できる', () => {
  const first = visit(iphone)
  click('学習を始める')
  expectHome()
  first.unmount()
  visit(iphone)
  expectHome()
  click('このアプリについて')
  expect(screen.getByRole('dialog')).toHaveAccessibleName('このアプリについて')
  fireEvent.click(screen.getByText(title, { selector: 'summary' }))
  expect(screen.getByText(/ウェブアプリとして開く/)).toBeVisible()
})

it.each(['accepted', 'dismissed'])('Androidではタップ後にだけ確認画面を開き、選択後は案内を消す（%s）', async outcome => {
  visit(android)
  const prompt = vi.fn().mockResolvedValue({ outcome })
  expect(offerInstall(prompt).defaultPrevented).toBe(true)
  expect(prompt).not.toHaveBeenCalled()
  await act(async () => { click(title) })
  expect(prompt).toHaveBeenCalledOnce()
  expectHome()
})

it('ブラウザのメニューからインストールした場合も案内を消す', () => {
  visit(android)
  expect(welcome()).toBeVisible()
  fireEvent(window, new Event('appinstalled'))
  expectHome()
})

it('Androidで案内を閉じた後に届いた確認画面も「このアプリについて」から一度だけ使える', async () => {
  visit(android)
  click('学習を始める')
  click('このアプリについて')
  fireEvent.click(screen.getByText(title, { selector: 'summary' }))
  const prompt = vi.fn().mockResolvedValue({ outcome: 'dismissed' })
  offerInstall(prompt)
  await act(async () => { click('インストール') })
  expect(prompt).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: 'インストール' })).not.toBeInTheDocument()
  expect(screen.getByText(/Chromeで/)).toBeVisible()
})

it.each(['未対応', '表示失敗'])('Androidで確認画面を開けない場合はChromeの手順を表示する（%s）', async state => {
  visit(android)
  if (state === '表示失敗') offerInstall(() => Promise.reject(new Error('Unavailable')))
  click(title)
  expect(await screen.findByRole('dialog', { name: title })).toHaveTextContent(/Chrome.*インストール/)
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
})

it.each([
  ['PC', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', false],
  ['iPhoneのアプリ', iphone, true],
] as const)('%sでは追加の案内を表示しない', (_, userAgent, standalone) => {
  visit(userAgent, standalone)
  expectHome()
  expect(offerInstall(vi.fn()).defaultPrevented).toBe(false)
})

it('スタンドアロンで起動したAndroidでは追加の案内を表示しない', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(display-mode: standalone)', addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }))
  visit(android)
  expectHome()
})

it('従来の学習記録があれば初回扱いにしない', () => {
  saveProgress(addAnswer(emptyProgress(), makeAnswer(questions[0], [0], 'unsure', 1)))
  visit(iphone)
  expectHome()
  expect(screen.getByRole('button', { name: '1問を復習する' })).toBeEnabled()
})

it('未回答でも模試を中断済みなら追加の案内を出さず、再開できる', () => {
  saveSession({ title: '模擬試験', questions: [questions[0]], index: 0, answers: [], isMockExam: true })
  visit(android)
  expectHome()
  expect(screen.getByRole('button', { name: '模擬試験を再開する' })).toBeEnabled()
})

it('旧版の回答だけがある場合も初回扱いにしない', () => {
  localStorage.setItem(APP_CONFIG.legacyStorageKey, JSON.stringify({ [QUESTIONS[0].id]: { lastCorrect: false } }))
  visit(iphone)
  expectHome()
  expect(screen.getByRole('button', { name: '1問を復習する' })).toBeEnabled()
  expect(localStorage.getItem(APP_CONFIG.installHintKey)).toBeNull()
})

it('中断した通常演習があれば歓迎画面を出さずに再開できる', () => {
  saveSession({ title: '演習', questions: [questions[0]], index: 0, answers: [], isMockExam: false })
  visit(iphone)
  expectHome()
  expect(screen.getByRole('button', { name: /前回の続き/ })).toBeEnabled()
})
