import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { getQuality } from './quality'
import { writeParticlePoints } from './sim'

/** One screen-projected point per particle instead of a tiny jagged mesh.
 * Analytic coverage retains bright, distinct cores and smooth subpixel edges. */
export function ParticleField() {
  const quality = getQuality()
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const count = quality.particles
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage))
    return geo
  }, [quality.particles])
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: { uPixelScale: { value: 1 } },
    vertexShader: `
      uniform float uPixelScale;
      attribute vec3 aTint;
      attribute float aSize;
      varying vec3 vTint;
      varying float vDiameter;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vTint = aTint;
        vDiameter = clamp(2.0 * aSize * uPixelScale / max(1.0, -mv.z), 1.25, 16.0);
        gl_PointSize = vDiameter;
      }
    `,
    fragmentShader: `
      varying vec3 vTint;
      varying float vDiameter;
      void main() {
        float radius = length((gl_PointCoord - 0.5) * 2.0);
        float aa = clamp(1.5 / vDiameter, 0.12, 0.85);
        float coverage = 1.0 - smoothstep(1.0 - aa, 1.0, radius);
        if (coverage < 0.005) discard;
        float core = 1.0 - smoothstep(0.12, 0.80, radius);
        gl_FragColor = vec4(vTint * (0.94 + core * 0.10), coverage * (0.78 + core * 0.20));
        #include <colorspace_fragment>
      }
    `,
  }), [])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])
  useFrame(({ gl, camera, size }) => {
    material.uniforms.uPixelScale.value = size.height * gl.getPixelRatio() * camera.projectionMatrix.elements[5] * 0.5
    writeParticlePoints(geometry)
  })
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={2} raycast={() => {}} />
}
