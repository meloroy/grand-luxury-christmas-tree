import { listPhotos, nextPhoto, nextShape, runtime, setMode } from '../session/store'
import { addGestureOrnament, gestureFeedback, summonSnow, summonSparkle, undoGestureOrnament } from './play'
import { cyclePalette } from '../scene/palette'
import type { HandAction } from './recognizer'

export function performHandAction(action: HandAction, now = performance.now()) {
  if (runtime.phase !== 'play' || runtime.photoEditing || runtime.confirmNew) return
  if (action === 'SNOW') { summonSnow(now); return }
  if (action === 'SPARKLE') { summonSparkle(now); return }
  if (action === 'COLOR_NEXT' || action === 'COLOR_PREV') {
    if (runtime.mode === 'FOCUS') { gestureFeedback('握拳返回造型后再切换配色'); return }
    gestureFeedback(`配色：${cyclePalette(action === 'COLOR_PREV' ? -1 : 1)}`); return
  }
  if (action === 'PHOTO_OPEN') {
    if (!listPhotos().length) gestureFeedback('请先在「更多 → 查看照片」添加照片')
    else if (runtime.mode === 'FOCUS') gestureFeedback('正在查看照片 · 食指左右滑动翻页')
    else { runtime.gestureLock = null; setMode('FOCUS', 'gesture'); gestureFeedback('打开回忆相册') }
    return
  }
  if (action === 'ORNAMENT' || action === 'UNDO_ORNAMENT') {
    if (runtime.mode !== 'TREE' || runtime.morphing) { gestureFeedback('先握拳回到圣诞树，再添加挂饰'); return }
    if (action === 'ORNAMENT') addGestureOrnament(now)
    else undoGestureOrnament()
    return
  }
  if (action === 'PHOTO_NEXT' || action === 'PHOTO_PREV') {
    if (listPhotos().length < 2) gestureFeedback('再添加一张照片，就可以左右滑动翻页')
    else { nextPhoto(action === 'PHOTO_NEXT' ? 1 : -1, 'gesture'); gestureFeedback(action === 'PHOTO_NEXT' ? '下一张回忆' : '上一张回忆') }
    return
  }
  if (runtime.mode === 'FOCUS' && (action === 'FOCUS' || action === 'NEXT')) { nextPhoto(1, 'gesture'); return }
  if (runtime.gestureLock) {
    if (action === runtime.gestureLock) return
    runtime.gestureLock = null
  }
  if (action === 'NEXT') nextShape(1, 'gesture')
  else if (action === 'FOCUS' && !listPhotos().length) gestureFeedback('先在「更多 → 查看照片」中添加照片')
  else setMode(action, 'gesture')
}
