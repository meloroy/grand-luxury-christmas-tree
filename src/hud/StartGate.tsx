import { useRef, type ChangeEvent } from 'react'
import { uploadPhoto } from '../photos/uploadPhoto'
import { MONTHS, PHOTO_COUNT } from '../photos/months'
import { CAPTION_LIMIT } from '../photos/polaroid'
import { pauseMusic, startMusic } from '../session/music'
import { GameButton } from './GameButton'
import {
  assembleShowcase,
  cancelNewRecord,
  confirmNewRecord,
  removePhotoAt,
  reopenRecord,
  requestNewRecord,
  setPhotoCaption,
  useSession,
} from '../session/store'

export function StartGate() {
  const snap = useSession()
  const picker = useRef<HTMLInputElement>(null)
  const slotTarget = useRef<number | null>(null)

  if (snap.phase === 'reveal' || snap.phase === 'play') return null

  const busy = snap.pending.some(Boolean)
  const ready = !busy
  const begin = () => { startMusic(); assembleShowcase() }

  const openSlot = (slot: number | null) => {
    slotTarget.current = slot
    picker.current?.click()
  }

  const onPhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    const target = slotTarget.current
    slotTarget.current = null
    const slots: number[] = []
    if (target !== null && !snap.pending[target]) slots.push(target)
    // Start at the chosen month, then wrap to earlier empty months.
    for (let offset = 0; offset < PHOTO_COUNT; offset += 1) {
      const index = ((target ?? 0) + offset) % PHOTO_COUNT
      if (index !== target && !snap.sources[index] && !snap.pending[index]) slots.push(index)
    }
    files.slice(0, slots.length).forEach((file, index) => {
      const slot = slots[index]
      if (slot !== undefined) uploadPhoto(file, slot)
    })
  }

  return (
    <div className={`gate ${snap.phase === 'upload' ? 'is-upload' : 'is-center'}`}>
      <input ref={picker} className="sr-only" type="file" accept="image/*" multiple tabIndex={-1} aria-label="选择回忆照片" onChange={onPhotos} />
      {snap.phase === 'boot' || snap.phase === 'opening' ? (
        <div className="gate-card gate-card-quiet">
          <p className="eyebrow">圣诞回忆</p>
          <p className="status">{snap.status || '正在准备星光…'}</p>
        </div>
      ) : null}
      {snap.phase === 'choice' ? (
        <div className="gate-card">
          <p className="eyebrow">圣诞回忆</p>
          <h1>圣诞树已保存在此设备</h1>
          <p className="lede">继续上次的圣诞树，或重新开始。照片可以之后再添加。</p>
          <div className="choice-row">
            <GameButton
              type="button"
              className="hud-button is-on"
              onClick={() => {
                startMusic()
                void reopenRecord()
              }}
            >
              打开回忆
            </GameButton>
            <GameButton type="button" className="hud-button" onClick={() => requestNewRecord()}>
              新建回忆
            </GameButton>
          </div>
        </div>
      ) : null}
      {snap.phase === 'upload' ? (
        <div className="gate-card start-scroll">
          <p className="eyebrow">圣诞回忆</p>
          <h1>装点你的圣诞树</h1>
          <p className="lede">照片完全可选，不上传也能直接玩，上传几张也可以。每个月最多一张，支持批量选择，之后还能继续添加。</p>
          {snap.status ? <p className="lede" role="status">{snap.status}</p> : null}
          <p className="count" aria-live="polite">
            已选 {snap.filled} 张照片
          </p>
          <div className="slot-actions">
            <GameButton type="button" className={`hud-button ${ready ? 'is-on' : ''}`} disabled={busy} onClick={begin}>
              {busy ? '照片读取中…' : snap.filled ? '带着照片开始' : '直接开始'}
            </GameButton>
            <GameButton type="button" className="hud-button" onClick={() => openSlot(null)} disabled={snap.sources.every((source, index) => source || snap.pending[index])}>
              批量上传照片
            </GameButton>
            {snap.hasRecord ? (
              <GameButton
                type="button"
                className="hud-button"
                onClick={() => {
                  startMusic()
                  void reopenRecord()
                }}
              >
                打开已存回忆
              </GameButton>
            ) : null}
          </div>
          <div className="slots">
            {snap.sources.map((source, index) => (
              <div className="slot" key={index}>
                <span className="month-label">{MONTHS[index]}</span>
                <GameButton
                  type="button"
                  className="slot-face"
                  disabled={snap.pending[index]}
                  onClick={() => openSlot(index)}
                  aria-label={`${source ? '替换' : '上传'}${MONTHS[index]}的照片`}
                >
                  {source ? <img src={source} alt="" /> : <span>+</span>}
                  {snap.pending[index] ? <span className="slot-wait">…</span> : null}
                </GameButton>
                {source ? <label className="slot-caption">
                  <span>照片说明（选填）</span>
                  <input value={snap.captions[index]} maxLength={CAPTION_LIMIT} placeholder="留下一句回忆"
                    aria-label={`${MONTHS[index]}照片说明`} onChange={(event) => setPhotoCaption(index, event.target.value)} />
                </label> : null}
                {source ? (
                  <GameButton type="button" className="slot-remove" aria-label={`移除${MONTHS[index]}的照片`} onClick={() => removePhotoAt(index)}>
                    移除照片
                  </GameButton>
                ) : null}
              </div>
            ))}
          </div>
          <div className="gate-bar">
            <GameButton
              type="button"
              className={`hud-button assemble ${ready ? 'is-on assemble-ready' : ''}`}
              disabled={!ready}
              onClick={begin}
            >
              {busy ? '照片读取中…' : snap.filled ? '点亮圣诞树' : '不上传，直接体验'}
            </GameButton>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function ConfirmNew() {
  const snap = useSession()
  if (!snap.confirmNew) return null
  return (
    <div className="confirm-layer">
      <div className="gate-card confirm-card" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <p className="eyebrow">新的回忆</p>
        <h2 id="confirm-title">开始记录新的一年？</h2>
        <p className="lede">旧回忆会保留到你开始新的圣诞树。照片可不上传，也可以只选几张。</p>
        {snap.phase === 'play' && snap.saveError ? <p className="lede" role="alert">最近的修改尚未保存，请重试后再新建。</p> : null}
        <div className="choice-row">
          <GameButton type="button" className="hud-button is-on" onClick={() => cancelNewRecord()}>
            保留当前回忆
          </GameButton>
          <GameButton
            type="button"
            className="hud-button"
            onClick={() => {
              pauseMusic()
              void confirmNewRecord()
            }}
          >
            开始新回忆
          </GameButton>
        </div>
      </div>
    </div>
  )
}
