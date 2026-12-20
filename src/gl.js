// WebGL 2 helpers: loading, shaders, meshes, textures.

// Attribute slots, matching `layout(location = ...)` in the shaders.
const ATTRIB = { position: 0, normal: 1, uv: 2, instance: 3 };

export async function loadText(url) {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  return response.text();
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

function compileShader(gl, type, source, label) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Shader ${label} failed to compile:\n${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

// Returns { program, u } where `u.uName` is the location of uniform `uName`.
export function createProgram(gl, name, vertexSource, fragmentSource) {
  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertexSource, `${name}.vert`));
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource, `${name}.frag`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Program ${name} failed to link:\n${gl.getProgramInfoLog(program)}`);
  }

  const u = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const uniform = gl.getActiveUniform(program, i);
    u[uniform.name] = gl.getUniformLocation(program, uniform.name);
  }
  return { program, u };
}

function addAttribute(gl, location, data, size) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
}

export function createMesh(gl, { positions, normals, uvs, indices }) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  addAttribute(gl, ATTRIB.position, positions, 3);
  if (normals) addAttribute(gl, ATTRIB.normal, normals, 3);
  if (uvs) addAttribute(gl, ATTRIB.uv, uvs, 2);

  let count = positions.length / 3;
  if (indices) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    count = indices.length;
  }

  gl.bindVertexArray(null);
  return { vao, count, indexed: Boolean(indices), instances: 0 };
}

// A mat4 attribute takes four slots; divisor 1 advances once per instance.
export function addInstanceMatrices(gl, mesh, matrices) {
  gl.bindVertexArray(mesh.vao);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, matrices, gl.STATIC_DRAW);
  for (let column = 0; column < 4; column++) {
    const location = ATTRIB.instance + column;
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 64, column * 16);
    gl.vertexAttribDivisor(location, 1);
  }
  gl.bindVertexArray(null);
  mesh.instances = matrices.length / 16;
}

// Points whose data changes every frame, four floats each.
export function createPoints(gl, data) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB.position);
  gl.vertexAttribPointer(ATTRIB.position, 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return { vao, buffer };
}

export function drawPoints(gl, points, data) {
  gl.bindVertexArray(points.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, points.buffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
  gl.drawArrays(gl.POINTS, 0, data.length / 4);
}

export function drawMesh(gl, mesh, mode = gl.TRIANGLES) {
  gl.bindVertexArray(mesh.vao);
  if (mesh.instances) {
    gl.drawElementsInstanced(mode, mesh.count, gl.UNSIGNED_SHORT, 0, mesh.instances);
  } else if (mesh.indexed) {
    gl.drawElements(mode, mesh.count, gl.UNSIGNED_SHORT, 0);
  } else {
    gl.drawArrays(mode, 0, mesh.count);
  }
}

export function createTexture(gl, image) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const anisotropic = gl.getExtension('EXT_texture_filter_anisotropic');
  if (anisotropic) {
    const max = gl.getParameter(anisotropic.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
  }
  return texture;
}

// Converts the flat latitude/longitude star map into a cube map.
export function createStarCubeMap(gl, image, size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const source = context.getImageData(0, 0, image.width, image.height).data;

  // Faces in OpenGL order: [centre, s axis, t axis].
  const faces = [
    [[1, 0, 0], [0, 0, -1], [0, -1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, -1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, -1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, 0, 1], [1, 0, 0], [0, -1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
  ];

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
  const face = new Uint8Array(size * size * 4);

  faces.forEach(([centre, sAxis, tAxis], faceIndex) => {
    let offset = 0;
    for (let row = 0; row < size; row++) {
      const t = (2 * (row + 0.5)) / size - 1;
      for (let column = 0; column < size; column++) {
        const s = (2 * (column + 0.5)) / size - 1;
        const x = centre[0] + s * sAxis[0] + t * tAxis[0];
        const y = centre[1] + s * sAxis[1] + t * tAxis[1];
        const z = centre[2] + s * sAxis[2] + t * tAxis[2];
        const u = Math.atan2(-z, x) / (2 * Math.PI) + 0.5;
        const v = Math.acos(y / Math.sqrt(x * x + y * y + z * z)) / Math.PI;
        // Bilinear filtering, so stars stay round.
        const x0 = Math.floor(u * image.width - 0.5);
        const y0 = Math.max(0, Math.floor(v * image.height - 0.5));
        const fx = u * image.width - 0.5 - x0;
        const fy = Math.max(0, v * image.height - 0.5 - y0);
        const left = (x0 + image.width) % image.width;
        const right = (x0 + 1) % image.width;
        const top = y0 * image.width;
        const bottom = Math.min(image.height - 1, y0 + 1) * image.width;
        for (let channel = 0; channel < 3; channel++) {
          const above = source[(top + left) * 4 + channel] * (1 - fx)
            + source[(top + right) * 4 + channel] * fx;
          const below = source[(bottom + left) * 4 + channel] * (1 - fx)
            + source[(bottom + right) * 4 + channel] * fx;
          face[offset++] = above * (1 - fy) + below * fy;
        }
        face[offset++] = 255;
      }
    }
    gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + faceIndex, 0, gl.RGBA, size, size, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, face);
  });

  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}
