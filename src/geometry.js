// Procedural meshes, counter-clockwise from outside.

// Unit sphere. The seam column is duplicated so the texture wraps.
export function createSphere(lonSteps = 64, latSteps = 48) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= latSteps; i++) {
    const v = i / latSteps;
    const latitude = Math.PI / 2 - v * Math.PI;
    for (let j = 0; j <= lonSteps; j++) {
      const u = j / lonSteps;
      const longitude = u * 2 * Math.PI - Math.PI;
      const x = Math.cos(latitude) * Math.cos(longitude);
      const y = Math.sin(latitude);
      const z = -Math.cos(latitude) * Math.sin(longitude);
      positions.push(x, y, z);
      normals.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < latSteps; i++) {
    for (let j = 0; j < lonSteps; j++) {
      const a = i * (lonSteps + 1) + j;
      const b = a + lonSteps + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions, normals, uvs, indices };
}

// Flat ring in XZ; u runs from inner to outer edge.
export function createRing(inner, outer, segments = 128) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * 2 * Math.PI;
    const x = Math.cos(angle);
    const z = -Math.sin(angle);
    positions.push(x * inner, 0, z * inner, x * outer, 0, z * outer);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, 0.5, 1, 0.5);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  return { positions, normals, uvs, indices };
}

// Unit circle as a triangle strip, running backwards from the planet.
// shaders/line.vert gives it its width.
export function createOrbitRibbon(segments = 512) {
  const positions = [];
  const uvs = [];
  for (let i = 0; i <= segments; i++) {
    const behind = i / segments;
    const angle = -behind * 2 * Math.PI;
    for (const side of [-1, 1]) {
      positions.push(Math.cos(angle), 0, -Math.sin(angle));
      uvs.push(behind, side);
    }
  }
  return { positions, uvs };
}

export function createQuad() {
  return {
    positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
    indices: [0, 1, 2, 0, 2, 3],
  };
}

function hash(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

function noise(x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const smooth = (t) => t * t * (3 - 2 * t);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const fz = smooth(z - zi);
  const mix = (a, b, t) => a + (b - a) * t;
  const corner = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);

  return mix(
    mix(mix(corner(0, 0, 0), corner(1, 0, 0), fx), mix(corner(0, 1, 0), corner(1, 1, 0), fx), fy),
    mix(mix(corner(0, 0, 1), corner(1, 0, 1), fx), mix(corner(0, 1, 1), corner(1, 1, 1), fx), fy),
    fz,
  );
}

// A coarse sphere displaced by noise.
export function createRock(seed) {
  const rock = createSphere(12, 8);
  const { positions, indices } = rock;

  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = [positions[i] + seed * 7.3, positions[i + 1], positions[i + 2]];
    const radius = 0.55 + 0.7 * noise(x * 1.6, y * 1.6, z * 1.6) + 0.25 * noise(x * 4, y * 4, z * 4);
    positions[i] *= radius;
    positions[i + 1] *= radius;
    positions[i + 2] *= radius;
  }
  rock.normals = computeNormals(positions, indices);
  return rock;
}

// Smooth normals; vertices at the same position share one sum.
function computeNormals(positions, indices) {
  const keys = [];
  for (let i = 0; i < positions.length; i += 3) {
    keys.push([0, 1, 2].map((k) => Math.round(positions[i + k] * 1000)).join(','));
  }
  const sums = new Map(keys.map((key) => [key, [0, 0, 0]]));

  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
    const edge = (from, to, k) => positions[to * 3 + k] - positions[from * 3 + k];
    const e1 = [edge(a, b, 0), edge(a, b, 1), edge(a, b, 2)];
    const e2 = [edge(a, c, 0), edge(a, c, 1), edge(a, c, 2)];
    const normal = [
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    ];
    for (const vertex of [a, b, c]) {
      const sum = sums.get(keys[vertex]);
      for (let k = 0; k < 3; k++) sum[k] += normal[k];
    }
  }

  return keys.flatMap((key) => {
    const [x, y, z] = sums.get(key);
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
  });
}
