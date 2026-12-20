// Draw order: solids, sky, then the see-through parts.

import {
  createProgram, createMesh, createTexture, createStarCubeMap,
  addInstanceMatrices, createPoints, drawMesh, drawPoints, loadImage, loadText,
} from './gl.js';
import { createSphere, createRing, createRock, createOrbitRibbon, createQuad } from './geometry.js';
import { createAsteroidMatrices } from './scene.js';

const { mat3, mat4, vec3 } = glMatrix;

const SHADERS = ['planet', 'sun', 'glow', 'line', 'sky', 'ring', 'particle'];
const ROCK_SHAPES = 4;
const ROCKS_PER_SHAPE = 600;
const HEADLIGHT_OUTER = Math.cos((12.5 * Math.PI) / 180);
const HEADLIGHT_INNER = Math.cos((9 * Math.PI) / 180);
const GLOW_SIZE = 16;
const ORBIT_WIDTH = 3;

const parseColor = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

function texturePaths(data) {
  const paths = [data.sun.texture, 'textures/stars.jpg'];
  for (const planet of data.planets) {
    paths.push(planet.texture);
    if (planet.moon) paths.push(planet.moon.texture);
    if (planet.rings) paths.push(planet.rings.texture);
  }
  return paths;
}

export async function loadAssets(data, onProgress) {
  const paths = texturePaths(data);
  const total = paths.length + SHADERS.length * 2;
  let done = 0;
  const track = async (promise) => {
    const result = await promise;
    onProgress(++done / total);
    return result;
  };

  const shaders = {};
  const images = {};
  await Promise.all([
    ...SHADERS.flatMap((name) => ['vert', 'frag'].map(async (type) => {
      shaders[`${name}.${type}`] = await track(loadText(`shaders/${name}.${type}`));
    })),
    ...paths.map(async (path) => {
      images[path] = await track(loadImage(path));
    }),
  ]);
  return { shaders, images };
}

export function createRenderer(gl, data, assets) {
  const programs = {};
  for (const name of SHADERS) {
    programs[name] = createProgram(gl, name, assets.shaders[`${name}.vert`], assets.shaders[`${name}.frag`]);
  }

  const textures = {};
  for (const [path, image] of Object.entries(assets.images)) {
    if (path !== 'textures/stars.jpg') textures[path] = createTexture(gl, image);
  }
  const stars = createStarCubeMap(gl, assets.images['textures/stars.jpg']);

  const rings = data.planets.find((planet) => planet.rings).rings;
  const meshes = {
    sphere: createMesh(gl, createSphere()),
    ring: createMesh(gl, createRing(rings.inner, rings.outer)),
    orbit: createMesh(gl, createOrbitRibbon()),
    quad: createMesh(gl, createQuad()),
    empty: gl.createVertexArray(),
    rocks: [],
    nucleus: createMesh(gl, createRock(7)),
  };
  for (let i = 0; i < ROCK_SHAPES; i++) {
    const rock = createMesh(gl, createRock(i + 1));
    addInstanceMatrices(gl, rock, createAsteroidMatrices(ROCKS_PER_SHAPE, 100 + i));
    meshes.rocks.push(rock);
  }

  let tail;                                         // made on the first frame

  const cometColor = parseColor(data.comet.color);
  const orbitColors = {};
  for (const planet of data.planets) orbitColors[planet.id] = parseColor(planet.color);

  const normalMatrix = mat3.create();
  const model = mat4.create();
  const skyMatrix = mat4.create();

  function bindTexture(texture) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  function drawLitBody(body, highlight, mesh = meshes.sphere) {
    const { u } = programs.planet;
    bindTexture(textures[body.data.texture]);
    gl.uniformMatrix4fv(u.uModel, false, body.spin.world);
    mat3.normalFromMat4(normalMatrix, body.spin.world);
    gl.uniformMatrix3fv(u.uNormalMatrix, false, normalMatrix);
    gl.uniform1f(u.uShininess, body.data.shininess);
    gl.uniform1f(u.uSpecular, body.data.specular);
    gl.uniform1f(u.uHighlight, highlight);
    drawMesh(gl, mesh);
  }

  function drawSun(scene, view) {
    const { program, u } = programs.sun;
    gl.useProgram(program);
    bindTexture(textures[data.sun.texture]);
    gl.uniformMatrix4fv(u.uViewProjection, false, view.viewProjection);
    gl.uniformMatrix4fv(u.uModel, false, scene.sun.spin.world);
    gl.uniform1f(u.uTime, scene.time);
    gl.uniform1f(u.uHighlight, view.hovered === scene.sun ? 1 : 0);
    drawMesh(gl, meshes.sphere);
  }

  function drawPlanetsAndRocks(scene, view) {
    const { program, u } = programs.planet;
    gl.useProgram(program);
    gl.uniformMatrix4fv(u.uViewProjection, false, view.viewProjection);
    gl.uniform3fv(u.uCameraPosition, view.camera.position);
    gl.uniform3fv(u.uSunPosition, scene.sun.position);
    gl.uniform3fv(u.uSpotDirection, view.camera.forward());
    gl.uniform1f(u.uSpotInner, HEADLIGHT_INNER);
    gl.uniform1f(u.uSpotOuter, HEADLIGHT_OUTER);
    gl.uniform1i(u.uHeadlight, view.headlight);
    gl.uniform1i(u.uShowNormals, view.showNormals);

    gl.uniform1i(u.uInstanced, false);
    for (const planet of scene.planets) drawLitBody(planet, view.hovered === planet ? 1 : 0);
    drawLitBody(scene.moon, 0);
    drawLitBody(scene.comet, view.hovered === scene.comet ? 1 : 0, meshes.nucleus);

    // Asteroids are instanced: one draw call per rock shape.
    gl.uniform1i(u.uInstanced, true);
    bindTexture(textures[scene.moon.data.texture]);
    gl.uniformMatrix4fv(u.uModel, false, scene.belt.matrix);
    mat3.normalFromMat4(normalMatrix, scene.belt.matrix);
    gl.uniformMatrix3fv(u.uNormalMatrix, false, normalMatrix);
    gl.uniform1f(u.uShininess, 4);
    gl.uniform1f(u.uSpecular, 0.02);
    gl.uniform1f(u.uHighlight, 0);
    for (const rock of meshes.rocks) drawMesh(gl, rock);
  }

  function drawOrbits(scene, view) {
    const { program, u } = programs.line;
    gl.useProgram(program);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(u.uViewProjection, false, view.viewProjection);
    gl.uniform2f(u.uViewport, gl.drawingBufferWidth, gl.drawingBufferHeight);
    // Scale the width for high-DPI screens.
    gl.uniform1f(u.uWidth, (ORBIT_WIDTH * gl.drawingBufferHeight) / gl.canvas.clientHeight);
    // `plane` is the planet's tilted orbit plane; the comet's ellipse includes it.
    const drawOrbit = (body, plane, color, gap, trail = 1) => {
      // Start the ribbon at the body.
      mat4.multiply(model, plane, body.ellipse);
      mat4.rotateY(model, model, body.ellipseAngle);
      gl.uniformMatrix4fv(u.uModel, false, model);
      gl.uniform3fv(u.uColor, color);
      gl.uniform3fv(u.uPlanetPosition, body.position);
      gl.uniform1f(u.uGap, gap);
      gl.uniform1f(u.uTrail, trail);
      drawMesh(gl, meshes.orbit, gl.TRIANGLE_STRIP);
    };
    for (const planet of scene.planets) {
      const { rings } = planet.data;
      const gap = planet.radius * (rings ? rings.outer : 1.1);
      drawOrbit(planet, planet.plane.world, orbitColors[planet.id], gap);
    }
    drawOrbit(scene.comet, scene.root.world, cometColor, scene.comet.radius * 1.1, 0);
  }

  function drawSky(view) {
    const { program, u } = programs.sky;
    gl.useProgram(program);
    // Remove the translation so the stars never get closer.
    mat4.copy(skyMatrix, view.view);
    skyMatrix[12] = skyMatrix[13] = skyMatrix[14] = 0;
    mat4.multiply(skyMatrix, view.projection, skyMatrix);
    mat4.invert(skyMatrix, skyMatrix);
    gl.uniformMatrix4fv(u.uInverseViewProjection, false, skyMatrix);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, stars);
    gl.depthFunc(gl.LEQUAL);
    gl.bindVertexArray(meshes.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LESS);
  }

  function drawGlow(scene, view) {
    const { program, u } = programs.glow;
    gl.useProgram(program);
    gl.blendFunc(gl.ONE, gl.ONE);
    const m = view.view;
    gl.uniform3f(u.uRight, m[0], m[4], m[8]);
    gl.uniform3f(u.uUp, m[1], m[5], m[9]);
    gl.uniform3fv(u.uCentre, scene.sun.position);
    gl.uniform1f(u.uSize, GLOW_SIZE);
    gl.uniform1f(u.uSunRadius, scene.sun.radius);
    gl.uniformMatrix4fv(u.uViewProjection, false, view.viewProjection);
    drawMesh(gl, meshes.quad);
  }

  function drawRings(scene, view) {
    const { program, u } = programs.ring;
    const { saturn } = scene;
    gl.useProgram(program);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    bindTexture(textures[saturn.data.rings.texture]);
    mat4.scale(model, saturn.tilt.world, [saturn.radius, saturn.radius, saturn.radius]);
    gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniformMatrix4fv(u.uViewProjection, false, view.viewProjection);
    drawMesh(gl, meshes.ring);
  }

  function drawTail(scene, view) {
    const { program, u } = programs.particle;
    const { points } = scene.comet.tail;
    gl.useProgram(program);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(u.uViewProjection, false, view.viewProjection);
    gl.uniform3fv(u.uColor, cometColor);
    gl.uniform1f(u.uScale, (view.projection[5] * gl.drawingBufferHeight) / 2);
    tail = tail || createPoints(gl, points);
    drawPoints(gl, tail, points);
  }

  return function render(scene, view) {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    drawSun(scene, view);
    drawPlanetsAndRocks(scene, view);
    drawSky(view);

    // No depth writes, so these cannot hide each other. Farther one first.
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    if (view.showOrbits) drawOrbits(scene, view);
    const sunDistance = vec3.distance(view.camera.position, scene.sun.position);
    const saturnDistance = vec3.distance(view.camera.position, scene.saturn.position);
    const transparent = sunDistance > saturnDistance ? [drawGlow, drawRings] : [drawRings, drawGlow];
    for (const draw of transparent) draw(scene, view);
    drawTail(scene, view);
    gl.depthMask(true);
  };
}
