import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { HalfFloatType } from 'three'
import {
  BloomEffect, EffectComposer, EffectPass, RenderPass, SMAAEffect,
  ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing'

/** Bloom for the glowing veins, roots and seeds, then a soft vignette and filmic tone mapping. */
export function Effects() {
  const { gl, scene, camera, size } = useThree()
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: HalfFloatType })
    c.addPass(new RenderPass(scene, camera))
    c.addPass(
      new EffectPass(
        camera,
        new BloomEffect({ mipmapBlur: true, intensity: 0.85, luminanceThreshold: 0.9, luminanceSmoothing: 0.2, radius: 0.75 }),
        new VignetteEffect({ offset: 0.25, darkness: 0.75 }),
        new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
      ),
    )
    c.addPass(new EffectPass(camera, new SMAAEffect()))
    return c
  }, [gl, scene, camera])

  useEffect(() => composer.setSize(size.width, size.height), [composer, size])
  useEffect(() => () => composer.dispose(), [composer])
  useFrame((_, dt) => composer.render(dt), 1)
  return null
}
