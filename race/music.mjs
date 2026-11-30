const TRACKS = {
  garage: 'grid-garage.mp3',
  magnum: 'apex-current.mp3',
  sonic: 'redline-drive.mp3',
  podium: 'podium-signal.mp3',
};
const RACE_TRACKS = ['magnum', 'sonic'];

export function setupMusic(audio) {
  const soundButton = document.getElementById('sound');
  const player = new Audio();
  player.preload = 'metadata';
  const failedTracks = new Set();
  let scene = '';
  let track = '';
  let raceIndex = 0;
  let active = false;
  let completed = false;
  let sourceVersion = 0;
  let bus;
  let playRequest;
  let blocked = false;
  let volume = .26;

  function bind(output) {
    if (bus) return true;
    const { context, destination } = output;
    try {
      const gain = context.createGain();
      gain.gain.value = volume;
      context.createMediaElementSource(player).connect(gain).connect(destination);
      bus = gain;
      return true;
    } catch {
      return false;
    }
  }

  function play(force = false) {
    if (!active || !track || completed || failedTracks.has(track) || !player.paused || playRequest || (blocked && !force)) return;
    blocked = false;
    const version = sourceVersion;
    const request = player.play();
    playRequest = request;
    request.catch(error => {
      if (version === sourceVersion && error.name !== 'AbortError') blocked = true;
    }).finally(() => {
      if (playRequest === request) playRequest = undefined;
    });
  }

  function load(name) {
    sourceVersion++;
    player.pause();
    playRequest = undefined;
    blocked = false;
    completed = false;
    track = name;
    player.loop = name === 'garage';
    if (name) {
      player.src = new URL(`./assets/bgm/${TRACKS[name]}`, import.meta.url).href;
    } else if (player.hasAttribute('src')) {
      player.removeAttribute('src');
      player.load();
    }
  }

  function nextRaceTrack() {
    raceIndex = 1 - raceIndex;
    const next = RACE_TRACKS[raceIndex];
    if (failedTracks.has(next)) return;
    load(next);
    if (audio.output) play();
  }

  player.addEventListener('ended', () => {
    if (scene === 'race') {
      nextRaceTrack();
    } else {
      completed = true;
    }
  });
  player.addEventListener('error', () => {
    if (!track) return;
    failedTracks.add(track);
    if (scene === 'race') nextRaceTrack();
  });

  audio.onUnlock(output => {
    if (bind(output)) play(true);
  });

  function resetRace() {
    raceIndex = Math.random() < .5 ? 0 : 1;
    if (scene === 'race') load(RACE_TRACKS[raceIndex]);
  }

  function tick(next, running, gain) {
    if (active !== running) {
      active = running;
      blocked = false;
    }
    if (next !== scene) {
      scene = next;
      load(next === 'race' ? RACE_TRACKS[raceIndex] : next);
    }
    if (volume !== gain) {
      volume = gain;
      if (bus) bus.gain.setTargetAtTime(gain, bus.context.currentTime, .12);
    }
    const output = audio.output;
    if (!output || !active) {
      if (!active || !soundButton?.hasAttribute('aria-busy')) player.pause();
      return;
    }
    if (bind(output)) play();
  }

  return { tick, resetRace };
}
