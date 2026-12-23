import { Vector3 } from 'three'
import { eased } from '../../screenplay/easing'
import { move } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { betweenLeads, dance, nestle, takeTheFloor } from './danceFloor'
import { festaNight, lanternsOn } from './night'

const heart = new Vector3()

export const lanterns: Shot = {
  name: 'lanterns',
  from: atBar(31),
  to: atBar(32),
  prerollSeconds: 2.2,
  light: (_seconds, world) =>
    festaNight(
      lanternsOn({
        subject: betweenLeads(world, 1.1, heart),
        reach: 1.5,
        key: 2.6,
        keyFrom: [0.9, 2.6, 2.2],
        fill: 0.6,
        fillFrom: [-1.5, 1.5, 2.5],
        rim: 1.4,
        rimFrom: [-1.2, 2, -2],
      })
    ),
  begin(world) {
    takeTheFloor(world, atBar(31) - 2.2)
    world.celeste.express({ smile: 0.5 }, 0.01)
    world.graca.express({ smile: 0.6 }, 0.01)
  },
  act(world, seconds) {
    dance(world, atBar(31) + seconds)
    nestle(world, 1)
    world.celeste.closeEyes(1, 0.1)
  },
  frame(camera, seconds) {
    move(
      camera,
      { from: [-1.5, -3.6, 24.2], to: [-1.6, -7.2, 20.1], focalLength: 28, aperture: 0.15 },
      { from: [-3, 16, 66], to: [-1.4, -5.6, 5], focalLength: 25, aperture: 0 },
      eased(seconds, -0.9, 5)
    )
  },
}
