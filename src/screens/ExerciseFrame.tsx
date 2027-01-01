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
    // In short landscape views the whole page scrolls, including the header.
    if (window.scrollY) window.scrollTo(0, 0)
    if (focusTitle) heading.current?.focus({ preventScroll: true })
  }, [title, focusTitle])

  return (
    <main className="exercise pixel-frame">
      <header className="exercise-header">
        <button className="exercise-close" aria-label={closeLabel} onClick={onClose}>
          <svg width="18" height="18" viewBox="0 0 9 9" aria-hidden="true" fill="currentColor">
            <path d="M0 0h2v1h1v1h1v1h1V2h1V1h1V0h2v2H8v1H7v1H6v1h1v1h1v1h1v2H7V8H6V7H5V6H4v1H3v1H2v1H0V7h1V6h1V5h1V4H2V3H1V2H0z" />
          </svg>
        </button>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
      </header>
      {children}
      <footer className="exercise-controls">{controls}</footer>
    </main>
  )
}
