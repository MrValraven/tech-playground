import { useEffect, useState, useSyncExternalStore } from 'react'
import { createMusicPlayer } from './player'

export function useAlfamaMusic() {
  const [player] = useState(createMusicPlayer)
  const { isOn, problem } = useSyncExternalStore(player.subscribe, player.getState)

  useEffect(() => () => player.leave(), [player])

  return { isMusicOn: isOn, musicProblem: problem, setIsMusicOn: player.setIsOn }
}
