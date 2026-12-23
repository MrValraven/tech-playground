import type { TownPaint } from './townMaterial'

const vertexDeclarations = `
  attribute vec4 reach;
  attribute float part;
  attribute vec4 place;
  attribute vec4 shape;
  attribute vec4 paint;
  varying vec3 localSpot;
  flat varying vec4 houseShape;
  flat varying vec4 housePaint;
  flat varying float housePart;`

const placeVertex = `
  float overhang = part > 5.5 ? 1.0 : (abs(reach.x) > 0.5 && shape.w < 0.5 && part > 2.5 ? 0.14 : 0.42);
  float ridgeRise = shape.z * 0.254;
  vec3 local = vec3(position.x * shape.x, position.y * shape.y + reach.z, position.z * shape.z);
  if (part > 5.5) {
    local.x += reach.x;
    local.z += reach.y;
    local.y += reach.w * ridgeRise * 0.7;
    if (fract(paint.a * 7.3) > 0.62) local.y = shape.y * 0.5;
  } else {
    local.x += reach.x * (part > 2.5 ? overhang : 0.0);
    local.z += reach.y * (part > 2.5 ? 0.42 : 0.0);
    local.y += reach.w * ridgeRise;
    float hipLength = min(shape.z * 0.46, shape.x * 0.46);
    local.x -= sign(position.x) * reach.w * shape.w * hipLength;
  }
  localSpot = local;
  houseShape = shape;
  housePaint = paint;
  housePart = part;
  float cosine = cos(place.w);
  float sine = sin(place.w);
  transformed = place.xyz + vec3(local.x * cosine + local.z * sine, local.y, local.z * cosine - local.x * sine);`

const fragmentDeclarations = `
  varying vec3 localSpot;
  flat varying vec4 houseShape;
  flat varying vec4 housePaint;
  flat varying float housePart;
  float paintedRoughness;
  vec3 paintedGlow;

  float boxCover(vec2 spot, vec2 low, vec2 high, vec2 soft) {
    vec2 inside = smoothstep(low - soft, low + soft, spot) * (1.0 - smoothstep(high - soft, high + soft, spot));
    return inside.x * inside.y;
  }

  vec3 paintFacade(vec2 spot, float width, float seed, float grain) {
    float height = houseShape.y;
    float isFront = 1.0 - step(0.5, housePart);
    float isSide = step(1.5, housePart);
    vec3 plaster = mix(housePaint.rgb, vec3(0.86, 0.8, 0.69), isSide * 0.6 + (1.0 - isFront) * (1.0 - isSide) * 0.35);
    float blotch = townNoise(spot * 0.7 + seed * 40.0) * 0.6 + townNoise(spot * 2.3 + seed * 17.0) * 0.4;
    plaster *= 0.84 + 0.24 * blotch;
    plaster *= mix(0.8, 1.0, smoothstep(0.0, 2.2, spot.y + blotch));
    plaster *= 1.0 - 0.16 * smoothstep(1.1, 0.0, height - spot.y);

    float isTiled = isFront * step(0.74, fract(seed * 13.7)) * step(3.2, spot.y);
    vec2 tile = abs(fract(spot / 0.66) - 0.5);
    float pattern = smoothstep(0.1, 0.16, abs(length(tile) - 0.3)) * smoothstep(0.05, 0.09, max(tile.x, tile.y) - 0.0 + 0.02);
    vec3 glaze = fract(seed * 31.0) < 0.6 ? vec3(0.13, 0.25, 0.5) : vec3(0.2, 0.38, 0.26);
    vec3 tiles = mix(glaze, vec3(0.86, 0.86, 0.82), mix(0.62, pattern, smoothstep(0.5, 0.08, grain)));
    vec3 color = mix(plaster, tiles, isTiled);
    paintedRoughness = mix(0.93, 0.4, isTiled);

    vec2 soft = vec2(max(grain * 0.75, 0.012));
    vec3 stone = vec3(0.78, 0.73, 0.64) * (0.92 + 0.12 * blotch);
    float fromEdge = width * 0.5 - abs(spot.x);
    float quoin = isFront * (1.0 - smoothstep(0.28 - soft.x, 0.28 + soft.x, fromEdge));
    float ledge = isFront * boxCover(vec2(0.0, spot.y), vec2(-1.0, height - 0.2), vec2(1.0, height + 0.3), soft);
    float socle = (1.0 - isSide) * (1.0 - smoothstep(0.55 - soft.y, 0.55 + soft.y, spot.y));
    float storeyShare = (spot.y - 3.35) / 2.95;
    float storey = floor(storeyShare);
    float band = isFront * step(0.0, spot.y - 2.0) * boxCover(vec2(0.0, fract(storeyShare + 0.09) * 2.95), vec2(-1.0, 0.02), vec2(1.0, 0.16), soft) * step(spot.y, height - 1.0);
    color = mix(color, stone, clamp(quoin + ledge + socle * 0.8 + band, 0.0, 1.0));

    float bayCount = max(1.0, floor((width - 0.5) / mix(1.85, 2.6, isSide)));
    float bayWidth = (width - 0.5) / bayCount;
    float bayPlace = (spot.x + bayCount * bayWidth * 0.5) / bayWidth;
    float bay = floor(bayPlace);
    float isInBays = step(0.0, bay) * step(bay, bayCount - 1.0);
    float isGround = step(storey, -0.5);
    float floorLevel = mix(3.35 + storey * 2.95, 0.0, isGround);
    vec2 opening = vec2((fract(bayPlace) - 0.5) * bayWidth, spot.y - floorLevel);
    vec2 windowSeed = vec2(bay + seed * 91.0, storey + seed * 57.0);
    float doorBay = floor(fract(seed * 5.1) * bayCount);
    float isDoor = isGround * isFront * (1.0 - step(0.5, abs(bay - doorBay)));
    float hasBalcony = isFront * (1.0 - isGround) * step(0.55, fract(seed * 23.0 + storey * 0.37));
    float hasWindow = isInBays * step(floorLevel + 2.4, height) * step(0.0, spot.y);
    hasWindow *= mix(1.0, step(0.52, townHash(windowSeed + 3.0)) * (1.0 - isGround), isSide);
    hasWindow *= mix(1.0, 1.0 - isGround, (1.0 - isFront) * (1.0 - isSide));
    float sill = mix(mix(mix(0.82, 1.02, isGround), 0.08, hasBalcony), 0.0, isDoor);
    float top = mix(mix(sill + 1.55, 2.33, hasBalcony), 2.6, isDoor);
    float halfWidth = mix(0.52, 0.6, isDoor);
    float seen = smoothstep(1.7, 0.45, grain);

    float surround = boxCover(opening, vec2(-halfWidth - 0.17, sill - 0.13), vec2(halfWidth + 0.17, top + 0.2), soft);
    float hole = boxCover(opening, vec2(-halfWidth, sill), vec2(halfWidth, top), soft);
    float hasShutters = isFront * step(0.72, fract(seed * 41.0 + storey * 0.21)) * (1.0 - isGround) * step(2.3, bayWidth);
    vec3 trim = fract(seed * 77.0) < 0.4 ? vec3(0.05, 0.2, 0.13) : fract(seed * 77.0) < 0.62 ? vec3(0.09, 0.22, 0.36) : fract(seed * 77.0) < 0.8 ? vec3(0.3, 0.15, 0.08) : vec3(0.8, 0.77, 0.7);
    float shutter = hasShutters * boxCover(vec2(abs(opening.x), opening.y), vec2(halfWidth + 0.06, sill), vec2(halfWidth + 0.56, top), soft);
    float slats = 0.78 + 0.22 * mix(0.5, step(0.4, fract(opening.y * 11.0)), smoothstep(0.06, 0.02, grain));
    color = mix(color, stone * 1.04, surround * hasWindow * mix(1.0, 0.7, isSide));
    float castUnder = boxCover(opening, vec2(-halfWidth - 0.2, sill - 0.45), vec2(halfWidth + 0.24, sill - 0.13), soft + 0.06);
    color *= 1.0 - 0.24 * castUnder * hasWindow;
    color = mix(color, trim * slats, shutter * hasWindow);

    vec2 inner = vec2(opening.x / halfWidth, (opening.y - sill) / (top - sill));
    float frame = 1.0 - boxCover(vec2(abs(inner.x), inner.y), vec2(0.1, 0.05), vec2(0.86, 0.94), soft * 1.1);
    float bars = max(smoothstep(0.03 + soft.y, 0.03 - soft.y, abs(inner.y - 0.36)), smoothstep(0.03 + soft.y, 0.03 - soft.y, abs(inner.y - 0.68)));
    float joinery = clamp(max(frame, bars * smoothstep(0.3, 0.08, grain)), 0.0, 1.0);
    float curtain = smoothstep(0.45, 0.62, abs(inner.x) + 0.12 * townHash(windowSeed + 8.0)) * step(0.35, townHash(windowSeed + 9.0));
    vec3 pane = mix(vec3(0.025, 0.035, 0.05), vec3(0.42, 0.4, 0.36), curtain * 0.6);
    vec3 sashPaint = fract(seed * 77.0) < 0.5 ? vec3(0.82, 0.8, 0.75) : mix(trim, vec3(0.82, 0.8, 0.75), 0.3);
    vec3 windowPaint = mix(pane, sashPaint, joinery);
    vec3 doorPaint = mix(trim, trim * 0.5, step(0.42, abs(fract(inner.y * 3.0) - 0.5)) * 0.7);
    doorPaint = mix(doorPaint, pane, step(0.82, inner.y));
    vec3 filling = mix(windowPaint, doorPaint, isDoor);
    float reveal = 1.0 - 0.5 * smoothstep(0.82, 1.0, inner.y) - 0.3 * smoothstep(0.7, 1.0, abs(inner.x));
    float isHole = hole * hasWindow;
    color = mix(color, filling * reveal, isHole);
    float glassShare = isHole * (1.0 - joinery) * (1.0 - isDoor);
    paintedRoughness = mix(paintedRoughness, 0.14, glassShare * seen);

    float railing = hasBalcony * hasWindow * boxCover(opening, vec2(-0.84, 0.0), vec2(0.84, 1.02), soft);
    float bar = mix(0.36, max(step(0.68, fract(opening.x * 8.0)), step(0.93, opening.y)), smoothstep(0.09, 0.03, grain));
    float slab = hasBalcony * hasWindow * boxCover(opening, vec2(-0.92, -0.12), vec2(0.92, 0.07), soft);
    color = mix(color, vec3(0.025, 0.03, 0.033), railing * bar);
    color = mix(color, stone, slab);
    color *= 1.0 - 0.34 * hasBalcony * hasWindow * boxCover(opening, vec2(-0.86, -0.75), vec2(0.95, -0.12), soft + 0.09);

    float wakes = townHash(windowSeed + 21.0);
    float isAwake = step(0.4, townHash(windowSeed + 13.0)) * smoothstep(wakes * 0.7 + 0.12, wakes * 0.7 + 0.3, nightShare);
    vec3 lampTint = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.78, 0.5), townHash(windowSeed + 31.0));
    float warmth = mix(0.55, 1.0, inner.y) * (0.7 + 0.5 * townHash(windowSeed + 41.0));
    paintedGlow += lampTint * isAwake * glassShare * (1.0 - railing * bar) * warmth * 1.15;
    return color;
  }

  vec3 paintRoof(float grain) {
    float isEnd = step(3.5, housePart);
    float along = mix(localSpot.x, localSpot.z, isEnd);
    float down = mix(abs(localSpot.z + houseShape.z * 0.5), houseShape.x * 0.5 - abs(localSpot.x), isEnd) * 1.12;
    vec2 cell = floor(vec2(along / 0.31, down / 0.41));
    float seed = housePaint.a;
    float shade = townHash(cell + seed * 80.0);
    vec3 warm = mix(vec3(0.33, 0.1, 0.048), vec3(0.6, 0.25, 0.12), shade);
    warm = mix(warm, vec3(0.58, 0.33, 0.2), step(0.82, townHash(cell + 7.0)) * 0.7);
    vec3 average = vec3(0.45, 0.17, 0.082);
    float seen = smoothstep(0.42, 0.12, grain);
    vec3 color = mix(average, warm, seen);
    float weather = townNoise(vec2(along, down) * 0.55 + seed * 33.0);
    color = mix(color, color * vec3(0.72, 0.76, 0.74), smoothstep(0.5, 0.9, weather) * 0.6);
    color *= mix(vec3(0.86, 0.88, 0.95), vec3(1.14, 1.08, 1.0), fract(seed * 9.1));
    float channel = cos(along / 0.31 * 6.28318);
    color *= mix(1.0, 0.7 + 0.38 * smoothstep(-0.9, 0.7, -channel), seen);
    float tileShare = fract(down / 0.41);
    color *= mix(1.0, 0.8 + 0.2 * smoothstep(0.0, 0.2, tileShare), seen);
    paintedRoughness = 0.84;
    return color;
  }`

const paintSurface = `
  paintedGlow = vec3(0.0);
  paintedRoughness = 0.9;
  float grain = length(fwidth(localSpot));
  if (housePart < 2.5) {
    bool isSideWall = housePart > 1.5;
    diffuseColor.rgb = paintFacade(vec2(isSideWall ? localSpot.z + houseShape.z * 0.5 : localSpot.x, localSpot.y), isSideWall ? houseShape.z : houseShape.x, housePaint.a, grain);
  } else if (housePart < 3.5 || (housePart < 4.5 && houseShape.w > 0.5)) {
    diffuseColor.rgb = paintRoof(grain);
  } else if (housePart < 4.5) {
    diffuseColor.rgb = mix(housePaint.rgb, vec3(0.86, 0.8, 0.69), 0.6) * (0.86 + 0.2 * townNoise(localSpot.zy * 0.8 + housePaint.a * 20.0));
  } else if (housePart < 5.5) {
    diffuseColor.rgb = vec3(0.62, 0.5, 0.4);
  } else {
    float isCap = smoothstep(0.24, 0.2, houseShape.y + 1.5 + houseShape.z * 0.178 - localSpot.y);
    diffuseColor.rgb = mix(vec3(0.86, 0.8, 0.7), vec3(0.45, 0.17, 0.085), isCap);
  }`

export const townHousePaint: TownPaint = { vertexDeclarations, placeVertex, fragmentDeclarations, paintSurface }
