const MUTED = 'm11 5-5 4H3v6h3l5 4V5Z M16 9l5 6M21 9l-5 6';
const AUDIBLE = 'm11 5-5 4H3v6h3l5 4V5Z M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12';
const SOUND_PREFERENCE = 'victorys-circuit/sound';
const clamp = (value, max = 1) => Math.min(max, Math.max(0, value));
const UI_CUES = {
  click: [316, 518, .047, .075, 'triangle'],
  hover: [724, 890, .022, .048, 'sine'],
  browse: [470, 248, .037, .105, 'sine'],
  event: [220, 760, .068, .155, 'triangle'],
  camera: [905, 484, .057, .10, 'triangle'],
  confirm: [378, 872, .075, .17, 'triangle'],
  back: [466, 235, .06, .12, 'triangle'],
};

function buildNoise(context) {
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 2.3), context.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 4812;
  let previous = 0;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    previous = previous * .78 + white * .22;
    data[i] = white * .67 + previous * .33;
  }
  return buffer;
}

function makeAudio(context) {
  const master = context.createGain();
  const drive = context.createGain();
  const lowpass = context.createBiquadFilter();
  const engine = context.createOscillator();
  const overtone = context.createOscillator();
  const harmonics = context.createGain();
  master.gain.value = 0;
  drive.gain.value = 0;
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 440;
  engine.type = 'triangle';
  overtone.type = 'sawtooth';
  harmonics.gain.value = .25;
  engine.connect(lowpass);
  overtone.connect(harmonics).connect(lowpass);
  lowpass.connect(drive).connect(master).connect(context.destination);
  engine.start();
  overtone.start();

  const noise = buildNoise(context);
  const loop = context.createBufferSource();
  loop.buffer = noise;
  loop.loop = true;
  function band(frequency, quality, type = 'bandpass') {
    const filter = context.createBiquadFilter();
    const volume = context.createGain();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = quality;
    volume.gain.value = 0;
    loop.connect(filter).connect(volume).connect(master);
    return { filter, volume };
  }
  const air = band(420, .62, 'lowpass');
  const tire = band(1260, 1.4);
  const scrape = band(2390, 1.1);
  const rolling = band(310, .86);
  loop.start();
  return { context, master, drive, engine, overtone, noise, air, tire, scrape, rolling };
}

function playTone(audio, notes, volume, length, type = 'triangle') {
  const { context, master } = audio;
  const now = context.currentTime;
  const tone = context.createOscillator();
  const envelope = context.createGain();
  tone.type = type;
  tone.frequency.setValueAtTime(notes[0], now);
  if (notes.length > 1) tone.frequency.exponentialRampToValueAtTime(notes[1], now + length * .68);
  envelope.gain.setValueAtTime(.001, now);
  envelope.gain.exponentialRampToValueAtTime(volume, now + Math.min(.028, length * .18));
  envelope.gain.exponentialRampToValueAtTime(.001, now + length);
  tone.connect(envelope).connect(master);
  tone.start(now);
  tone.stop(now + length + .012);
}

function playImpact(audio, severity, wall) {
  const { context, master, noise } = audio;
  const now = context.currentTime;
  const length = .105 + severity * .17;
  const hit = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  hit.buffer = noise;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime((wall ? 1900 : 1250) + severity * 1100, now);
  filter.frequency.exponentialRampToValueAtTime(140, now + length);
  envelope.gain.setValueAtTime(.001, now);
  envelope.gain.linearRampToValueAtTime(.15 + severity * .28, now + .009);
  envelope.gain.exponentialRampToValueAtTime(.001, now + length);
  hit.connect(filter).connect(envelope).connect(master);
  hit.start(now, wall ? .42 : 1.09, length + .012);
  playTone(audio, [110 + severity * 70, 36], .09 + severity * .15, length);
}

function playWhoosh(audio, direction) {
  const { context, master, noise } = audio;
  const now = context.currentTime;
  const duration = .36;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  source.buffer = noise;
  filter.type = 'bandpass';
  filter.Q.value = .7;
  filter.frequency.setValueAtTime(320, now);
  filter.frequency.exponentialRampToValueAtTime(2330, now + .14);
  filter.frequency.exponentialRampToValueAtTime(270, now + duration);
  envelope.gain.setValueAtTime(.001, now);
  envelope.gain.exponentialRampToValueAtTime(.12, now + .125);
  envelope.gain.exponentialRampToValueAtTime(.001, now + duration);
  source.connect(filter).connect(envelope);
  if (typeof context.createStereoPanner === 'function') {
    const pan = context.createStereoPanner();
    const side = direction < 0 ? -1 : 1;
    pan.pan.setValueAtTime(-.66 * side, now);
    pan.pan.linearRampToValueAtTime(.66 * side, now + duration);
    envelope.connect(pan).connect(master);
  } else {
    envelope.connect(master);
  }
  source.start(now, .62, duration);
}

export function setupRaceAudio(button) {
  const speaker = button.querySelector('path');
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  let context;
  let audio;
  let wanted = Boolean(Context);
  try { wanted = wanted && localStorage.getItem(SOUND_PREFERENCE) !== 'off'; } catch {}
  let masterOn = false;
  let gestureHandedOff = false;
  let startRequest;
  let queuedTransition;
  let previousKey = '';
  let previous;
  let lastImpact = -Infinity;
  let lastUi = -Infinity;
  let lastHover = -Infinity;
  const unlockListeners = new Set();
  const isPlaying = () => Boolean(wanted && audio && context.state === 'running');

  function updateButton() {
    const pending = wanted && !isPlaying();
    speaker.setAttribute('d', wanted ? AUDIBLE : MUTED);
    button.setAttribute('aria-pressed', String(wanted));
    button.toggleAttribute('data-audio-pending', pending);
    button.setAttribute('aria-label', isPlaying() ? 'Mute sound' : pending ? 'Start sound' : 'Enable sound');
    button.title = !Context ? 'Audio unavailable' : pending ? 'Sound starts when you interact' : wanted ? 'Sound on' : 'Sound off';
  }

  function syncVolume() {
    const playing = isPlaying();
    if (playing !== masterOn) {
      masterOn = playing;
      audio.master.gain.setTargetAtTime(playing ? 1 : 0, context.currentTime, .018);
    }
    if (playing && queuedTransition) {
      playUiCue(queuedTransition.kind, queuedTransition.direction);
      lastUi = context.currentTime;
      queuedTransition = undefined;
    }
    updateButton();
  }

  function start({ gesture = false, speakerGesture = false } = {}) {
    if (!wanted || !Context) return;
    try {
      if (!context) {
        context = new Context();
        context.addEventListener('statechange', () => {
          if (!audio && context.state === 'running') start();
          else syncVolume();
        });
      }
      if (context.state !== 'running' && !gesture) return;

      const firstGraph = !audio;
      audio ??= makeAudio(context);
      if (firstGraph || speakerGesture || (gesture && (!gestureHandedOff || context.state !== 'running'))) {
        for (const listener of unlockListeners) {
          try { listener({ context, destination: audio.master }); } catch {}
        }
        if (gesture) gestureHandedOff = true;
      }
      syncVolume();
      if (context.state === 'running') return;

      button.setAttribute('aria-busy', 'true');
      const request = context.resume();
      startRequest = request;
      request.catch(() => {}).finally(() => {
        if (startRequest !== request) return;
        startRequest = undefined;
        button.removeAttribute('aria-busy');
        syncVolume();
      });
    } catch {
      syncVolume();
    }
  }

  function resume() {
    if (!isPlaying()) start({ gesture: navigator.userActivation?.isActive === true });
  }

  function onGesture(event) {
    if (!wanted || !event.isTrusted || button.contains(event.target) || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (!isPlaying() || !gestureHandedOff) start({ gesture: true });
  }

  for (const type of ['pointerup', 'keydown', 'click']) document.addEventListener(type, onGesture, true);
  button.addEventListener('click', () => {
    if (!Context) return;
    if (isPlaying()) {
      wanted = false;
      queuedTransition = undefined;
      startRequest = undefined;
      button.removeAttribute('aria-busy');
      syncVolume();
    } else {
      wanted = true;
      start({ gesture: true, speakerGesture: true });
    }
    try { localStorage.setItem(SOUND_PREFERENCE, wanted ? 'on' : 'off'); } catch {}
  });

  function drive(car, active, brake = 0) {
    if (!audio) return;
    const now = audio.context.currentTime;
    const on = isPlaying() && active;
    const grounded = on && (car.lift ?? 0) <= .45;
    const speed = on ? car.speed : 0;
    const pace = clamp(speed / 360, 1.35);
    const frequency = Math.round(47 + speed * .26);
    const contact = grounded ? clamp(car.contact ?? 0) : 0;
    const wall = grounded && car.wallContact;
    const power = on && car.powerTime > 0;
    const sideMotion = on ? Math.abs(car.lateralSpeed ?? 0) : 0;
    const values = {
      motor: on ? .046 + Math.min(.061, pace * .052) + (power ? .023 : 0) : 0,
      air: on ? Math.min(.109, pace * pace * .071) : 0,
      tire: grounded ? Math.min(.16, pace * (.011 + sideMotion * .0015 + brake * .105)) : 0,
      scrape: wall ? Math.min(.26, pace * .20) : Math.min(.117, contact * pace * .17),
      rolling: grounded ? .044 * Math.pow(Math.min(pace, 1), .75) : 0,
    };
    const rounded = value => Math.round(value * 1000) / 1000;
    const key = [frequency, ...Object.values(values).map(rounded)].join('/');
    if (key !== previousKey) {
      previousKey = key;
      audio.engine.frequency.setTargetAtTime(frequency, now, .07);
      audio.overtone.frequency.setTargetAtTime(frequency * (power ? 2.34 : 1.99), now, .065);
      audio.drive.gain.setTargetAtTime(values.motor, now, .035);
      audio.air.volume.gain.setTargetAtTime(values.air, now, .09);
      audio.tire.volume.gain.setTargetAtTime(values.tire, now, .037);
      audio.tire.filter.frequency.setTargetAtTime(940 + pace * 520 + brake * 440, now, .05);
      audio.scrape.volume.gain.setTargetAtTime(values.scrape, now, .033);
      audio.scrape.filter.frequency.setTargetAtTime((wall ? 1650 : 970) + pace * 870, now, .036);
      audio.rolling.volume.gain.setTargetAtTime(values.rolling, now, .065);
      audio.rolling.filter.frequency.setTargetAtTime(310 + pace * 220, now, .09);
    }

    if (on && previous) {
      const joinsWall = wall && !previous.wall && speed > 63;
      const bumper = car.impactId !== undefined ? !!car.impactId && car.impactId !== previous.impactId
        : contact > .06 && (previous.contact <= .06 || contact - previous.contact > .18) && speed > 44;
      if ((joinsWall || bumper) && now - lastImpact > .17) {
        lastImpact = now;
        const severity = clamp(Math.max(pace * (joinsWall ? .80 : .57) + contact * .4, (car.impact ?? 0) * .76));
        playImpact(audio, severity, joinsWall);
        if (car.impactPower) playTone(audio, [220, 54], .12, .24, 'sawtooth');
      }
      if (power && !previous.power) playTone(audio, [172, 723], .095, .31, 'sine');
    }
    previous = on ? { wall, contact, power, impactId: car.impactId } : undefined;
  }

  function playUiCue(kind, direction) {
    if (kind === 'car') {
      playWhoosh(audio, direction);
      return;
    }
    const [from, to, volume, duration, type] = UI_CUES[kind] ?? UI_CUES.click;
    playTone(audio, [from, to], volume, duration, type);
  }

  updateButton();
  queueMicrotask(() => start());
  return {
    resume, drive,
    onUnlock(listener) { unlockListeners.add(listener); },
    get output() {
      return isPlaying() ? { context, destination: audio.master } : null;
    },
    ui(kind = 'click', direction = 1) {
      if (!isPlaying()) {
        if (wanted && (kind === 'car' || kind === 'event')) queuedTransition = { kind, direction };
        return;
      }
      const now = audio.context.currentTime;
      if (kind === 'hover') {
        if (now - lastHover < .055 || now - lastUi < .060) return;
        lastHover = now;
        playUiCue(kind);
        return;
      }
      if (now - lastUi < .038) return;
      lastUi = now;
      playUiCue(kind, direction);
    },
    signal(kind) {
      if (!isPlaying()) return;
      if (kind === 'grid') playTone(audio, [500], .082, .13, 'sine');
      if (kind === 'go') playTone(audio, [740, 1010], .105, .24, 'sine');
      if (kind === 'finish') playTone(audio, [664, 995], .10, .27, 'sine');
    },
  };
}
