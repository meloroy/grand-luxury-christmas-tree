// Single-pointer hold-and-slide recognition. A quick drag is always an orbit.
export const HOLD_MS = 450
const DRAG_SLOP_PX = 8
const SNOW_SLIDE_PX = 12

export type ScreenPress = { x: number; y: number; started: number; mode: 'pending' | 'orbit' | 'snow' }
export function beginScreenPress(x: number, y: number, now: number): ScreenPress {
  return { x, y, started: now, mode: 'pending' }
}

export function moveScreenPress(press: ScreenPress, x: number, y: number, now: number): 'wait' | 'orbit' | 'trigger' | 'snow' {
  if (press.mode !== 'pending') return press.mode
  const distance = Math.hypot(x - press.x, y - press.y)
  if (now - press.started < HOLD_MS) {
    if (distance < DRAG_SLOP_PX) return 'wait'
    press.mode = 'orbit'
    return 'orbit'
  }
  if (distance < SNOW_SLIDE_PX) return 'wait'
  press.mode = 'snow'
  return 'trigger'
}
