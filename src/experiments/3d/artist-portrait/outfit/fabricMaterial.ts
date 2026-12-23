import { Color } from 'three'
import type { Texture } from 'three'
import { FABRIC_RECIPES, createFabricDepth, createFabricSurface, stageToneOf } from '../../../../components/portrait/cloth/fabricMaterial'
import type { FabricRecipe } from '../../../../components/portrait/cloth/fabricMaterial'
import { STAGE_PALETTE } from '../figure/palette'
import type { OutfitName } from '../figure/palette'
import { POCKET } from './cloth/pocketPlaces'
import { COAT_PATTERN, PRINT_GLSL } from './coatGlsl'
import { OUTFIT_LOOKS } from './outfitLooks'
import type { OutfitLook } from './outfitLooks'

const COAT_RECIPE: FabricRecipe = { defines: { IS_COAT: '', WEAVE_REPEAT: '14.0', WEAVE_DEPTH: '0.4', CREASE_REPEAT: '0.45', CREASE_DEPTH: '0.12' }, roughness: 0.82, sheen: 0.35, sheenRoughness: 0.5 }

const RECIPES = { coat: COAT_RECIPE, ...FABRIC_RECIPES }

const PRINT_DEFINES = {
  PRINT_SPAN: '4.40',
  PRINT_VIVIDNESS: '1.3',
  PRINT_DEPTH: '0.8',
  POCKET_WIDTH: POCKET.width.toFixed(3),
  POCKET_HEIGHT: POCKET.height.toFixed(3),
}

function createFabricUniforms(blank: Texture, weave: Texture, look: OutfitLook) {
  return {
    previousPrint: { value: blank },
    nextPrint: { value: blank },
    weave: { value: weave },
    creases: { value: weave },
    printBlend: { value: 1 },
    groundColor: { value: new Color(look.ground) },
    liningColor: { value: new Color(look.lining) },
    liningStripeColor: { value: new Color(look.liningStripe) },
    stripeStrength: { value: look.stripeStrength },
    threadColor: { value: new Color(look.thread) },
    pipingColor: { value: new Color(look.piping) },
    bandColor: { value: new Color(look.band) },
    bandStrength: { value: look.bandStrength },
    paintMasking: { value: look.paintMasking },
    wear: { value: look.wear },
    stageTone: { value: stageToneOf(STAGE_PALETTE.background) },
  }
}

type CoatUniforms = ReturnType<typeof createFabricUniforms>

function createSurface(kind: keyof typeof RECIPES, uniforms: CoatUniforms) {
  const recipe = RECIPES[kind]
  return createFabricSurface({
    name: `painter-${kind}`,
    recipe: { ...recipe, defines: { ...recipe.defines, ...PRINT_DEFINES } },
    uniforms,
    wovenPatterns: [COAT_PATTERN],
    declarationsGlsl: PRINT_GLSL,
  })
}

export function createFabricMaterials(blank: Texture, weave: Texture, outfit: OutfitName) {
  const look = OUTFIT_LOOKS[outfit]
  const uniforms = createFabricUniforms(blank, weave, look)
  const surfaces = {
    coat: createSurface('coat', uniforms),
    top: createSurface('top', uniforms),
    trousers: createSurface('trousers', uniforms),
    belt: createSurface('belt', uniforms),
    trinket: createSurface('trinket', uniforms),
  }
  const depth = createFabricDepth(false)
  const anchoredDepth = createFabricDepth(true)
  const goals = Object.fromEntries(Object.entries(OUTFIT_LOOKS).map(([name, entry]) => [name, readGoal(entry)])) as Record<OutfitName, LookGoal>
  const applied = { print: blank }

  const approach = (name: OutfitName, prints: Partial<Record<OutfitName, Texture>>, share: number) => {
    const goal = goals[name]
    const print = prints[name]
    if (print && applied.print !== print) {
      const isFirst = applied.print === blank
      uniforms.previousPrint.value = isFirst ? print : uniforms.nextPrint.value
      uniforms.nextPrint.value = print
      uniforms.printBlend.value = isFirst ? 1 : 0
      applied.print = print
    }
    const move = (current: { value: number }, target: number) => {
      current.value += (target - current.value) * share
    }
    move(uniforms.printBlend, 1)
    move(uniforms.stripeStrength, goal.look.stripeStrength)
    move(uniforms.paintMasking, goal.look.paintMasking)
    move(uniforms.wear, goal.look.wear)
    move(uniforms.bandStrength, goal.look.bandStrength)
    uniforms.groundColor.value.lerp(goal.ground, share)
    uniforms.liningColor.value.lerp(goal.lining, share)
    uniforms.liningStripeColor.value.lerp(goal.liningStripe, share)
    uniforms.threadColor.value.lerp(goal.thread, share)
    uniforms.pipingColor.value.lerp(goal.piping, share)
    uniforms.bandColor.value.lerp(goal.band, share)
    surfaces.coat.sheenColor.lerp(goal.sheen, share)
    surfaces.top.color.lerp(goal.top, share)
    surfaces.top.sheenColor.copy(surfaces.top.color)
    surfaces.trousers.color.lerp(goal.trousers, share)
    surfaces.trousers.sheenColor.copy(surfaces.trousers.color)
    surfaces.belt.color.lerp(goal.belt, share)
  }
  const dispose = () => {
    Object.values(surfaces).forEach(surface => surface.dispose())
    depth.dispose()
    anchoredDepth.dispose()
  }
  const setCreases = (creases: Texture) => {
    uniforms.creases.value = creases
  }
  return { surfaces, depth, anchoredDepth, approach, setCreases, dispose }
}

function readGoal(look: OutfitLook) {
  return {
    look,
    ground: new Color(look.ground),
    lining: new Color(look.lining),
    liningStripe: new Color(look.liningStripe),
    thread: new Color(look.thread),
    piping: new Color(look.piping),
    band: new Color(look.band),
    sheen: new Color(look.sheen).multiplyScalar(0.5),
    top: new Color(look.top),
    trousers: new Color(look.trousers),
    belt: new Color(look.belt),
  }
}

type LookGoal = ReturnType<typeof readGoal>
