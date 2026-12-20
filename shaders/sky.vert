#version 300 es
// One triangle covering the screen at the far plane.

uniform mat4 uInverseViewProjection;

out vec3 vDirection;

void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  vec4 direction = uInverseViewProjection * vec4(corner, 1.0, 1.0);
  vDirection = direction.xyz / direction.w;
  gl_Position = vec4(corner, 1.0, 1.0);
}
