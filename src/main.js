// Start-up and frame loop.

import { createScene, animateScene } from './scene.js';
import { Camera } from './camera.js';
import { screenRay, pickBody } from './picking.js';
import { loadAssets, createRenderer } from './renderer.js';
import { createHud, loadingScreen, showError } from './hud.js';
import { createInput } from './input.js';

const { mat4, vec3, vec4 } = glMatrix;

const FIELD_OF_VIEW = (60 * Math.PI) / 180;
const NEAR = 0.1;
const FAR = 1000;

async function start() {
  const canvas = document.getElementById('scene');
  const gl = canvas.getContext('webgl2');
  if (!gl) {
    showError('This page needs WebGL 2, which this browser or graphics driver does not provide.\n'
      + 'Try a current version of Chrome, Edge or Firefox.');
    return;
  }

  const response = await fetch('data/planets.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Could not load data/planets.json (${response.status})`);
  const data = await response.json();
  const assets = await loadAssets(data, loadingScreen.progress);
  const render = createRenderer(gl, data, assets);
  const scene = createScene(data);
  const camera = new Camera();

  const url = new URLSearchParams(window.location.search);
  const state = {
    paused: false,
    daysPerSecond: 5,
    showOrbits: true,
    headlight: false,
    hovered: null,
    shiftLeft: 0,
    shiftUp: 0,
  };

  const view = mat4.create();
  const projection = mat4.create();
  const viewProjection = mat4.create();
  const inverseViewProjection = mat4.create();

  function select(body) {
    if (hud.helpOpen()) hud.toggleHelp();
    if (camera.target === body) return;
    camera.focus(body);
    hud.showPanel(body);
  }

  function deselect() {
    camera.release();
    hud.hidePanel();
  }

  function bodyAt(point) {
    const ray = screenRay(point.x, point.y, canvas.clientWidth, canvas.clientHeight,
      inverseViewProjection, camera.position);
    return pickBody(ray, scene.selectable, FIELD_OF_VIEW, canvas.clientHeight);
  }

  const actions = {
    select,
    close: deselect,
    togglePause() {
      state.paused = !state.paused;
      hud.setPaused(state.paused);
    },
    setSpeed(days) {
      state.daysPerSecond = days;
      hud.setSpeed(days);
    },
    toggleOrbits() { state.showOrbits = !state.showOrbits; },
    toggleHeadlight() { state.headlight = !state.headlight; },
    toggleHelp() { hud.toggleHelp(); },
    escape() {
      if (hud.helpOpen()) hud.toggleHelp();
      else if (camera.target) deselect();
    },
    move() {
      if (camera.target && !hud.helpOpen()) deselect();
    },
    drag(dx, dy) { camera.look(dx, dy); },
    scroll(steps) { camera.scroll(steps); },
    click(point) {
      const body = bodyAt(point);
      if (body) select(body);
      else actions.escape();
    },
  };

  const hud = createHud(scene.selectable, actions);
  const input = createInput(canvas, actions);

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function updateMatrices(dt) {
    camera.viewMatrix(view);
    mat4.perspective(projection, FIELD_OF_VIEW, canvas.clientWidth / canvas.clientHeight, NEAR, FAR);

    // Keep the view centred in the uncovered area (entry 8 shifts x, 9 shifts y).
    const covered = hud.covered();
    const ease = Math.min(1, dt * 8);
    state.shiftLeft += (covered.right / canvas.clientWidth - state.shiftLeft) * ease;
    state.shiftUp += (covered.bottom / canvas.clientHeight - state.shiftUp) * ease;
    projection[8] = state.shiftLeft;
    projection[9] = -state.shiftUp;

    mat4.multiply(viewProjection, projection, view);
    mat4.invert(inverseViewProjection, viewProjection);
  }

  function labelPoint(body) {
    if (!body) return null;
    const up = vec3.fromValues(view[1], view[5], view[9]);
    const top = vec3.scaleAndAdd(vec3.create(), body.position, up, body.radius * 1.2);
    const clip = vec4.fromValues(top[0], top[1], top[2], 1);
    vec4.transformMat4(clip, clip, viewProjection);
    if (clip[3] <= 0) return null;
    return {
      x: ((clip[0] / clip[3] + 1) / 2) * canvas.clientWidth,
      y: Math.max(20, ((1 - clip[1] / clip[3]) / 2) * canvas.clientHeight - 4),
    };
  }

  const fps = { element: document.getElementById('fps'), frames: 0, since: performance.now() };
  fps.element.hidden = !url.has('fps');

  let last = performance.now();

  function frame(now) {
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    resize();

    // Planets before the camera, so a following camera never shakes.
    animateScene(scene, state.paused ? 0 : dt, state.daysPerSecond);
    camera.update(dt, hud.helpOpen() ? new Set() : input.keys, scene.solid);
    updateMatrices(dt);

    const cursor = input.hoverPosition();
    state.hovered = cursor ? bodyAt(cursor) : null;
    canvas.classList.toggle('hovering', Boolean(state.hovered));

    render(scene, {
      camera,
      view,
      projection,
      viewProjection,
      hovered: state.hovered,
      showOrbits: state.showOrbits,
      headlight: state.headlight,
      showNormals: url.has('normals'),
    });

    hud.setSelectedLabel(camera.target, labelPoint(camera.target));
    hud.setHoverLabel(state.hovered === camera.target ? null : state.hovered, labelPoint(state.hovered));

    fps.frames++;
    if (now - fps.since >= 500) {
      fps.element.textContent = `${Math.round((fps.frames * 1000) / (now - fps.since))} fps`;
      fps.frames = 0;
      fps.since = now;
    }
    requestAnimationFrame(frame);
  }

  loadingScreen.done();
  hud.toggleHelp();
  requestAnimationFrame(frame);
}

start().catch((error) => {
  console.error(error);
  showError(`The solar system could not start.\n${error.message}`);
});
