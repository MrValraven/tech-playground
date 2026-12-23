import { AddEquation, CustomBlending, OneFactor, ShaderMaterial, SrcAlphaFactor, ZeroFactor } from 'three'

export const glowMaterial = new ShaderMaterial({
  uniforms: { lampShare: { value: 0 }, wetness: { value: 0 } },
  vertexShader: `
    varying vec2 spot;
    void main() {
      spot = uv * 2.0 - 1.0;
      #ifdef USE_INSTANCING
        mat4 placement = modelMatrix * instanceMatrix;
      #else
        mat4 placement = modelMatrix;
      #endif
      vec4 center = viewMatrix * placement * vec4(0.0, 0.0, 0.0, 1.0);
      center.xy += position.xy * length(placement[0].xyz);
      center.z += 0.35;
      gl_Position = projectionMatrix * center;
    }`,
  fragmentShader: `
    uniform float lampShare;
    uniform float wetness;
    varying vec2 spot;
    void main() {
      float reach = clamp(1.0 - length(spot), 0.0, 1.0);
      float glow = pow(reach, 3.0) * (0.34 + wetness * 0.2) + pow(reach, 12.0) * 0.75;
      gl_FragColor = vec4(vec3(1.0, 0.64, 0.28), glow * lampShare);
    }`,
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
})
