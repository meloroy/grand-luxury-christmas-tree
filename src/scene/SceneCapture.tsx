import { useFrame } from '@react-three/fiber'
import { useEffect } from 'react'
import { cancelSceneCapture, captureSceneFrame } from './capture'

export function SceneCapture() {
  useEffect(() => () => cancelSceneCapture(), [])
  // EffectComposer renders at priority 1. Capture its finished frame at priority 2.
  useFrame(({ gl }) => captureSceneFrame(gl.domElement), 2)
  return null
}
