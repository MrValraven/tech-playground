export const LOST_GRAPHICS_MESSAGE =
  'The browser took back the graphics memory this bouquet was using, which happens when many tabs or apps are open. Close some of them, then reload the page.'

export function findGraphicsProblem() {
  const context = document.createElement('canvas').getContext('webgl2')
  if (!context) {
    return 'This bouquet needs WebGL 2, and this browser has it turned off or does not support it. Turn on hardware acceleration in the browser settings and reload.'
  }
  const canGatherLight =
    context.getExtension('EXT_color_buffer_float') ?? context.getExtension('EXT_color_buffer_half_float')
  context.getExtension('WEBGL_lose_context')?.loseContext()
  if (!canGatherLight) {
    return 'The graphics chip in this device cannot draw the soft light in this bouquet, because it has no floating point WebGL rendering. Open the page on a newer device.'
  }
  return null
}
