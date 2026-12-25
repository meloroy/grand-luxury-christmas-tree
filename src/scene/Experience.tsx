import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import { ToneMappingMode } from 'postprocessing'
import { useSession } from '../session/store'
import { CameraRig } from './CameraRig'
import { Lamp } from './Lamp'
import { getQuality, supportedMultisampling } from './quality'
import { Showcase } from './Showcase'
import { GestureSky, SnowFall } from './Snow'
import { Starfield } from './Starfield'
import { PointerTrail } from './PointerTrail'

export function Experience() {
  const phase = useSession().phase
  const quality = getQuality()
  const renderer = useThree((state) => state.gl)
  const samples = useMemo(() => supportedMultisampling(renderer.getContext(), quality.multisampling), [renderer, quality.multisampling])
  const assembled = phase === 'reveal' || phase === 'play'

  return (
    <>
      <color attach="background" args={['#000000']} />
      <Starfield />
      <SnowFall count={assembled ? quality.falling : Math.min(360, quality.falling)} />
      <CameraRig />
      {assembled ? (
        <>
          <Showcase />
          <Lamp />
          <PointerTrail />
          <GestureSky effect="snow" />
          <GestureSky effect="sparkle" />
          <EffectComposer multisampling={samples} enableNormalPass={false}>
            <Bloom
              luminanceThreshold={quality.bloomThreshold}
              intensity={quality.bloomIntensity}
              luminanceSmoothing={0.16}
              mipmapBlur
              levels={quality.bloomLevels}
              radius={0.26}
            />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            <Vignette offset={0.2} darkness={0.55} />
          </EffectComposer>
        </>
      ) : null}
    </>
  )
}
