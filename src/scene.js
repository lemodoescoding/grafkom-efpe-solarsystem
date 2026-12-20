// Scene graph and animation. Each world matrix is parent x local:
//   root -> orbit plane -> position -> tilt -> spin (sphere)
// The rings hang off tilt, and the Moon off Earth's position.

import { createTail } from './particles.js';

const { mat4, vec3 } = glMatrix;

const TAU = Math.PI * 2;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

// Square roots compress real sizes and distances. 1 unit = Earth radius.
const EARTH_DIAMETER_KM = 12742;
const EARTH_DISTANCE = 149.6;    // million km
const EARTH_SPIN_HOURS = 23.9;
const SUN_RADIUS = 6;
const planetRadius = (diameterKm) => Math.sqrt(diameterKm / EARTH_DIAMETER_KM);
const orbitRadius = (distance) => 30 * Math.sqrt(distance / EARTH_DISTANCE);
const spinSeconds = (hours) => 10 * Math.sqrt(hours / EARTH_SPIN_HOURS);

// Orbit inclinations are exaggerated so they can be seen.
const ORBIT_TILT_SCALE = 3;

// Asteroid belt, between Mars and Jupiter.
const BELT_INNER = 43;
const BELT_OUTER = 58;
const BELT_ORBIT_DAYS = 1680;

// XZ plane tipped by the inclination around the line of nodes.
function orbitPlane(out, planet) {
  const node = toRadians(planet.ascendingNodeDeg);
  mat4.fromYRotation(out, node);
  mat4.rotateX(out, out, toRadians(planet.inclinationDeg * ORBIT_TILT_SCALE));
  return mat4.rotateY(out, out, -node);
}

// Unit circle -> orbit ellipse with the Sun at a focus. The planet and its
// orbit line share this matrix.
function orbitEllipse(planet) {
  const a = orbitRadius(planet.distanceMillionKm);
  const e = planet.eccentricity;
  const ellipse = mat4.fromYRotation(mat4.create(), toRadians(planet.perihelionDeg));
  mat4.translate(ellipse, ellipse, [-a * e, 0, 0]);
  return mat4.scale(ellipse, ellipse, [a, 1, a * Math.sqrt(1 - e * e)]);
}

// Solves Kepler's equation M = E - e sin E with Newton's method.
function eccentricAnomaly(meanAnomaly, e) {
  const m = ((meanAnomaly % TAU) + TAU) % TAU;
  let angle = e < 0.5 ? m : Math.PI;       // Newton overshoots from m when e is high
  for (let i = 0; i < 8; i++) {
    angle -= (angle - e * Math.sin(angle) - m) / (1 - e * Math.cos(angle));
  }
  return angle;
}

// The orbit is shortened to fit the scene. An inclination over 90 degrees makes
// it run backwards.
function createComet(root, data) {
  const { a, e, inclinationDeg, perihelionDeg, radius } = data.sceneOrbit;
  const ellipse = mat4.fromYRotation(mat4.create(), toRadians(perihelionDeg));
  mat4.rotateX(ellipse, ellipse, toRadians(inclinationDeg));
  mat4.translate(ellipse, ellipse, [-a * e, 0, 0]);
  mat4.scale(ellipse, ellipse, [a, 1, a * Math.sqrt(1 - e * e)]);
  return {
    id: data.id,
    data,
    ellipse,
    radius,
    ellipseAngle: 0,
    meanAnomaly: -0.5,            // on its way towards the Sun
    spin: new Node(root),
    position: vec3.create(),
    tail: createTail(),
  };
}

function moveComet(comet, days) {
  const pointAt = (angle) => {
    const point = vec3.fromValues(Math.cos(angle), 0, -Math.sin(angle));
    return vec3.transformMat4(point, point, comet.ellipse);
  };
  const { e, days: period } = comet.data.sceneOrbit;
  comet.meanAnomaly += (TAU * days) / period;
  const from = comet.ellipseAngle;
  comet.ellipseAngle = eccentricAnomaly(comet.meanAnomaly, e);
  vec3.copy(comet.position, pointAt(comet.ellipseAngle));
  mat4.fromTranslation(comet.spin.local, comet.position);
  mat4.scale(comet.spin.local, comet.spin.local, [comet.radius, comet.radius, comet.radius]);
  const swept = (comet.ellipseAngle - from + TAU) % TAU;     // the angle wraps at TAU
  comet.tail.update(from, swept, days, pointAt);
}

class Node {
  constructor(parent) {
    this.local = mat4.create();
    this.world = mat4.create();
    this.children = [];
    if (parent) parent.children.push(this);
  }

  updateWorld(parentWorld) {
    if (parentWorld) mat4.multiply(this.world, parentWorld, this.local);
    else mat4.copy(this.world, this.local);
    for (const child of this.children) child.updateWorld(this.world);
  }
}

export function createScene(data) {
  const root = new Node();

  const sunTilt = new Node(root);
  mat4.fromZRotation(sunTilt.local, toRadians(data.sun.tiltDeg));
  const sun = {
    id: 'sun',
    data: data.sun,
    radius: SUN_RADIUS,
    spinPeriod: spinSeconds(data.sun.spinDays * 24),
    spinAngle: 0,
    spin: new Node(sunTilt),
    position: vec3.create(),
  };

  const planets = data.planets.map((planet) => {
    const plane = new Node(root);
    const position = new Node(plane);
    const tilt = new Node(position);
    const spin = new Node(tilt);

    const body = {
      id: planet.id,
      data: planet,
      radius: planetRadius(planet.diameterKm),
      spinPeriod: spinSeconds(planet.spinHours),
      meanAnomaly: toRadians(planet.startAngleDeg - planet.perihelionDeg),
      ellipseAngle: 0,
      spinAngle: 0,
      ellipse: orbitEllipse(planet),
      plane,
      positionNode: position,
      tilt,
      spin,
      position: vec3.create(),
    };
    orbitPlane(plane.local, planet);
    mat4.fromZRotation(tilt.local, toRadians(planet.tiltDeg));
    return body;
  });

  // Attached to the position node so it does not spin with Earth.
  const earth = planets.find((body) => body.data.moon);
  const moonData = earth.data.moon;
  const moonPivot = new Node(earth.positionNode);
  const moonPosition = new Node(moonPivot);
  mat4.fromTranslation(moonPosition.local, [moonData.sceneDistance, 0, 0]);
  const moon = {
    id: 'moon',
    data: moonData,
    radius: planetRadius(moonData.diameterKm),
    orbitAngle: 0,
    pivot: moonPivot,
    spin: new Node(moonPosition),
    position: vec3.create(),
  };
  mat4.fromScaling(moon.spin.local, [moon.radius, moon.radius, moon.radius]);

  const saturn = planets.find((body) => body.data.rings);

  const comet = createComet(root, data.comet);
  const scene = {
    root,
    sun,
    planets,
    moon,
    saturn,
    comet,
    belt: { angle: 0, matrix: mat4.create() },
    time: 0,
    selectable: [sun, ...planets, comet],
    solid: [sun, ...planets, moon, comet],
  };
  animateScene(scene, 0, 0);
  return scene;
}

const place = vec3.create();

// Angles accumulate, so changing the speed never makes a planet jump.
export function animateScene(scene, dt, daysPerSecond) {
  scene.time += dt;
  const days = dt * daysPerSecond;
  const { sun, moon } = scene;

  sun.spinAngle += (TAU * dt) / sun.spinPeriod;
  mat4.fromYRotation(sun.spin.local, sun.spinAngle);
  mat4.scale(sun.spin.local, sun.spin.local, [sun.radius, sun.radius, sun.radius]);

  for (const body of scene.planets) {
    body.meanAnomaly += (TAU * days) / body.data.orbitDays;
    body.ellipseAngle = eccentricAnomaly(body.meanAnomaly, body.data.eccentricity);
    vec3.set(place, Math.cos(body.ellipseAngle), 0, -Math.sin(body.ellipseAngle));
    vec3.transformMat4(place, place, body.ellipse);
    mat4.fromTranslation(body.positionNode.local, place);

    const direction = body.data.retrograde ? -1 : 1;
    body.spinAngle += (direction * TAU * dt) / body.spinPeriod;

    // Scaling the spin node leaves the rings and Moon unscaled.
    mat4.fromYRotation(body.spin.local, body.spinAngle);
    mat4.scale(body.spin.local, body.spin.local, [body.radius, body.radius, body.radius]);
  }

  moon.orbitAngle += (TAU * days) / moon.data.orbitDays;
  mat4.fromYRotation(moon.pivot.local, moon.orbitAngle);

  scene.belt.angle += (TAU * days) / BELT_ORBIT_DAYS;
  mat4.fromYRotation(scene.belt.matrix, scene.belt.angle);

  moveComet(scene.comet, days);

  scene.root.updateWorld();
  for (const body of scene.solid) mat4.getTranslation(body.position, body.spin.world);
}

// Seeded, so the belt is the same on every run.
function random(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createAsteroidMatrices(count, seed) {
  const next = random(seed);
  const matrices = new Float32Array(count * 16);

  for (let i = 0; i < count; i++) {
    const matrix = matrices.subarray(i * 16, i * 16 + 16);
    const angle = next() * TAU;
    // Averaging two randoms clusters rocks mid-belt.
    const distance = BELT_INNER + ((next() + next()) / 2) * (BELT_OUTER - BELT_INNER);
    const height = (next() - 0.5) * (next() - 0.5) * 8;
    const size = 0.06 + next() ** 3 * 0.2;

    mat4.fromTranslation(matrix, [Math.cos(angle) * distance, height, -Math.sin(angle) * distance]);
    mat4.rotate(matrix, matrix, next() * TAU, [next() - 0.5, next() - 0.5, next() - 0.5]);
    mat4.scale(matrix, matrix, [size, size, size]);
  }
  return matrices;
}
