import { Canvas } from '@react-three/fiber'
import { Component, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ACESFilmicToneMapping } from 'three'
import { ConfirmNew, StartGate } from './hud/StartGate'
import { Controls } from './hud/Controls'
import { PhotoControls } from './hud/PhotoControls'
import { Experience } from './scene/Experience'
import { getQuality, getRenderDprLimit } from './scene/quality'
import { bootSession, nextPhoto, nextShape, runtime } from './session/store'
import { startMusic } from './session/music'
import { PALETTES, usePalette } from './scene/palette'
import { HOLD_MS } from './gestures/screenSnow'

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return <div className="h-full w-full bg-black" />
    return this.props.children
  }
}

export default function App() {
  const quality = getQuality()
  const [dprLimit, setDprLimit] = useState(() => getRenderDprLimit(quality, window.innerWidth, window.innerHeight))
  useEffect(() => {
    const resize = () => setDprLimit(getRenderDprLimit(quality, window.innerWidth, window.innerHeight))
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [quality])
  const palette = PALETTES[usePalette()]
  const wakeMenuRef = useRef<(() => boolean) | null>(null)
  const scenePress = useRef<{ id: number; x: number; y: number; dragged: boolean; released: boolean; started: number; duration: number } | null>(null)

  useEffect(() => {
    void bootSession()
  }, [])

  return (
    <div className="absolute inset-0 overflow-hidden bg-black" style={{ '--ui-accent': palette.swatch } as CSSProperties}>
      <SceneBoundary>
        <Canvas
          tabIndex={0}
          aria-label="圣诞粒子场景，点击空白切换造型，拖动旋转视角，长按后滑动触发全屏飘雪，菜单隐藏时点击空白唤回"
          onPointerDownCapture={(event) => {
            const previous = scenePress.current
            if (previous && !previous.released) {
              previous.dragged = true
              return
            }
            scenePress.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false, released: false, started: performance.now(), duration: 0 }
          }}
          onPointerMoveCapture={(event) => {
            const press = scenePress.current
            if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) press.dragged = true
          }}
          onPointerUpCapture={() => {
            if (scenePress.current) { scenePress.current.released = true; scenePress.current.duration = performance.now() - scenePress.current.started }
          }}
          onPointerCancelCapture={() => { scenePress.current = null }}
          onPointerMissed={(event) => {
            const press = scenePress.current
            scenePress.current = null
            if (event.type !== 'click' || event.button !== 0 || !press || press.dragged || press.duration >= HOLD_MS) return
            if (wakeMenuRef.current?.()) return
            startMusic()
            if (runtime.mode === 'FOCUS') nextPhoto(event.shiftKey ? -1 : 1)
            else nextShape(event.shiftKey ? -1 : 1)
          }}
          onKeyDown={(event) => {
            if (runtime.mode === 'FOCUS') return
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            nextShape(event.key === 'ArrowLeft' ? -1 : 1)
          }}
          className="scene-canvas block h-full w-full touch-none"
          camera={{ position: [0, 9.1, 33.8], fov: 34, near: 0.1, far: 280 }}
          dpr={[1, dprLimit]}
          gl={{
            antialias: quality.tier !== 'lite',
            alpha: false,
            powerPreference: 'high-performance',
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: 1.02,
          }}
          onCreated={({ gl }) => {
            gl.setClearColor('#000000')
          }}
        >
          <Experience />
        </Canvas>
      </SceneBoundary>
      <StartGate />
      <Controls wakeMenuRef={wakeMenuRef} />
      <PhotoControls />
      <ConfirmNew />
    </div>
  )
}
