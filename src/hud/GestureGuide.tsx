import { useEffect, useRef } from 'react'
import { GameButton } from './GameButton'

type Gesture = 'palm' | 'fist' | 'victory' | 'pinch' | 'circle' | 'thumb' | 'swipe' | 'three' | 'rock' | 'color'

const gestures: { icon: Gesture; title: string; detail: string }[] = [
  { icon: 'circle', title: '竖起食指 / 画圈', detail: '伸出食指停留约一秒，或画一圈，触发全屏飘雪' },
  { icon: 'three', title: '竖起三根手指', detail: '伸出食指、中指、无名指，直接打开照片' },
  { icon: 'rock', title: '摇滚手势', detail: '只伸食指和小指，召唤一片金色星光' },
  { icon: 'color', title: '拇指朝左 / 朝右', detail: '其余四指握拳，切换上一款 / 下一款配色' },
  { icon: 'thumb', title: '拇指朝上 / 朝下', detail: '树形时添加挂饰 / 撤回最近一枚' },
  { icon: 'swipe', title: '食指左右滑动', detail: '看照片时，向左下一张、向右上一张' },
  { icon: 'palm', title: '张开手掌', detail: '让粒子散开，漂浮在星空里' },
  { icon: 'fist', title: '握拳', detail: '重新聚成圣诞树，也可退出照片展示' },
  { icon: 'victory', title: '比一个 V', detail: '切换造型；看照片时切换下一张' },
  { icon: 'pinch', title: '拇指与食指捏合', detail: '打开照片；再次捏合切换下一张' },
]

function GestureIcon({ gesture }: { gesture: Gesture }) {
  const paths: Record<Gesture, string> = {
    three: 'M23 54v-6c-5-4-10-10-12-17-2-5 2-7 5-3l5 6V15c0-5 6-5 6 0v14-19c0-5 6-5 6 0v19-15c0-5 6-5 6 0v19c1-6 7-6 7 0v9c0 3-2 6-4 8v4M23 48h19',
    rock: 'M24 54v-7c-5-4-10-10-12-17-2-5 2-7 5-3l5 6V14c0-5 6-5 6 0v18c0-7 6-7 6-1v3c0-7 6-7 6-1v-12c0-5 6-5 6 0v17c0 5-2 8-5 11v5M24 48h17',
    color: 'M20 29h7l12-12c3-3 6 1 4 5l-5 7h9c5 0 6 3 5 7l-4 14H20M12 29h8v21h-8M11 10h42m-5-5 5 5-5 5M16 5l-5 5 5 5',
    circle: 'M26 54v-7c-6-3-10-10-11-16-1-4 4-6 6-2l4 6V15c0-5 6-5 6 0v17c3-3 7-1 6 3 3-3 7-1 6 3 4-2 7 1 5 5l-6 8v3M25 48h17M42 10a14 14 0 1 1-1 26m1-26 1 7m-1-7 7 2',
    thumb: 'M23 29 30 12c2-5 7-3 6 2l-2 13h12c5 0 6 3 5 7l-4 16H24V29Zm-9 0h9v21h-9V29M8 8v13m-4-4 4 4 4-4',
    swipe: 'M25 55v-6c-6-4-9-10-11-16-1-4 4-6 6-2l4 5V18c0-5 6-5 6 0v16c3-3 7-1 6 3 3-3 7-1 6 3 4-2 7 1 5 5l-6 6v4M25 49h16M10 8h43M15 3l-5 5 5 5M48 3l5 5-5 5',
    palm: 'M23 54v-6c-5-4-9-10-12-17-2-5 2-7 5-3l5 6V16c0-5 6-5 6 0v13-19c0-5 6-5 6 0v19-17c0-5 6-5 6 0v18-12c0-5 6-5 6 0v21c0 8-4 12-7 15v2M23 49h15',
    fist: 'M22 53v-7c-7-4-10-11-10-18v-6c0-5 7-5 7 0v9-15c0-5 7-5 7 0v12-15c0-5 7-5 7 0v15-12c0-5 7-5 7 0v15-9c0-5 7-5 7 0v13c0 6-3 10-8 13v5M17 32l9-4c4-2 7 4 3 6l-6 3M22 48h17',
    victory: 'M23 54v-7c-6-3-9-9-10-15-1-4 4-6 6-2l4 5-8-23c-2-5 4-7 6-2l10 21 6-23c1-5 7-4 6 1l-5 23c2-5 8-3 7 2 3-3 7-1 6 3l-2 5c-1 4-5 8-9 10v2M24 32l8 5c3 2 1 7-3 5l-6-3M23 49h17',
    pinch: 'M23 54v-7c-6-4-10-11-11-17-1-4 4-6 6-2l5 7 9-10c3-3 5-4 8-3l5 2c4 2 2 7-2 6l-5-1-6 8 9-5c4-2 7 3 3 6l-5 4 7-2c4-1 6 4 2 6l-7 4-3 4M23 49h14M29 16l3-5m9 4 2-5m5 10 5-1',
  }
  return <svg viewBox="0 0 64 64" width="52" height="52" fill="none" aria-hidden="true">
    <path d={paths[gesture]} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

type GestureGuideProps = {
  enabled: boolean
  hasPhotos: boolean
  onClose: () => void
  onStart: () => void
}

export function GestureGuide({ enabled, hasPhotos, onClose, onStart }: GestureGuideProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const element = dialog.current
    const previousFocus = document.activeElement
    element?.showModal()
    title.current?.focus({ preventScroll: true })
    return () => {
      element?.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true })
    }
  }, [])

  return <dialog ref={dialog} className="gesture-guide" aria-labelledby="gesture-guide-title" aria-describedby="gesture-guide-intro"
    onCancel={(event) => { event.preventDefault(); onClose() }}
    onKeyDown={(event) => {
      event.stopPropagation()
      if (event.key !== 'Tab') return
      const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
      const first = buttons[0], last = buttons[buttons.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === title.current)) {
        event.preventDefault(); last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus()
      }
    }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return
      const box = event.currentTarget.getBoundingClientRect()
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose()
    }}>
    <div className="gesture-guide-body">
      <header className="gesture-guide-header">
        <h2 ref={title} tabIndex={-1} id="gesture-guide-title">手势怎么玩</h2>
        <GameButton className="gesture-guide-close" aria-label="关闭手势说明" onClick={onClose}>
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
        </GameButton>
      </header>
      <div className="gesture-guide-scroll">
      <p id="gesture-guide-intro" className="gesture-guide-intro">把一只手完整放进镜头，先试试食指停留一秒，召唤全屏飘雪。</p>
      <ul className="gesture-guide-list">
        {gestures.map((gesture) => <li key={gesture.icon}>
          <span className="gesture-guide-icon"><GestureIcon gesture={gesture.icon} /></span>
          <div><h3>{gesture.title}</h3><p>{gesture.detail}</p></div>
        </li>)}
      </ul>
      <div className="gesture-guide-tips">
        <p>固定手势保持约半秒，画圈用一到两秒。连续操作时，先松开，再做一次。看造型时移动手掌，可以轻轻转动视角。</p>
        {!hasPhotos ? <p>上传照片后，即可用捏合手势或三指手势查看回忆。</p> : null}
      </div>
      </div>
      <footer className="gesture-guide-footer">
        <p>{enabled ? '忘记操作时，点击摄像头下方的「手势说明」即可重看。' : '接下来请允许摄像头权限，在光线充足的地方体验。'}</p>
        <div className="gesture-guide-actions">
          {enabled ? <GameButton className="is-on" onClick={onClose}>继续体验</GameButton> : <>
            <GameButton onClick={onClose}>暂不开启</GameButton>
            <GameButton className="is-on" onClick={onStart}>开启摄像头</GameButton>
          </>}
        </div>
      </footer>
    </div>
  </dialog>
}
