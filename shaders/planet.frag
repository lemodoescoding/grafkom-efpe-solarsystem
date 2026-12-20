#version 300 es
// Blinn-Phong: ambient, the Sun (point light) and a camera spotlight.
precision highp float;

in vec3 vWorldPosition;
in vec3 vNormal;
in vec2 vUV;

uniform sampler2D uTexture;
uniform vec3 uCameraPosition;
uniform vec3 uSunPosition;
uniform vec3 uSpotDirection;
uniform float uSpotInner;
uniform float uSpotOuter;
uniform bool uHeadlight;
uniform bool uShowNormals;
uniform float uShininess;
uniform float uSpecular;
uniform float uHighlight;

out vec4 outColor;

const float AMBIENT = 0.09;
const vec3 SUN_COLOR = vec3(1.1, 1.06, 1.0);
const vec3 HEADLIGHT_COLOR = vec3(0.6, 0.66, 0.78);

// x = diffuse, y = specular
vec2 blinnPhong(vec3 normal, vec3 toLight, vec3 toCamera) {
  float diffuse = max(dot(normal, toLight), 0.0);
  float specular = 0.0;
  if (diffuse > 0.0) {
    vec3 halfway = normalize(toLight + toCamera);
    specular = pow(max(dot(normal, halfway), 0.0), uShininess);
  }
  return vec2(diffuse, specular);
}

void main() {
  vec3 normal = normalize(vNormal);
  if (uShowNormals) {
    outColor = vec4(normal * 0.5 + 0.5, 1.0);
    return;
  }

  vec3 base = texture(uTexture, vUV).rgb;
  vec3 toCamera = normalize(uCameraPosition - vWorldPosition);

  vec2 sun = blinnPhong(normal, normalize(uSunPosition - vWorldPosition), toCamera);
  vec3 diffuse = vec3(AMBIENT) + SUN_COLOR * sun.x;
  vec3 specular = SUN_COLOR * sun.y * uSpecular;

  if (uHeadlight) {
    float angle = dot(-toCamera, uSpotDirection);
    float cone = smoothstep(uSpotOuter, uSpotInner, angle);
    vec2 spot = blinnPhong(normal, toCamera, toCamera);
    diffuse += HEADLIGHT_COLOR * spot.x * cone;
    specular += HEADLIGHT_COLOR * spot.y * uSpecular * cone;
  }

  // Cap so headlight plus sunlight does not burn out.
  vec3 color = base * min(diffuse, vec3(1.25)) + specular;

  // Hover highlight with a blue rim.
  float rim = pow(1.0 - max(dot(normal, toCamera), 0.0), 2.0);
  color += uHighlight * (base * 0.45 + vec3(0.35, 0.55, 1.0) * (0.08 + rim * 0.8));

  outColor = vec4(color, 1.0);
}
