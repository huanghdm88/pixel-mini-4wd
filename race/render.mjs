import { CARS } from './race-engine.mjs';
import { factories } from './models.mjs';
import { angleDelta } from './replay.mjs';
import { buildProps } from './scene-props.mjs';
import { buildTerrain } from './scene-terrain.mjs';
import { createVoxelWorld } from './world-gl.mjs';

const TAU = 2 * Math.PI;
const STYLE = new Map(CARS.map(car => [car.id, car.color]));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const approach = (current, target, rate, dt) => target + (current - target) * Math.exp(-rate * dt);

export function createRenderer(canvas, track, broadcast) {
  const models = new Map();
  function modelFor(id) {
    if (!models.has(id)) models.set(id, factories[id]());
    return models.get(id);
  }
  const construct = track => scene => {
    buildTerrain(track, scene);
    buildProps(track, scene);
  };
  const world = createVoxelWorld(canvas, construct(track), broadcast, modelFor);
  let startLine = track.at(28);
  const camera = { x: 0, y: 0, z: 0, yaw: 0, zoom: .8, squash: .64, anchor: .54, perspective: .25 };
  const fields = ['x', 'y', 'z', 'zoom', 'squash', 'anchor', 'perspective'];
  let seeded = false;
  let stageWidth = 0;
  let stageHeight = 0;

  function displayIssue(message) {
    let notice = document.getElementById('graphics-notice');
    if (!notice) {
      notice = document.createElement('p');
      notice.id = 'graphics-notice';
      notice.setAttribute('role', 'alert');
      notice.style.cssText = 'position:absolute;z-index:10;top:16%;left:50%;transform:translateX(-50%);width:min(470px,88%);padding:18px;background:#0d202e;border:1px solid #85cece;color:#fff;font:600 15px/1.5 system-ui;text-align:center;border-radius:6px';
      canvas.after(notice);
    }
    notice.textContent = message;
  }

  if (!world) {
    displayIssue('Enable WebGL 2 in your browser to enter the circuit.');
    document.getElementById('start').disabled = true;
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    displayIssue('The graphics connection was interrupted. Reload to return to the circuit.');
  });

  function measure() {
    const bounds = canvas.getBoundingClientRect();
    stageWidth = bounds.width;
    stageHeight = bounds.height;
    if (stageWidth < 1 || stageHeight < 1) return;
    const portrait = stageHeight > stageWidth * 1.1;
    const resolution = Math.min(1, (portrait ? 744 : 880) / Math.max(stageWidth, stageHeight));
    const width = Math.max(2, Math.round(stageWidth * resolution));
    const height = Math.max(2, Math.round(stageHeight * resolution));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }
  new ResizeObserver(measure).observe(canvas);
  measure();

  function thumbnail(id) {
    const art = document.createElement('canvas');
    art.width = 128;
    art.height = 76;
    art.setAttribute('aria-hidden', 'true');
    const ctx = art.getContext('2d');
    const model = modelFor(id);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#070e1980';
    ctx.beginPath();
    ctx.ellipse(64, 52, 46, 13, -.12, 0, TAU);
    ctx.fill();
    for (const layer of model.slices) {
      ctx.setTransform(1, 0, 0, 1, 64, 46 - layer.z * .46);
      ctx.scale(.53, .31);
      ctx.rotate(-1.93);
      ctx.drawImage(layer.canvas, -model.width / 2, -model.height / 2);
    }
    return art;
  }

  function draw(options) {
    const { pose, dt, menu = false, assembly = 1 } = options;
    if (!world || !pose || !stageWidth || !stageHeight) return;
    for (const field of fields) {
      const target = pose[field] ?? (field === 'z' ? 0 : field === 'perspective' ? .18 : camera[field]);
      camera[field] = !seeded || pose.immediate ? target
        : approach(camera[field], target, field === 'zoom' || field === 'squash' ? 4.7 : 7.3, dt);
    }
    camera.distance = pose.distance;
    camera.yaw = !seeded || pose.immediate ? pose.yaw
      : camera.yaw + angleDelta(pose.yaw, camera.yaw) * (1 - Math.exp(-4.7 * dt));
    seeded = true;
    const { width, height } = canvas;
    const portrait = stageHeight > stageWidth * 1.1;
    const viewScale = clamp(Math.min(width / (portrait ? 440 : 740), height / 455), .58, 1.23);
    world.draw(camera, { width, height, menu, portrait, scale: camera.zoom * viewScale },
      { ...options, assembly, startLine, timeOfDay: track.event?.time ?? 'day' });
  }

  function setTrack(next) {
    if (next === track) return;
    world?.replaceGeometry(construct(next));
    track = next;
    startLine = track.at(28);
    seeded = false;
  }

  return { draw, thumbnail, modelFor, setTrack, resetCamera() { seeded = false; } };
}

export function drawRaceMap(canvas, track, racers, playerId, stroke = 2) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  const bounds = track.samples.reduce((r, p) => [
    Math.min(r[0], p.x), Math.min(r[1], p.y), Math.max(r[2], p.x), Math.max(r[3], p.y),
  ], [Infinity, Infinity, -Infinity, -Infinity]);
  const scale = Math.min((w - 14) / (bounds[2] - bounds[0]), (h - 14) / (bounds[3] - bounds[1]));
  const baseX = (w - (bounds[2] - bounds[0]) * scale) / 2;
  const baseY = (h - (bounds[3] - bounds[1]) * scale) / 2;
  const toX = x => baseX + (x - bounds[0]) * scale;
  const toY = y => baseY + (y - bounds[1]) * scale;
  ctx.beginPath();
  const stride = Math.max(1, Math.round(track.samples.length / 220));
  for (let i = 0; i < track.samples.length; i += stride) {
    const point = track.samples[i];
    ctx[i === 0 ? 'moveTo' : 'lineTo'](toX(point.x), toY(point.y));
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#e5faf3';
  ctx.lineWidth = stroke;
  ctx.stroke();
  for (const car of [...racers].reverse()) {
    ctx.beginPath();
    ctx.fillStyle = car.id === playerId ? '#ffe66e' : STYLE.get(car.id);
    ctx.arc(toX(car.x), toY(car.y), car.id === playerId ? 3.8 : 2.6, 0, TAU);
    ctx.fill();
  }
}
