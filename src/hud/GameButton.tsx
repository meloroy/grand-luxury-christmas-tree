import { useState, type ButtonHTMLAttributes, type Ref } from 'react'

type GameButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement>
}

/** Shared single-border button with a short, theme-tinted response to every click. */
export function GameButton({ children, className = '', onClick, ref, type = 'button', ...props }: GameButtonProps) {
  const [flash, setFlash] = useState(0)
  return <button {...props} ref={ref} type={type} className={`game-button ${className}`}
    onClick={(event) => { setFlash((value) => value + 1); onClick?.(event) }}>
    <svg className="button-edge-star is-top" width="20" height="6" viewBox="0 0 20 6" fill="currentColor" aria-hidden="true">
      <path d="m10 0 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" /><circle cx="3" cy="3" r=".7" /><circle cx="17" cy="3" r=".7" />
    </svg>
    <svg className="button-edge-star is-bottom" width="20" height="6" viewBox="0 0 20 6" fill="currentColor" aria-hidden="true">
      <path d="m10 0 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" /><circle cx="3" cy="3" r=".7" /><circle cx="17" cy="3" r=".7" />
    </svg>
    {flash > 0 ? <span key={flash} className="game-button-feedback" aria-hidden="true" /> : null}
    <span className="game-button-content">{children}</span>
  </button>
}
