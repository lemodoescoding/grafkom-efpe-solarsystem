#version 300 es
// Bright just behind the planet, fading along the path.
precision highp float;

in vec2 vUV;
in vec3 vWorldPosition;

uniform vec3 uColor;
uniform vec3 uPlanetPosition;
uniform float uTrail;                     // 0 draws the whole line faint
uniform float uGap;                       // the line starts this far from the planet

out vec4 outColor;

void main() {
  float trail = uTrail * pow(1.0 - vUV.x, 3.0);
  float alpha = mix(0.22, 0.95, trail);

  alpha *= 1.0 - smoothstep(0.4, 1.0, abs(vUV.y));
  alpha *= smoothstep(uGap, uGap * 1.2, distance(vWorldPosition, uPlanetPosition));

  outColor = vec4(uColor, alpha);
}
