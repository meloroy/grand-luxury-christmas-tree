import { useSyncExternalStore } from 'react'

export const MAX_GESTURE_ORNAMENTS = 12
export type GestureOrnament = { id: number; born: number; retired?: number }
export const gesturePointer = { active: false, x: 0.5, y: 0.5 }
let nextId = 0
let feedbackTimer = 0
let state = { snowUntil: 0, sparkleUntil: 0, ornaments: [] as GestureOrnament[], retiring: [] as GestureOrnament[], message: '' }
const listeners = new Set<() => void>()
const publish = () => { for (const listener of listeners) listener() }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const getGesturePlay = () => state
export const useGesturePlay = () => useSyncExternalStore(subscribe, getGesturePlay, getGesturePlay)

export function gestureFeedback(message: string) {
  window.clearTimeout(feedbackTimer)
  state = { ...state, message }
  publish()
  feedbackTimer = window.setTimeout(() => { state = { ...state, message: '' }; publish() }, 3000)
}

export function summonSnow(now = performance.now(), source: 'gesture' | 'screen' = 'gesture') {
  state = { ...state, snowUntil: Math.max(state.snowUntil, now + 18_000) }
  gestureFeedback(source === 'screen' ? '全屏飘雪 · 再长按滑动可延长' : '全屏飘雪 · 再画一圈可延长')
}

export function summonSparkle(now = performance.now()) {
  state = { ...state, sparkleUntil: now + 5_000 }
  gestureFeedback('星光闪耀 · 圣诞快乐')
}

export function addGestureOrnament(now = performance.now()) {
  const full = state.ornaments.length >= MAX_GESTURE_ORNAMENTS
  const retiring = full ? [...state.retiring, { ...state.ornaments[0], retired: now }].slice(-4) : state.retiring
  state = { ...state, retiring, ornaments: [...state.ornaments, { id: nextId++, born: now }].slice(-MAX_GESTURE_ORNAMENTS) }
  gestureFeedback(full ? '换上一枚新挂饰 · 拇指向下可撤回' : '挂上一枚新装饰 · 拇指向下可撤回')
}

export function undoGestureOrnament() {
  const hadOrnaments = state.ornaments.length > 0
  const last = state.ornaments[state.ornaments.length - 1]
  const retiring = last ? [...state.retiring, { ...last, retired: performance.now() }].slice(-4) : state.retiring
  state = { ...state, retiring, ornaments: state.ornaments.slice(0, -1) }
  gestureFeedback(hadOrnaments ? '已取下最近添加的挂饰' : '还没有新挂饰 · 竖起拇指试试')
}

export function resetGesturePlay() {
  gesturePointer.active = false
  window.clearTimeout(feedbackTimer)
  nextId = 0
  state = { snowUntil: 0, sparkleUntil: 0, ornaments: [], retiring: [], message: '' }
  publish()
}
