const CAMERA_SHOTS = [
  { seconds: 7.8, start: -3.74, end: -.39, pitch: .64, zoom: 1 },
  { seconds: 3.5, start: -.23, end: .28, pitch: .38, zoom: 1.03 },
  { seconds: 3.8, start: .46, end: 1.03, pitch: .44, zoom: 1.20 },
  { seconds: 4.2, start: 1.23, end: 2.29, pitch: .50, zoom: 1.04 },
];
const CYCLE_SECONDS = CAMERA_SHOTS.reduce((sum, shot) => sum + shot.seconds, 0);
const FIRST_FRAME = 5.8;
const CAMERA_BLEND = .92;
const SWAP_SECONDS = .43;
const SLIDE_DISTANCE = .71;
const turnDelta = (target, current) => Math.atan2(Math.sin(target - current), Math.cos(target - current));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const mix = (a, b, progress) => a + (b - a) * progress;
const smooth = t => t * t * (3 - 2 * t);

function cameraAt(time) {
  let elapsed = time % CYCLE_SECONDS;
  let index = 0;
  while (index < CAMERA_SHOTS.length - 1 && elapsed >= CAMERA_SHOTS[index].seconds) {
    elapsed -= CAMERA_SHOTS[index].seconds;
    index++;
  }
  const shot = CAMERA_SHOTS[index];
  const next = CAMERA_SHOTS[(index + 1) % CAMERA_SHOTS.length];
  const sweep = mix(shot.start, shot.end, elapsed / shot.seconds);
  const blend = smooth(clamp((elapsed - shot.seconds + CAMERA_BLEND) / CAMERA_BLEND, 0, 1));
  return {
    angle: sweep + turnDelta(next.start, sweep) * blend,
    pitch: mix(shot.pitch, next.pitch, blend),
    zoom: mix(shot.zoom, next.zoom, blend),
  };
}

export function createGaragePreview(stage, modelFor) {
  const panel = document.createElement('figure');
  panel.className = 'garage-preview';
  panel.hidden = true;

  const caption = document.createElement('figcaption');
  caption.className = 'garage-preview-caption';
  caption.id = 'garage-preview-name';

  const art = document.createElement('canvas');
  art.className = 'garage-preview-art';
  art.tabIndex = 0;
  art.setAttribute('aria-labelledby', caption.id);
  art.setAttribute('aria-describedby', 'garage-preview-help');

  const hint = document.createElement('p');
  hint.className = 'garage-preview-hint';
  hint.id = 'garage-preview-help';
  hint.textContent = 'Drag to rotate';
  panel.append(caption, art, hint);
  stage.append(panel);

  const context = art.getContext('2d');
  const garage = stage.querySelector('#garage');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let selected;
  let cars = [];
  let swapTime = SWAP_SECONDS;
  let swapDirection = 1;
  let timeline = FIRST_FRAME;
  let { angle, pitch, zoom } = cameraAt(FIRST_FRAME);
  let floorPhase = 0;
  let accent = '#7a9fff';
  let redraw = true;
  let gesture;
  let still = 0;

  function drawFloor(width, height) {
    const horizon = height * .32;
    const center = width / 2;
    const incline = Math.sin(angle) * width * .11;
    const floorHeight = height - horizon;
    context.lineWidth = 1;
    context.strokeStyle = accent;
    for (let column = -12; column <= 12; column++) {
      const near = center + column * width * .093;
      const far = center + incline + column * width * .022;
      context.globalAlpha = .10;
      context.beginPath();
      context.moveTo(far, horizon);
      context.lineTo(near, height);
      context.stroke();
    }
    for (let row = 0; row < 14; row++) {
      const depth = (row / 14 + floorPhase) % 1;
      const y = horizon + floorHeight * depth ** 2;
      const size = width * (.268 + depth * .89);
      const mid = center + incline * (1 - depth);
      context.globalAlpha = .04 + depth * .145;
      context.beginPath();
      context.moveTo(mid - size, y);
      context.lineTo(mid + size, y);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function drawStreaks(width, height) {
    if (swapTime >= SWAP_SECONDS) return;
    const progress = swapTime / SWAP_SECONDS;
    const strength = Math.sin(progress * Math.PI);
    const color = `${accent}aa`;
    for (let index = 0; index < 16; index++) {
      const phase = ((index * .317 + progress * .81) % 1) * 1.24 - .12;
      const x = width * (swapDirection > 0 ? 1 - phase : phase);
      const y = height * (.13 + ((index * .239) % 1) * .72);
      const span = width * (.035 + ((index * .127) % 1) * .19) * (.45 + .55 * strength);
      const end = x + swapDirection * span;
      const gradient = context.createLinearGradient(x, y, end, y);
      gradient.addColorStop(0, '#eef9ff');
      gradient.addColorStop(.22, color);
      gradient.addColorStop(1, 'transparent');
      context.globalAlpha = strength * (index % 3 === 0 ? .77 : .44);
      context.fillStyle = gradient;
      context.fillRect(Math.min(x, end), Math.round(y), span, index % 3 === 0 ? 2 : 1);
    }
    context.globalAlpha = 1;
  }

  function measure() {
    if (panel.hidden) return;
    const stageRect = stage.getBoundingClientRect();
    const panelRect = garage.getBoundingClientRect();
    if (panelRect.width) {
      panel.style.setProperty('--preview-side', `${Math.round(panelRect.right - stageRect.left + 16)}px`);
      panel.style.setProperty('--selection-top', `${Math.round(panelRect.top - stageRect.top)}px`);
    }
    const display = art.getBoundingClientRect();
    if (!display.width || !display.height) return;
    const resolution = Math.min(1, 720 / Math.max(display.width, display.height));
    const width = Math.max(2, Math.round(display.width * resolution));
    const height = Math.max(2, Math.round(display.height * resolution));
    if (art.width !== width || art.height !== height) {
      art.width = width;
      art.height = height;
      if (selected) render();
    }
  }
  const observer = new ResizeObserver(measure);
  for (const element of [stage, garage, panel]) observer.observe(element);

  function drawCar({ model, offset }, width, height) {
    const opacity = clamp((SLIDE_DISTANCE - Math.abs(offset)) / .17, 0, 1);
    if (opacity === 0) return;
    context.globalAlpha = opacity;
    const { maxZ, slices } = model;
    const footprint = Math.hypot(model.width, model.height);
    const lift = Math.sqrt(1 - pitch ** 2);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const projectedWidth = Math.abs(c) * model.width + Math.abs(s) * model.height;
    const projectedDepth = Math.abs(s) * model.width + Math.abs(c) * model.height;
    const scale = Math.min(
      width * .91 / footprint * zoom,
      height * .86 / (footprint * pitch + maxZ * lift) * zoom,
      width * .94 / projectedWidth,
      height * .94 / (projectedDepth * pitch + maxZ * lift),
    );
    const x = Math.round(width * (.5 + offset));
    const y = height / 2 + maxZ * scale * lift * .36;

    // A rotated shadow follows the ground plane and anchors the stacked body.
    context.setTransform(scale * c, pitch * scale * s, -scale * s, pitch * scale * c, x + 3, y + 8);
    for (const [size, opacity] of [[1.19, .09], [1.06, .16], [.94, .30]]) {
      context.fillStyle = `rgba(1, 5, 9, ${opacity})`;
      context.beginPath();
      context.ellipse(0, 0, model.width * .43 * size, model.height * .45 * size, 0, 0, 2 * Math.PI);
      context.fill();
    }

    const halfWidth = model.width / 2;
    const halfHeight = model.height / 2;
    for (const { z, canvas } of slices) {
      context.setTransform(scale * c, pitch * scale * s, -scale * s, pitch * scale * c, x, y - z * scale * lift);
      context.drawImage(canvas, -halfWidth, -halfHeight);
    }
    context.globalAlpha = 1;
  }

  function render() {
    const { width, height } = art;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.imageSmoothingEnabled = false;
    drawFloor(width, height);
    drawStreaks(width, height);
    for (const car of cars) drawCar(car, width, height);
  }

  function settleSwap() {
    selected.offset = 0;
    cars = [selected];
    swapTime = SWAP_SECONDS;
  }

  function select(car, direction = 1) {
    if (selected?.id === car.id) return;
    const animate = selected && !panel.hidden && !reducedMotion.matches;
    swapDirection = direction < 0 ? -1 : 1;
    const visibleCars = cars.filter(entry => Math.abs(entry.offset) < SLIDE_DISTANCE);
    selected = visibleCars.find(entry => entry.id === car.id) ??
      { id: car.id, model: modelFor(car.id), offset: swapDirection * SLIDE_DISTANCE };
    if (animate) {
      cars = [...visibleCars.filter(entry => entry !== selected), selected];
      for (const entry of cars) {
        entry.from = entry.offset;
        const side = Math.abs(entry.offset) > .12 ? Math.sign(entry.offset) : -swapDirection;
        entry.to = entry === selected ? 0 : side * SLIDE_DISTANCE;
      }
      swapTime = 0;
    } else {
      settleSwap();
    }
    caption.textContent = car.name;
    accent = car.color;
    panel.style.setProperty('--preview-accent', accent);
    redraw = true;
    if (!panel.hidden) {
      measure();
      draw(0);
    }
  }

  function release(event) {
    if (gesture?.id !== event.pointerId) return;
    gesture = null;
    panel.classList.remove('dragging');
    still = 2.2;
  }

  art.addEventListener('pointerdown', event => {
    if (event.button !== 0 || gesture) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    art.setPointerCapture(event.pointerId);
    panel.classList.add('dragging');
  });
  art.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    angle += (event.clientX - gesture.x) * .012;
    pitch = clamp(pitch - (event.clientY - gesture.y) * .003, .32, .87);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    redraw = true;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) art.addEventListener(type, release);
  art.addEventListener('keydown', event => {
    switch (event.key) {
      case 'ArrowLeft': angle -= .22; break;
      case 'ArrowRight': angle += .22; break;
      case 'ArrowUp': pitch = clamp(pitch + .07, .32, .87); break;
      case 'ArrowDown': pitch = clamp(pitch - .07, .32, .87); break;
      default: return;
    }
    event.preventDefault();
    still = 2.2;
    redraw = true;
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && selected) settleSwap();
    redraw = true;
  });

  function show(visible) {
    panel.hidden = !visible;
    if (visible) {
      measure();
      redraw = true;
    } else {
      if (selected) settleSwap();
      if (!gesture) return;
      const id = gesture.id;
      release({ pointerId: id });
      if (art.hasPointerCapture(id)) art.releasePointerCapture(id);
    }
  }

  function draw(dt) {
    if (panel.hidden || !selected) return;
    still = Math.max(0, still - dt);
    if (!reducedMotion.matches && dt > 0) {
      floorPhase = (floorPhase + dt * .12) % 1;
      if (!gesture && !still) {
        timeline = (timeline + dt) % CYCLE_SECONDS;
        const pose = cameraAt(timeline);
        const blend = 1 - Math.exp(-7 * dt);
        angle += turnDelta(pose.angle, angle) * blend;
        pitch = mix(pitch, pose.pitch, blend);
        zoom = mix(zoom, pose.zoom, blend);
      }
      if (swapTime < SWAP_SECONDS) {
        swapTime = Math.min(SWAP_SECONDS, swapTime + dt);
        const eased = smooth(swapTime / SWAP_SECONDS);
        for (const entry of cars) entry.offset = mix(entry.from, entry.to, eased);
        if (swapTime >= SWAP_SECONDS) settleSwap();
      }
      redraw = true;
    }
    if (!redraw) return;
    redraw = false;
    render();
  }

  return { select, draw, show };
}
