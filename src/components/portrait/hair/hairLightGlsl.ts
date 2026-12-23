export const HAIR_LIGHT_GLSL = /* glsl */ `
vec3 hairAlong = vec3(0.0, 1.0, 0.0);
vec3 hairBent = vec3(0.0);
float hairOpenness = 1.0;
float hairSoftness = 0.0;

float hairLobe(float width, float offset) {
  return exp(-0.5 * offset * offset / (width * width)) / (2.5066 * width);
}

float hairFresnel(float cosine) {
  float facing = 1.0 - cosine;
  float squared = facing * facing;
  return 0.0465 + 0.9535 * squared * squared * facing;
}

vec3 mutedLight(vec3 light) {
  return mix(vec3(dot(light, vec3(0.2126, 0.7152, 0.0722))), light, 0.5);
}

float opennessToward(vec3 direction) {
  return 0.09 + 0.91 * smoothstep(0.02, 0.85, hairOpenness + 0.75 * dot(hairBent, direction));
}

vec3 hairScatter(vec3 toLight, vec3 toView, vec3 along, vec3 pigment, float openness) {
  float lightSine = clamp(dot(along, toLight), -1.0, 1.0);
  float viewSine = clamp(dot(along, toView), -1.0, 1.0);
  float lightToView = dot(toLight, toView);
  float halfSpread = cos(0.5 * abs(asin(viewSine) - asin(lightSine)));
  vec3 lightAcross = toLight - lightSine * along;
  vec3 viewAcross = toView - viewSine * along;
  float turnCosine = dot(lightAcross, viewAcross) * inversesqrt(dot(lightAcross, lightAcross) * dot(viewAcross, viewAcross) + 0.0001);
  float halfTurnCosine = sqrt(clamp(0.5 + 0.5 * turnCosine, 0.0, 1.0));
  float sineSum = lightSine + viewSine;
  float sharpness = mix(0.075, 0.13, hairSoftness);

  float surfaceLobe = hairLobe(sharpness * 1.414 * max(halfTurnCosine, 0.3), sineSum + 0.1);
  float surface = surfaceLobe * 0.25 * halfTurnCosine * hairFresnel(sqrt(clamp(0.5 + 0.5 * lightToView, 0.0, 1.0)));

  float throughLobe = hairLobe(sharpness * 1.1, sineSum - 0.06);
  float throughTurn = exp(-3.65 * turnCosine - 3.98);
  vec3 throughTint = pow(pigment, vec3(0.42 / halfSpread));
  vec3 through = throughLobe * throughTurn * throughTint * 0.55;

  float innerLobe = hairLobe(sharpness * 2.3, sineSum - 0.16);
  float innerTurn = exp(17.0 * turnCosine - 16.78);
  vec3 innerTint = pow(pigment, vec3(0.62 / halfSpread));
  vec3 inner = innerLobe * (innerTurn + 0.16 * halfTurnCosine) * innerTint * 0.2;

  vec3 volumeNormal = normalize(hairBent + toView * 0.12);
  vec3 fibreNormal = normalize(viewAcross + vec3(0.0001));
  float wrapped = clamp((dot(normalize(mix(fibreNormal, volumeNormal, 0.6)), toLight) + 0.35) / 1.35, 0.0, 1.0);
  vec3 scattered = sqrt(pigment) * pigment * wrapped * 0.3183 * 1.2 * pow(vec3(max(openness, 0.02)), 1.0 - pigment);

  return (vec3(0.88, 0.9, 0.93) * surface * 0.46 + inner) * openness + through * openness * openness + scattered * openness;
}

void RE_Direct_Hair(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  float openness = opennessToward(directLight.direction);
  reflectedLight.directSpecular += hairScatter(directLight.direction, geometryViewDir, hairAlong, material.diffuseColor, openness) * mutedLight(directLight.color);
}

void RE_IndirectDiffuse_Hair(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  reflectedLight.indirectDiffuse += irradiance * material.diffuseColor * 0.3183 * hairOpenness;
}

void RE_IndirectSpecular_Hair(const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  vec3 fibreNormal = normalize(geometryViewDir - hairAlong * dot(geometryViewDir, hairAlong) + 0.0001);
  vec3 blendedNormal = normalize(mix(fibreNormal, geometryNormal, 0.45));
  float openness = opennessToward(reflect(-geometryViewDir, blendedNormal));
#if defined( USE_ENVMAP )
  vec3 surrounding = irradiance + getIBLIrradiance(geometryNormal);
  vec3 sharpGlow = getIBLRadiance(geometryViewDir, normalize(blendedNormal - hairAlong * 0.05), 0.42);
  vec3 broadGlow = getIBLRadiance(geometryViewDir, normalize(blendedNormal + hairAlong * 0.1), 0.7);
#else
  vec3 surrounding = irradiance;
  vec3 sharpGlow = radiance;
  vec3 broadGlow = radiance;
#endif
  float facing = clamp(dot(geometryViewDir, blendedNormal), 0.0, 1.0);
  reflectedLight.indirectSpecular += mutedLight(sharpGlow) * hairFresnel(facing) * 0.34 * openness;
  reflectedLight.indirectSpecular += mutedLight(broadGlow) * pow(material.diffuseColor, vec3(0.7)) * 0.08 * openness;
  reflectedLight.indirectDiffuse += surrounding * 0.3183 * material.diffuseColor * (0.25 + 0.75 * hairOpenness);
}
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
#define RE_Direct RE_Direct_Hair
#define RE_IndirectDiffuse RE_IndirectDiffuse_Hair
#define RE_IndirectSpecular RE_IndirectSpecular_Hair
`
