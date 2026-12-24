import { useEffect, useRef, useState } from 'react'
import { useHandCamera } from '../gestures/useHandCamera'
import { startMusic } from '../session/music'
import { openPhotoSetup, requestNewRecord, runtime, setMode, useSession } from '../session/store'
import { GestureGuide } from './GestureGuide'
import { MoreMenu } from './MoreMenu'
import { shareMemory } from '../session/share'
import { useGesturePlay } from '../gestures/play'

export function Controls() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [sharing, setSharing] = useState(false)
  const sharingRef = useRef(false)
  const [shareStatus, setShareStatus] = useState('')
  const hud = useSession()
  const gesturePlay = useGesturePlay()
  const { start, stop, status: cameraStatus } = useHandCamera(videoRef, guideOpen || moreOpen || sharing || hud.confirmNew)

  useEffect(() => {
    if (hud.phase !== 'play') { stop(); setGuideOpen(false); setMoreOpen(false); setShareStatus('') }
  }, [hud.phase, stop])

  useEffect(() => {
    if (!shareStatus || sharing) return
    const timer = window.setTimeout(() => setShareStatus(''), 4500)
    return () => window.clearTimeout(timer)
  }, [shareStatus, sharing])

  const share = async () => {
    if (sharingRef.current) return
    sharingRef.current = true
    setSharing(true)
    setShareStatus('正在准备回忆图片…')
    try {
      const result = await shareMemory()
      if (runtime.phase === 'play') setShareStatus(result === 'saved' ? '回忆图片已保存，可发送给朋友' : result === 'shared' ? '回忆已分享' : '')
    } catch {
      if (runtime.phase === 'play') setShareStatus('暂时未能生成图片，请再试一次')
    } finally {
      sharingRef.current = false
      setSharing(false)
    }
  }

  if (hud.phase !== 'play') return null

  return (
    <>
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        aria-hidden="true"
        className={
          hud.cameraOn
            ? 'pointer-events-none fixed z-20 h-16 w-16 rounded-full border border-[#e6c878]/70 object-cover shadow-[0_0_24px_rgba(230,200,120,0.25)] [transform:scaleX(-1)] top-[max(0.6rem,env(safe-area-inset-top))] right-[max(0.6rem,env(safe-area-inset-right))] landscape:h-14 landscape:w-14 sm:h-24 sm:w-24'
            : 'pointer-events-none fixed top-0 left-0 h-px w-px opacity-0'
        }
      />
      {hud.cameraOn || hud.cameraBusy || cameraStatus ? <div className="gesture-camera-tools">
        {cameraStatus ? <p role="status" className="gesture-camera-status">{cameraStatus}</p> : null}
        {hud.cameraOn || hud.cameraBusy ? <button type="button" className="gesture-help" aria-haspopup="dialog" onClick={() => setGuideOpen(true)}>手势说明</button> : <button type="button" className="gesture-help" onClick={() => setGuideOpen(true)}>重新开启</button>}
        {hud.mode === 'FOCUS' ? <button type="button" className="gesture-help" onClick={stop}>关闭手势</button> : null}
      </div> : null}
      <MoreMenu open={moreOpen} onOpenChange={setMoreOpen} cameraOn={hud.cameraOn} cameraBusy={hud.cameraBusy} sharing={sharing}
        onPhotos={() => { startMusic(); if (!hud.filled) void openPhotoSetup(); else setMode('FOCUS', 'user') }}
        onCamera={() => { startMusic(); if (hud.cameraOn || hud.cameraBusy) stop(); else setGuideOpen(true) }}
        onNew={requestNewRecord} onShare={() => { void share() }} />
      {shareStatus ? <p className="share-status" role="status">{shareStatus}</p> : null}
      {!shareStatus && gesturePlay.message ? <p className="share-status gesture-feedback" role="status">{gesturePlay.message}</p> : null}
      {guideOpen ? <GestureGuide enabled={hud.cameraOn || hud.cameraBusy} hasPhotos={hud.filled > 0}
        onClose={() => setGuideOpen(false)} onStart={() => { setGuideOpen(false); void start() }} /> : null}
    </>
  )
}
