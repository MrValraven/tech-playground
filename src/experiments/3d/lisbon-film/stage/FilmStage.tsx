import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, use, useEffect, useMemo, useRef } from 'react'
import { PerspectiveCamera } from 'three'
import { SceneReadyContext } from '../../../../components/page/sceneReadyContext'
import type { FilmPlayback } from '../playback/filmPlayback'
import FilmCity from './city/FilmCity'
import { createFilmEngine } from './filmEngine'

const fillsItsPlace = (canvas: HTMLCanvasElement) => !canvas.parentElement || Math.abs(canvas.clientWidth - canvas.parentElement.clientWidth) < 1

interface FilmStageProps {
  playback: FilmPlayback
}

interface FilmProps extends FilmStageProps {
  onRehearsed: () => void
}

function Film({ playback, onRehearsed }: FilmProps) {
  const engine = useMemo(() => createFilmEngine(), [])
  const isAnnouncedRef = useRef(false)

  useEffect(() => () => engine.dispose(), [engine])

  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { redShawl: { engine, playback } })
  }, [engine, playback])

  useFrame(({ scene, gl, camera }) => {
    if (!(camera instanceof PerspectiveCamera)) return
    if (engine.hasRehearsed()) engine.update(playback.now(), scene, gl, camera)
    else engine.rehearseNextShot(scene, gl, camera)
  }, -1)

  useFrame(({ scene, gl, camera }) => {
    if (!(camera instanceof PerspectiveCamera)) return
    engine.render(scene, gl, camera)
    if (!engine.hasRehearsed() || isAnnouncedRef.current || !fillsItsPlace(gl.domElement)) return
    isAnnouncedRef.current = true
    onRehearsed()
  }, 1)

  return (
    <>
      {engine.lights.map(part => (
        <primitive key={part.uuid} object={part} />
      ))}
      <primitive object={engine.backdrop} />
      <primitive object={engine.world.group} />
    </>
  )
}

export default function FilmStage({ playback }: FilmStageProps) {
  const markSceneReady = use(SceneReadyContext)

  return (
    <Canvas shadows="percentage" dpr={[1, 2]} gl={{ antialias: false }} aria-label="The Red Shawl, a short film set in Alfama, Lisbon" role="img">
      <Suspense fallback={null}>
        <Film playback={playback} onRehearsed={markSceneReady} />
        <FilmCity />
      </Suspense>
    </Canvas>
  )
}
