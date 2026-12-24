import type { HandLandmarker } from '@mediapipe/tasks-vision'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { runtime, setCamera } from '../session/store'
import { HandGestureEngine, type HandPose } from './recognizer'
import { gestureFeedback, gesturePointer } from './play'
import { performHandAction } from './actions'
import { DetectionRecovery, preferredHandDelegate, type HandDelegate } from './cameraPolicy'

const MODEL_URL = `${import.meta.env.BASE_URL}mediapipe/hand_landmarker.task`
const POSE_LABEL: Record<HandPose, string> = {
  PALM: '张开手掌', FIST: '握拳', VICTORY: 'V 字', PINCH: '捏合', POINT: '食指', THUMB_UP: '拇指向上', THUMB_DOWN: '拇指向下',
  THREE: '三指', ROCK: '摇滚手势', THUMB_LEFT: '拇指向左', THUMB_RIGHT: '拇指向右',
}

function isPermissionError(error: unknown) {
  return error instanceof DOMException && ['NotAllowedError', 'SecurityError', 'NotFoundError'].includes(error.name)
}

async function openUserCamera() {
  const attempts: MediaStreamConstraints[] = [
    { audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } },
    { audio: false, video: { facingMode: 'user' } },
    { audio: false, video: true },
  ]
  let lastError: unknown
  for (const constraints of attempts) {
    try { return await navigator.mediaDevices.getUserMedia(constraints) }
    catch (error) {
      if (isPermissionError(error)) throw error
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Camera unavailable')
}

function prepareInlineVideo(video: HTMLVideoElement) {
  video.muted = true
  video.defaultMuted = true
  video.playsInline = true
  video.setAttribute('playsinline', 'true')
  video.setAttribute('webkit-playsinline', 'true')
}

async function waitForFrames(video: HTMLVideoElement, active: () => boolean) {
  // Some iOS versions reject play() before the first decoded frame. Do not
  // silently report success: allow autoplay, and wait for real frame dimensions.
  void video.play().catch(() => undefined)
  const deadline = performance.now() + 8000
  while (active()) {
    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0 && !video.paused) return
    if (performance.now() >= deadline) throw new Error('Video frames timed out')
    await new Promise<void>((resolve) => window.setTimeout(resolve, 100))
  }
  throw new Error('Camera session ended')
}

export function useHandCamera(videoRef: RefObject<HTMLVideoElement | null>, paused = false) {
  const stopRef = useRef<(() => void) | null>(null)
  const session = useRef(0)
  const pausedRef = useRef(paused)
  const [status, setStatus] = useState('')

  useEffect(() => { pausedRef.current = paused }, [paused])

  const stop = useCallback(() => {
    session.current += 1
    stopRef.current?.()
    stopRef.current = null
    runtime.handActive = false
    runtime.handX = 0
    runtime.handY = 0
    gesturePointer.active = false
    setStatus('')
    setCamera({ on: false, busy: false, error: false })
  }, [])

  const start = useCallback(async () => {
    if (runtime.cameraOn || runtime.cameraBusy) return
    const video = videoRef.current
    if (!video || !navigator.mediaDevices?.getUserMedia) {
      setCamera({ on: false, busy: false, error: true })
      setStatus('无法访问摄像头，请用 Safari 打开并允许权限')
      return
    }
    stopRef.current?.()
    const id = ++session.current
    setCamera({ busy: true, error: false })
    setStatus('正在开启摄像头…')
    let stream: MediaStream | null = null
    let landmarker: HandLandmarker | null = null
    let raf = 0
    let cleaned = false
    const abort = new AbortController()
    let modelTimer = 0
    const active = () => !cleaned && session.current === id
    let lastStatus = '正在开启摄像头…'
    const report = (message: string) => {
      if (session.current === id && lastStatus !== message) { lastStatus = message; setStatus(message) }
    }
    const clearHand = () => {
      runtime.handActive = false
      runtime.handX = 0
      runtime.handY = 0
      gesturePointer.active = false
    }
    const closeModel = () => {
      const previous = landmarker
      landmarker = null
      try { previous?.close() } catch (error) { console.warn('Hand model close failed', error) }
    }
    const release = () => {
      if (cleaned) return
      cleaned = true
      cancelAnimationFrame(raf)
      window.clearTimeout(modelTimer)
      abort.abort()
      closeModel()
      if (video.srcObject === stream) video.srcObject = null
      stream?.getTracks().forEach((track) => track.stop())
      stream = null
      clearHand()
    }
    stopRef.current = release
    const fail = (message: string, error: unknown) => {
      if (!active()) return
      console.warn(message, error)
      release()
      setCamera({ on: false, busy: false, error: true })
      report(message)
      gestureFeedback(message)
    }

    let stage = '摄像头无法启动，请检查权限'
    try {
      const opened = await openUserCamera()
      if (!active()) { opened.getTracks().forEach((track) => track.stop()); return }
      stream = opened
      prepareInlineVideo(video)
      video.srcObject = stream
      stream.getVideoTracks().forEach((track) => {
        track.addEventListener('ended', () => fail('摄像头已停止，请重新开启手势', new Error('Track ended')))
      })
      setCamera({ on: true, busy: true, error: false })
      stage = '无法读取摄像头画面，请重新开启手势'
      await waitForFrames(video, active)
      if (!active()) return
      stage = '手势模型加载失败，请检查网络后重试'
      report('正在加载手势模型…')
      modelTimer = window.setTimeout(() => fail(stage, new Error('Hand model startup timed out')), 30_000)
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
      if (!active()) return
      const wasm = await FilesetResolver.forVisionTasks(`${import.meta.env.BASE_URL}mediapipe/wasm`)
      if (!active()) return
      const response = await fetch(MODEL_URL, { signal: abort.signal })
      if (!response.ok) throw new Error(`Hand model HTTP ${response.status}`)
      const modelAssetBuffer = new Uint8Array(await response.arrayBuffer())
      if (!active()) return
      const create = async (delegate: HandDelegate) => {
        const instance = await HandLandmarker.createFromOptions(wasm, {
          baseOptions: { modelAssetBuffer, delegate },
          runningMode: 'VIDEO', numHands: 1,
          minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
        })
        if (!active()) { try { instance.close() } catch { /* closed */ }; return null }
        return instance
      }
      let delegate = preferredHandDelegate(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)
      stage = '手势识别器启动失败，请重新开启手势'
      try { landmarker = await create(delegate) }
      catch (error) {
        if (!active()) return
        console.warn('Hand delegate startup failed', delegate, error)
        delegate = delegate === 'GPU' ? 'CPU' : 'GPU'
        landmarker = await create(delegate)
      }
      window.clearTimeout(modelTimer)
      if (!active() || !landmarker) return
      const gestures = new HandGestureEngine()
      const recovery = new DetectionRecovery()
      let lastDetect = 0, lastStamp = -1, lastVideoTime = -1, lastFrameAt = performance.now()
      let smoothX = 0.5, smoothY = 0.5
      const switchToCpu = async () => {
        if (!active()) return
        cancelAnimationFrame(raf)
        clearHand()
        gestures.reset()
        closeModel()
        report('正在切换兼容识别模式…')
        setCamera({ busy: true })
        try {
          modelTimer = window.setTimeout(() => fail('兼容模式启动超时，请重新开启手势', new Error('CPU startup timed out')), 20_000)
          landmarker = await create('CPU')
          window.clearTimeout(modelTimer)
          if (!active() || !landmarker) return
          delegate = 'CPU'
          lastVideoTime = -1
          lastStamp = -1
          lastFrameAt = performance.now()
          report('手势识别已就绪，请把手放入镜头')
          setCamera({ busy: false })
          raf = requestAnimationFrame(tick)
        } catch (error) { fail('手势识别异常，请关闭后重新开启', error) }
      }
      const tick = (now: number) => {
        if (!active() || !landmarker) return
        raf = requestAnimationFrame(tick)
        if (pausedRef.current || runtime.photoEditing || document.hidden || runtime.phase !== 'play') {
          clearHand(); gestures.reset(); lastFrameAt = now; lastVideoTime = -1
          return
        }
        if (video.readyState < 2 || video.paused || video.currentTime === lastVideoTime) {
          if (now - lastFrameAt > 4000) {
            clearHand(); gestures.reset(); report('摄像头画面暂停，请重新开启手势')
          }
          return
        }
        if (now - lastDetect < (delegate === 'CPU' ? 85 : 50)) return
        lastVideoTime = video.currentTime
        lastFrameAt = now
        lastDetect = now
        const stamp = Math.max(lastStamp + 1, now)
        lastStamp = stamp
        let result
        try {
          result = landmarker.detectForVideo(video, stamp)
          recovery.success()
        } catch (error) {
          console.warn('Hand frame detection failed', delegate, error)
          clearHand(); gestures.reset()
          const decision = recovery.failure(delegate)
          if (decision === 'cpu') void switchToCpu()
          else if (decision === 'stop') fail('手势识别异常，请关闭后重新开启', error)
          else report('识别暂时异常，正在重试…')
          return
        }
        const landmarks = result.landmarks[0]
        if (!landmarks) {
          report('手势识别已就绪，请把手放入镜头')
          clearHand(); gestures.reset()
          smoothX += (0.5 - smoothX) * 0.22; smoothY += (0.5 - smoothY) * 0.22
          return
        }
        const palm = landmarks[9] ?? landmarks[0]
        smoothX += (1 - palm.x - smoothX) * 0.35
        smoothY += (palm.y - smoothY) * 0.35
        const { pose, action } = gestures.update(landmarks, now, runtime.mode === 'FOCUS', video.videoWidth / Math.max(1, video.videoHeight))
        report(pose ? `已识别：${POSE_LABEL[pose]}` : '已看到手掌，请保持手势')
        gesturePointer.active = pose === 'POINT' && runtime.mode !== 'FOCUS'
        gesturePointer.x = 1 - landmarks[8].x
        gesturePointer.y = landmarks[8].y
        runtime.handActive = pose !== 'POINT'
        runtime.handX = smoothX - 0.5
        runtime.handY = smoothY - 0.5
        if (action) performHandAction(action, now)
      }
      raf = requestAnimationFrame(tick)
      report('手势识别已就绪，请把手放入镜头')
      setCamera({ on: true, busy: false, error: false })
    } catch (error) { fail(stage, error) }
  }, [videoRef])

  useEffect(() => () => {
    session.current += 1
    stopRef.current?.()
    stopRef.current = null
  }, [])
  return { start, stop, status }
}
