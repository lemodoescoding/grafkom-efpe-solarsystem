#version 300 es

layout(location = 0) in vec3 aPosition;
layout(location = 2) in vec2 aUV;

uniform mat4 uViewProjection;
uniform mat4 uModel;

out vec3 vObjectPosition;
out vec2 vUV;

void main() {
  vObjectPosition = aPosition;
  vUV = aUV;
  gl_Position = uViewProjection * uModel * vec4(aPosition, 1.0);
}
