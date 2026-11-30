const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const mix = (a, b, weight) => a + (b - a) * weight;
const ease = t => t * t * (3 - 2 * t);
const PITCH = {
  wide: Math.sin(48 * Math.PI / 180),
  chase: Math.sin(34 * Math.PI / 180),
  low: Math.sin(21 * Math.PI / 180),
};

export const CAMERA_MODES = [
  { id: 'chase', name: 'Chase' },
  { id: 'low', name: 'Low chase' },
  { id: 'wide', name: 'Wide' },
];

export const INTRO_DURATION = 11.5;
const ASSEMBLY_DURATION = 9.2;
const GRID_DOLLY_START = 9.35;
const ORBIT_SPEED = 22 * Math.PI / 180;

const BUILD_STAGES = [
  { from: 0, title: 'Site foundations' },
  { from: .045, title: 'Building the terrain' },
  { from: .235, title: 'Track surface and curbs' },
  { from: .45, title: 'Grandstands and buildings' },
  { from: .68, title: 'Forest, roofs and race screens' },
  { from: .91, title: 'Starting grid' },
];

function between(a, b, t) {
  const pose = {};
  for (const key of ['x', 'y', 'z', 'zoom', 'squash', 'anchor', 'perspective']) {
    pose[key] = mix(a[key], b[key], t);
  }
  return pose;
}

export function introDirector(track, seconds, startCar, portrait = false, mode = 'chase') {
  if (seconds >= INTRO_DURATION) return null;
  const assembly = clamp(seconds / ASSEMBLY_DURATION, 0, 1);
  const foundation = track.at(track.length * .106);
  const building = track.at(track.length * .059);
  const approach = track.at(track.length * .021);
  const gridStart = track.at(-45);
  const chase = chasePose(track, startCar ?? { ...gridStart, distance: -45 }, mode, true);
  const first = {
    x: foundation.x - 72, y: foundation.y + 85, z: -89,
    zoom: portrait ? 1.01 : .94, squash: .73, anchor: .48, perspective: .13,
  };
  const sector = {
    x: building.x - 80, y: building.y - 15, z: -20,
    zoom: portrait ? 1.03 : .96, squash: .68, anchor: .48, perspective: .21,
  };
  const straight = {
    x: approach.x - 14, y: approach.y + 6, z: 12,
    zoom: portrait ? 1.08 : 1, squash: .66, anchor: .52, perspective: .31,
  };
  const alternate = Boolean(track.event && track.event.id !== 'rio');
  if (alternate) {
    // Street and clockwise layouts place the pit straight differently. Give
    // the early construction shots an infield vantage inside each foundation.
    for (const [pose, point, inset] of [
      [first, foundation, .32], [sector, building, .29], [straight, approach, .15],
    ]) {
      pose.x = mix(point.x, track.width / 2, inset);
      pose.y = mix(point.y, track.height / 2, inset);
      pose.zoom *= portrait ? 1.13 : 1.15;
      pose.squash += .05;
    }
  }
  const glides = [
    [0, first], [4.3, sector], [GRID_DOLLY_START, straight], [INTRO_DURATION, chase],
  ];
  const next = glides.findIndex(([time]) => seconds < time);
  const [from, fromPose] = glides[Math.max(0, next - 1)];
  const [to, toPose] = glides[Math.max(1, next)];
  const pose = between(fromPose, toPose, ease(clamp((seconds - from) / (to - from), 0, 1)));
  // Keep turning through every build stage, then ease into the countdown heading.
  const settleDuration = INTRO_DURATION - ASSEMBLY_DURATION;
  const orbitRemaining = seconds < ASSEMBLY_DURATION
    ? ASSEMBLY_DURATION - seconds + settleDuration / 2
    : (INTRO_DURATION - seconds) ** 2 / (2 * settleDuration);
  pose.yaw = chase.yaw - ORBIT_SPEED * orbitRemaining;
  const stage = BUILD_STAGES.findLast(item => assembly >= item.from);
  return { label: stage.title, pose: { ...pose, immediate: true }, assembly };
}

export function chasePose(track, car, mode, countdown) {
  const wide = mode === 'wide';
  const low = mode === 'low';
  const ahead = track.at(car.distance + (wide ? 78 : low ? 138 : 110));
  const here = track.at(car.distance);
  const lead = low ? .35 : .28;
  return {
    x: mix(car.x, ahead.x, lead),
    y: mix(car.y, ahead.y, lead),
    z: wide ? 8 : low ? 18 : 13,
    yaw: wide ? -.14 : -here.angle - Math.PI / 2,
    zoom: wide ? .64 : low ? 1.40 : countdown ? .98 : 1.13,
    squash: wide ? PITCH.wide : low ? PITCH.low : PITCH.chase,
    anchor: wide ? .51 : low ? .64 : .57,
    perspective: wide ? .22 : low ? .82 : .61,
  };
}

export function garagePose(track, time) {
  const grid = track.at(-90);
  const sweep = Math.sin(time * .24);
  return {
    x: grid.x + 30 + 33 * sweep, y: grid.y - 45, z: 13,
    yaw: -.37 + sweep * .16, zoom: .89, squash: .56,
    anchor: .46, perspective: .45,
  };
}

// Cut points are fractions of each highlight rather than fractions of the race.
// This keeps each edit reproducible while seeking through the replay.
const REPLAY_EDITS = {
  launch:   [[0, 'ground'], [.34, 'rear'], [.71, 'side']],
  overtake: [[0, 'rear'], [.40, 'side'], [.77, 'ground']],
  close:    [[0, 'ground'], [.39, 'rear'], [.76, 'side']],
  aerial:   [[0, 'aerial'], [.40, 'side'], [.76, 'rear']],
  finish:   [[0, 'aerial'], [.25, 'rear'], [.58, 'ground']],
};

function offsetPoint(point, lateral) {
  return {
    x: point.x - Math.sin(point.angle) * lateral,
    y: point.y + Math.cos(point.angle) * lateral,
  };
}

export function replayPose(car, clip, time, track) {
  const progress = clamp((time - clip.start) / (clip.end - clip.start), 0, 1);
  const edits = REPLAY_EDITS[clip.style] ?? REPLAY_EDITS.overtake;
  const index = edits.findLastIndex(([at]) => progress >= at);
  const [start, shot] = edits[index];
  const end = edits[index + 1]?.[0] ?? 1;
  const t = ease((progress - start) / (end - start));
  const turnSide = Math.sign(clip.landmark.curvature || 1);
  const roadHalf = track?.roadHalf ?? 58;

  function roadPoint(lead) {
    if (track) return track.at(car.distance + lead);
    return {
      x: car.x + Math.cos(car.angle) * lead,
      y: car.y + Math.sin(car.angle) * lead,
      angle: car.angle,
    };
  }

  function trackCamera({ lead, lateral, elevation, zoom, anchor, shotName }) {
    const eye = offsetPoint(roadPoint(lead), lateral);
    const dx = eye.x - car.x;
    const dy = eye.y - car.y;
    return {
      x: car.x, y: car.y, z: 7 + (car.lift ?? 0) * .65,
      yaw: Math.atan2(dx, dy),
      distance: Math.max(58, Math.hypot(dx, dy) / Math.sqrt(1 - elevation ** 2)),
      squash: elevation, zoom, anchor, perspective: .95, immediate: true, shotName,
    };
  }

  if (shot === 'ground') {
    return trackCamera({
      lead: mix(72, 62, t), lateral: -turnSide * roadHalf * .68,
      elevation: .077, zoom: mix(2.65, 3.25, t), anchor: .58, shotName: 'Track level',
    });
  }
  if (shot === 'rear') {
    const center = roadPoint(0);
    const lane = (car.y - center.y) * Math.cos(center.angle) - (car.x - center.x) * Math.sin(center.angle);
    return trackCamera({
      lead: mix(-81, -66, t), lateral: lane * .6 + turnSide * 7,
      elevation: .34, zoom: mix(2.1, 2.35, t), anchor: .64, shotName: 'Rear chase',
    });
  }
  if (shot === 'side') {
    return trackCamera({
      lead: mix(55, 30, t), lateral: turnSide * roadHalf * .96,
      elevation: .20, zoom: mix(2.05, 2.38, t), anchor: .57, shotName: 'Trackside',
    });
  }
  const ahead = roadPoint(39);
  return {
    x: mix(car.x, ahead.x, .36), y: mix(car.y, ahead.y, .36), z: 10,
    yaw: -clip.landmark.angle - Math.PI / 2 + mix(-.43, .20, t) * turnSide,
    zoom: mix(.87, .98, t), squash: .82, anchor: .53, perspective: .32,
    immediate: true, shotName: 'Aerial',
  };
}
