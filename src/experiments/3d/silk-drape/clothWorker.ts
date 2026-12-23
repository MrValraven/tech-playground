import { bakeField } from './bakedField'
import type { BakedField } from './bakedField'
import { softenGrid, writePaddedGrid } from './clothGrid'
import type { ClothCommand, ClothFrame } from './clothProtocol'
import { SUBSTEP_TIME, createClothSolver } from './clothSolver'
import { FABRIC_PHYSICS } from './fabrics'
import { FORM_FIELD_CREATORS, FORM_TOPS } from './formFields'
import type { FormName } from './formFields'

const FRAME_BUDGET_MILLISECONDS = 15
const MOST_SUBSTEPS = 16
const FEWEST_SUBSTEPS = 2

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ClothCommand>) => void) | null
  postMessage: (frame: ClothFrame, transfer: Transferable[]) => void
}

const solver = createClothSolver(FABRIC_PHYSICS.silk)
const bakedFields = new Map<FormName, BakedField>()
let isPlaced = false
let owedTime = 0
let substepCost = 0.8
let wasAsleep = false

function chooseForm(form: FormName) {
  const field = bakedFields.get(form) ?? bakeField(FORM_FIELD_CREATORS[form]())
  bakedFields.set(form, field)
  solver.setField(field, FORM_TOPS[form])
  if (isPlaced) solver.liftHome()
  else solver.placeAtHome()
  isPlaced = true
}

function advance(elapsed: number, buffer: ArrayBuffer) {
  owedTime += elapsed
  const affordable = Math.max(Math.min(Math.floor(FRAME_BUDGET_MILLISECONDS / substepCost), MOST_SUBSTEPS), FEWEST_SUBSTEPS)
  const owedSubsteps = Math.floor(owedTime / SUBSTEP_TIME)
  const substeps = Math.min(owedSubsteps, affordable)
  owedTime -= owedSubsteps * SUBSTEP_TIME
  if (substeps > 0 && isPlaced) {
    const startedAt = performance.now()
    solver.advance(substeps)
    substepCost += ((performance.now() - startedAt) / substeps - substepCost) * 0.1
  }
  const isAsleep = solver.isAsleep()
  const hasMoved = isPlaced && !(isAsleep && wasAsleep)
  wasAsleep = isAsleep
  if (hasMoved) writePaddedGrid(softenGrid(solver.positions), new Float32Array(buffer))
  scope.postMessage({ buffer, hasMoved }, [buffer])
}

scope.onmessage = ({ data: command }) => {
  if (command.type === 'advance') advance(command.elapsed, command.buffer)
  else if (command.type === 'form') chooseForm(command.form)
  else if (command.type === 'fabric') solver.setFabric(FABRIC_PHYSICS[command.fabric])
  else if (command.type === 'wind') solver.setWind(command.strength)
  else if (command.type === 'drop') solver.liftHome()
  else if (command.type === 'grab') solver.grab(command.point)
  else if (command.type === 'pull') solver.moveGrab(command.x, command.y, command.z)
  else solver.release()
}
