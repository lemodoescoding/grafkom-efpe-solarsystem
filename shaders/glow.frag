#version 300 es
// Sun halo, drawn with additive blending.
precision highp float;

in vec2 vCorner;

uniform float uSize;
uniform float uSunRadius;

out vec4 outColor;

void main() {
  float distance = length(vCorner);
  float radii = distance * uSize / uSunRadius;
  float halo = exp(-max(radii - 1.0, 0.0) * 3.2);
  halo *= 1.0 - smoothstep(0.7, 1.0, distance);
  outColor = vec4(vec3(1.0, 0.55, 0.16) * halo * 0.85, 1.0);
}
