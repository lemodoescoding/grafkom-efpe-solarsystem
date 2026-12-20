// The comet's tail. Particles are dropped on the orbit where the comet passes,
// drift slightly apart, and fade out after LIFE days. Time is in simulation days, so
// pause and the speed slider apply to the tail too.

const COUNT = 1600;
const LIFE = 28;         // days
const SCATTER = 0.45;    // distance from the path at birth, in scene units
const DRIFT = 0.05;      // further spreading, units per day

export function createTail() {
  const points = new Float32Array(COUNT * 4);      // x, y, z, age from 0 to 1
  for (let i = 0; i < COUNT; i++) points[i * 4 + 3] = 1;      // all start dead
  const drifts = new Float32Array(COUNT * 3);
  const jitter = () => Math.random() * 2 - 1;
  let next = 0;          // the oldest particle, reused first
  let owed = 0;          // fraction of a particle carried to the next frame

  // The comet moved from orbit angle `from` to `from + swept` in `days`.
  // `pointAt(angle)` is the position on its orbit.
  function update(from, swept, days, pointAt) {
    if (days <= 0) return;

    for (let i = 0; i < COUNT; i++) {
      for (let k = 0; k < 3; k++) points[i * 4 + k] += drifts[i * 3 + k] * days;
      points[i * 4 + 3] = Math.min(1, points[i * 4 + 3] + days / LIFE);
    }

    owed += (COUNT / LIFE) * days;
    const births = Math.min(COUNT, Math.floor(owed));
    owed %= 1;

    for (let n = 0; n < births; n++) {
      // Spread births along this frame's arc, so a fast comet leaves no gaps.
      const f = (n + 0.5) / births;
      const point = pointAt(from + swept * f);
      for (let k = 0; k < 3; k++) {
        points[next * 4 + k] = point[k] + jitter() * SCATTER;
        drifts[next * 3 + k] = jitter() * DRIFT;
      }
      points[next * 4 + 3] = Math.min(1, ((1 - f) * days) / LIFE);
      next = (next + 1) % COUNT;
    }
  }

  return { points, count: COUNT, update };
}
