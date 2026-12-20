#version 300 es

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;
layout(location = 3) in mat4 aInstance;   // asteroid placement (locations 3-6)

uniform mat4 uViewProjection;
uniform mat4 uModel;
uniform mat3 uNormalMatrix;
uniform bool uInstanced;

out vec3 vWorldPosition;
out vec3 vNormal;
out vec2 vUV;

void main() {
  vec4 position = vec4(aPosition, 1.0);
  vec3 normal = aNormal;
  if (uInstanced) {
    position = aInstance * position;
    normal = mat3(aInstance) * normal;
  }

  vec4 world = uModel * position;
  vWorldPosition = world.xyz;
  vNormal = uNormalMatrix * normal;
  vUV = aUV;
  gl_Position = uViewProjection * world;
}
