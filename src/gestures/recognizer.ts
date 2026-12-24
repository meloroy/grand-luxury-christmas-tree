export type Landmark = { x: number; y: number }
export type HandPose = 'PALM' | 'FIST' | 'VICTORY' | 'PINCH' | 'POINT' | 'THUMB_UP' | 'THUMB_DOWN' | 'THUMB_LEFT' | 'THUMB_RIGHT' | 'THREE' | 'ROCK'
export type HandAction = 'TREE' | 'SCATTER' | 'NEXT' | 'FOCUS' | 'SNOW' | 'ORNAMENT' | 'UNDO_ORNAMENT' | 'PHOTO_NEXT' | 'PHOTO_PREV' | 'PHOTO_OPEN' | 'SPARKLE' | 'COLOR_PREV' | 'COLOR_NEXT'
type Point = { x: number; y: number; time: number }
const distance = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y)

/** Ratios use palm size so the same pose works nearer and farther from the camera. */
export function handPose(points: Landmark[]): HandPose | null {
  if (points.length < 21 || points.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))) return null
  const wrist = points[0], thumb = points[4]
  const scale = Math.max(distance(wrist, points[9]), distance(points[5], points[17]), 0.015)
  const extended = [8, 12, 16, 20].map((tip) => distance(points[tip], wrist) > distance(points[tip - 2], wrist) * 1.22)
  const count = extended.filter(Boolean).length
  if (count === 0 && distance(thumb, wrist) > scale * 1.15) {
    if (thumb.y < points[3].y - scale * 0.18 && thumb.y < wrist.y - scale * 0.85) return 'THUMB_UP'
    if (thumb.y > points[3].y + scale * 0.18 && thumb.y > wrist.y + scale * 0.75) return 'THUMB_DOWN'
    const dx = thumb.x - wrist.x, dy = thumb.y - wrist.y
    if (Math.abs(dx) > scale * 0.85 && Math.abs(dx) > Math.abs(dy) * 1.5 && Math.abs(thumb.x - points[3].x) > scale * 0.14) {
      // The camera preview is mirrored; directions follow the visible hand.
      return dx > 0 ? 'THUMB_LEFT' : 'THUMB_RIGHT'
    }
  }
  if (distance(thumb, points[8]) / scale < 0.26 && count > 0) return 'PINCH'
  if (extended[0] && extended[1] && extended[2] && !extended[3]) return 'THREE'
  if (extended[0] && !extended[1] && !extended[2] && extended[3]) return 'ROCK'
  if (extended[0] && extended[1] && !extended[2] && !extended[3]) return 'VICTORY'
  if (extended[0] && !extended[1] && !extended[2] && !extended[3]) return 'POINT'
  if (count >= 4) return 'PALM'
  if (count === 0) return 'FIST'
  return null
}

export class HandGestureEngine {
  private held: HandPose | null = null
  private since = 0
  private fired = false
  private path: Point[] = []
  private lastPoint = -Infinity
  private lastDynamic = -Infinity
  private photoView = false
  private pointSnowFired = false

  reset() {
    this.held = null
    this.since = 0
    this.fired = false
    this.path = []
    this.lastPoint = -Infinity
    this.pointSnowFired = false
  }

  update(points: Landmark[], now: number, viewingPhoto: boolean, aspect = 4 / 3): { pose: HandPose | null; action: HandAction | null } {
    if (viewingPhoto !== this.photoView) {
      // Keep the held/fired latch when entering photos; the same held pinch/three
      // fingers must not trigger again before the user releases the hand.
      this.path = []; this.lastPoint = -Infinity; this.pointSnowFired = false
      this.photoView = viewingPhoto
    }
    // Landmarks are normalized to width/height; compare in a common coordinate scale.
    const validAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
    const pose = handPose(points.map((point) => ({ x: point.x * validAspect, y: point.y })))
    if (!pose) { this.reset(); return { pose, action: null } }
    if (pose === 'POINT') {
      this.held = null
      this.fired = false
      if (now - this.lastPoint > 330) this.path = []
      this.lastPoint = now
      this.path.push({ x: (1 - points[8].x) * aspect, y: points[8].y, time: now })
      this.path = this.path.filter((point) => now - point.time <= (viewingPhoto ? 700 : 2400))
      let action: HandAction | null = null
      if (viewingPhoto && now - this.lastDynamic > 850 && this.path.length >= 4) {
        const first = this.path[0], last = this.path[this.path.length - 1]
        const dx = (last.x - first.x) / aspect, dy = last.y - first.y
        if (now - first.time >= 120 && Math.abs(dx) > 0.19 && Math.abs(dx) > Math.abs(dy) * 2.2) action = dx < 0 ? 'PHOTO_NEXT' : 'PHOTO_PREV'
      } else if (!viewingPhoto && now - this.lastDynamic > 3500) {
        // A steady held index finger is an accessible alternative to a full circle.
        const hold = this.path.filter((p) => now - p.time <= 1100)
        const steady = hold.length >= 5 && now - hold[0].time >= 750 && hold.every((p) => distance(p, hold[0]) < 0.065)
        if (this.isCircle() || (!this.pointSnowFired && steady)) { action = 'SNOW'; this.pointSnowFired = true }
      }
      if (action) { this.lastDynamic = now; this.path = [] }
      return { pose, action }
    }
    this.path = []
    this.pointSnowFired = false
    if (this.held !== pose) { this.held = pose; this.since = now; this.fired = false; return { pose, action: null } }
    const hold = pose.startsWith('THUMB_') || pose === 'THREE' || pose === 'ROCK' ? 650 : 420
    if (this.fired || now - this.since < hold) return { pose, action: null }
    this.fired = true
    const actions: Partial<Record<HandPose, HandAction>> = {
      PALM: 'SCATTER', FIST: 'TREE', VICTORY: 'NEXT', PINCH: 'FOCUS', THUMB_UP: 'ORNAMENT', THUMB_DOWN: 'UNDO_ORNAMENT',
      THREE: 'PHOTO_OPEN', ROCK: 'SPARKLE', THUMB_LEFT: 'COLOR_PREV', THUMB_RIGHT: 'COLOR_NEXT',
    }
    return { pose, action: actions[pose] ?? null }
  }

  private isCircle() {
    const path = this.path
    if (path.length < 10 || path[path.length - 1].time - path[0].time < 650) return false
    const cx = path.reduce((sum, point) => sum + point.x, 0) / path.length
    const cy = path.reduce((sum, point) => sum + point.y, 0) / path.length
    const radii = path.map((point) => Math.hypot(point.x - cx, point.y - cy))
    const radius = radii.reduce((sum, value) => sum + value, 0) / radii.length
    if (radius < 0.045 || radius > 0.38) return false
    const variance = radii.reduce((sum, value) => sum + (value - radius) ** 2, 0) / radii.length
    if (Math.sqrt(variance) / radius > 0.36 || distance(path[0], path[path.length - 1]) > radius * 0.75) return false
    let angle = 0, travel = 0
    for (let i = 1; i < path.length; i += 1) {
      const previous = Math.atan2(path[i - 1].y - cy, path[i - 1].x - cx)
      const next = Math.atan2(path[i].y - cy, path[i].x - cx)
      const delta = Math.atan2(Math.sin(next - previous), Math.cos(next - previous))
      angle += delta
      travel += Math.abs(delta)
    }
    return Math.abs(angle) > 5.25 && Math.abs(angle) / Math.max(0.001, travel) > 0.8
  }
}
