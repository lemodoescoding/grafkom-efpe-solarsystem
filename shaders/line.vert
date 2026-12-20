#version 300 es
// WebGL lines are 1px, so orbits are ribbons widened in screen space.

layout(location = 0) in vec3 aPosition;   // on the unit circle
layout(location = 2) in vec2 aUV;         // x: how far behind the planet, 0..1
                                          // y: side of the ribbon, -1 or 1
uniform mat4 uViewProjection;
uniform mat4 uModel;
uniform vec2 uViewport;                   // in pixels
uniform float uWidth;                     // in pixels

out vec2 vUV;
out vec3 vWorldPosition;

void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vec4 clip = uViewProjection * world;

  // Path direction on screen.
  vec4 along = uViewProjection * uModel * vec4(-aPosition.z, 0.0, aPosition.x, 0.0);
  vec2 direction = (along.xy * clip.w - clip.xy * along.w) * uViewport;
  direction /= max(length(direction), 1e-6);

  // Offset in pixels; w cancels the perspective divide.
  vec2 sideways = vec2(-direction.y, direction.x) * aUV.y * uWidth * 0.5;
  clip.xy += sideways * 2.0 / uViewport * clip.w;

  vUV = aUV;
  vWorldPosition = world.xyz;
  gl_Position = clip;
}
