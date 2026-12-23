import { Group, Mesh, Vector3 } from 'three'
import type { Spot } from '../../../alfama-tram/neighbourhood'
import { createCrowdMaterial } from '../../../alfama-tram/people/crowdMaterial'
import { choreograph } from '../../../alfama-tram/people/dancing'
import { Figure } from '../../../alfama-tram/people/figure'
import { JointFrames } from '../../../alfama-tram/people/jointFrames'
import type { Look } from '../../../alfama-tram/people/look'
import { createPhysique } from '../../../alfama-tram/people/physique'
import { sketchPerson } from '../../../alfama-tram/people/sketchPerson'
import { FineFigureMesh } from './fineFigureMesh'

const STEP = 1 / 60
const SETTLING_STEPS = 60

const suited: Look = {
  skin: '#c99b7a',
  lips: '#6d4038',
  hair: { style: 'cropped', color: '#131314' },
  brows: '#151515',
  top: { color: '#59606a', sleeves: 'long', isLoose: true },
  lower: { kind: 'trousers', color: '#3a3a40', hem: 0.09 },
  shoes: { color: '#1b1a1f', sole: '#0f0f10' },
  headwear: { kind: 'flatCap', color: '#3a3734' },
  hasGlasses: false,
}

const dressed: Look = {
  ...suited,
  hair: { style: 'bob', color: '#4a3527' },
  top: { color: '#8f9aa6', sleeves: 'short', isLoose: false },
  lower: { kind: 'skirt', color: '#8f9aa6', trim: '#e6e2d8', fabric: 'dots', hem: 0.36 },
  headwear: undefined,
}

const couples: { looks: [Look, Look]; across: number; behind: number }[] = [
  { looks: [suited, dressed], across: -1.5, behind: -3.3 },
  {
    looks: [
      { ...suited, skin: '#8a6148', headwear: undefined, top: { color: '#c9c3b4', sleeves: 'long', isLoose: true } },
      { ...dressed, hair: { style: 'long', color: '#2a1f18' }, top: { color: '#5c6a5e', sleeves: 'short', isLoose: false }, lower: { kind: 'skirt', color: '#4c5a50', trim: '#d8d2c0', fabric: 'pinstripe', hem: 0.32 } },
    ],
    across: 1.55,
    behind: -3.7,
  },
]

const tall = createPhysique({ height: 1.74, girth: 0.93, belly: 0, headShare: 1, isCurvy: false, stoop: 0.01 })
const small = createPhysique({ height: 1.6, girth: 0.86, belly: 0, headShare: 1.02, isCurvy: true, stoop: 0 })

function poseCouple(looks: [Look, Look], manner: number, seconds: number, place: Vector3) {
  const frames = new JointFrames(2)
  const mesh = new FineFigureMesh()
  const pair = [tall, small].map((physique, row) => {
    mesh.startFigure(row)
    sketchPerson({ solid: mesh, detail: mesh }, physique, looks[row])
    const figure = new Figure(row, physique)
    figure.isWanted = true
    figure.presence = 1
    return { figure, physique }
  })
  const floor: Spot = { kind: 'dance', position: new Vector3(), turn: 0 }
  const { takeTheFloor, dance } = choreograph(pair[0], pair[1], floor, manner)
  takeTheFloor()
  for (let step = SETTLING_STEPS; step >= 0; step--) {
    dance(seconds - step * STEP)
    pair.forEach(({ figure }) => figure.update(frames, STEP))
  }
  frames.upload()
  const people = new Mesh(mesh.build(), createCrowdMaterial(frames.texture))
  people.frustumCulled = false
  const [leading, following] = pair.map(({ figure }) => figure)
  people.position.set(place.x - (leading.x + following.x) / 2, 0, place.z - (leading.z + following.z) / 2)
  return {
    people,
    dispose() {
      people.geometry.dispose()
      people.material.dispose()
      frames.dispose()
    },
  }
}

export function gatherCrowd(seconds: number) {
  const group = new Group()
  const posed = couples.map(({ looks, across, behind }, index) => poseCouple(looks, index + 1, seconds + index * 3.1, new Vector3(across, 0, behind)))
  group.add(...posed.map(({ people }) => people))
  return { group, dispose: () => posed.forEach(couple => couple.dispose()) }
}
