export const LIGHT_GLSL = `
uniform highp sampler2D shadowDepth;
uniform mat4 shadowMatrix;
uniform vec3 keyDirection;
uniform vec3 keyColour;
uniform float shadowSoftness;

struct Surface {
  vec3 point;
  vec3 normal;
  vec3 view;
  vec3 colour;
  vec3 glowColour;
  float translucency;
  float gloss;
  float sheen;
  float facingOcclusion;
  float hiddenOcclusion;
};

float pixelNoise(vec2 pixel) {
  return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

vec3 skyLight(vec3 direction) {
  float up = direction.y * 0.5 + 0.5;
  vec3 dome = mix(vec3(0.30, 0.235, 0.215), vec3(0.62, 0.62, 0.66), smoothstep(0.1, 1.0, up));
  float window = max(dot(direction, normalize(vec3(0.62, 0.42, 0.66))) * 0.6 + 0.4, 0.0);
  float bounce = max(dot(direction, normalize(vec3(-0.75, -0.1, 0.5))) * 0.6 + 0.4, 0.0);
  return dome * 0.62 + vec3(0.92, 0.92, 0.97) * window * window * 0.46 + vec3(0.9, 0.62, 0.48) * bounce * bounce * 0.24;
}

vec2 keyVisibility(vec3 point, vec3 normal) {
  vec3 seen = (shadowMatrix * vec4(point + normal * 0.012, 1.0)).xyz;
  if (any(lessThan(seen, vec3(0.005))) || any(greaterThan(seen, vec3(0.995)))) return vec2(1.0);
  float turn = pixelNoise(gl_FragCoord.xy) * 6.2832;
  float clear = 0.0;
  float seeping = 0.0;
  for (int i = 0; i < 10; i++) {
    float ring = sqrt((float(i) + 0.5) / 10.0);
    float angle = float(i) * 2.39996 + turn;
    vec2 tap = seen.xy + vec2(cos(angle), sin(angle)) * ring * shadowSoftness;
    float gap = (seen.z - texture2D(shadowDepth, tap).r) * SHADOW_SPAN;
    float open = 1.0 - smoothstep(0.018, 0.055, gap);
    clear += open;
    seeping += mix(exp(-max(gap, 0.0) * 5.5) * 0.62 + 0.38, 1.0, open);
  }
  return vec2(clear, seeping) / 10.0;
}

float glossLobe(vec3 normal, vec3 view, vec3 light, float roughness) {
  vec3 halfway = normalize(view + light);
  float facing = max(dot(normal, halfway), 0.0);
  float alpha = roughness * roughness;
  float spread = facing * facing * (alpha * alpha - 1.0) + 1.0;
  float shape = alpha * alpha / (3.14159 * spread * spread);
  float grazing = pow(1.0 - max(dot(view, halfway), 0.0), 5.0);
  return shape * (0.04 + 0.96 * grazing) * max(dot(normal, light), 0.0);
}

vec3 lightSurface(Surface surface) {
  float turned = dot(surface.normal, keyDirection);
  vec3 towardKey = surface.normal * clamp(turned * 5.0, -1.0, 1.0) + keyDirection * 0.8;
  vec2 key = keyVisibility(surface.point, towardKey);
  float front = max((turned + 0.12) / 1.12, 0.0);
  float through = max((-turned + 0.25) / 1.25, 0.0);
  vec3 seepTint = mix(vec3(1.0), surface.glowColour, 0.45);
  vec3 keyArriving = keyColour * (key.x + (key.y - key.x) * 0.55 * seepTint * surface.translucency);
  vec3 lit = surface.colour * keyArriving * front;
  lit += surface.glowColour * keyArriving * through * surface.translucency;

  vec3 frontShade = surface.facingOcclusion / (1.0 - surface.colour * 0.85 * (1.0 - surface.facingOcclusion));
  vec3 backShade = surface.hiddenOcclusion / (1.0 - surface.glowColour * 0.85 * (1.0 - surface.hiddenOcclusion));
  lit += surface.colour * skyLight(surface.normal) * frontShade;
  lit += surface.glowColour * skyLight(-surface.normal) * backShade * surface.translucency * 0.5;

  float grazing = 1.0 - max(dot(surface.normal, surface.view), 0.0);
  vec3 velvet = mix(vec3(1.0), surface.colour, 0.6) * pow(grazing, 3.5) * surface.sheen;
  lit += velvet * skyLight(surface.normal) * surface.facingOcclusion * 0.55;

  float roughness = mix(0.72, 0.2, surface.gloss);
  lit += keyColour * key.x * glossLobe(surface.normal, surface.view, keyDirection, roughness) * (0.25 + surface.gloss);
  vec3 mirrored = reflect(-surface.view, surface.normal);
  float mirrorShare = 0.04 + 0.5 * pow(grazing, 5.0);
  lit += skyLight(mirrored) * mirrorShare * surface.gloss * surface.facingOcclusion;
  return lit;
}

vec3 developPhoto(vec3 light) {
  vec3 exposed = light * 0.92;
  vec3 curved = (exposed * (2.51 * exposed + 0.03)) / (exposed * (2.43 * exposed + 0.59) + 0.14);
  vec3 soft = 1.0 - exp(-exposed * 1.25);
  vec3 developed = clamp(mix(soft, curved, 0.55), 0.0, 1.0);
  float brightness = dot(developed, vec3(0.2126, 0.7152, 0.0722));
  developed = clamp(mix(vec3(brightness), developed, 1.16), 0.0, 1.0);
  vec3 encoded = mix(developed * 12.92, 1.055 * pow(developed, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, developed));
  return encoded + (pixelNoise(gl_FragCoord.xy + 17.0) - 0.5) / 255.0;
}
`
