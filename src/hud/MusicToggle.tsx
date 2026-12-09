import { toggleMusicMuted } from '../session/music'
import { useSession } from '../session/store'

export function MusicToggle() {
  const session = useSession()
  if (session.phase !== 'play') return null
  const label = session.musicMuted ? '静音' : '音乐'
  const action = session.musicMuted ? '开启音乐' : '关闭音乐'

  return <button type="button" className="palette-trigger music-control" onClick={toggleMusicMuted}
    aria-label="音乐静音" aria-pressed={session.musicMuted} title={action}>
    <span className="palette-trigger-icon">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M11 4 6 8H3v8h3l5 4V4Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        {session.musicMuted
          ? <path d="m16 9 6 6m0-6-6 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          : <path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
      </svg>
    </span>
    <span>{label}</span>
  </button>
}
