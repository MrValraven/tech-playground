export const PANEL_EDGE_GLSL = `
float nearPanelEdge(vec2 screen) {
  float nearSide = smoothstep(0.7, 0.985, screen.x);
  float nearFloor = 1.0 - smoothstep(0.005, 0.16, screen.y);
  return max(nearSide, nearFloor);
}
`
