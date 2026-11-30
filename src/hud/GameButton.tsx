import { useState, type ButtonHTMLAttributes, type Ref } from 'react'

type GameButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement>
}

/** Shared single-border button with a short, theme-tinted response to every click. */
export function GameButton({ children, className = '', onClick, ref, type = 'button', ...props }: GameButtonProps) {
  const [flash, setFlash] = useState(0)
  return <button {...props} ref={ref} type={type} className={`game-button ${className}`}
    onClick={(event) => { setFlash((value) => value + 1); onClick?.(event) }}>
    {flash > 0 ? <span key={flash} className="game-button-feedback" aria-hidden="true" /> : null}
    <span className="game-button-content">{children}</span>
  </button>
}
