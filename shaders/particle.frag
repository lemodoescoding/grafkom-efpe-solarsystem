#version 300 es
// A soft round dot in the comet's colour, fading out with age.
precision highp float;

in float vAge;
in float vGlint;

uniform vec3 uColor;

out vec4 outColor;

void main() {
  if (vAge >= 1.0) discard;
  float dot = 1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5));
  vec3 color = mix(vec3(1.0), uColor, smoothstep(0.0, 0.4, vAge));     // white when new
  outColor = vec4(color, dot * (1.0 - vAge) * vGlint);
}
