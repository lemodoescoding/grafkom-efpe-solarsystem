#version 300 es
// Billboard: always faces the camera.

layout(location = 0) in vec3 aPosition;

uniform mat4 uViewProjection;
uniform vec3 uCentre;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uSize;

out vec2 vCorner;

void main() {
  vCorner = aPosition.xy;
  vec3 world = uCentre + (uRight * aPosition.x + uUp * aPosition.y) * uSize;
  gl_Position = uViewProjection * vec4(world, 1.0);
}
