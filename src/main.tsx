import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(error => {
    console.warn('オフライン学習の準備ができませんでした。', error)
  })
}

if (
  import.meta.env.PROD &&
  location.origin === 'https://kouboyz.github.io' &&
  location.pathname.startsWith(import.meta.env.BASE_URL) &&
  navigator.onLine
) {
  const beacon = document.createElement('script')
  beacon.type = 'module'
  beacon.async = true
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  // 演習の開始や「戻る」操作を新しいページ表示として数えない。
  beacon.dataset.cfBeacon = JSON.stringify({ token: '13e0c203a0fd4089bbb8a6b0948cc13d', spa: false })
  document.body.append(beacon)
}
