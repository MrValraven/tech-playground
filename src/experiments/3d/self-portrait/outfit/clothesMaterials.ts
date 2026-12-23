import { Color } from 'three'
import type { Texture } from 'three'
import { FABRIC_RECIPES, createFabricDepth, createFabricSurface, stageToneOf } from '../../../../components/portrait/cloth/fabricMaterial'
import type { FabricRecipe } from '../../../../components/portrait/cloth/fabricMaterial'
import { createSkinMaterials } from '../../../../components/portrait/skin/skinMaterial'
import { STAGE_PALETTE } from '../figure/palette'
import { TIAGO_LOOK } from '../skin/tiagoLook'
import { SHIRT_PATTERN, TANK_PATTERN } from './shirtGlsl'

export const CLOTH_COLOURS = {
  shirt: '#ffe3b8',
  shirtThread: '#e8d0a2',
  tank: '#08080c',
  trousers: '#23252c',
  belt: '#2a1a12',
  beltThread: '#8a6a44',
} as const

const WEAVE_COMPENSATION = 1.24
const STAGE_FADE = { STAGE_FADE_START: '-7.1', STAGE_FADE_END: '-8.5' } as const

const RECIPES = {
  shirt: { defines: { IS_SHIRT: '', WEAVE_REPEAT: '15.0', WEAVE_DEPTH: '0.24', CREASE_REPEAT: '0.42', CREASE_DEPTH: '0.12' }, roughness: 0.84, sheen: 0.3, sheenRoughness: 0.55 },
  tank: { defines: { IS_TANK: '', RIB_COUNT: '27.0', SHEERNESS: '0.008', WEAVE_REPEAT: '60.0', WEAVE_DEPTH: '0.1', CREASE_REPEAT: '0.4', CREASE_DEPTH: '0.02' }, roughness: 0.9, sheen: 0.2, sheenRoughness: 0.5 },
  trousers: FABRIC_RECIPES.trousers,
  belt: FABRIC_RECIPES.belt,
  trinket: FABRIC_RECIPES.trinket,
} satisfies Record<string, FabricRecipe>

export type SurfaceName = keyof typeof RECIPES

function createForearmMaterials() {
  const { eye, mouth, skin } = TIAGO_LOOK
  const { surface, depth } = createSkinMaterials({ name: 'tiago-forearms', eye, mouth, ...skin })
  const placeSkin = surface.onBeforeCompile
  const stageTone = { value: stageToneOf(STAGE_PALETTE.background) }
  surface.onBeforeCompile = (shader, renderer) => {
    placeSkin.call(surface, shader, renderer)
    shader.uniforms.stageTone = stageTone
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 stageTone;')
      .replace('#include <dithering_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, stageTone, smoothstep(${STAGE_FADE.STAGE_FADE_START}, ${STAGE_FADE.STAGE_FADE_END}, vRest.y));`)
  }
  return { surface, depth }
}

export function createClothesMaterials(weave: Texture, creases: Texture) {
  const uniforms = {
    weave: { value: weave },
    creases: { value: creases },
    threadColor: { value: new Color(CLOTH_COLOURS.shirtThread) },
    skinColor: { value: new Color(TIAGO_LOOK.skin.base) },
    paintMasking: { value: 0 },
    stageTone: { value: stageToneOf(STAGE_PALETTE.background) },
  }
  const createSurface = (name: SurfaceName, color: string, threadColor: string) => {
    const surface = createFabricSurface({
      name: `tiago-${name}`,
      recipe: { ...RECIPES[name], defines: { ...RECIPES[name].defines, ...STAGE_FADE } },
      uniforms: { ...uniforms, threadColor: { value: new Color(threadColor) } },
      wovenPatterns: name === 'tank' ? [TANK_PATTERN] : [SHIRT_PATTERN],
    })
    surface.color.set(color).multiplyScalar(name === 'shirt' ? WEAVE_COMPENSATION : 1)
    surface.sheenColor.set(color)
    return surface
  }
  const surfaces = {
    shirt: createSurface('shirt', CLOTH_COLOURS.shirt, CLOTH_COLOURS.shirtThread),
    tank: createSurface('tank', CLOTH_COLOURS.tank, CLOTH_COLOURS.tank),
    trousers: createSurface('trousers', CLOTH_COLOURS.trousers, CLOTH_COLOURS.trousers),
    belt: createSurface('belt', CLOTH_COLOURS.belt, CLOTH_COLOURS.beltThread),
    trinket: createSurface('trinket', '#ffffff', CLOTH_COLOURS.beltThread),
  }
  const forearms = createForearmMaterials()
  const depth = createFabricDepth(false)
  const anchoredDepth = createFabricDepth(true)
  const dispose = () => {
    for (const material of [...Object.values(surfaces), forearms.surface, forearms.depth, depth, anchoredDepth]) material.dispose()
  }
  return { surfaces, forearms, depth, anchoredDepth, dispose }
}
