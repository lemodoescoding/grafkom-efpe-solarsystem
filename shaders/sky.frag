#version 300 es
precision highp float;

in vec3 vDirection;

uniform samplerCube uStars;

out vec4 outColor;

void main() {
  outColor = vec4(texture(uStars, vDirection).rgb, 1.0);
}
