import { useEffect, useRef, type KeyboardEvent } from 'react'
import { GameButton } from './GameButton'

type MoreMenuProps = {
  open: boolean
  cameraOn: boolean
  cameraBusy: boolean
  sharing: boolean
  onOpenChange: (open: boolean) => void
  onPhotos: () => void
  onCamera: () => void
  onNew: () => void
  onShare: () => void
}

export function MoreMenu({ open, cameraOn, cameraBusy, sharing, onOpenChange, onPhotos, onCamera, onNew, onShare }: MoreMenuProps) {
  const control = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const initialFocus = useRef<'first' | 'last' | null>(null)
  const close = () => { onOpenChange(false); trigger.current?.focus({ preventScroll: true }) }

  useEffect(() => {
    if (!open) return
    if (initialFocus.current) {
      const items = panel.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      items?.[initialFocus.current === 'last' ? items.length - 1 : 0]?.focus({ preventScroll: true })
      initialFocus.current = null
    }
    const outside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !control.current?.contains(event.target)) onOpenChange(false)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
    }
  }, [open, onOpenChange])

  const navigate = (event: KeyboardEvent<HTMLElement>) => {
    event.stopPropagation()
    if (event.key === 'Escape' && open) { event.preventDefault(); close(); return }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    if (!open) {
      initialFocus.current = event.key === 'ArrowUp' || event.key === 'End' ? 'last' : 'first'
      onOpenChange(true)
      return
    }
    const items = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])
    const current = items.findIndex((item) => item === document.activeElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length
    items[next]?.focus({ preventScroll: true })
  }
  const actions = [
    { label: '查看照片', path: 'M4 5h16v14H4V5Zm0 10 5-5 5 5 3-3 3 3M16 9h.01', action: onPhotos },
    { label: cameraBusy ? '取消开启' : cameraOn ? '关闭手势' : '开启手势', path: 'M8 21v-3c-3-2-5-5-5-8 0-2 2-2 3 0l2 3V5c0-2 3-2 3 0v6-8c0-2 3-2 3 0v8-6c0-2 3-2 3 0v7-3c0-2 3-2 3 0v6c0 3-2 5-4 6', action: onCamera },
    { label: '新建回忆', path: 'M12 5v14M5 12h14', action: onNew },
    { label: sharing ? '正在准备…' : '分享回忆', path: 'M12 16V3m-4 4 4-4 4 4M5 13v7h14v-7', action: onShare, disabled: sharing },
  ]

  return <>
    {open ? <div className="palette-dismiss-layer" aria-hidden="true" onPointerDown={() => onOpenChange(false)} /> : null}
    <aside ref={control} className="more-control" aria-label="更多功能" onKeyDown={navigate}>
      <button ref={trigger} type="button" className="palette-trigger more-trigger" aria-haspopup="menu"
        aria-expanded={open} aria-controls="more-menu-panel" title="更多功能" onClick={(event) => {
          initialFocus.current = event.detail === 0 ? 'first' : null
          onOpenChange(!open)
        }}>
        <span className="palette-trigger-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="4" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="20" cy="12" r="1.5" />
        </svg></span>
        <span>更多</span>
      </button>
      {open ? <div id="more-menu-panel" className="palette-panel more-panel">
        <div ref={panel} role="menu" aria-label="更多功能" className="more-options">
          {actions.map((item, index) => <GameButton key={index} role="menuitem" className="palette-choice more-choice"
            disabled={item.disabled} aria-busy={index === 3 && sharing} onClick={() => { close(); item.action() }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={item.path} stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span>{item.label}</span>
          </GameButton>)}
        </div>
      </div> : null}
    </aside>
  </>
}
