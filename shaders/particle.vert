#version 300 es
// One small point per particle, each with its own brightness.

layout(location = 0) in vec4 aParticle;   // xyz position, w age from 0 to 1

uniform mat4 uViewProjection;
uniform float uScale;                     // pixels per unit at distance 1

out float vAge;
out float vGlint;

void main() {
  vAge = aParticle.w;
  gl_Position = uViewProjection * vec4(aParticle.xyz, 1.0);
  vGlint = 0.4 + 0.6 * fract(float(gl_VertexID) * 0.618);
  float size = mix(0.6, 0.25, vAge) * (0.6 + vGlint);
  gl_PointSize = clamp(size * uScale / gl_Position.w, 1.5, 4.0);
}
