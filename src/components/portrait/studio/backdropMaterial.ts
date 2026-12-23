import { Color, ShaderMaterial } from 'three'

export function createBackdropMaterial(edge: string, glow: string) {
  const glowUniform = { value: new Color(glow) }
  const material = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { edgeColor: { value: new Color(edge) }, glowColor: glowUniform },
    vertexShader: /* glsl */ `
      varying vec2 vScreen;
      void main() {
        vScreen = position.xy;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vScreen;
      uniform vec3 edgeColor;
      uniform vec3 glowColor;
      void main() {
        float reach = length((vScreen - vec2(0.05, 0.22)) * vec2(1.02, 0.95));
        float share = 1.0 - smoothstep(0.0, 1.0, reach);
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
        gl_FragColor = vec4(mix(edgeColor, glowColor, share * share * (3.0 - 2.0 * share)), 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += grain / 180.0 * share;
      }
    `,
  })
  return { material, glow: glowUniform }
}
