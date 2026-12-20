#version 300 es
// Saturn's rings; texture alpha makes the gaps.
precision highp float;

in vec2 vUV;

uniform sampler2D uTexture;

out vec4 outColor;

void main() {
  vec4 color = texture(uTexture, vUV);
  outColor = vec4(color.rgb * 0.95, color.a);
}
