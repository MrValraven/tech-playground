export const SUNWARD_DECLARATIONS = `
uniform vec3 sunward;`

export const SUNWARD_SHADOW = `
#include <shadowmap_vertex>
#if defined(USE_SHADOWMAP) && NUM_SUN_LIGHT_SHADOWS > 0
  vSunShadowWorldPosition.xyz += sunward * 0.022;
  vSunShadowWorldNormal *= clamp(dot(normalize(vSunShadowWorldNormal), sunward) * 4.0, -1.0, 1.0);
#endif`

export const GLOW_DECLARATIONS = `
uniform vec3 glowTint;
uniform float glowStrength;
float glowShare = 1.0;`

export const SUN_GLOW = `
#include <lights_fragment_end>
vec3 glowLight = vec3(0.0);
IncidentLight glowSource;
#if NUM_SUN_LIGHTS > 0
  getSunLightInfo(sunLights[0], glowSource);
  float sunPassing = smoothstep(-0.25, 1.0, dot(-normal, glowSource.direction));
  #if defined(USE_SHADOWMAP) && NUM_SUN_LIGHT_SHADOWS > 0
    if (sunPassing > 0.0) sunPassing *= getSunShadow(sunShadowMap[0], sunLightShadows[0], 0);
  #endif
  glowLight += glowSource.color * sunPassing;
#endif
#if NUM_SPOT_LIGHTS > 0
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_SPOT_LIGHTS; i++) {
    getSpotLightInfo(spotLights[i], geometryPosition, glowSource);
    glowLight += glowSource.color * smoothstep(-0.25, 1.0, dot(-normal, glowSource.direction)) * 0.6;
  }
  #pragma unroll_loop_end
#endif
reflectedLight.directDiffuse += glowLight * glowTint * glowStrength * glowShare * RECIPROCAL_PI;`
