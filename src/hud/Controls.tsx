import { useEffect, useRef, useState, type RefObject } from 'react'
import { useHandCamera } from '../gestures/useHandCamera'
import { startMusic, toggleMusicMuted } from '../session/music'
import { openPhotoSetup, requestNewRecord, setMode, useSession } from '../session/store'
import { GestureGuide } from './GestureGuide'
import { MoreMenu } from './MoreMenu'
import { useGesturePlay } from '../gestures/play'
import { useSceneHudHidden } from './useSceneHudHidden'

export function Controls({ wakeMenuRef }: { wakeMenuRef: RefObject<(() => boolean) | null> }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const hud = useSession()
  const gesturePlay = useGesturePlay()
  const { start, stop, status: cameraStatus } = useHandCamera(videoRef, guideOpen || moreOpen || hud.confirmNew)
  const handInteracting = hud.cameraOn && /^(已识别：|已看到手掌)/.test(cameraStatus ?? '')
  const { hidden: sceneHudHidden, wakeOnBlankTap } = useSceneHudHidden(hud.phase === 'play', hud.transitioning || handInteracting || Boolean(gesturePlay.message))
  useEffect(() => {
    wakeMenuRef.current = wakeOnBlankTap
    return () => { wakeMenuRef.current = null }
  }, [wakeMenuRef, wakeOnBlankTap])

  useEffect(() => {
    if (hud.phase !== 'play') { stop(); setGuideOpen(false); setMoreOpen(false) }
  }, [hud.phase, stop])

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
      <MoreMenu open={moreOpen} onOpenChange={setMoreOpen} cameraOn={hud.cameraOn} cameraBusy={hud.cameraBusy}
        hidden={!moreOpen && sceneHudHidden} musicMuted={hud.musicMuted}
        paletteAvailable={hud.mode !== 'FOCUS'} onMusic={toggleMusicMuted}
        onPhotos={() => { startMusic(); if (!hud.filled) void openPhotoSetup(); else setMode('FOCUS', 'user') }}
        onCamera={() => { startMusic(); if (hud.cameraOn || hud.cameraBusy) stop(); else setGuideOpen(true) }}
        onNew={requestNewRecord} />
      {gesturePlay.message ? <p className="share-status gesture-feedback" role="status">{gesturePlay.message}</p> : null}
      {guideOpen ? <GestureGuide enabled={hud.cameraOn || hud.cameraBusy} hasPhotos={hud.filled > 0}
        onClose={() => setGuideOpen(false)} onStart={() => { setGuideOpen(false); void start() }} /> : null}
    </>
  )
}
