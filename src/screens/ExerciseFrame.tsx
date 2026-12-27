import { useLayoutEffect, useRef, type ReactNode } from 'react'
import './quiz.css'

type Props = {
  title: string
  focusTitle?: boolean
  closeLabel: string
  onClose: () => void
  children: ReactNode
  controls: ReactNode
}

export function ExerciseFrame({ title, focusTitle = true, closeLabel, onClose, children, controls }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if (!focusTitle) return
    // In short landscape views the whole page scrolls, including the header.
    if (window.scrollY) window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [title, focusTitle])

  return (
    <main className="exercise">
      <header className="exercise-header">
        <button className="exercise-close" aria-label={closeLabel} onClick={onClose}>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          </svg>
        </button>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
      </header>
      {children}
      <footer className="exercise-controls">{controls}</footer>
    </main>
  )
}
