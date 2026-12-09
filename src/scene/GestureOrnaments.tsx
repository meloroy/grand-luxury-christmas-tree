import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGesturePlay, type GestureOrnament } from '../gestures/play'
import { runtime } from '../session/store'
import { getPalette } from './palette'
import { TREE } from './tree'
import { useReducedMotion } from './useReducedMotion'

function starGeometry() {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i += 1) {
    const angle = i / 10 * Math.PI * 2 + Math.PI / 2
    const radius = i % 2 ? 0.12 : 0.26
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 })
  geometry.center()
  return geometry
}

function HangingOrnament({ item, star, reduced }: { item: GestureOrnament; star: THREE.BufferGeometry; reduced: boolean }) {
  const group = useRef<THREE.Group>(null)
  const material = useRef<THREE.MeshStandardMaterial>(null)
  const thread = useRef<THREE.MeshBasicMaterial>(null)
  const t = 0.2 + ((item.id * 5) % 12) / 12 * 0.62
  const angle = t * TREE.turns * Math.PI * 2 + 0.65
  const radius = TREE.radius * (1 - t) ** 0.88 * 1.06
  const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius
  const y = TREE.y0 + t * TREE.height

  useFrame((_, dt) => {
    if (!group.current || !material.current || !thread.current) return
    const tree = runtime.mode === 'TREE' || (runtime.mode === 'FOCUS' && runtime.formed === 'TREE')
    const visible = tree && !runtime.morphing && item.retired === undefined ? 1 : 0
    const age = (performance.now() - item.born) / 1000
    const arrival = reduced ? 1 : 1 - Math.exp(-Math.max(0, age) * 5)
    const opacity = material.current.opacity + (visible * arrival - material.current.opacity) * (1 - Math.exp(-Math.min(dt, 0.1) * 7))
    material.current.opacity = opacity
    thread.current.opacity = opacity * 0.8
    const tint = item.id % 3 === 1 ? getPalette().primary : getPalette().secondary
    material.current.color.copy(tint)
    material.current.emissive.copy(tint)
    thread.current.color.copy(getPalette().secondary)
    group.current.visible = opacity > 0.005
    group.current.position.set(x, y + (reduced ? 0 : (1 - arrival) * 0.14 + Math.sin(age * 1.2 + item.id) * 0.018), z)
    group.current.rotation.z = reduced ? 0 : Math.sin(age * 0.9 + item.id) * 0.035
  })

  return <group ref={group} position={[x, y, z]}>
    <mesh position={[0, 0.29, 0]}><cylinderGeometry args={[0.009, 0.009, 0.32, 5]} />
      <meshBasicMaterial ref={thread} color="#d8ba78" transparent opacity={0} depthWrite={false} />
    </mesh>
    <mesh geometry={item.id % 2 === 0 ? star : undefined}>
      {item.id % 2 ? <sphereGeometry args={[0.22, 16, 12]} /> : null}
      <meshStandardMaterial ref={material} color="#d8ba78" emissive="#d8ba78" emissiveIntensity={0.38}
        metalness={0.72} roughness={0.27} transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  </group>
}

export function GestureOrnaments() {
  const { ornaments, retiring } = useGesturePlay()
  const reduced = useReducedMotion()
  const star = useMemo(starGeometry, [])
  useEffect(() => () => star.dispose(), [star])
  return <group name="gesture-ornaments">{[...ornaments, ...retiring].map((item) => <HangingOrnament key={item.id} item={item} star={star} reduced={reduced} />)}</group>
}
