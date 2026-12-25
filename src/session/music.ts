import { runtime, setMusicMuted } from './store'

let audio: HTMLAudioElement | null = null
let started = false
let starting = false
let generation = 0
let fade = 0

function element() {
  if (!audio) {
    audio = new Audio(`${import.meta.env.BASE_URL}seasonal/quiet-christmas.mp3`)
    audio.loop = true
    audio.preload = 'auto'
    audio.volume = 0
  }
  return audio
}

export function startMusic() {
  if (runtime.musicMuted) return
  const node = element()
  node.loop = true
  if (starting || (started && !node.paused)) return
  const request = ++generation
  starting = true
  node.volume = 0
  void node
    .play()
    .then(() => {
      if (request !== generation || runtime.musicMuted) return
      started = true
      if (fade) return
      fade = window.setInterval(() => {
        if (!audio) return
        audio.volume = Math.min(0.85, audio.volume + 0.04)
        if (audio.volume >= 0.85 && fade) {
          window.clearInterval(fade)
          fade = 0
        }
      }, 90)
    })
    .catch(() => {
      if (request === generation) started = false
    })
    .finally(() => {
      if (request === generation) starting = false
    })
}

export function pauseMusic() {
  generation += 1
  starting = false
  if (fade) window.clearInterval(fade)
  fade = 0
  audio?.pause()
  started = false
}

export function toggleMusicMuted() {
  const muted = !runtime.musicMuted
  setMusicMuted(muted)
  if (audio) audio.muted = muted
  if (muted) pauseMusic()
  else startMusic()
}

export function installMusicUnlock() {
  window.addEventListener(
    'pointerdown',
    () => {
      if (runtime.phase === 'reveal' || runtime.phase === 'play') startMusic()
    },
    { capture: true },
  )
}

export function musicStarted() {
  return started
}
