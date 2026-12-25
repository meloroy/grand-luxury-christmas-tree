import { useCallback, useEffect, useRef, useState } from 'react'

/** Immersive mode: scene interaction tucks the HUD away. A subsequent blank
 * tap restores it, without the tap also switching the current scene. */
export function useSceneHudHidden(enabled: boolean, gestureActive: boolean) {
  const [hidden, setHidden] = useState(false)
  const hiddenRef = useRef(false)
  const wasHiddenAtPress = useRef(false)
  const pointers = useRef(new Set<number>())
  const setVisibility = useCallback((value: boolean) => {
    hiddenRef.current = value
    setHidden(value)
  }, [])

  useEffect(() => {
    if (enabled && gestureActive) setVisibility(true)
  }, [enabled, gestureActive, setVisibility])

  useEffect(() => {
    if (!enabled) { setVisibility(false); return }
    const active = pointers.current
    const isScene = (target: EventTarget | null) =>
      target instanceof HTMLCanvasElement && Boolean(target.closest('.scene-canvas'))
    const down = (event: PointerEvent) => {
      if (!isScene(event.target)) return
      if (!active.size) wasHiddenAtPress.current = hiddenRef.current
      else wasHiddenAtPress.current = false
      active.add(event.pointerId)
      setVisibility(true)
    }
    const up = (event: PointerEvent) => { active.delete(event.pointerId) }
    const cancel = (event: PointerEvent) => { active.delete(event.pointerId); wasHiddenAtPress.current = false }
    const wheel = (event: WheelEvent) => { if (isScene(event.target)) setVisibility(true) }
    const reset = () => { active.clear(); wasHiddenAtPress.current = false; setVisibility(false) }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', cancel, true)
    window.addEventListener('lostpointercapture', up, true)
    window.addEventListener('wheel', wheel, { capture: true, passive: true })
    window.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      active.clear()
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', cancel, true)
      window.removeEventListener('lostpointercapture', up, true)
      window.removeEventListener('wheel', wheel, true)
      window.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [enabled, setVisibility])

  const wakeOnBlankTap = useCallback(() => {
    if (!enabled || !wasHiddenAtPress.current) return false
    wasHiddenAtPress.current = false
    setVisibility(false)
    return true
  }, [enabled, setVisibility])

  return { hidden, wakeOnBlankTap }
}
