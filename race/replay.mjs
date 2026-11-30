const FRAME_INTERVAL = 0.1;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function angleDelta(to, from) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function createReplay(track) {
  const frames = [];
  let power = false;
  let rank = Infinity;
  let passCooldown = -Infinity;
  let powerCooldown = -Infinity;
  let turnCooldown = -Infinity;
  let skids = [];
  const overtakes = [];
  const abilities = [];
  const corners = [];
  const launch = { time: 1.5, label: 'Race start', style: 'launch' };
  let finish;

  function frame(race) {
    return {
      time: race.time,
      cars: race.racers.map(car => ({
        id: car.id, color: car.color, x: car.x, y: car.y, angle: car.angle, distance: car.distance, speed: car.speed,
        powerTime: car.powerTime ?? 0, powerKind: car.powerKind, lift: car.lift ?? 0,
        turnBoost: car.turnBoost ?? false,
        wallContact: car.wallContact, contact: car.contact ?? 0, lateralSpeed: car.lateralSpeed ?? 0,
        impact: car.impact ?? 0, impactAge: car.impactAge ?? 1, impactId: car.impactId ?? 0,
        impactPower: car.impactPower, impactReceived: car.impactReceived, impactHeading: car.impactHeading,
      })),
    };
  }

  function record(race, force = false) {
    const time = race.time;
    skids = race.skids ?? skids;
    const sample = !frames.length || time >= frames.at(-1).time + FRAME_INTERVAL;
    if (sample || (force && time > frames.at(-1).time)) frames.push(frame(race));
    const isPowered = (race.player.powerTime ?? 0) > 0;
    if (isPowered && !power && time > powerCooldown) {
      abilities.push({ time, label: race.player.powerKind || 'Signature move', style: 'close' });
      powerCooldown = time + 6;
    }
    if (time > 2 && race.rank < rank && time > passCooldown) {
      overtakes.push({ time, label: 'Overtake', style: 'overtake', strength: rank - race.rank });
      passCooldown = time + 3;
    }
    power = isPowered;
    rank = race.rank;
    if (sample && time > 5 && time > turnCooldown) {
      const { distance, speed } = race.player;
      const turn = Math.abs(angleDelta(track.at(distance + 72).angle, track.at(distance - 52).angle));
      if (turn > 1.0 && speed > 20) {
        corners.push({ time, label: 'Hairpin', style: 'aerial', strength: turn });
        turnCooldown = time + 1.5;
      }
    }
    if (race.phase === 'finished') finish = { time, label: 'Finish line', style: 'finish' };
  }

  function at(time) {
    if (!frames.length) return [];
    let lo = 0;
    let hi = frames.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].time < time) lo = mid + 1;
      else hi = mid;
    }
    const next = frames[lo];
    const previous = frames[Math.max(0, lo - 1)];
    const t = next.time === previous.time ? 0 : clamp((time - previous.time) / (next.time - previous.time), 0, 1);
    return previous.cars.map((car, index) => {
      const after = next.cars[index];
      const impactRacer = after.impactId !== car.impactId && time >= next.time - after.impactAge ? after : car;
      const impactSample = impactRacer === after ? next.time : previous.time;
      const impactAge = Math.max(0, impactRacer.impactAge + time - impactSample);
      return {
        ...car,
        x: lerp(car.x, after.x, t), y: lerp(car.y, after.y, t),
        angle: car.angle + angleDelta(after.angle, car.angle) * t,
        distance: lerp(car.distance, after.distance, t), speed: lerp(car.speed, after.speed, t),
        powerTime: lerp(car.powerTime, after.powerTime, t), lift: lerp(car.lift, after.lift, t),
        powerKind: car.powerKind ?? after.powerKind,
        turnBoost: t < .5 ? car.turnBoost : after.turnBoost,
        contact: lerp(car.contact, after.contact, t),
        lateralSpeed: lerp(car.lateralSpeed, after.lateralSpeed, t),
        wallContact: t < .5 ? car.wallContact : after.wallContact,
        impact: Math.min(1.4, impactRacer.impact * Math.exp(7 * (impactRacer.impactAge - impactAge))),
        impactId: impactRacer.impactId, impactAge, impactPower: impactRacer.impactPower,
        impactReceived: impactRacer.impactReceived, impactHeading: impactRacer.impactHeading,
      };
    });
  }

  function highlights() {
    const end = frames.at(-1)?.time ?? 0;
    const clips = [];
    function add(candidates, before, after, rate) {
      for (const event of candidates) {
        const start = Math.max(0, event.time - before);
        const tail = Math.min(end, event.time + after);
        if (tail - start < .25 || clips.some(clip => start < clip.end && tail > clip.start)) continue;
        clips.push({ ...event, start, end: tail, rate, landmark: track.at(at(event.time)[0]?.distance ?? 0) });
        return;
      }
    }
    add([launch], 1.5, 1.6, 1);
    if (finish) add([finish], 4, 0, .7);
    add(abilities, .7, 2.65, .75);
    add(overtakes.sort((a, b) => b.strength - a.strength), 1.7, 1.5, .8);
    add(corners.sort((a, b) => b.strength - a.strength), 1.45, 1.55, .9);
    return clips.sort((a, b) => a.start - b.start);
  }

  function skidsAt(time) {
    let last = skids.length;
    while (last > 0 && skids[last - 1].startTime > time) last--;
    return last === skids.length ? skids : skids.slice(0, last);
  }

  return { record, at, skidsAt, highlights };
}
