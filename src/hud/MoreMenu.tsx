import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { PALETTES, setPalette, usePalette } from '../scene/palette'
import { GameButton } from './GameButton'

type MoreMenuProps = {
  open: boolean
  hidden: boolean
  cameraOn: boolean
  cameraBusy: boolean
  musicMuted: boolean
  paletteAvailable: boolean
  onOpenChange: (open: boolean) => void
  onPhotos: () => void
  onCamera: () => void
  onMusic: () => void
  onNew: () => void
}
const menuSelector = 'button[role="menuitem"]:not(:disabled), button[role="menuitemradio"]:not(:disabled)'
const paths = {
  color: 'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.5-3.3 1.6 1.6 0 0 1 1.2-2.7H18a3 3 0 0 0 3-3c0-5-4-9-9-9Z M8 10h.01M12 7.5h.01M16 10h.01',
  music: 'M11 4 6 8H3v8h3l5 4V4Z M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  muted: 'M11 4 6 8H3v8h3l5 4V4Z M16 9l6 6m0-6-6 6',
  photos: 'M4 5h16v14H4V5Zm0 10 5-5 5 5 3-3 3 3M16 9h.01',
  camera: 'M8 21v-3c-3-2-5-5-5-8 0-2 2-2 3 0l2 3V5c0-2 3-2 3 0v6-8c0-2 3-2 3 0v8-6c0-2 3-2 3 0v7-3c0-2 3-2 3 0v6c0 3-2 5-4 6',
  add: 'M12 5v14M5 12h14',
  back: 'M19 12H5m6-6-6 6 6 6',
}
function Icon({ path }: { path: string }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={path} stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

export function MoreMenu({ open, hidden, cameraOn, cameraBusy, musicMuted, paletteAvailable, onOpenChange, onPhotos, onCamera, onMusic, onNew }: MoreMenuProps) {
  const paletteIndex = usePalette()
  const [view, setView] = useState<'main' | 'palette'>('main')
  const control = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const initialFocus = useRef<'first' | 'last' | 'selected' | 'palette' | null>(null)
  const close = () => { onOpenChange(false); setView('main'); trigger.current?.focus({ preventScroll: true }) }
  const back = () => { initialFocus.current = 'palette'; setView('main') }
  const openPalette = () => { initialFocus.current = 'selected'; setView('palette') }

  useEffect(() => {
    if (!open) { setView('main'); return }
    if (initialFocus.current) {
      const items = panel.current?.querySelectorAll<HTMLButtonElement>(menuSelector)
      const target = initialFocus.current === 'selected' ? panel.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')
        : initialFocus.current === 'palette' ? panel.current?.querySelector<HTMLButtonElement>('[data-palette-entry]')
        : items?.[initialFocus.current === 'last' ? items.length - 1 : 0]
      target?.focus({ preventScroll: true })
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
  }, [open, view, onOpenChange])

  const navigate = (event: KeyboardEvent<HTMLElement>) => {
    event.stopPropagation()
    if (event.key === 'Escape' && open) { event.preventDefault(); if (view === 'palette') back(); else close(); return }
    if (event.key === 'ArrowLeft' && open && view === 'palette') { event.preventDefault(); back(); return }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    if (!open) {
      initialFocus.current = event.key === 'ArrowUp' || event.key === 'End' ? 'last' : 'first'
      onOpenChange(true)
      return
    }
    const items = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>(menuSelector) ?? [])
    if (!items.length) return
    const current = items.findIndex((item) => item === document.activeElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length
    items[next]?.focus({ preventScroll: false })
  }

  return <>
    {open ? <div className="palette-dismiss-layer" aria-hidden="true" onPointerDown={close} /> : null}
    <aside ref={control} className={`more-control${hidden && !open ? ' is-hidden' : ''}`} aria-label="更多功能" onKeyDown={navigate}>
      <button ref={trigger} type="button" className="palette-trigger more-trigger" aria-haspopup="menu"
        aria-expanded={open} aria-controls="more-menu-panel" title="更多功能" onClick={(event) => {
          if (open) { close(); return }
          setView('main')
          initialFocus.current = event.detail === 0 ? 'first' : null
          onOpenChange(true)
        }}>
        <span className="palette-trigger-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="4" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="20" cy="12" r="1.5" />
        </svg></span>
        <span>更多</span>
      </button>
      {open ? <div id="more-menu-panel" className="palette-panel more-panel">
        <div ref={panel} role="menu" aria-label={view === 'main' ? '更多功能' : '圣诞树配色'} className="more-options">
          {view === 'main' ? <>
            <GameButton role="menuitem" data-palette-entry="" aria-haspopup="menu" disabled={!paletteAvailable} className="palette-choice more-choice" onClick={openPalette}>
              <Icon path={paths.color} /><span>配色</span>
            </GameButton>
            <GameButton role="menuitem" className="palette-choice more-choice" onClick={onMusic}>
              <Icon path={musicMuted ? paths.muted : paths.music} /><span>{musicMuted ? '开启音乐' : '关闭音乐'}</span>
            </GameButton>
            <GameButton role="menuitem" className="palette-choice more-choice" onClick={() => { close(); onPhotos() }}>
              <Icon path={paths.photos} /><span>查看照片</span>
            </GameButton>
            <GameButton role="menuitem" className="palette-choice more-choice" onClick={() => { close(); onCamera() }}>
              <Icon path={paths.camera} /><span>{cameraBusy ? '取消开启' : cameraOn ? '关闭手势' : '开启手势'}</span>
            </GameButton>
            <GameButton role="menuitem" className="palette-choice more-choice" onClick={() => { close(); onNew() }}>
              <Icon path={paths.add} /><span>新建回忆</span>
            </GameButton>
          </> : <>
            <GameButton role="menuitem" className="palette-choice more-choice" onClick={back}><Icon path={paths.back} /><span>返回更多</span></GameButton>
            {PALETTES.map((palette, item) => <GameButton key={palette.name} role="menuitemradio" aria-checked={item === paletteIndex}
              className="palette-choice more-choice" onClick={() => setPalette(item)}>
              <i className="palette-swatch" style={{ backgroundColor: palette.swatch }} aria-hidden="true" /><span>{palette.name}</span>
            </GameButton>)}
          </>}
        </div>
      </div> : null}
    </aside>
  </>
}
