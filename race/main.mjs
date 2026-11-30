import { setupRaceAudio } from './audio.mjs';
import { setupBroadcast } from './broadcast.mjs';
import { CAMERA_MODES, chasePose, garagePose, introDirector, replayPose } from './camera.mjs';
import { EVENTS } from './circuits.mjs';
import { setupMusic } from './music.mjs';
import { createGaragePreview } from './garage-preview.mjs';
import { CARS, createRace } from './race-engine.mjs';
import { createReplay } from './replay.mjs';
import { createRenderer, drawRaceMap } from './render.mjs';
import { createTrack } from './track.mjs';

const byId = id => document.getElementById(id);
const stage = byId('race-stage');
const canvas = byId('game');
let selectedEvent = EVENTS[0];
try {
  const savedEvent = new URLSearchParams(location.search).get('event') || localStorage.getItem('victorys-circuit/event');
  selectedEvent = EVENTS.find(event => event.id === savedEvent) ?? EVENTS[0];
} catch {}
let track = createTrack(selectedEvent.id);
const trackCache = new Map([[selectedEvent.id, track]]);
const broadcast = setupBroadcast(track.event);
const renderer = createRenderer(canvas, track, broadcast);
const audio = setupRaceAudio(byId('sound'));
const music = setupMusic(audio);
const preview = createGaragePreview(stage, renderer.modelFor);
const mobile = matchMedia('(any-pointer: coarse)');
const portrait = matchMedia('(orientation: portrait)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const keys = new Set();
const pointers = new Map();
const controls = [...document.querySelectorAll('[data-control]')];
const cameraPicker = byId('camera-picker');
const cameraButton = byId('camera');
const cameraLabel = cameraButton.querySelector('span');
const cameraOptions = byId('camera-options');
const cameraNotice = byId('camera-notice');
const introShot = byId('intro-shot');
const introProgress = byId('intro-progress');
const status = byId('status');
const map = byId('race-map');
const charge = byId('charge');
const powerIndicator = byId('power-indicator');
const powerButton = controls.find(button => button.dataset.control === 'power');
const fixedStep = 1 / 120;

let state = 'events';
let cameraIndex = 0;
let cameraNoticeUntil = 0;
let chosen = CARS[0].id;
let race;
let replay;
let clips = [];
let clipIndex = 0;
let replayTime = 0;
let replayPaused = false;
let showIntro = 0;
let launchFlash = 0;
let gridBeep = 0;
let accumulator = 0;
let lastHud = -Infinity;
let previous = performance.now();
let sceneTime = 0;
try {
  const requested = new URLSearchParams(location.search).get('car') || localStorage.getItem('victorys-circuit/car');
  if (CARS.some(car => car.id === requested)) chosen = requested;
  byId('auto-throttle').checked = localStorage.getItem('victorys-circuit/auto') !== 'off';
} catch {}

const eventList = byId('event-list');
const eventCards = new Map();
let browseStart = eventList.scrollLeft;
let browseTimer;

function syncEventBrowse() {
  clearTimeout(browseTimer);
  browseStart = eventList.scrollLeft;
}

for (const event of EVENTS) {
  const card = document.createElement('button');
  card.className = 'event-card';
  card.type = 'button';
  card.dataset.event = event.id;
  card.style.setProperty('--event-accent', event.accent);
  const image = document.createElement('img');
  image.className = 'event-art';
  image.alt = '';
  image.src = `./assets/circuit-${event.id}.webp`;
  image.addEventListener('error', () => { image.hidden = true; }, { once: true });
  const route = document.createElement('canvas');
  route.className = 'event-route';
  route.width = 300;
  route.height = 270;
  route.setAttribute('aria-hidden', 'true');
  const time = document.createElement('span');
  time.className = 'event-time';
  time.textContent = event.time === 'day' ? 'Daylight' : event.time === 'dusk' ? 'Dusk' : 'Night';
  const identity = document.createElement('span');
  identity.className = 'event-identity';
  const name = document.createElement('strong');
  const country = document.createElement('small');
  name.textContent = event.name;
  country.textContent = `${event.country} · ${event.kind}`;
  identity.append(name, country);
  const stats = document.createElement('span');
  stats.className = 'event-stats';
  const laps = document.createElement('span');
  laps.textContent = `${event.laps} laps`;
  const raceSlots = document.createElement('span');
  raceSlots.textContent = '5 cars';
  stats.append(laps, raceSlots);
  card.append(image, route, time, identity, stats);
  eventList.append(card);
  eventCards.set(event.id, card);
  drawRaceMap(route, { samples: event.controls.map(([x, y]) => ({ x, y })) }, [], undefined, 4);
  card.addEventListener('click', () => {
    syncEventBrowse();
    audio.ui(pickEvent(event) ? 'event' : 'click');
  });
}
function pickEvent(event) {
  const changed = selectedEvent.id !== event.id;
  selectedEvent = event;
  for (const [id, card] of eventCards) card.setAttribute('aria-pressed', String(id === event.id));
  byId('event-title').textContent = event.name;
  byId('event-description').textContent = event.description;
  return changed;
}
pickEvent(selectedEvent);

function circuitFor(event) {
  if (!trackCache.has(event.id)) trackCache.set(event.id, createTrack(event.id));
  return trackCache.get(event.id);
}

function selectCircuit() {
  const chosenTrack = circuitFor(selectedEvent);
  renderer.setTrack(chosenTrack);
  track = chosenTrack;
  broadcast.setCircuit(track.event);
  byId('garage-title').textContent = selectedEvent.name;
  stage.dataset.event = selectedEvent.id;
  stage.dataset.timeOfDay = selectedEvent.time;
  try { localStorage.setItem('victorys-circuit/event', selectedEvent.id); } catch {}
  garage();
}

function showEvents() {
  updateState('events');
  const current = eventCards.get(selectedEvent.id);
  current.focus({ preventScroll: true });
  current.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
  syncEventBrowse();
}
for (const [id, direction] of [['events-prev', -1], ['events-next', 1]]) {
  byId(id)?.addEventListener('click', () => eventList.scrollBy({
    left: direction * eventList.clientWidth * .79,
    behavior: reducedMotion.matches ? 'instant' : 'smooth',
  }));
}
eventList.addEventListener('scroll', () => {
  clearTimeout(browseTimer);
  browseTimer = setTimeout(() => {
    if (state === 'events' && Math.abs(eventList.scrollLeft - browseStart) > 24) audio.ui('browse');
    syncEventBrowse();
  }, 110);
}, { passive: true });

const carList = byId('car-list');
const carCards = new Map();
for (const car of CARS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'car-card';
  button.style.setProperty('--car-accent', car.color);
  button.dataset.car = car.id;
  const label = document.createElement('span');
  label.textContent = car.name;
  button.append(renderer.thumbnail(car.id), label);
  button.addEventListener('click', () => select(car.id));
  carList.append(button);
  carCards.set(car.id, button);
}

function select(id) {
  const index = CARS.findIndex(car => car.id === id);
  if (index === -1) return;
  const direction = Math.sign(index - CARS.findIndex(car => car.id === chosen));
  chosen = id;
  const car = CARS[index];
  for (const [key, button] of carCards) button.setAttribute('aria-pressed', String(key === chosen));
  preview.select(car, direction || 1);
  if (direction && state === 'garage') audio.ui('car', direction);
  byId('power-name').textContent = car.power;
  byId('power-description').textContent = car.description;
  try {
    localStorage.setItem('victorys-circuit/car', chosen);
  } catch {}
  if (state === 'garage' || state === 'events') race = createRace(track, chosen, { laps: track.event?.laps ?? 3 });
}
select(chosen);

function setStatus(text = '') {
  if (status.textContent !== text) status.textContent = text;
}

function formatTime(value) {
  if (!Number.isFinite(value)) return '—';
  const centiseconds = Math.round(value * 100);
  const min = String(Math.floor(centiseconds / 6000)).padStart(2, '0');
  const sec = String(Math.floor(centiseconds / 100) % 60).padStart(2, '0');
  return `${min}:${sec}.${String(centiseconds % 100).padStart(2, '0')}`;
}

function updateState(next) {
  state = next;
  stage.dataset.state = next;
  byId('events').hidden = next !== 'events';
  byId('garage').hidden = next !== 'garage';
  preview.show(next === 'garage');
  byId('intro').hidden = next !== 'intro';
  byId('hud').hidden = next !== 'track';
  byId('pause-panel').hidden = next !== 'pause';
  byId('results').hidden = next !== 'results';
  byId('replay-controls').hidden = next !== 'replay';
  byId('touch-controls').hidden = next !== 'track' || !mobile.matches;
  closeCameraPicker();
  cameraNotice.hidden = true;
  if (map) map.hidden = next !== 'track';
  setStatus();
  clearInput();
  if (next !== 'track') audio.drive(null, false);
  updateMusic();
}

function beginRace(intro) {
  const autoThrottle = byId('auto-throttle').checked;
  try {
    localStorage.setItem('victorys-circuit/auto', autoThrottle ? 'on' : 'off');
  } catch {}
  race = createRace(track, chosen, { laps: track.event?.laps ?? 3, autoThrottle });
  music.resetRace();
  replay = createReplay(track);
  clips = [];
  showIntro = 0;
  introProgress.value = 0;
  introShot.textContent = 'Site foundations';
  launchFlash = 0;
  gridBeep = 0;
  accumulator = 0;
  lastHud = -Infinity;
  audio.resume();
  if (intro && !reducedMotion.matches) {
    updateState('intro');
    byId('intro-skip').focus({ preventScroll: true });
  } else {
    enterTrack();
  }
}

function enterTrack() {
  updateState('track');
  canvas.focus({ preventScroll: true });
  updateHud();
}

function garage() {
  updateState('garage');
  select(chosen);
  carCards.get(chosen).focus({ preventScroll: true });
}

function togglePause() {
  if (state === 'track') {
    updateState('pause');
    byId('resume').focus({ preventScroll: true });
  } else if (state === 'pause') {
    audio.resume();
    enterTrack();
  }
}

function selectCamera(index) {
  if (state !== 'track') return;
  cameraIndex = index;
  audio.ui('camera');
  updateCameraLabel(true);
}

function closeCameraPicker(focusTarget) {
  if (cameraOptions.hidden) return;
  cameraOptions.hidden = true;
  cameraButton.setAttribute('aria-expanded', 'false');
  focusTarget?.focus({ preventScroll: true });
}

const cameraChoices = CAMERA_MODES.map(({ name }, index) => {
  const choice = document.createElement('button');
  choice.type = 'button';
  choice.className = 'camera-choice';
  choice.textContent = name;
  choice.addEventListener('click', event => {
    selectCamera(index);
    closeCameraPicker(event.detail === 0 ? cameraButton : canvas);
  });
  cameraOptions.append(choice);
  return choice;
});

function updateCameraLabel(announce = false) {
  const { id, name } = CAMERA_MODES[cameraIndex];
  stage.dataset.camera = id;
  cameraLabel.textContent = name;
  cameraButton.setAttribute('aria-label', `Choose race camera. Current view is ${name}.`);
  cameraButton.setAttribute('title', `Choose race camera (Q) · ${name}`);
  cameraChoices.forEach((choice, index) => choice.setAttribute('aria-pressed', String(index === cameraIndex)));
  if (announce) {
    cameraNotice.textContent = name;
    cameraNotice.hidden = false;
    cameraNoticeUntil = sceneTime + 1.65;
  }
}
updateCameraLabel();

function finishRace() {
  replay.record(race, true);
  clips = replay.highlights();
  const { rank, time, bestLap } = race.result;
  byId('result-rank').textContent = `${rank}${['', 'st', 'nd', 'rd'][rank] ?? 'th'}`;
  byId('result-time').textContent = formatTime(time);
  byId('result-best').textContent = formatTime(bestLap);
  byId('replay').disabled = !clips.length;
  if (clips.length) {
    audio.signal('finish');
    beginReplay();
  } else {
    updateState('results');
    byId('retry').focus({ preventScroll: true });
  }
}

function beginReplay() {
  if (!clips.length) return;
  clipIndex = 0;
  replayTime = clips[0].start;
  replayPaused = false;
  updateReplayButton();
  updateState('replay');
  byId('replay-toggle').focus({ preventScroll: true });
}

function updateReplayButton() {
  const button = byId('replay-toggle');
  button.textContent = replayPaused ? 'Play' : 'Pause';
  button.setAttribute('aria-label', replayPaused ? 'Play replay' : 'Pause replay');
}

function exitReplay() {
  updateState('results');
  byId('replay').focus({ preventScroll: true });
}

function replayClip(dt) {
  let clip = clips[clipIndex];
  if (!replayPaused && !broadcast.editing) replayTime += dt * clip.rate;
  if (replayTime >= clip.end) {
    clip = clips[++clipIndex];
    if (!clip) {
      exitReplay();
      return null;
    }
    replayTime = clip.start;
  }
  const replayLabel = byId('replay-label');
  if (replayLabel.textContent !== clip.label) replayLabel.textContent = clip.label;
  const cars = replay.at(replayTime);
  const pose = replayPose(cars[0], clip, replayTime, track);
  const shotLabel = byId('replay-camera-label');
  if (shotLabel.textContent !== (pose.shotName ?? '')) shotLabel.textContent = pose.shotName ?? '';
  return { cars, pose, time: replayTime, replay: true };
}

function updateHud() {
  const player = race.player;
  byId('lap').textContent = `${race.lap} / ${race.laps}`;
  byId('position').textContent = `${race.rank} / ${race.racers.length}`;
  byId('race-time').textContent = formatTime(race.time);
  byId('speed').textContent = String(Math.round(player.speed * 2895 / track.length));
  charge.value = player.charge / 100;
  const ready = player.charge >= 100;
  powerIndicator.textContent = player.powerTime > 0 ? player.powerKind.toUpperCase()
    : ready ? (mobile.matches ? 'READY' : 'READY · SPACE') : `${Math.floor(player.charge)}%`;
  powerButton.setAttribute('data-ready', String(ready));
  byId('hud').toggleAttribute('data-power-ready', ready);
  drawRaceMap(map, track, race.racers, chosen);
}

const bindings = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  throttle: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'],
  power: ['Space'],
};
const gameKeys = new Set([...Object.values(bindings).flat(), 'KeyQ', 'KeyC', 'Escape']);
const active = name => bindings[name].some(key => keys.has(key)) || [...pointers.values()].includes(name);

function clearInput() {
  keys.clear();
  pointers.clear();
  for (const control of controls) control.classList.remove('pressed');
}

window.addEventListener('keydown', event => {
  if (event.defaultPrevented || broadcast.editing || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.code === 'Escape') {
    if (!cameraOptions.hidden) closeCameraPicker(cameraButton);
    else if (state === 'intro') enterTrack();
    else if (state === 'replay') exitReplay();
    else if (state === 'track' || state === 'pause') togglePause();
    else if (state === 'garage') showEvents();
    else return;
    event.preventDefault();
    return;
  }
  if (state !== 'track' || !gameKeys.has(event.code)) return;
  if (event.code === 'Space' && cameraPicker.contains(document.activeElement)) return;
  event.preventDefault();
  if (event.code === 'KeyQ' || event.code === 'KeyC') {
    if (!event.repeat) {
      selectCamera((cameraIndex + 1) % CAMERA_MODES.length);
      closeCameraPicker(canvas);
    }
    return;
  }
  keys.add(event.code);
});
window.addEventListener('keyup', event => keys.delete(event.code));
cameraPicker.addEventListener('focusout', event => {
  if (event.relatedTarget && !cameraPicker.contains(event.relatedTarget)) closeCameraPicker();
});
window.addEventListener('pointerdown', event => {
  if (!event.composedPath().includes(cameraPicker)) closeCameraPicker();
});
cameraOptions.addEventListener('keydown', event => {
  const current = cameraChoices.indexOf(event.target);
  const last = cameraChoices.length - 1;
  let index;
  switch (event.code) {
    case 'ArrowDown':
    case 'ArrowRight': index = current === last ? 0 : current + 1; break;
    case 'ArrowUp':
    case 'ArrowLeft': index = current <= 0 ? last : current - 1; break;
    case 'Home': index = 0; break;
    case 'End': index = last; break;
    default: return;
  }
  event.preventDefault();
  cameraChoices[index].focus({ preventScroll: true });
});
for (const control of controls) {
  function release(event) {
    pointers.delete(event.pointerId);
    control.classList.toggle('pressed', active(control.dataset.control));
  }
  control.addEventListener('pointerdown', event => {
    if (state !== 'track' || broadcast.editing) return;
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, control.dataset.control);
    control.classList.add('pressed');
  });
  control.addEventListener('pointerup', release);
  control.addEventListener('pointercancel', release);
  control.addEventListener('lostpointercapture', release);
  control.addEventListener('contextmenu', event => event.preventDefault());
}
function editScreens(circuit) {
  clearInput();
  broadcast.openEditor(circuit.event, circuit.screens.length);
}

byId('screen-edit').addEventListener('click', () => editScreens(circuitFor(selectedEvent)));
byId('screen-edit-pause').addEventListener('click', () => editScreens(track));
byId('event-continue').addEventListener('click', selectCircuit);
byId('events-back').addEventListener('click', showEvents);
byId('pause-events')?.addEventListener('click', showEvents);
document.addEventListener('pointerover', event => {
  if (!event.isTrusted || event.pointerType === 'touch' || event.buttons || !(event.target instanceof Element)) return;
  const control = event.target.closest('button, .brand, input[type="checkbox"]');
  if (!control || control.matches(':disabled,[aria-disabled="true"]') || control.contains(event.relatedTarget)) return;
  audio.ui('hover');
}, { passive: true });
document.addEventListener('click', event => {
  const control = event.target.closest('button, .brand, input[type="checkbox"]');
  if (!control || control.matches('#sound, #events-prev, #events-next') ||
      control.closest('#camera-options, #car-list, #event-list') ||
      control.hasAttribute('data-control')) return;
  const kind = control.id === 'camera' ? 'camera'
    : control.matches('#event-continue,#start,#screen-save') ? 'confirm'
    : control.matches('#back,#result-back,#events-back,#pause-events,#replay-exit') ? 'back' : 'click';
  audio.ui(kind);
});
window.addEventListener('blur', () => {
  clearInput();
  closeCameraPicker();
});
document.addEventListener('visibilitychange', () => {
  clearInput();
  if (state === 'intro') previous = performance.now();
  if (document.hidden && state === 'track') togglePause();
  if (document.hidden && state === 'replay') {
    replayPaused = true;
    updateReplayButton();
    audio.drive(null, false);
  }
});
mobile.addEventListener('change', () => {
  byId('touch-controls').hidden = state !== 'track' || !mobile.matches;
});

byId('start').addEventListener('click', () => beginRace(true));
byId('intro-skip').addEventListener('click', enterTrack);
byId('pause').addEventListener('click', togglePause);
byId('resume').addEventListener('click', togglePause);
byId('restart').addEventListener('click', () => beginRace(false));
byId('retry').addEventListener('click', () => beginRace(false));
byId('back').addEventListener('click', garage);
byId('result-back').addEventListener('click', garage);
cameraButton.addEventListener('click', () => {
  if (!cameraOptions.hidden) {
    closeCameraPicker(cameraButton);
    return;
  }
  cameraOptions.hidden = false;
  cameraButton.setAttribute('aria-expanded', 'true');
  cameraChoices[cameraIndex].focus({ preventScroll: true });
});
byId('replay').addEventListener('click', beginReplay);
byId('replay-exit').addEventListener('click', exitReplay);
byId('replay-toggle').addEventListener('click', () => {
  replayPaused = !replayPaused;
  updateReplayButton();
});

function simulate(dt) {
  const countdown = race.phase === 'countdown';
  const steer = Number(active('right')) - Number(active('left'));
  const input = {
    steer, throttle: active('throttle') ? 1 : undefined,
    brake: Number(active('brake')), power: active('power'),
  };
  accumulator += dt;
  while (accumulator >= fixedStep) {
    race.step(fixedStep, input);
    accumulator -= fixedStep;
    if (race.phase !== 'countdown') replay.record(race);
    if (race.phase === 'finished') {
      finishRace();
      break;
    }
  }
  if (countdown && race.phase === 'racing') {
    launchFlash = .68;
    audio.signal('go');
  }
  if (launchFlash > 0) launchFlash -= dt;
  if (state === 'track') {
    const count = Math.max(1, Math.ceil(race.countdown - .2));
    if (race.phase === 'countdown' && count !== gridBeep) {
      gridBeep = count;
      audio.signal('grid');
    }
    setStatus(race.phase === 'countdown' ? String(count) : launchFlash > 0 ? 'GO' : '');
  }
}

function updateMusic() {
  const rank = race.result?.rank;
  const podium = rank >= 1 && rank <= 3 && (state === 'replay' || state === 'results');
  const mode = state === 'events' || state === 'garage' ? 'garage'
    : state === 'intro' || state === 'track' || state === 'pause' ? 'race'
    : podium ? 'podium' : '';
  const running = !document.hidden && state !== 'pause' && !broadcast.editing &&
    !(state === 'replay' && replayPaused);
  music.tick(mode, running, mode === 'race' ? .25 : .29);
}

function frame(now) {
  const elapsed = Math.max(0, (now - previous) / 1000);
  const dt = Math.min(.08, elapsed);
  previous = now;
  if (!document.hidden && !broadcast.editing) sceneTime += dt;
  let view;
  if (state === 'intro') {
    const shot = introDirector(track, showIntro, race.player, portrait.matches, CAMERA_MODES[cameraIndex].id);
    if (shot) {
      if (introShot.textContent !== shot.label) introShot.textContent = shot.label;
      introProgress.value = shot.assembly;
      view = {
        pose: shot.pose, replay: true, assembly: shot.assembly,
        cars: shot.assembly >= .91 ? race.racers : [],
      };
      if (!document.hidden && !broadcast.editing) showIntro += Math.min(.25, elapsed);
    } else {
      enterTrack();
    }
  }
  if (state === 'track') {
    if (!broadcast.editing) simulate(dt);
    if (sceneTime >= cameraNoticeUntil) cameraNotice.hidden = true;
    if (now - lastHud > 80) {
      updateHud();
      lastHud = now;
    }
  }
  if (state === 'replay') view = replayClip(dt);
  if (state === 'events' || state === 'garage') {
    if (state === 'garage' && !broadcast.editing) preview.draw(dt);
    view = {
      pose: garagePose(track, reducedMotion.matches ? 0 : sceneTime),
      menu: true,
    };
  }
  if (!view) {
    view = {
      pose: chasePose(track, race.player, CAMERA_MODES[cameraIndex].id, race.phase === 'countdown'),
      lights: state === 'track' && race.phase === 'countdown' ? Math.max(1, Math.ceil((3.21 - race.countdown) / .63)) : 0,
    };
  }
  const engineCar = view.cars?.[0] ?? race.player;
  audio.drive(engineCar, !broadcast.editing && (state === 'track' || state === 'replay' && !replayPaused),
    state === 'track' ? Number(active('brake')) : 0);
  updateMusic();
  renderer.draw({
    cars: race.racers, playerId: chosen, carLength: race.carLength, dt,
    time: state === 'track' || state === 'pause' ? race.time : sceneTime,
    skids: state === 'replay' ? replay.skidsAt(replayTime) : race.skids,
    ...view,
  });
  requestAnimationFrame(frame);
}

updateState('events');
requestAnimationFrame(() => {
  eventCards.get(selectedEvent.id).scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
  syncEventBrowse();
});
requestAnimationFrame(frame);
