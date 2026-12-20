// Mouse picking by ray casting.

const { vec3, vec4 } = glMatrix;

const MIN_PICK_PIXELS = 12;

export function screenRay(x, y, width, height, inverseViewProjection, cameraPosition) {
  const ndcX = (2 * x) / width - 1;
  const ndcY = 1 - (2 * y) / height;
  const far = vec4.fromValues(ndcX, ndcY, 1, 1);
  vec4.transformMat4(far, far, inverseViewProjection);

  const direction = vec3.fromValues(far[0] / far[3], far[1] / far[3], far[2] / far[3]);
  vec3.subtract(direction, direction, cameraPosition);
  vec3.normalize(direction, direction);
  return { origin: vec3.clone(cameraPosition), direction };
}

// Distance to the sphere along the ray, or null.
function raySphere(ray, centre, radius) {
  const toOrigin = vec3.subtract(vec3.create(), ray.origin, centre);
  const b = vec3.dot(toOrigin, ray.direction);
  const c = vec3.dot(toOrigin, toOrigin) - radius * radius;
  const discriminant = b * b - c;
  if (discriminant < 0) return null;
  const t = -b - Math.sqrt(discriminant);
  return t > 0 ? t : null;
}

export function pickBody(ray, bodies, fieldOfView, viewportHeight) {
  // World units per pixel at distance 1.
  const unitsPerPixel = (2 * Math.tan(fieldOfView / 2)) / viewportHeight;
  let closest = null;
  let closestT = Infinity;

  for (const body of bodies) {
    const distance = vec3.distance(ray.origin, body.position);
    const radius = Math.max(body.radius, MIN_PICK_PIXELS * unitsPerPixel * distance);
    const t = raySphere(ray, body.position, radius);
    if (t !== null && t < closestT) {
      closest = body;
      closestT = t;
    }
  }
  return closest;
}
