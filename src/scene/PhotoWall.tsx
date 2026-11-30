import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { PHOTO_COUNT, MONTHS } from '../photos/months'
import { FOCUS_PHOTO_SCALE, captionTexture, paperTexture, photoAspect, polaroidLayout } from '../photos/polaroid'
import { focusMonth, getPhotoTexture, nextPhoto, runtime, useSession } from '../session/store'
import { getPhotoPose } from './sim'

function Polaroid({ index, texture, caption, paper, wood }: {
  index: number; texture: THREE.Texture; caption: string; paper: THREE.Texture; wood: THREE.Texture
}) {
  const ref = useRef<THREE.Group>(null)
  const hovered = useRef(false)
  const hoverMix = useRef(0)
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const motion = useMemo(() => ({
    selected: false, elapsed: 2, from: new THREE.Vector3(), fromRotation: new THREE.Quaternion(), fromScale: 0.001,
    target: new THREE.Vector3(), rotation: new THREE.Quaternion(), parentRotation: new THREE.Quaternion(),
    forward: new THREE.Vector3(), up: new THREE.Vector3(), euler: new THREE.Euler(),
  }), [])
  const layout = polaroidLayout(photoAspect(texture.image))
  const { width, height, frameWidth, frameHeight, imageY, thickness, bottom } = layout
  const label = useMemo(() => captionTexture(MONTHS[index], caption, frameWidth, bottom), [index, caption, frameWidth, bottom])
  useEffect(() => () => { label.dispose(); document.body.style.cursor = '' }, [label])

  useFrame((state, dt) => {
    const group = ref.current, pose = getPhotoPose(index)
    if (!group) return
    const focus = runtime.mode === 'FOCUS'
    const selected = focus && runtime.focusIndex === index
    if (selected !== motion.selected) {
      motion.selected = selected; motion.elapsed = 0
      motion.from.copy(group.position); motion.fromRotation.copy(group.quaternion); motion.fromScale = group.scale.x
    }
    motion.elapsed += Math.min(dt, 0.05)
    const hover = hovered.current && !focus
    hoverMix.current = THREE.MathUtils.damp(hoverMix.current, hover ? 1 : 0, 8, dt)
    motion.target.set(pose.x, pose.y + hoverMix.current * 0.07, pose.z)
    motion.rotation.setFromEuler(motion.euler.set(pose.rx, pose.ry, pose.rz + (focus ? 0 : Math.sin(state.clock.elapsedTime * 1.1 + index) * 0.018)))
    let targetScale = pose.s * (1 + hoverMix.current * 0.08)
    if (selected) {
      const tan = Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2))
      const distance = Math.max((frameHeight + layout.clipOverhang) * FOCUS_PHOTO_SCALE, frameWidth * FOCUS_PHOTO_SCALE / Math.max(size.width / size.height, 0.2)) * 1.3 / (2 * tan)
      camera.getWorldDirection(motion.forward)
      motion.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
      motion.target.copy(camera.position).addScaledVector(motion.forward, distance).addScaledVector(motion.up, distance * tan * 0.08)
      motion.rotation.copy(camera.quaternion)
      if (group.parent) {
        group.parent.updateWorldMatrix(true, false)
        group.parent.worldToLocal(motion.target)
        group.parent.getWorldQuaternion(motion.parentRotation).invert()
        motion.rotation.premultiply(motion.parentRotation)
      }
      targetScale = FOCUS_PHOTO_SCALE
    }
    const duration = selected ? 1.2 : 1.05
    const t = THREE.MathUtils.clamp(motion.elapsed / duration, 0, 1)
    const ease = t * t * t * (t * (t * 6 - 15) + 10)
    if (t < 1) {
      group.position.lerpVectors(motion.from, motion.target, ease)
      group.quaternion.slerpQuaternions(motion.fromRotation, motion.rotation, ease)
      group.scale.setScalar(THREE.MathUtils.lerp(motion.fromScale, targetScale, ease))
    } else {
      group.position.copy(motion.target); group.quaternion.copy(motion.rotation)
      group.scale.setScalar(THREE.MathUtils.damp(group.scale.x, Math.max(0.001, targetScale), 7, dt))
    }
  })

  return <group ref={ref} scale={0.001} onClick={(event) => {
    if (event.delta > 5 || runtime.photoEditing) return
    event.stopPropagation()
    if (runtime.mode === 'FOCUS' && runtime.focusIndex === index) nextPhoto(1)
    else focusMonth(index)
  }} onPointerOver={(event) => {
    event.stopPropagation(); hovered.current = true; document.body.style.cursor = 'pointer'
  }} onPointerOut={() => { hovered.current = false; document.body.style.cursor = '' }}>
    <mesh>
      <boxGeometry args={[frameWidth, frameHeight, thickness]} />
      <meshBasicMaterial map={paper} color="#c4baa6" toneMapped={false} />
    </mesh>
    {([1, -1] as const).map((side) => <group key={side} position={[0, 0, side * (thickness / 2 + 0.002)]} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
      <mesh position={[0, imageY, 0.001]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} />
      </mesh>
      <mesh position={[0, -frameHeight / 2 + bottom / 2, 0.002]}>
        <planeGeometry args={[frameWidth - 0.04, bottom - 0.035]} />
        <meshBasicMaterial map={label} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>)}
    <group position={[0, frameHeight / 2 + 0.015, 0]} rotation={[0, 0, Math.sin(index * 2) * 0.07]}>
      {[-1, 1].map((side) => <mesh key={side} position={[0, 0, side * 0.036]} rotation={[side * -0.08, 0, 0]}>
        <boxGeometry args={[0.09, 0.24, 0.04]} />
        <meshBasicMaterial map={wood} color="#e9c995" />
      </mesh>)}
      <mesh position={[0, 0, 0.06]}>
        <torusGeometry args={[0.027, 0.006, 5, 12]} />
        <meshBasicMaterial color="#887152" />
      </mesh>
    </group>
  </group>
}

export function PhotoWall() {
  const snapshot = useSession()
  const paper = useMemo(() => paperTexture(), [])
  const wood = useMemo(() => paperTexture(true), [])
  useEffect(() => () => { paper.dispose(); wood.dispose() }, [paper, wood])
  const photos = useMemo(() => Array.from({ length: PHOTO_COUNT }, (_, index) => {
    const texture = getPhotoTexture(index)
    return texture ? { index, texture } : null
  }).filter((item): item is { index: number; texture: THREE.Texture } => item !== null), [snapshot.sources])

  return <group renderOrder={1}>
    {photos.map((photo) => <Polaroid key={photo.index} {...photo} caption={snapshot.captions[photo.index]} paper={paper} wood={wood} />)}
  </group>
}
