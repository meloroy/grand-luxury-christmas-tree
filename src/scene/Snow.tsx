import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { getQuality } from './quality'
import { hash } from './shapes'
import { getPalette } from './palette'
import { getPower } from './sim'
import { TREE } from './tree'
import { getGesturePlay } from '../gestures/play'
import { runtime } from '../session/store'
import { useReducedMotion } from './useReducedMotion'

function snowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.CanvasTexture(canvas)
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  glow.addColorStop(0, 'rgba(255,255,255,1)')
  glow.addColorStop(0.28, 'rgba(255,255,255,0.75)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 64, 64)
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.2
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(32, 32)
    ctx.lineTo(32 + Math.cos(angle) * 22, 32 + Math.sin(angle) * 22)
    ctx.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function SnowGround() {
  const quality = getQuality()
  const geometry = useMemo(() => {
    const count = quality.ground
    const positions = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    for (let i = 0; i < count; i += 1) {
      const band = Math.floor(hash(i + 301) * 5)
      const a = hash(i + 302) * Math.PI * 2
      const loose = hash(i + 303) > 0.82
      const r = loose
        ? 4 + hash(i + 304) * 6
        : 4.5 + band * 1.05 + Math.sin(a * 3 + band) * 0.12 + (hash(i + 304) - 0.5) * 0.26
      positions[i * 3] = Math.cos(a) * r
      positions[i * 3 + 1] = (hash(i + 305) - 0.5) * (loose ? 0.7 : 0.16)
      positions[i * 3 + 2] = Math.sin(a) * r
      phases[i] = hash(i + 306)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    return geo
  }, [quality.ground])

  const shader = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPower: { value: 0 },
          uPrimary: { value: getPalette().primary },
          uSecondary: { value: getPalette().secondary },
        },
        vertexShader: `
          uniform float uTime;
          attribute float aPhase;
          varying float vPhase;
          void main() {
            vPhase = aPhase;
            vec3 p = position;
            float turn = uTime * (0.025 + aPhase * 0.018);
            p.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xz;
            float wave = sin(p.x * 0.55 + uTime * 0.65 + aPhase) * cos(p.z * 0.5 + uTime * 0.5);
            p.y += wave * 0.08 + sin(uTime * 0.8 + aPhase * 6.2831) * 0.06;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = (0.35 + aPhase * 0.6) * (90.0 / max(1.0, -mv.z));
          }
        `,
        fragmentShader: `
          uniform float uPower;
          uniform vec3 uPrimary;
          uniform vec3 uSecondary;
          varying float vPhase;
          void main() {
            vec2 c = gl_PointCoord - vec2(0.5);
            float a = 1.0 - smoothstep(0.02, 0.5, length(c));
            float glow = (0.025 + uPower * 0.28) * (0.5 + vPhase * 0.5);
            vec3 col = mix(uPrimary * 0.78, uSecondary * 0.98, step(0.52, vPhase));
            gl_FragColor = vec4(col, a * glow);
          }
        `,
      }),
    [],
  )

  useFrame((_, dt) => {
    shader.uniforms.uTime.value += dt
    shader.uniforms.uPower.value = getPower()
  })

  return <points geometry={geometry} material={shader} position={[0, TREE.y0 - 0.15, 0]} frustumCulled={false} />
}

export function SnowFall({ count }: { count: number }) {
  const reduced = useReducedMotion()
  const strength = useRef(0)
  const material = useRef<THREE.PointsMaterial>(null)
  const extra = Math.min(560, Math.round(count * 0.8))
  const capacity = count + extra
  const map = useMemo(() => snowTexture(), [])
  const positions = useMemo(() => {
    const array = new Float32Array(capacity * 3)
    for (let i = 0; i < capacity; i += 1) {
      array[i * 3] = (Math.random() - 0.5) * 36
      array[i * 3 + 1] = Math.random() * 24 - 4
      array[i * 3 + 2] = (Math.random() - 0.5) * 28
    }
    return array
  }, [capacity])
  const speeds = useMemo(() => Float32Array.from({ length: capacity }, () => 0.35 + Math.random() * 0.9), [capacity])
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setDrawRange(0, count)
    return geo
  }, [positions, count])

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => map.dispose(), [map])

  useFrame((_, dt) => {
    if (document.hidden) return
    const step = Math.min(dt, 0.05)
    const snowing = runtime.phase === 'play' && getGesturePlay().snowUntil > performance.now()
    const target = snowing ? (reduced ? 0.3 : 1) : 0
    strength.current += (target - strength.current) * (1 - Math.exp(-step * 2.2))
    geometry.setDrawRange(0, count + Math.floor(extra * strength.current))
    if (material.current) material.current.opacity = 0.42 + strength.current * 0.12
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute
    const array = attr.array as Float32Array
    for (let i = 0; i < capacity; i += 1) {
      array[i * 3 + 1] -= speeds[i] * step * (reduced ? 0.35 : 1 + strength.current * 0.7)
      array[i * 3] += Math.sin(array[i * 3 + 1] * 0.4 + i) * step * (reduced ? 0.04 : 0.15 + strength.current * 0.26)
      if (array[i * 3 + 1] < -4) {
        array[i * 3 + 1] = 18
        array[i * 3] = (Math.random() - 0.5) * 36
        array[i * 3 + 2] = (Math.random() - 0.5) * 28
      }
    }
    attr.needsUpdate = true
  })

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={3}>
      <pointsMaterial
        ref={material}
        map={map}
        color="#fff1c9"
        size={0.08}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        opacity={0.42}
        sizeAttenuation
        toneMapped={false}
      />
    </points>
  )
}

/** Viewport-space flakes use CSS-pixel sizes, so the effect stays full-screen
 * in portrait, landscape and photo mode regardless of camera/scene framing. */
export function GestureSky({ effect }: { effect: 'snow' | 'sparkle' }) {
  const gl = useThree((state) => state.gl)
  const reduced = useReducedMotion()
  const strength = useRef(0)
  const points = useRef<THREE.Points>(null)
  const count = effect === 'snow' ? (getQuality().tier === 'desktop' ? 320 : 190) : 90
  const geometry = useMemo(() => {
    const xy = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    // Stratification keeps flakes spread over the whole viewport from frame one.
    const columns = Math.ceil(Math.sqrt(count))
    const rows = Math.ceil(count / columns)
    for (let i = 0; i < count; i++) {
      xy[i * 3] = ((i % columns + hash(i + 1251)) / columns) * 2 - 1
      xy[i * 3 + 1] = ((Math.floor(i / columns) + hash(i + 2251)) / rows) * 2 - 1
      seed[i] = hash(i + 3251)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(xy, 3))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return geometry
  }, [count])
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    blending: effect === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uStrength: { value: 0 }, uSnow: { value: effect === 'snow' ? 1 : 0 }, uMotion: { value: 1 } },
    vertexShader: `
      uniform float uTime, uDpr, uStrength, uSnow, uMotion;
      attribute float aSeed; varying float vSeed, vAlpha;
      void main() {
        float t = uTime * uMotion;
        float y = position.y; float x = position.x;
        if (uSnow > 0.5) {
          y = mod(position.y+1.14-t*(0.11+aSeed*0.30),2.28)-1.14;
          x = mod(position.x+1.10+sin(t*(0.7+aSeed)+aSeed*31.0)*0.055,2.20)-1.10;
        }
        gl_Position=vec4(x,y,0.0,1.0);
        vSeed=aSeed;
        float twinkle=0.6+0.4*sin(uTime*3.0+aSeed*53.0);
        vAlpha=uStrength*(uSnow>0.5 ? (0.32+aSeed*0.55) : twinkle);
        gl_PointSize=(uSnow>0.5 ? (2.0+5.5*aSeed*aSeed) : (3.0+12.0*aSeed*aSeed))*uDpr;
      }`,
    fragmentShader: `
      uniform float uSnow; varying float vSeed, vAlpha;
      void main() {
        vec2 p=gl_PointCoord-vec2(0.5); float r=length(p);
        float dotGlow=exp(-r*r*17.0)*(1.0-smoothstep(0.38,0.5,r));
        float angle=atan(p.y,p.x);
        float spokes=pow(abs(cos(angle*(uSnow>0.5 ? 3.0 : 2.0))),14.0)*(1.0-smoothstep(0.12,0.49,r));
        float opacity=(mix(dotGlow,max(dotGlow*0.7,spokes),smoothstep(0.42,0.98,vSeed)))*vAlpha;
        if (opacity<0.005) discard;
        vec3 col = uSnow>0.5 ? vec3(1.0,0.98,0.94) : vec3(1.0,0.78,0.35);
        gl_FragColor=vec4(col,opacity);
      }`,
  }), [effect])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])
  useFrame((_, dt) => {
    const play = getGesturePlay()
    const until = effect === 'snow' ? play.snowUntil : play.sparkleUntil
    const enabled = runtime.phase === 'play' && !document.hidden && until > performance.now()
    const target = enabled ? (reduced ? 0.42 : 1) : 0
    strength.current += (target - strength.current) * (1-Math.exp(-Math.min(dt, 0.1)*4))
    material.uniforms.uTime.value += Math.min(dt, 0.1)
    material.uniforms.uDpr.value = Math.min(gl.getPixelRatio(), 1.8)
    material.uniforms.uStrength.value = strength.current
    material.uniforms.uMotion.value = reduced ? 0.25 : 1
    if (points.current) points.current.visible = strength.current > 0.005
  })
  return <points ref={points} visible={false} geometry={geometry} material={material} frustumCulled={false} renderOrder={6} raycast={() => {}} />
}
