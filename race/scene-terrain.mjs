/**
 * Horizontal cut bands for the race circuit. Stations come from the simulation
 * centreline so the kerbs, start boxes and visible asphalt share its geometry.
 */
const COLORS = {
  rock: '#283b45',
  strata: '#3a5258',
  basin: '#394f52',
  water: '#146893',
  shore: '#3d9eaa',
  beach: '#d5b379',
  sand: '#e3c28a',
  grass: '#537738',
  verge: '#698647',
  runoff: '#188d83',
  runHighlight: '#49b8a5',
  asphalt: '#404955',
  rail: '#a4b8b9',
};

const PHASE = {
  rock: .025,
  water: .13,
  road: .29,
  surface: .36,
  curbs: .432,
  rails: .49,
  docks: .57,
};

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function pointAlong(path, station) {
  let remaining = station;
  for (let i = 1; i < path.length; i++) {
    const previous = path[i - 1];
    const next = path[i];
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const length = Math.hypot(dx, dy);
    if (remaining <= length || i === path.length - 1) {
      const t = Math.max(0, Math.min(1, remaining / length));
      return { x: previous.x + dx * t, y: previous.y + dy * t, angle: Math.atan2(dy, dx) };
    }
    remaining -= length;
  }
  return path[0];
}

function openPath(coords) {
  return coords.map(([x, y], i) => {
    const previous = coords[Math.max(0, i - 1)];
    const next = coords[Math.min(i + 1, coords.length - 1)];
    const inAngle = Math.atan2(y - previous[1], x - previous[0]);
    const outAngle = Math.atan2(next[1] - y, next[0] - x);
    const angle = i === 0 ? outAngle : i === coords.length - 1 ? inAngle
      : Math.atan2(Math.sin(inAngle) + Math.sin(outAngle), Math.cos(inAngle) + Math.cos(outAngle));
    return { x, y, angle };
  });
}

function localPoint(point, tangent = 0, normal = 0) {
  const c = Math.cos(point.angle);
  const s = Math.sin(point.angle);
  return [point.x + c * tangent - s * normal, point.y + s * tangent + c * normal];
}

function rotatedBlock(scene, point, tangent, normal, width, depth, z, height, color, start) {
  const [x, y] = localPoint(point, tangent, normal);
  scene.box({ x, y, width, depth, z, height, color, start, yaw: point.angle });
}

function groundTile(scene, x0, y0, width, depth, z, height, color, start, bands = 1) {
  scene.box({ x: x0 + width / 2, y: y0 + depth / 2, width, depth, z, height, color, start, bands });
}

function coastLine(x) {
  return 125 + Math.sin(x * .0035) * 22 + Math.sin(x * .011) * 5;
}

const EAST_BANK = [
  [0, 2094], [180, 2025], [350, 1935], [520, 1996], [670, 1875],
  [760, 1740], [1106, 1740], [1190, 1850], [1300, 2200],
];

function eastBank(y, width) {
  for (let i = 1; i < EAST_BANK.length; i++) {
    const point = EAST_BANK[i];
    if (y <= point[0]) {
      const previous = EAST_BANK[i - 1];
      const progress = (y - previous[0]) / (point[0] - previous[0]);
      return (previous[1] + (point[1] - previous[1]) * progress) * width / 2200;
    }
  }
  return width;
}

function isLand(x, y, width, lip = 0) {
  return y >= coastLine(x) - lip && x <= eastBank(y, width) + lip;
}

function buildSite(track, scene) {
  const { width, height, roadHalf, length } = track;
  const ready = -.12;
  const earth = ['#4c5851', '#566157', '#596354', '#505d56', '#626958', '#58655b'];
  groundTile(scene, 0, 0, width, height, -118, 5.5, '#535c51', ready);

  // Exposed subgrade and survey marks are the first physical layer of the build.
  // Each gets covered by the upper land and road sections as they settle.
  const rand = randomSource(9713);
  for (let y = 24; y < height - 35; y += 30) {
    for (let x = 21 + y % 19; x < width - 85; x += 84) {
      const tint = earth[Math.floor(rand() * earth.length)];
      groundTile(scene, x + rand() * 16, y + rand() * 10, 24 + rand() * 55, 3 + rand() * 9,
        -112.5, .6, tint, ready);
    }
  }
  for (let distance = 0; distance < length; distance += 28) {
    const point = track.at(distance);
    for (const side of [-1, 1]) {
      rotatedBlock(scene, point, 0, side * (roadHalf + 6), 15, 2.5, -112, .7, '#a89065', ready);
      if (Math.floor(distance / 28) % 3 === 0) {
        rotatedBlock(scene, point, 0, side * (roadHalf + 12), 3, 3, -112, 3.8, '#b6a378', ready);
      }
    }
  }
}

function buildLand(track, scene, rand) {
  buildSite(track, scene);
  const { width, height } = track;
  const tier = (inset, bottom, thickness, color, start, bands) => {
    groundTile(scene, inset, inset, width - inset * 2, height - inset * 2, bottom, thickness, color, start, bands);
  };
  tier(16, -112, 18, '#22333e', PHASE.rock, 3);
  tier(8, -94, 16, COLORS.rock, .048, 3);
  tier(0, -78, 12, COLORS.strata, .07, 2);
  tier(0, -66, 13, COLORS.basin, .097, 2);
  tier(0, -53, 32.35, COLORS.basin, .119, 4);

  // Three shoreline outlines differ by height. Contiguous tiles stay stepped at
  // their outer boundaries while the reserve grounds are filled in solid.
  const tile = 22;
  for (let y = 0; y < height; y += tile) {
    const depth = Math.min(tile, height - y);
    let runStart = null;
    for (let x = 0; x <= width; x += tile) {
      const wet = x < width && !isLand(x + tile / 2, y + depth / 2, width, -12);
      if (wet && runStart === null) runStart = x;
      if (!wet && runStart !== null) {
        groundTile(scene, runStart, y, x - runStart, depth, -20.68, .68, COLORS.water,
          PHASE.water + y / height * .017, 1);
        runStart = null;
      }
    }
  }
  const shelves = [
    { lip: 28, z: -36, height: 17, color: COLORS.shore, start: .163 },
    { lip: 13, z: -22, height: 9, color: COLORS.beach, start: .185 },
    { lip: 0, z: -14, height: 6, color: COLORS.grass, start: .214 },
  ];
  for (const shelf of shelves) {
    for (let y = 0; y < height; y += tile) {
      const depth = Math.min(tile, height - y);
      let runStart = null;
      for (let x = 0; x <= width; x += tile) {
        const full = x < width && isLand(x + tile / 2, y + depth / 2, width, shelf.lip);
        if (full && runStart === null) runStart = x;
        if (!full && runStart !== null) {
          groundTile(scene, runStart, y, x - runStart, depth, shelf.z, shelf.height, shelf.color,
            shelf.start + y / height * .032);
          runStart = null;
        }
      }
    }
  }

  // Shallow blue strata and wave crests, all in the water plane rather than a
  // repeating background image. Long broken highlights follow the beach.
  for (let x = 18; x < width - 25; x += 27) {
    const y = coastLine(x) - 41 - rand() * 9;
    groundTile(scene, x, y, 12 + rand() * 15, 2.2, -20, .9, '#78c2c4', .21 + rand() * .032);
    if (rand() < .45) groundTile(scene, x + 9, y - 16, 10 + rand() * 16, 2, -20, .7, '#2f8bab', .24);
  }
  for (let i = 0; i < 260; i++) {
    const x = 8 + rand() * (width - 64);
    const y = 9 + rand() * 1190;
    if (isLand(x, y, width, 41)) continue;
    const aqua = ['#1a7aa2', '#2d8eae', '#50a6b7', '#307e9a'][i % 4];
    groundTile(scene, x, y, 8 + rand() * 42, 1.3 + rand() * 3, -20, .42, aqua, .207 + rand() * .049);
  }

  // Sparse tufts and earth facets give the grassy height band its own density.
  for (let i = 0; i < 800; i++) {
    const x = 15 + rand() * (width - 32);
    const y = 150 + rand() * (height - 170);
    if (!isLand(x, y, width, -18)) continue;
    if (x > 1220 && x < 1750 && y > 770 && y < 2625) continue;
    const greens = ['#608042', '#567e3b', '#638642', '#496a33', '#75934a', '#4d7037'];
    groundTile(scene, x, y, 4 + rand() * 20, 3 + rand() * 12, -8, .45 + rand() * 1.1,
      greens[i % greens.length], .235 + rand() * .041);
  }
}

function buildRacingSurface(track, scene, rand) {
  const { length, roadHalf } = track;
  const roadWidth = roadHalf * 2;
  const alternate = track.event.id !== 'rio';
  const sand = alternate ? track.event.gravel : COLORS.sand;
  const verge = alternate ? track.event.grass : COLORS.verge;
  const runoff = alternate
    ? { desert: '#ac7255', spring: '#468790', formal: '#327987', mediterranean: '#8bb3a2',
        autumn: '#77885a', cypress: '#4a885c', palm: '#318b89' }[track.event.climate]
    : COLORS.runoff;
  const count = Math.ceil(length / 8);
  const points = Array.from({ length: count }, (_, i) => track.at(i / count * length));
  const loop = (width, z, height, color, start, offset = 0) => {
    scene.ribbon({ points, width, z, height, color, offset, closed: true, start });
  };
  loop(roadWidth + 105, -8, 2.25, verge, PHASE.road);
  loop(roadWidth + 79, -6, 2.1, sand, .31);
  loop(roadWidth + 48, -4.3, 1.9, runoff, .332);
  loop(roadWidth + 10, -4, 3.45, '#778d88', .35);
  loop(roadWidth, -4.3, 4.3, COLORS.asphalt, PHASE.surface);
  // Z is measured above the ground plane, so even the line markings and the
  // raised curb edges occupy their own slice.
  for (const side of [-1, 1]) {
    loop(2.1, .09, .27, '#d6dbce', .408, side * (roadHalf - 2));
    loop(2.5, -2.24, .27, COLORS.runHighlight, .416, side * (roadHalf + 20));
  }

  const curbs = Math.ceil(length / 16);
  for (let i = 0; i < curbs; i++) {
    const station = i * length / curbs;
    const a = track.at(station);
    const b = track.at(station + length / curbs);
    for (const side of [-1, 1]) {
      const start = PHASE.curbs + .045 * (station / length);
      const points = [
        localPoint(a, 0, side * (roadHalf + .4)),
        localPoint(b, 0, side * (roadHalf + .4)),
        localPoint(b, 0, side * (roadHalf + 9.7)),
        localPoint(a, 0, side * (roadHalf + 9.7)),
      ];
      scene.polygon({ points, z: -.65, height: 2.7, color: i % 2 ? '#e1e0ca' : '#c7483d', start });
    }
  }
  // Subtle asphalt repairs, with no route-following line in its centre.
  for (let i = 0; i < 480; i++) {
    const station = rand() * length;
    const p = track.at(station);
    const offset = (rand() - .5) * (roadWidth - 12);
    const colors = ['#3e4752', '#424b56', '#3c4651', '#444d57'];
    rotatedBlock(scene, p, 0, offset, 4 + rand() * 15, 1.1 + rand() * 2, .015, .075,
      colors[i % colors.length], .399 + rand() * .035);
  }

  const finish = track.at(0);
  const size = roadWidth / 14;
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < 14; column++) {
      rotatedBlock(scene, finish, (row - .5) * size, (column - 6.5) * size, size, size, .025, .35,
        (row + column) % 2 ? '#eae9d6' : '#202933', .479);
    }
  }

  const carLength = Math.min(roadHalf * .66, length * .009);
  const slotWidth = roadHalf * .425;
  for (let grid = 1; grid <= 4; grid++) {
    const p = track.at(-grid * carLength * 1.42);
    for (const side of [-1, 1]) {
      const normal = side * roadHalf * .29;
      rotatedBlock(scene, p, -carLength * .44, normal, 2.3, slotWidth, .025, .47, '#d7d8c5', .488);
      for (const edge of [-1, 1]) {
        rotatedBlock(scene, p, -.8, normal + edge * (slotWidth / 2 - 1.2), carLength * .84, 2.2, .026, .44,
          '#d7d8c5', .488);
      }
    }
  }

  if (alternate) {
    buildEventRails(track, scene);
    return;
  }

  // Rail segments are intentionally discontinuous where the paddock opens and
  // the adjacent return lanes come close together.
  for (const [from, to, side] of [
    [0.145, .343, -1], [.335, .392, 1], [.446, .515, -1],
    [.524, .675, -1], [.678, .960, -1], [.79, .916, 1], [.958, .984, -1],
  ]) {
    const start = from * length;
    const span = (to - from) * length;
    const segments = Math.ceil(span / 15);
    const rail = Array.from({ length: segments + 1 }, (_, n) => track.at(start + n / segments * span));
    const offset = side * (roadHalf + 28);
    scene.ribbon({ points: rail, width: 4.1, z: 6.2, height: 3.2, color: COLORS.rail, offset, start: .52 });
    scene.ribbon({ points: rail, width: 6, z: 1.4, height: 2.1, color: '#5a7373', offset, start: .516 });
    for (let n = 0; n < rail.length; n += 2) {
      rotatedBlock(scene, rail[n], 0, offset, 4, 5.4, -5, 12.4, '#4a6467', PHASE.rails + n / rail.length * .02);
    }
  }
}

function buildCircuitServices(scene, rand) {
  // Paddock floor slabs, pit lane and road into the public parking entrance.
  groundTile(scene, 1338, 1260, 363, 1320, -8, 4, '#716f65', .285);
  groundTile(scene, 1359, 1375, 293, 1018, -4, 1.8, '#5c656a', .311);
  groundTile(scene, 1293, 1194, 379, 155, -8, 5.2, '#7b7d71', .296);
  const access = openPath([[1870, 1180], [1825, 1270], [1710, 1660], [1690, 2320], [1770, 2725]]);
  const pit = openPath([[1281, 1299], [1328, 1440], [1399, 2200], [1390, 2304], [1357, 2365]]);
  scene.ribbon({ points: access, width: 59, z: -7.8, height: 3.7, color: '#b2ad96', start: .32 });
  scene.ribbon({ points: access, width: 53, z: -7.8, height: 4, color: '#545e67', start: .338 });
  scene.ribbon({ points: pit, width: 38, z: -7.5, height: 3.7, color: '#dfd0a8', start: .345 });
  scene.ribbon({ points: pit, width: 33.5, z: -6.8, height: 3.5, color: '#59636a', start: .366 });
  scene.ribbon({ points: pit, width: 4, offset: 14, z: -3.3, height: .35, color: '#c85646', start: .425 });
  for (let s = 18; s < 1480; s += 32) {
    const p = pointAlong(access, s);
    rotatedBlock(scene, p, 0, 0, 15.5, 1.7, -3.8, .25, '#cad0b9', .438);
  }
  for (let s = 37; s < 1000; s += 45) {
    const p = pointAlong(pit, s);
    rotatedBlock(scene, p, 0, -1, 17, 1.7, -3.25, .27, '#dfc77c', .448);
    rotatedBlock(scene, p, 12, 15, 2, 15, -3.25, .29, '#d5c4a6', .454);
  }
  for (let y = 1214; y < 1330; y += 36) {
    for (let x = 1326; x < 1642; x += 29) {
      groundTile(scene, x - 9, y - 14, 1.3, 22, -2.8, .32, '#a7a899', .441);
      if (rand() > .69) continue;
      const color = ['#e4dcca', '#b1493a', '#688b9d', '#d5a750', '#c0cecb'][Math.floor(rand() * 5)];
      groundTile(scene, x - 5.5, y - 10, 11, 20, -2.78, 4.5, color, .64 + rand() * .075);
      groundTile(scene, x - 4.1, y - 6, 8.2, 11, 1.65, 3.1, '#294957', .67 + rand() * .062);
      groundTile(scene, x - 4.3, y - 3.7, 8.6, 6, 4.6, 1.5, color, .71 + rand() * .036);
    }
  }

  groundTile(scene, 1255, 811, 442, 360, -8, 3.4, '#697a45', .304);
  const kart = openPath([[1295,1099],[1290,874],[1342,846],[1610,848],[1650,880],
    [1653,1111],[1615,1137],[1356,1138],[1328,1109],[1350,1078],[1550,1076],
    [1574,1043],[1548,1011],[1381,1011],[1349,981],[1359,930],[1412,913],
    [1518,916],[1545,946],[1507,969],[1459,957]]);
  scene.ribbon({ points: kart, width: 34, z: -4.5, height: 1.8, color: '#a7a991', start: .359 });
  scene.ribbon({ points: kart, width: 28, z: -4.5, height: 2.3, color: '#4d575e', start: .378 });
  for (const side of [-1, 1]) {
    scene.ribbon({ points: kart, width: 1.3, offset: side * 12.8, z: -2.2, height: .27, color: '#c8c8ab', start: .429 });
  }
}

function buildMarina(scene) {
  for (let y = 807; y <= 1119; y += 105) {
    groundTile(scene, 1750, y, 389, 15, -17, 9, '#b6a074', PHASE.docks, 2);
    groundTile(scene, 1750, y, 389, 1.5, -8, .8, '#dfc28f', .601);
    for (let x = 1827; x < 2120; x += 59) {
      groundTile(scene, x, y - 34, 9, 78, -15, 7, '#b6a074', .589);
      for (const localY of [-30, 39]) {
        groundTile(scene, x - 1, y + localY, 3.9, 3.9, -22, 18, '#4c5e56', .553);
      }
      for (let t = 7; t < 55; t += 13) {
        groundTile(scene, x + t, y + 2, 1, 10.5, -8, .25, '#907755', .614);
      }
    }
  }
}

function buildEventRails(track, scene) {
  const limit = track.roadHalf + 32;
  for (const side of [-1, 1]) {
    for (let station = 94; station < track.length - 100; station += 34) {
      const point = track.at(station);
      const [x, y] = localPoint(point, 0, side * limit);
      if (track.nearest(x, y).distanceToRoad < track.roadHalf + 9) continue;
      rotatedBlock(scene, point, 0, side * limit, 24, 3.5, 3.5, 3.2, '#899eaa', .505);
      rotatedBlock(scene, point, 9, side * limit, 3.6, 4, -5, 12, '#677c87', .492);
    }
  }
}

const ROCKS = {
  desert: ['#8b623f','#ad8054','#c79865','#dcb27a'],
  spring: ['#415b57','#526f60','#5c7b61','#789874'],
  formal: ['#233b45','#395255','#48676b','#6b8279'],
  mediterranean: ['#666553','#827659','#9a8864','#b2a47d'],
  autumn: ['#364b49','#52614e','#6e7956','#879061'],
  cypress: ['#655b47','#7b7254','#897e55','#a19868'],
  palm: ['#2e4355','#395c65','#5a786d','#759688'],
};

function buildEventGround(track, scene, rand) {
  buildSite(track, scene);
  const { width, height, event, layout } = track;
  const [base, seam, slate, detail] = ROCKS[event.climate];
  const tiers = [[-112,25,base,.025],[-87,23,seam,.060],[-64,23,slate,.097],[-41,20,slate,.122]];
  for (const [z, thickness, color, start] of tiers) {
    groundTile(scene, 0, 0, width, height, z, thickness, color, start, 4);
  }
  const water = layout.water;
  let land = { x0: 0, y0: 0, x1: width, y1: height };
  if (water) {
    const { x0, y0, x1, y1 } = water;
    groundTile(scene, x0, y0, x1 - x0, y1 - y0, -21, 1, '#27778b', .16);
    if (x0 > 0) land = { ...land, x1: x0 };
    else land = { ...land, y1: y0 };
    for (let i = 0; i < 78; i++) {
      const x = x0 + 18 + rand() * (x1 - x0 - 55);
      const y = y0 + 22 + rand() * (y1 - y0 - 44);
      groundTile(scene, x, y, 7 + rand() * 41, 1 + rand() * 3, -20, .36, i % 4 ? '#328593' : '#66a7a5', .23 + rand() * .07);
    }
    if (x0 > 0) {
      groundTile(scene, x0 - 12, 0, 12, height, -18, 11, '#acaba1', .31);
      for (let y = y0 + 220; y < y1 - 240; y += 380) {
        groundTile(scene, x0, y, Math.min(170, x1 - x0 - 15), 19, -19, 10, '#b19671', .58);
      }
    } else {
      groundTile(scene, 0, y0 - 12, width, 12, -18, 11, '#bdaf96', .31);
      for (let x = x0 + 240; x < x1 - 190; x += 360) {
        groundTile(scene, x, y0, 26, Math.min(170, y1 - y0 - 15), -19, 10, '#b19671', .58);
      }
    }
  }
  const landWidth = land.x1 - land.x0;
  for (let y = land.y0; y < land.y1; y += 29) {
    groundTile(scene, land.x0, y, landWidth, Math.min(29, land.y1 - y), -21, 13,
      event.grass, .181 + y / height * .037, 3);
  }
  for (let i = 0; i < 465; i++) {
    const x = land.x0 + 8 + rand() * (landWidth - 42);
    const y = land.y0 + 8 + rand() * (land.y1 - land.y0 - 42);
    if (track.nearest(x, y).distanceToRoad < track.roadHalf + 55) continue;
    groundTile(scene, x, y, 10 + rand() * 47, 4 + rand() * 19, -8, .37 + rand(),
      i % 3 ? detail : slate, .225 + rand() * .05);
  }
  for (const hill of layout.hills) {
    const { x, y, radius, height } = hill;
    const heightStep = height / 6;
    for (let layer = 0; layer < 6; layer++) {
      const size = radius * (1.69 - layer * .23);
      scene.box({ x: x + layer * radius * .012, y, z: -8 + layer * heightStep, width: size,
        depth: size * .77, height: heightStep, color: [seam, slate, event.grass, detail][Math.min(3, layer)],
        yaw: -.27 + layer * .025, start: .27 + layer * .018, bands: 2 });
    }
  }
  for (const lot of layout.pit) {
    scene.box({ x: lot.x, y: lot.y, z: -8, width: 104, depth: 114, height: 2.2,
      yaw: lot.angle + Math.PI / 2, color: '#637170', start: .30 });
  }
}

export function buildTerrain(track, scene) {
  const rand = randomSource(track.event.seed);
  if (track.event.id === 'rio') {
    buildLand(track, scene, rand);
    buildRacingSurface(track, scene, rand);
    buildCircuitServices(scene, rand);
    buildMarina(scene);
  } else {
    buildEventGround(track, scene, rand);
    buildRacingSurface(track, scene, rand);
  }
}
