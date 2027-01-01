import { useLayoutEffect, useState } from 'react'

type Choice = { outcome: 'accepted' | 'dismissed' }
type InstallPrompt = Event & {
  prompt: () => Promise<Choice | void>
  userChoice: Promise<Choice>
}

function mobileBrowser() {
  if (window.matchMedia?.('(display-mode: standalone)').matches ||
      ('standalone' in navigator && navigator.standalone)) return null
  const ua = navigator.userAgent
  // iPadOS can request the desktop version of a site.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  return /Android/.test(ua) ? 'android' : null
}

export function useInstall() {
  const [platform, setPlatform] = useState(mobileBrowser)
  const [request, setRequest] = useState<InstallPrompt>()

  // Keep the one-use prompt available across tabs and exercises, including
  // when the browser makes it available after the first visit hint is gone.
  useLayoutEffect(() => {
    if (!platform) return
    function ready(event: Event) {
      event.preventDefault()
      setRequest(event as InstallPrompt)
    }
    function installed() {
      setRequest(undefined)
      setPlatform(null)
    }
    window.addEventListener('beforeinstallprompt', ready)
    window.addEventListener('appinstalled', installed)
    return () => {
      window.removeEventListener('beforeinstallprompt', ready)
      window.removeEventListener('appinstalled', installed)
    }
  }, [platform])

  if (!platform) return null
  const prompt = request && (async () => {
    setRequest(undefined)
    try {
      const choice = await request.prompt() ?? await request.userChoice
      if (choice.outcome === 'accepted') setPlatform(null)
      return choice.outcome
    } catch {
      // A stale browser prompt should still leave the manual steps available.
      return 'unavailable' as const
    }
  })
  return { platform, prompt }
}

export type Install = NonNullable<ReturnType<typeof useInstall>>
