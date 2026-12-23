export const NOISE_GLSL = /* glsl */ `
float cellHash(vec3 cell) {
  cell = fract(cell * 0.3183099 + vec3(0.71, 0.113, 0.419));
  cell *= 17.0;
  return fract(cell.x * cell.y * cell.z * (cell.x + cell.y + cell.z));
}

float softNoise(vec3 point) {
  vec3 cell = floor(point);
  vec3 share = fract(point);
  share = share * share * (3.0 - 2.0 * share);
  return mix(
    mix(
      mix(cellHash(cell), cellHash(cell + vec3(1, 0, 0)), share.x),
      mix(cellHash(cell + vec3(0, 1, 0)), cellHash(cell + vec3(1, 1, 0)), share.x),
      share.y
    ),
    mix(
      mix(cellHash(cell + vec3(0, 0, 1)), cellHash(cell + vec3(1, 0, 1)), share.x),
      mix(cellHash(cell + vec3(0, 1, 1)), cellHash(cell + vec3(1, 1, 1)), share.x),
      share.y
    ),
    share.z
  );
}

float layeredNoise(vec3 point) {
  return softNoise(point) * 0.5 + softNoise(point * 2.03 + 7.1) * 0.27 + softNoise(point * 4.1 + 3.7) * 0.15 + softNoise(point * 8.3 + 1.9) * 0.08;
}
`
