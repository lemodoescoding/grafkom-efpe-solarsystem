#version 300 es
// Unlit. Animated 3D noise warps the texture and adds granules.
precision highp float;

in vec3 vObjectPosition;
in vec2 vUV;

uniform sampler2D uTexture;
uniform float uTime;
uniform float uHighlight;

out vec4 outColor;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p *= 2.03;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  float t = uTime * 0.25;
  vec3 p = vObjectPosition * 4.0;

  vec2 warp = vec2(fbm(p + vec3(t, 0.0, 0.0)), fbm(p + vec3(5.2, t, 1.3))) - 0.47;
  vec3 surface = texture(uTexture, vUV + warp * 0.06).rgb;

  float granules = fbm(vObjectPosition * 14.0 + warp.xyx * 2.0 + vec3(0.0, t * 2.0, -t));
  float cells = smoothstep(0.3, 0.7, granules);
  vec3 heat = mix(vec3(0.85, 0.25, 0.02), vec3(1.0, 0.9, 0.45), cells);

  vec3 color = mix(surface, heat, 0.45) * (0.8 + 0.6 * cells);
  color += uHighlight * 0.18;
  outColor = vec4(color, 1.0);
}
