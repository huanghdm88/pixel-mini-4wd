import { addRaceEffects } from './race-effects.mjs';

const BATCH_SIZE = 410;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const cameraShader = `
uniform vec3 uFocus;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uView;
uniform vec2 uScale;
uniform vec4 uDepth;
uniform float uAnchor;
uniform float uAssembly;
out vec3 vWorld;
out vec3 vTint;

vec4 project(vec3 point) {
  vec3 local = point - uFocus;
  float depth = uDepth.x - dot(local, uView);
  float w = mix(1.0, depth / uDepth.x, uDepth.y);
  vWorld = point;
  return vec4(dot(local, uRight) * uScale.x,
    dot(local, uUp) * uScale.y + uAnchor * w,
    uDepth.z * depth + uDepth.w, w);
}

vec2 rotateXY(vec2 v, float yaw) {
  float c = cos(yaw);
  float s = sin(yaw);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

vec3 lit(vec3 ink, vec3 normal) {
  float light = .70 + .24 * max(0.0, dot(normal, vec3(-.42, -.49, .76)));
  light += .18 * max(0.0, normal.z);
  return ink * light;
}

float arrival(float start) {
  return smoothstep(0.0, .095, uAssembly - start);
}
`;

const boxVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 aCorner;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aPosition;
layout(location=3) in vec3 aSize;
layout(location=4) in vec3 aColor;
layout(location=5) in vec3 aBuild;
${cameraShader}
out vec2 vFootprint;
flat out float vTerrain;
flat out float vEmissive;
void main() {
  float phase = arrival(aBuild.y);
  float bands = max(1.0, abs(aBuild.z));
  float height = min(aSize.z, ceil(phase * bands) / bands * aSize.z);
  if (phase <= 0.0) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }
  vec3 point = aPosition + vec3(rotateXY(aCorner.xy * aSize.xy, aBuild.x), aCorner.z * height);
  float lift = aBuild.y < .19 ? 75.0 : min(62.0, aSize.z * 1.1 + 9.0);
  point.z += (1.0 - phase) * lift;
  vTint = lit(aColor, vec3(rotateXY(aNormal.xy, aBuild.x), aNormal.z));
  vFootprint = point.xy;
  vEmissive = aBuild.z < 0.0 ? 1.0 : 0.0;
  vTerrain = aPosition.z < -18.0 && aSize.x > 150.0 && aSize.y > 16.0 && uAssembly < .29 ? 1.0 : 0.0;
  gl_Position = project(point);
}`;

const meshVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPoint;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aColor;
layout(location=3) in vec2 aBuild;
uniform vec4 uObject;
uniform float uUnit;
${cameraShader}
void main() {
  float phase = arrival(aBuild.x);
  if (phase <= 0.0) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }
  vec3 point = aPoint * uUnit;
  point.z = mix(aBuild.y, point.z, phase) + (1.0 - phase) * 4.0;
  point.xy = rotateXY(point.xy, uObject.w);
  point += uObject.xyz;
  vTint = lit(aColor, vec3(rotateXY(aNormal.xy, uObject.w), aNormal.z));
  gl_Position = project(point);
}`;

const lighting = `
in vec3 vWorld;
uniform vec3 uAmbient;
uniform int uLampCount;
uniform vec4 uLamps[5];
uniform vec2 uBeam;
vec3 illuminate(vec3 tint) {
  vec3 light = uAmbient;
  if (vWorld.z > -3.0 && vWorld.z < 38.0) {
    for (int i = 0; i < 5; ++i) {
      if (i >= uLampCount) break;
      vec4 lamp = uLamps[i];
      vec2 vector = vWorld.xy - lamp.xy;
      float forward = dot(vector, lamp.zw);
      float across = abs(dot(vector, vec2(-lamp.w, lamp.z)));
      if (forward <= 0.0 || forward >= uBeam.x) continue;
      float cone = 1.0 - smoothstep(7.0 + forward * .22, 15.0 + forward * .41, across);
      float falloff = smoothstep(0.0, 19.0, forward) * (1.0 - smoothstep(uBeam.x * .22, uBeam.x, forward));
      light += vec3(.92, .97, 1.0) * cone * falloff * uBeam.y * (1.0 - max(0.0, vWorld.z) / 40.0);
    }
  }
  return tint * min(light, vec3(1.32));
}
`;

const solidFragment = `#version 300 es
precision highp float;
${lighting}
in vec3 vTint;
out vec4 color;
void main() {
  color = vec4(illuminate(vTint), 1.0);
}`;

const boxFragment = `#version 300 es
precision highp float;
${lighting}
in vec3 vTint;
in vec2 vFootprint;
flat in float vTerrain;
flat in float vEmissive;
out vec4 color;
void main() {
  float shade = 1.0;
  if (vTerrain > .5) {
    vec2 tile = floor(vFootprint / vec2(21.0, 12.0));
    float grain = fract(sin(dot(tile, vec2(112.1, 76.7))) * 4257.17);
    float coarse = fract(sin(dot(floor(tile / 4.0), vec2(17.5, 43.8))) * 1972.41);
    shade += (grain - .5) * .11 + (coarse - .5) * .13;
  }
  color = vec4(mix(illuminate(vTint) * shade, vTint, vEmissive), 1.0);
}`;

const screenVertex = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec3 aPosition;
layout(location=2) in vec4 aScreen;
${cameraShader}
out vec2 vUv;
void main() {
  float phase = arrival(aScreen.w);
  if (phase <= 0.0) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }
  vec3 point = aPosition + vec3(rotateXY(vec2(aCorner.x * aScreen.x, .65), aScreen.z),
    aCorner.y * aScreen.y * phase + (1.0 - phase) * 13.0);
  vUv = vec2(aCorner.x + .5, 1.0 - aCorner.y);
  gl_Position = project(point);
}`;

const screenFragment = `#version 300 es
precision mediump float;
uniform sampler2D uImage;
in vec2 vUv;
out vec4 color;
void main() {
  color = texture(uImage, vec2(gl_FrontFacing ? vUv.x : 1.0 - vUv.x, vUv.y));
}`;

function makeProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return {
    program,
    uniforms: Object.fromEntries([
      'uFocus', 'uRight', 'uUp', 'uView', 'uScale', 'uDepth', 'uAnchor', 'uAssembly', 'uObject', 'uUnit', 'uImage',
      'uAmbient', 'uLampCount', 'uLamps[0]', 'uBeam',
    ].map(name => [name, gl.getUniformLocation(program, name)])),
  };
}

function attributes(gl, buffer, stride, entries, divisor = 0) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [index, size, offset] of entries) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(index, divisor);
  }
}

function buffer(gl, data, mode = gl.STATIC_DRAW) {
  const object = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, object);
  if (!ArrayBuffer.isView(data)) data = Float32Array.from(data);
  gl.bufferData(gl.ARRAY_BUFFER, data, mode);
  return object;
}

function cubeVertices() {
  const data = [];
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    for (const sign of [-1, 1]) {
      const normal = [0, 0, 0];
      normal[axis] = sign;
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        const point = [0, 0, 0];
        point[axis] = sign === 1 ? 1 : 0;
        point[u] = i;
        point[v] = j;
        data.push(point[0] - .5, point[1] - .5, point[2], ...normal);
      }
    }
  }
  return data;
}

const ink = new Map();
function rgb(color) {
  if (ink.has(color)) return ink.get(color);
  let hex = color.replace(/^#/, '');
  if (hex.length === 3) hex = [...hex].map(char => char + char).join('');
  const packed = Number.parseInt(hex, 16);
  const channels = [(packed >> 16 & 255) / 255, (packed >> 8 & 255) / 255, (packed & 255) / 255];
  ink.set(color, channels);
  return channels;
}

function chunkKey(x, y) {
  return `${Math.floor(x / BATCH_SIZE)},${Math.floor(y / BATCH_SIZE)}`;
}

function cross2(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function triangulate(points) {
  const indices = points.map((_, index) => index);
  const triangles = [];
  const area = points.reduce((result, point, i) => {
    const next = points[(i + 1) % points.length];
    return result + point[0] * next[1] - point[1] * next[0];
  }, 0);
  const orientation = Math.sign(area);
  while (indices.length > 3) {
    let found = false;
    for (let i = 0; i < indices.length; i++) {
      const ai = indices[(i + indices.length - 1) % indices.length];
      const bi = indices[i];
      const ci = indices[(i + 1) % indices.length];
      const a = points[ai], b = points[bi], c = points[ci];
      if (orientation * cross2(a, b, c) < .0001) continue;
      if (indices.some(index => {
        if (index === ai || index === bi || index === ci) return false;
        const p = points[index];
        return orientation * cross2(a, b, p) > .0001 &&
          orientation * cross2(b, c, p) > .0001 && orientation * cross2(c, a, p) > .0001;
      })) continue;
      triangles.push([a, b, c]);
      indices.splice(i, 1);
      found = true;
      break;
    }
    if (!found) break;
  }
  if (indices.length === 3) triangles.push(indices.map(index => points[index]));
  return { triangles, orientation };
}

function meshPoint(target, p, normal, color, start, base) {
  target.push(...p, ...normal, ...color, start, base);
}

function meshQuad(target, a, b, c, d, normal, color, start, base) {
  for (const p of [a, b, c, a, c, d]) meshPoint(target, p, normal, color, start, base);
}

function makeGeometry() {
  const boxes = new Map();
  const meshes = new Map();
  const screens = [];
  function batch(map, x, y) {
    const key = chunkKey(x, y);
    if (!map.has(key)) map.set(key, { x, y, reach: 0, data: [] });
    return map.get(key);
  }

  function box({ x, y, z, width, depth, height, color, yaw = 0, start = 0, bands = Math.ceil(height / 6), emissive = false }) {
    if (width <= 0 || depth <= 0 || height <= 0) return;
    const group = batch(boxes, x, y);
    group.reach = Math.max(group.reach, Math.hypot(x - group.x, y - group.y) + Math.hypot(width, depth) / 2);
    group.data.push(x, y, z, width, depth, height, ...rgb(color), yaw, start, emissive ? -Math.max(1, bands) : bands);
  }

  function polygon({ points, z, height, color, start = 0 }) {
    if (points.length < 3 || height <= 0) return;
    const [x, y] = points[0];
    const group = batch(meshes, x, y);
    const tint = rgb(color);
    const { triangles, orientation } = triangulate(points);
    for (const triangle of triangles) {
      for (const p of triangle) meshPoint(group.data, [p[0], p[1], z + height], [0, 0, 1], tint, start, z);
    }
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
      group.reach = Math.max(group.reach, Math.hypot(ax - group.x, ay - group.y));
      const length = Math.hypot(ax - bx, ay - by);
      if (length < .001) continue;
      meshQuad(group.data, [ax, ay, z], [bx, by, z], [bx, by, z + height], [ax, ay, z + height],
        [(by - ay) * orientation / length, (ax - bx) * orientation / length, 0], tint, start, z);
    }
  }

  function ribbon({ points, width, offset = 0, z, height, color, closed = false, start = 0 }) {
    if (points.length < 2) return;
    const left = [];
    const right = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const next = points[(i + 1) % points.length];
      const angle = p.angle ?? Math.atan2(next.y - p.y, next.x - p.x);
      const dx = -Math.sin(angle), dy = Math.cos(angle);
      left.push([p.x + dx * (offset - width / 2), p.y + dy * (offset - width / 2)]);
      right.push([p.x + dx * (offset + width / 2), p.y + dy * (offset + width / 2)]);
    }
    const tint = rgb(color);
    for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
      const j = (i + 1) % points.length;
      const a = left[i], b = left[j], c = right[j], d = right[i];
      const group = batch(meshes, points[i].x, points[i].y);
      for (const p of [a, b, c, d]) group.reach = Math.max(group.reach, Math.hypot(p[0] - group.x, p[1] - group.y));
      const flat = p => [p[0], p[1], z + height];
      const floor = p => [p[0], p[1], z];
      meshQuad(group.data, flat(a), flat(b), flat(c), flat(d), [0, 0, 1], tint, start, z);
      const edge = (p, q) => {
        const distance = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        meshQuad(group.data, floor(p), floor(q), flat(q), flat(p),
          [(q[1] - p[1]) / distance, (p[0] - q[0]) / distance, 0], tint, start, z);
      };
      edge(a, b);
      edge(c, d);
      if (!closed && i === 0) edge(d, a);
      if (!closed && i === points.length - 2) edge(b, c);
    }
  }

  function screen({ x, y, z, width, height, yaw = 0, start = 0 }) {
    screens.push(x, y, z, width, height, yaw, start);
  }

  return { boxes, meshes, screens, box, polygon, ribbon, screen };
}

/** Convert the authored horizontal sprite cuts into an opaque voxel surface.
 * Equal-color exposed cells merge across rows before uploading. The volume
 * keeps its real underside, wheel cutouts, wing pylons and slice colors.
 */
function carSurface(model) {
  const size = [model.width, model.height, model.maxZ + 1];
  const [width, height] = size;
  const plane = width * height;
  const volume = new Uint32Array(plane * size[2]);
  for (const { canvas, z } of model.slices) {
    if (!canvas) continue;
    const image = canvas.getContext('2d').getImageData(0, 0, width, height);
    volume.set(new Uint32Array(image.data.buffer), z * plane);
  }
  const target = [];
  const strides = [1, width, plane];
  const pivot = [width / 2, height / 2, 0];
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const columns = size[u], rows = size[v];
    const mask = new Uint32Array(columns * rows);
    for (const sign of [-1, 1]) {
      const normal = [0, 0, 0];
      normal[axis] = sign;
      for (let level = 0; level < size[axis]; level++) {
        const boundary = level + sign < 0 || level + sign >= size[axis];
        for (let j = 0; j < rows; j++) {
          let offset = level * strides[axis] + j * strides[v];
          for (let i = 0; i < columns; i++, offset += strides[u]) {
            const value = volume[offset];
            mask[j * columns + i] = value >= 0x01000000 &&
              (boundary || volume[offset + sign * strides[axis]] < 0x01000000) ? value : 0;
          }
        }
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < columns; i++) {
            const value = mask[j * columns + i];
            if (!value) continue;
            let right = i + 1;
            while (right < columns && mask[j * columns + right] === value) right++;
            let end = j + 1;
            while (end < rows) {
              let fits = true;
              for (let k = i; k < right; k++) {
                if (mask[end * columns + k] !== value) { fits = false; break; }
              }
              if (!fits) break;
              end++;
            }
            for (let row = j; row < end; row++) mask.fill(0, row * columns + i, row * columns + right);
            const corner = (x, y) => {
              const point = [0, 0, 0];
              point[axis] = level + (sign > 0 ? 1 : 0);
              point[u] = x;
              point[v] = y;
              return point.map((n, dim) => n - pivot[dim]);
            };
            const color = [(value & 255) / 255, (value >> 8 & 255) / 255, (value >> 16 & 255) / 255];
            meshQuad(target, corner(i, j), corner(right, j), corner(right, end), corner(i, end), normal, color, 0, 0);
          }
        }
      }
    }
  }
  return target;
}

function uploadMesh(gl, target) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vertices = buffer(gl, target);
  attributes(gl, vertices, 11, [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 2, 9]]);
  return { vao, vertices, count: target.length / 11 };
}

function uploadBoxes(gl, cube, target, usage) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  attributes(gl, cube, 6, [[0, 3, 0], [1, 3, 3]]);
  const instances = buffer(gl, target, usage);
  attributes(gl, instances, 12, [[2, 3, 0], [3, 3, 3], [4, 3, 6], [5, 3, 9]], 1);
  return { vao, instances, count: target.length / 12 };
}

function cameraUniforms(gl, shader, pose, viewport, assembly) {
  gl.useProgram(shader.program);
  const u = shader.uniforms;
  const elevation = clamp(pose.squash, .052, .995);
  const horizon = Math.sqrt(1 - elevation * elevation);
  const cos = Math.cos(pose.yaw), sin = Math.sin(pose.yaw);
  const centerX = viewport.width * (viewport.menu && !viewport.portrait ? .67 : .5);
  const centerY = viewport.height * (viewport.menu && viewport.portrait ? .29 : pose.anchor);
  const perspective = pose.perspective ?? .17;
  const distance = pose.distance ?? Math.max(170, viewport.height / viewport.scale * .88);
  const near = pose.distance == null ? Math.max(12, distance * .11) : 2.4;
  const far = distance + 5200;
  const nearW = (1 - perspective) + perspective * near / distance;
  const farW = (1 - perspective) + perspective * far / distance;
  const a = (farW + nearW) / (far - near);
  const b = -nearW - a * near;
  gl.uniform3f(u.uFocus, pose.x, pose.y, pose.z ?? 0);
  gl.uniform3f(u.uRight, cos, -sin, 0);
  gl.uniform3f(u.uUp, -sin * elevation, -cos * elevation, horizon);
  gl.uniform3f(u.uView, sin * horizon, cos * horizon, elevation);
  gl.uniform2f(u.uScale, 2 * viewport.scale / viewport.width, 2 * viewport.scale / viewport.height);
  gl.uniform4f(u.uDepth, distance, perspective, a, b);
  gl.uniform1f(u.uAnchor, 1 - centerY * 2 / viewport.height);
  gl.uniform1f(u.uAssembly, assembly >= 1 ? 2 : assembly);
}

export function createVoxelWorld(canvas, build, broadcast, modelFor) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.CULL_FACE);

  const boxes = makeProgram(gl, boxVertex, boxFragment);
  const meshes = makeProgram(gl, meshVertex, solidFragment);
  const signs = makeProgram(gl, screenVertex, screenFragment);
  const cube = buffer(gl, cubeVertices());
  const effects = uploadBoxes(gl, cube, [], gl.DYNAMIC_DRAW);
  const signVao = gl.createVertexArray();
  gl.bindVertexArray(signVao);
  attributes(gl, buffer(gl, [-.5, 0, .5, 0, .5, 1, -.5, 0, .5, 1, -.5, 1]), 2, [[0, 2, 0]]);
  const signInstances = buffer(gl, [], gl.DYNAMIC_DRAW);
  attributes(gl, signInstances, 7, [[1, 3, 0], [2, 4, 3]], 1);
  let boxBatches = [];
  let meshBatches = [];
  let signCount = 0;
  function replaceGeometry(construction) {
    const scene = makeGeometry();
    construction(scene);
    for (const entry of boxBatches) {
      gl.deleteVertexArray(entry.vao);
      gl.deleteBuffer(entry.instances);
    }
    for (const entry of meshBatches) {
      gl.deleteVertexArray(entry.vao);
      gl.deleteBuffer(entry.vertices);
    }
    boxBatches = [...scene.boxes.values()].map(({ x, y, reach, data }) => ({
      x, y, reach, ...uploadBoxes(gl, cube, data),
    }));
    meshBatches = [...scene.meshes.values()].map(({ x, y, reach, data }) => ({
      x, y, reach, ...uploadMesh(gl, data),
    }));
    gl.bindBuffer(gl.ARRAY_BUFFER, signInstances);
    gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from(scene.screens), gl.DYNAMIC_DRAW);
    signCount = scene.screens.length / 7;
    gl.bindVertexArray(null);
  }
  replaceGeometry(build);
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.NEAREST);
  let signRevision = -1;
  const cars = new Map();

  function carModel(id) {
    if (!cars.has(id)) cars.set(id, uploadMesh(gl, carSurface(modelFor(id))));
    return cars.get(id);
  }

  const lamps = new Float32Array(20);
  const atmosphere = {
    day: { sky: [.065, .123, .175], ambient: [1, 1, 1], beam: [0, 0] },
    dusk: { sky: [.28, .14, .20], ambient: [.83, .69, .8], beam: [139, .31] },
    night: { sky: [.041, .052, .105], ambient: [.38, .46, .65], beam: [216, .95] },
  };

  function draw(pose, viewport, options) {
    const { assembly = 1, cars: grid = [], carLength = 38, playerId, time = 0, replay, menu, lights = 0,
      timeOfDay = 'day', skids = [] } = options;
    const theme = atmosphere[timeOfDay] ?? atmosphere.day;
    const lampCount = theme.beam[1] && assembly > .94 ? Math.min(grid.length, 5) : 0;
    for (let i = 0; i < lampCount; i++) {
      const { x, y, angle } = grid[i];
      const forward = Math.cos(angle), across = Math.sin(angle);
      lamps.set([x + forward * carLength * .44, y + across * carLength * .44, forward, across], i * 4);
    }
    function applyLighting(shader, ambient = theme.ambient, count = lampCount) {
      const u = shader.uniforms;
      gl.uniform3fv(u.uAmbient, ambient);
      gl.uniform1i(u.uLampCount, count);
      gl.uniform2fv(u.uBeam, theme.beam);
      if (count) gl.uniform4fv(u['uLamps[0]'], lamps);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const horizon = clamp((.65 - pose.squash) / .31, 0, 1)
      * clamp((pose.zoom - .25) / .55, 0, 1) * (assembly > .9 ? 1 : 0);
    const duskSky = timeOfDay === 'dusk';
    const skyGlare = timeOfDay === 'night' ? .06 : duskSky ? .34 : 1;
    gl.clearColor(theme.sky[0] + horizon * .31 * skyGlare,
      theme.sky[1] + horizon * .44 * skyGlare, theme.sky[2] + horizon * .49 * skyGlare, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // The stage uses an oversized local frustum bound to retain every prop
    // that might rise or extend into camera view from a neighboring chunk.
    const radius = Math.max(viewport.width, viewport.height) / viewport.scale * (pose.perspective > .45 ? 2.35 : 1.85) + 360;
    const visible = batch => Math.hypot(batch.x - pose.x, batch.y - pose.y) <= radius + batch.reach;

    cameraUniforms(gl, boxes, pose, viewport, assembly);
    applyLighting(boxes);
    for (const batch of boxBatches) {
      if (!visible(batch)) continue;
      gl.bindVertexArray(batch.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, batch.count);
    }

    cameraUniforms(gl, meshes, pose, viewport, assembly);
    applyLighting(meshes);
    gl.uniform1f(meshes.uniforms.uUnit, 1);
    gl.uniform4f(meshes.uniforms.uObject, 0, 0, 0, 0);
    for (const batch of meshBatches) {
      if (!visible(batch)) continue;
      gl.bindVertexArray(batch.vao);
      gl.drawArrays(gl.TRIANGLES, 0, batch.count);
    }

    if (assembly > .89) {
      const entry = clamp((assembly - .89) / .11, 0, 1);
      for (const car of grid) {
        const mesh = carModel(car.id);
        gl.uniform4f(meshes.uniforms.uObject, car.x, car.y, .65 + (1 - entry) * 30 + (car.lift ?? 0),
          car.angle - Math.PI / 2);
        gl.uniform1f(meshes.uniforms.uUnit, carLength / 173);
        gl.bindVertexArray(mesh.vao);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      }
    }

    if (assembly > .70 && signCount) {
      cameraUniforms(gl, signs, pose, viewport, assembly);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (broadcast.revision !== signRevision) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, broadcast.texture);
        signRevision = broadcast.revision;
      }
      gl.uniform1i(signs.uniforms.uImage, 0);
      gl.bindVertexArray(signVao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, signCount);
    }

    const fx = [];
    const marks = [];
    function particle(x, y, z, width, depth, height, tint, yaw = 0) {
      fx.push(x, y, z, width, depth, height, ...tint, yaw, 0, 1);
    }
    function drawInstances(data, lit) {
      if (!data.length) return;
      cameraUniforms(gl, boxes, pose, viewport, 1);
      if (lit) applyLighting(boxes);
      else applyLighting(boxes, [1, 1, 1], 0);
      gl.bindVertexArray(effects.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, effects.instances);
      gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from(data), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, data.length / 12);
    }
    if (assembly > .97) {
      for (const skid of skids) {
        if (Math.abs(skid.x - pose.x) > radius || Math.abs(skid.y - pose.y) > radius) continue;
        const intensity = clamp(skid.strength, 0, 1);
        const shade = .20 - intensity * .075;
        marks.push(skid.x, skid.y, .12, skid.length, skid.width, .038, shade, shade + .015, shade + .029,
          skid.yaw, 0, 1);
      }
      for (const car of grid) {
        const lift = car.lift ?? 0;
        marks.push(car.x + 1.9, car.y + 2.6, .09, carLength * .82, carLength * .53, .04,
          ...rgb('#303944'), car.angle, 0, 1);
        if (!replay && !menu && car.id === playerId) {
          for (let i = 0; i < 3; i++) {
            const z = lift + 20 + i * 3 + Math.sin(time * 4) * 1.8;
            particle(car.x, car.y, z, 3 + i * 2.2, 3 + i * 2.2, 2.7, [.98, .85, .36]);
          }
        }
        if (lampCount) {
          const cos = Math.cos(car.angle), sin = Math.sin(car.angle);
          for (const side of [-1, 1]) {
            const longitudinal = carLength * .445;
            const lateral = side * carLength * .185;
            const lens = timeOfDay === 'night' ? [1.14, 1.15, 1.13] : [.99, .87, .64];
            particle(car.x + cos * longitudinal - sin * lateral, car.y + sin * longitudinal + cos * lateral,
              3 + lift, 2.3, 4.4, 2.1, lens, car.angle);
            particle(car.x - cos * longitudinal - sin * lateral, car.y - sin * longitudinal + cos * lateral,
              3 + lift, 2.1, 3.1, 1.5, [.92, .14, .11], car.angle);
          }
        }
        addRaceEffects(car, time, carLength, particle);
      }
      if (lights && options.startLine) {
        const { x, y, angle } = options.startLine;
        const sin = Math.sin(angle), cos = Math.cos(angle);
        for (let i = 0; i < Math.min(5, lights); i++) {
          const across = (i - 2) * 10.5;
          for (const face of [-6.05, 6.05]) {
            particle(x - sin * across - cos * face, y + cos * across - sin * face,
              39.3, 5.2, 1.3, 4.7, [1, .25, .14], angle + Math.PI / 2);
          }
        }
      }
    }
    drawInstances(marks, true);
    drawInstances(fx, false);
    gl.bindVertexArray(null);
  }

  return { draw, replaceGeometry };
}
