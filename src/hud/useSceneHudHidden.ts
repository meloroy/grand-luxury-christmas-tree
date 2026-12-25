import { useEffect, useState } from 'react'

/** Hide the HUD during canvas interaction, then restore it even after cancellation. */
export function useSceneHudHidden(enabled: boolean) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (!enabled) { setHidden(false); return }
    const pointers = new Set<number>()
    let timer = 0
    const restoreSoon = () => {
      window.clearTimeout(timer)
      if (!pointers.size) timer = window.setTimeout(() => setHidden(false), 1400)
    }
    const isScene = (target: EventTarget | null) =>
      target instanceof HTMLCanvasElement && Boolean(target.closest('.scene-canvas'))
    const down = (event: PointerEvent) => {
      if (!isScene(event.target)) return
      pointers.add(event.pointerId)
      window.clearTimeout(timer)
      setHidden(true)
    }
    const up = (event: PointerEvent) => {
      if (pointers.delete(event.pointerId)) restoreSoon()
    }
    const wheel = (event: WheelEvent) => {
      if (!isScene(event.target)) return
      setHidden(true)
      restoreSoon()
    }
    const reset = () => { pointers.clear(); window.clearTimeout(timer); setHidden(false) }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    window.addEventListener('lostpointercapture', up, true)
    window.addEventListener('wheel', wheel, { capture: true, passive: true })
    window.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
      window.removeEventListener('lostpointercapture', up, true)
      window.removeEventListener('wheel', wheel, true)
      window.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [enabled])
  return hidden
}
