// World-space pixel volumes for the mini racers' five distinct signature moves.
// Time and the car's state determine every position, including during replay seeks.
const TAU = Math.PI * 2;
const WIND = [[.36,.62,1],[.59,.92,1],[.94,1,1]];
const PLASMA = [[.22,.49,1],[.19,.84,1],[.93,.99,1]];
const AERO = [[.40,.17,.76],[.86,.30,1],[.77,.78,1]];
const HEAT = [[.88,.11,.08],[1,.38,.07],[1,.87,.31]];
const SONIC = [[.84,.08,.19],[1,.38,.34],[1,.88,.54]];
const SHIELD_RIM = [[24,0],[13,15],[-14,15],[-24,7],[-24,-7],[-14,-15],[13,-15]];
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

function hash(x) {
  const value = Math.sin(x * 6.174 + 53.82) * 9137.931;
  return value - Math.floor(value);
}

function painter(car, emit) {
  const cs = Math.cos(car.angle), sn = Math.sin(car.angle);
  function box(forward, side, z, width, depth, height, color, yaw = 0) {
    emit(car.x + forward * cs - side * sn, car.y + forward * sn + side * cs,
      z, width, depth, height, color, car.angle + yaw);
  }
  function line(a, b, thickness, color) {
    const fx = b[0] - a[0], fy = b[1] - a[1];
    const length = Math.hypot(fx, fy);
    box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(a[2],b[2]) - thickness * .25,
      length + thickness * .7, thickness, Math.abs(a[2] - b[2]) + thickness,
      color, Math.atan2(fy,fx));
  }
  return { box, line };
}

function cyclone({ box, line }, time, unit, lift) {
  // Three curved, independently climbing wind ribbons surround the entire car.
  for (let band = 0; band < 3; band++) {
    for (let i = 0; i < 11; i++) {
      const point = step => {
        const t = step / 11;
        const phase = time * 11 + band * TAU / 3 + step * .228;
        return [Math.cos(phase) * (24 + 4 * t) * unit, Math.sin(phase) * (14 + 7 * t) * unit,
          lift + (2 + t * 17 + band * 1.2) * unit];
      };
      line(point(i),point(i + 1),(i % 3 === 2 ? 1.76 : 2.7) * unit,WIND[i % 5 === 4 ? 2 : i % 2]);
    }
    for (let i = 0; i < 4; i++) {
      const angle = time * 15 + i * 3.1 + band * 7.3;
      const size = (1.25 + i % 2) * unit;
      box(Math.cos(angle) * (29 + i * 2) * unit,Math.sin(angle) * (16 + band * 2) * unit,
        lift + (3 + i * 3 + band) * unit,size * 2,size,size,WIND[1],angle);
    }
  }
}

function cobra({ box }, time, unit, lift, turnBoost) {
  // Angular arcs crawl over the front bumper, canopy, rear wing and both flanks.
  const tick = Math.floor(time * 21);
  function arc(a, b, width, color) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const run = Math.hypot(dx, dy);
    const pieces = Math.max(1, Math.ceil(Math.max(run / (3.3 * unit), Math.abs(dz) / (1.4 * unit))));
    const yaw = Math.atan2(dy, dx);
    for (let i = 0; i < pieces; i++) {
      const t = (i + .5) / pieces;
      box(a[0] + dx * t, a[1] + dy * t, a[2] + dz * t - width * .5,
        run / pieces + width * .58, width, width * 1.1, color, yaw);
    }
  }
  for (let branch = 0; branch < 4; branch++) {
    const ring = [];
    for (let i = 0; i <= 11; i++) {
      const seed = tick * 811 + branch * 103 + i * 17;
      const angle = i * TAU / 11 + branch * .49 + time * (branch % 2 ? 7 : -6);
      const jump = (i % 2 ? 1 : -1) * .57 + hash(seed) - .5;
      const w = 23.7 + (branch % 2) * 4 + jump * 5.7;
      const d = 12.5 + (branch % 2) * 4 + jump * 5.2;
      ring.push([Math.cos(angle) * w * unit,Math.sin(angle) * d * unit,
        lift + (3.5 + branch * 2.5 + hash(seed + 4) * 8.4) * unit]);
    }
    for (let i = 0; i < ring.length - 1; i++) {
      // Quantized steps preserve thin facets even when two points differ in height.
      const pulse = i + branch + tick;
      if (pulse % 8 !== 2) {
        arc(ring[i], ring[i + 1], (branch % 2 ? 1.03 : 1.43) * unit, PLASMA[pulse % 3]);
      }
      if (pulse % 5 === 0) {
        const end = ring[i];
        const fork = [end[0] * 1.22, end[1] * 1.24, end[2] + 3.5 * unit];
        arc(end, fork, .96 * unit, PLASMA[2]);
      }
    }
  }
  for (let i = 0; i < 11; i++) {
    const seed = i * 31 + tick * 181;
    const side = (i % 2 ? 1 : -1) * (10 + hash(seed + 1) * 13);
    const front = (hash(seed) * 2 - 1) * 27;
    const z = lift + hash(seed + 5) * 17 * unit;
    const size = (1.1 + hash(seed + 6) * 1.9) * unit;
    box(front * unit,side * unit,z,size * 1.6,size,size,PLASMA[i % 3],hash(seed + 11) * TAU);
  }
  if (!turnBoost) return;
  // Short streaks shoot backwards from the rear wheels during a steering burst.
  for (const side of [-1,1]) {
    for (let streak = 0; streak < 3; streak++) {
      const travel = (time * 11 + streak / 3) % 1;
      const size = (2.5 - travel) * unit;
      box((-24 - travel * 17) * unit,side * (7.5 + streak * 3 + travel * 2) * unit,
        lift + (2.2 + streak) * unit,(13 - travel * 5) * unit,size,size,PLASMA[2 - streak]);
    }
  }
}

function hurricane({ box, line }, time, unit, lift) {
  // Red aero wakes spread horizontally as the high-grip car loads into a turn.
  for (const side of [-1,1]) {
    for (let tier = 0; tier < 2; tier++) {
      for (let i = 0; i < 11; i++) {
        const phase = time * 17 + tier * 1.7 + i * .53;
        const end = progress => [(-9 - 2.95 * progress) * unit,
          side * (9 + 1.11 * progress + tier * 5 + Math.sin(phase) * 1.6) * unit,
          lift + (tier * 3 + .36 * progress) * unit];
        line(end(i),end(i + 1),(tier ? 1.6 : 2.5) * unit,SONIC[(i + tier) % 3]);
      }
    }
    for (let i = 0; i < 4; i++) {
      const pulse = (time * 3.8 + i / 4) % 1;
      box((16 - pulse * 38) * unit,side * (8 + pulse * 13) * unit,lift + 1.1 * unit,
        (6 + 4 * pulse) * unit,1.8 * unit,1.9 * unit,SONIC[i % 3],side * .31);
    }
  }
}

function canyon({ box, line }, time, unit, lift) {
  // Two long stepped amber jets mark the full burst of acceleration.
  for (const side of [-1,1]) {
    for (let i = 0; i < 22; i++) {
      const phase = (time * 5.5 + i * .175) % 1;
      const forward = (-12 - phase * 50) * unit;
      const edge = side * (5.8 + phase * 5.7 + Math.sin(i * 12 + time * 34) * 3.2);
      const altitude = lift + (4 + phase * i % 8) * unit;
      const size = (2.25 + (i % 3) * .83) * (1 - phase * .72) * unit;
      box(forward,edge * unit,altitude,size * 3.1,size,size,HEAT[i % 3],side * phase * .25);
    }
    const wave = Math.sin(time * 30) * 2;
    line([-13 * unit, side * 5 * unit,lift + 4 * unit],[-29 * unit,side * (5 + wave) * unit,lift + 3 * unit],
      3.1 * unit,HEAT[2]);
  }
}

function aeroShield({ line }, time, unit, lift, car) {
  // The violet barrier flares outward when it absorbs a hit.
  const pulse = car.impactReceived ? clamp(1 - car.impactAge / .25) * clamp(car.impact) : 0;
  const inner = SHIELD_RIM.map(([forward, side]) =>
    [forward * unit, side * unit, lift + 2 * unit]);
  const outer = SHIELD_RIM.map(([forward, side]) =>
    [forward * (1 + .25 * pulse) * unit, side * (1 + .25 * pulse) * unit,
      lift + (11 + 5 * pulse + Math.sin(time * 12)) * unit]);
  const highlight = Math.floor(time * 26) % SHIELD_RIM.length;
  for (let i = 0; i < inner.length; i++) {
    const next = (i + 1) % inner.length;
    line(inner[i],inner[next],1.45 * unit,AERO[0]);
    line(inner[i],outer[i],1.1 * unit,AERO[pulse > .2 ? 2 : 0]);
    line(outer[i],outer[next],(1.55 + 1.4 * pulse) * unit,AERO[pulse > .2 || i === highlight ? 2 : 1]);
  }
}

function sparks(car, unit, emit) {
  if (!(car.impact > .075) || car.impactAge > .35) return;
  const powered = car.impactPower;
  const electric = powered && !car.impactReceived && car.powerKind === 'Cobra Weave';
  const age = clamp(car.impactAge / .35);
  const heading = car.impactHeading ?? car.angle;
  const facing = Math.cos(heading), across = Math.sin(heading);
  for (let i = 0; i < (powered ? 20 : 10); i++) {
    const angle = heading + (hash(i * 107 + car.impactId * 186) - .5) * (powered ? 3.1 : 2);
    const range = (2.5 + age * (powered ? 31 : 19) * hash(i * 29 + 43)) * unit;
    const z = (car.lift ?? 0) + (2 + 11 * Math.sin(age * Math.PI) * hash(i * 61 + 19)) * unit;
    const size = (1.5 + hash(i * 23 + 7)) * (1 - age * .79) * unit;
    const color = electric ? PLASMA[i % 3]
      : powered ? (i % 3 === 0 ? PLASMA[0] : i % 2 ? HEAT[2] : PLASMA[2]) : HEAT[i % 3];
    emit(car.x + facing * 8 * unit + Math.cos(angle) * range,
      car.y + across * 8 * unit + Math.sin(angle) * range,z,size * 2.2,size,size,color,angle);
  }
}

export function addRaceEffects(car, time, carLength, emit) {
  const unit = carLength / 38;
  sparks(car,unit,emit);
  if (!(car.powerTime > 0)) return;
  const art = painter(car,emit);
  const lift = .85 + (car.lift ?? 0);
  switch (car.powerKind) {
    case 'Cyclone Surge': cyclone(art,time,unit,lift); break;
    case 'Cobra Weave': cobra(art,time,unit,lift,car.turnBoost); break;
    case 'Hurricane Line': hurricane(art,time,unit,lift); break;
    case 'Canyon Burst': canyon(art,time,unit,lift); break;
    case 'Aero Shift': aeroShield(art,time,unit,lift,car); break;
  }
}
