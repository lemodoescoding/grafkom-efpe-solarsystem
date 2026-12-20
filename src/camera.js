// Camera modes: free flight, glide to a body, and focus (orbit it).

const { mat4, vec3 } = glMatrix;

const SPEED = 50;
const SCROLL_STEP = 10;
const TURN_SPEED = 1.8;
const BOOST = 4;
const LOOK_SENSITIVITY = 0.004;
const PITCH_LIMIT = (89 * Math.PI) / 180;
const GLIDE_SECONDS = 1.5;
const MAX_DISTANCE = 400;
const UP = [0, 1, 0];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothstep = (t) => t * t * (3 - 2 * t);
const angleDifference = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// Must stay beyond the near plane.
const minimumDistance = (body) => body.radius * 1.15 + 0.12;

export class Camera {
  constructor() {
    this.position = vec3.fromValues(0, 150, 230);
    this.yaw = 0;
    this.pitch = -Math.atan2(150, 200);
    this.mode = 'free';
    this.target = null;
    this.distance = 0;
    this.glideTime = 0;
    this.from = { position: vec3.create(), yaw: 0, pitch: 0 };
    this.goal = { yaw: 0, pitch: 0 };
  }

  forward(out = vec3.create(), yaw = this.yaw, pitch = this.pitch) {
    return vec3.set(out,
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch));
  }

  // In focus the position follows yaw and pitch, so this orbits the target.
  look(dx, dy) {
    const angles = this.mode === 'glide' ? this.goal : this;
    angles.yaw -= dx * LOOK_SENSITIVITY;
    angles.pitch = clamp(angles.pitch - dy * LOOK_SENSITIVITY, -PITCH_LIMIT, PITCH_LIMIT);
  }

  scroll(steps) {
    if (this.mode === 'free') {
      vec3.scaleAndAdd(this.position, this.position, this.forward(), steps * SCROLL_STEP);
    } else {
      const { radius } = this.target;
      this.distance = clamp(this.distance * Math.pow(0.88, steps),
        minimumDistance(this.target) + radius * 0.3, radius * 40);
    }
  }

  focus(body) {
    this.target = body;
    this.mode = 'glide';
    this.glideTime = 0;
    vec3.copy(this.from.position, this.position);
    this.from.yaw = this.yaw;
    this.from.pitch = this.pitch;

    // Frame the rings, and keep Mercury and the Moon from passing in front.
    const isSun = body.id === 'sun';
    const hasMoon = Boolean(body.data.moon);
    let radii = 4;
    if (body.data.rings) radii = 6.5;
    else if (hasMoon) radii = 6;
    else if (isSun) radii = 5;
    else if (body.data.sceneOrbit) radii = 10;     // room to see the tail
    this.distance = body.radius * radii;

    const offset = vec3.create();
    if (isSun) {
      // Keep the current side, at a height that is never straight above.
      vec3.subtract(offset, this.position, body.position);
      offset[1] = 0;
      if (vec3.length(offset) < 0.001) offset[2] = 1;
      vec3.normalize(offset, offset);
      offset[1] = 0.75;
    } else {
      // Sunward and to the side, to show day and night.
      vec3.normalize(offset, vec3.negate(offset, body.position));
      vec3.rotateY(offset, offset, [0, 0, 0], 0.95);
      offset[1] += hasMoon ? 0.6 : 0.35;
    }
    vec3.normalize(offset, offset);
    this.goal.pitch = Math.asin(-offset[1]);
    this.goal.yaw = Math.atan2(offset[0], offset[2]);
  }

  release() {
    this.mode = 'free';
    this.target = null;
  }

  turn(dt, keys) {
    const sideways = Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'));
    const upwards = Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'));
    const angles = this.mode === 'glide' ? this.goal : this;
    angles.yaw += sideways * TURN_SPEED * dt;
    angles.pitch = clamp(angles.pitch + upwards * TURN_SPEED * dt, -PITCH_LIMIT, PITCH_LIMIT);
  }

  update(dt, keys, solidBodies) {
    this.turn(dt, keys);
    if (this.mode === 'free') this.fly(dt, keys);
    else if (this.mode === 'glide') this.glide(dt);
    else this.follow();
    this.keepInBounds(solidBodies);
  }

  fly(dt, keys) {
    const forward = this.forward();
    const right = vec3.fromValues(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = vec3.create();
    if (keys.has('KeyW')) vec3.add(move, move, forward);
    if (keys.has('KeyS')) vec3.subtract(move, move, forward);
    if (keys.has('KeyD')) vec3.add(move, move, right);
    if (keys.has('KeyA')) vec3.subtract(move, move, right);
    if (keys.has('Space')) vec3.add(move, move, UP);
    if (keys.has('ControlLeft') || keys.has('ControlRight')) vec3.subtract(move, move, UP);
    if (vec3.length(move) === 0) return;

    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') ? BOOST : 1;
    vec3.normalize(move, move);
    vec3.scaleAndAdd(this.position, this.position, move, SPEED * boost * dt);
  }

  // Recomputed every frame because the target moves.
  focusPosition(yaw, pitch) {
    const forward = this.forward(vec3.create(), yaw, pitch);
    return vec3.scaleAndAdd(vec3.create(), this.target.position, forward, -this.distance);
  }

  glide(dt) {
    this.glideTime += dt;
    const t = smoothstep(Math.min(this.glideTime / GLIDE_SECONDS, 1));
    vec3.lerp(this.position, this.from.position, this.focusPosition(this.goal.yaw, this.goal.pitch), t);
    this.yaw = this.from.yaw + angleDifference(this.from.yaw, this.goal.yaw) * t;
    this.pitch = this.from.pitch + (this.goal.pitch - this.from.pitch) * t;
    if (this.glideTime >= GLIDE_SECONDS) this.mode = 'focus';
  }

  follow() {
    vec3.copy(this.position, this.focusPosition(this.yaw, this.pitch));
  }

  keepInBounds(solidBodies) {
    for (const body of solidBodies) {
      const away = vec3.subtract(vec3.create(), this.position, body.position);
      const distance = vec3.length(away);
      const minimum = minimumDistance(body);
      if (distance < minimum) {
        if (distance === 0) vec3.set(away, 0, 1, 0);
        vec3.normalize(away, away);
        vec3.scaleAndAdd(this.position, body.position, away, minimum);
      }
    }
    const fromCentre = vec3.length(this.position);
    if (fromCentre > MAX_DISTANCE) {
      vec3.scale(this.position, this.position, MAX_DISTANCE / fromCentre);
    }
  }

  viewMatrix(out) {
    const centre = vec3.add(vec3.create(), this.position, this.forward());
    return mat4.lookAt(out, this.position, centre, UP);
  }
}
