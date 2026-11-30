/**
 * Cross-sections for the scenery in the circuit's world coordinates.
 * Each box describes the footprint and thickness of one material band.
 * Higher bands have their own silhouettes, colors and offsets.
 */
const LAND = -8;
const WATER = -20;

const LEAF_PALETTES = [
  ['#184130', '#25563a', '#326d3e', '#4d8545', '#639849', '#86ad50'],
  ['#173e2d', '#225534', '#316139', '#457640', '#5d9145', '#77a241'],
  ['#23452d', '#345e37', '#497940', '#568b42', '#72a246', '#8caf4e'],
  ['#163d35', '#1f5240', '#2d6543', '#417947', '#58894d', '#78a150'],
];

const CROWD = ['#bc493e', '#3f678a', '#e1d5b7', '#d59e50', '#83a9a7', '#d8dce1'];
const SERVICE = ['#c84e3d', '#446988', '#e2b45b', '#ced5ca', '#345453'];

function randomFrom(seed) {
  let value = seed | 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) | 0;
    return (value >>> 0) / 4294967296;
  };
}

function localBox(scene, origin, start, ground = LAND, yaw = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return (u, v, z, width, depth, height, color, delay = 0, bands, emissive = false) => scene.box({
    x: origin.x + u * c - v * s,
    y: origin.y + u * s + v * c,
    z: ground + z,
    width, depth, height, color, yaw, start: start + delay, bands, emissive,
  });
}

function addTree(scene, tree) {
  const { r, height, seed } = tree;
  const colors = tree.climate === 'spring' && seed > .34 ? BLOSSOM[tree.tone]
    : tree.climate === 'autumn' && seed > .25 ? FALL[tree.tone] : LEAF_PALETTES[tree.tone];
  const [shade, deep, middle, leaf, top, light] = colors;
  const spread = r * (1.01 + seed * .17);
  const up = 1.23 + seed * .18;
  const sway = (seed - .5) * 10;
  const start = .51 + ((Math.floor(tree.x / 96) * 37 + Math.floor(tree.y / 93) * 23) % 14) * .006;
  const b = localBox(scene, tree, start);
  b(0, 0, 0, spread * .26, spread * .3, height * .79, '#584639', 0, 4);
  b(sway * .24, -sway * .22, height * .47, spread * .97, spread * 1.03, height * .27, shade, .013);
  b(sway * .55, 0, height * .74, spread * 1.62, spread * 1.41, height * .23, deep, .021);
  b(-spread * .43, spread * .09, height * .95, spread * 1.12, spread * 1.24, height * .25, middle, .031);
  b(spread * .38 + sway * .4, -spread * .08, height * .95, spread * 1.05, spread * 1.35, height * .28, middle, .031);
  b(sway, -spread * .14, height * 1.07, spread * 1.34, spread * 1.30, height * .28, leaf, .044);
  b(-spread * .12 + sway, -spread * .24, height * 1.35, spread * 1.07, spread * .95, height * .22, top, .056);
  b(-spread * .27 + sway, -spread * .38, height * 1.57, spread * .7, spread * .62, height * .16 * up, light, .069);
  if (tree.tone === 0 && seed > .6) {
    b(spread * .57, -spread * .3, height * 1.23, spread * .54, spread * .67, height * .15, top, .050);
  }
}

function addStand(track, scene, stand) {
  const racingLine = track.nearest(stand.x, stand.y);
  const depthNormal = [-Math.sin(stand.angle), Math.cos(stand.angle)];
  const towardTrack = (racingLine.x - stand.x) * depthNormal[0] + (racingLine.y - stand.y) * depthNormal[1];
  const back = towardTrack > 0 ? -1 : 1;
  const w = stand.width;
  const d = stand.depth + 14;
  const b = localBox(scene, stand, .52 + (stand.seed % 104) / 4000, LAND, stand.angle);
  const rand = randomFrom(stand.seed * 7907);
  const rowCount = 7;
  const rowDepth = d / rowCount;

  b(0, 0, 0, w + 5, d + 4, 5, '#77878b', 0);
  for (const side of [-1, 1]) {
    for (let u = -w / 2 + 6; u < w / 2; u += 21) {
      b(u, side * (d / 2 - 4), 5, 5, 7, 10, '#d8dad0', .013);
      b(u, side * (d / 2 - 2), 4, 8, 10, 2, '#536a7b', .014);
    }
    b(0, side * (d / 2 - 3), 14.5, w + 3, 5, 3, '#e2e1d2', .024);
  }
  for (let row = 0; row < rowCount; row++) {
    const front = -d / 2 + row * rowDepth;
    const y = (front + rowDepth / 2) * back;
    const z = 17 + row * 4;
    const depth = d - row * rowDepth;
    b(0, (front + depth / 2) * back, z, w, depth, 4, row % 2 ? '#81929a' : '#9aadb0', .029 + row * .004);
    b(0, y - back * (rowDepth * .24), z + 4, w - 5, 1.8, 1.4, '#ced4cc', .032 + row * .004);
    for (let u = -w / 2 + 5; u < w / 2 - 3; u += 4.8) {
      if (Math.abs(u) < 3.3 || rand() < .16) continue;
      const jacket = CROWD[Math.floor(rand() * CROWD.length)];
      const v = y + back * (rand() * 2 - .6);
      b(u, v, z + 4, 2.65, 2.7, 3.25 + rand() * 1.5, jacket, .062 + row * .004);
      b(u, v + .38 * back, z + 7.5, 1.75, 1.8, 2.25, rand() > .42 ? '#e6cfab' : '#99745d', .065 + row * .004);
    }
  }
  const railingZ = 17 + rowCount * 4;
  b(0, back * (d / 2 + 1.5), railingZ - 1.5, w + 6, 5, 3.8, '#345164', .076);
  b(0, back * (d / 2 + 1.5), railingZ + 2, w + 6, 3.3, 3, '#dce3d7', .080);
  for (const u of [-w / 2 + 2, 0, w / 2 - 2]) {
    b(u, back * (d / 2 - 3), railingZ + 2, 2.5, 2.5, 6, '#718e9b', .079);
  }
}

function buildingShell(scene, building) {
  const { width: w, depth: d, z: h } = building;
  const b = localBox(scene, building, .57 + (building.y % 98) / 3000);
  b(0, 0, 0, w + 10, d + 9, 4, '#717f82');
  b(0, 0, 4, w, d, 11, '#81969d', .01, 2);
  b(0, 0, 15, w - 2, d - 3, h - 12, '#bbc6c5', .018, 6);
  // The panes project from a built facade, with opaque lintels and inset dividers.
  for (const v of [-1, 1]) {
    b(0, v * (d / 2 - .2), 19, w - 13, 4, 14, '#284854', .040, 2);
    for (let u = -w / 2 + 16; u < w / 2 - 8; u += 17) {
      b(u, v * (d / 2 + 1.7), 19, 2.5, 1.6, 14.4, '#8ba3a7', .044);
    }
    b(0, v * (d / 2 + .7), 32.8, w + 1, 3, 3, '#edf1df', .048);
  }
  for (const u of [-1, 1]) {
    b(u * (w / 2 - 1), 0, 19, 4, d - 15, 14, '#2c4d64', .044, 2);
    for (let v = -d / 2 + 12; v < d / 2 - 5; v += 19) {
      b(u * (w / 2 + .6), v, 19.2, 1.78, 3, 14.2, '#9bb1b0', .046);
    }
  }
  b(0, 0, h + 1, w + 5, d + 5, 5.6, '#e1e5d7', .059);
  return b;
}

function addPit(scene, building, number) {
  const b = buildingShell(scene, building);
  const { width: w, depth: d, z: h } = building;
  b(0, 0, h + 6.6, w - 13, d - 12, 3.3, '#688ca1', .067);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      b(side * (w * .23), -d / 2 + 17 + i * (d - 32) / 6, h + 10,
        w * .43, (d - 37) / 6, 2.0, i % 3 === 0 ? '#2d638c' : '#346e99', .075 + i * .002);
    }
  }
  b(0, 0, h + 10.1, 3, d - 9, 2.5, '#c5d7d4', .085);
  b(w * .19, d * .30, h + 11.9, 18, 19, 7, '#afbcb7', .087);
  b(w * .19, d * .31, h + 18.9, 16, 17, 1.4, '#e2e4d7', .090);

  const garageWidth = (d - 14) / 4;
  for (let door = 0; door < 4; door++) {
    const v = (door - 1.5) * garageWidth;
    b(-w / 2 - .6, v, 4, 4, garageWidth - 6, 21, '#223b4c', .043, 3);
    b(-w / 2 - 3, v, 24, 6, garageWidth - 5, 4, '#477b9c', .049);
    b(-w / 2 - 2.8, v, 9, 1.75, garageWidth - 7, 1.4, '#60777f', .048);
    for (const side of [-1, 1]) {
      b(-w / 2 - 2.7, v + side * garageWidth * .455, 4, 6, 4, 26, '#e0e2d7', .047, 3);
    }
    if ((door + number) % 3 === 1) {
      b(-w / 2 - 13, v + garageWidth * .18, 0, 8, 7, 8, '#a44038', .065, 2);
      b(-w / 2 - 13, v + garageWidth * .18, 8, 8.2, 7.2, 1.3, '#dca998', .071);
    }
  }
  b(-w / 2 - 5, 0, 26, 11, d + 1, 3.8, '#e4e6dc', .059);

  // Paddock trucks use the same ground-up sectioning as the main cars.
  const serviceX = w / 2 + 23;
  for (let i = 0; i < 3; i++) {
    const v = (i - 1) * 36;
    const paint = SERVICE[(i + number) % SERVICE.length];
    b(serviceX, v, 0, 15, 29, 3.7, '#212d35', .104);
    b(serviceX, v + 4, 3.7, 15.8, 22, 9, '#bac8c5', .109, 2);
    b(serviceX, v - 12, 3.7, 14.2, 10, 7.9, paint, .112, 2);
    b(serviceX, v - 15.8, 8.4, 11.5, 1.3, 2.6, '#264557', .116);
  }
}

function addFacility(scene, building) {
  const b = buildingShell(scene, building);
  const { width: w, depth: d, z: h } = building;
  b(0, 0, h + 6.6, w - 8, d - 8, 2.4, '#c1cdca', .065);
  for (const side of [-1, 1]) {
    b(side * (w / 2 - 3), 0, h + 7, 4, d - 5, 3.2, '#e5e7de', .070);
    b(0, side * (d / 2 - 3), h + 7, w - 5, 4, 3.2, '#e5e7de', .070);
  }
  for (let u = -w / 2 + 25; u <= w / 2 - 24; u += 31) {
    b(u, -d * .25, h + 9, 19, 24, 5, '#839c9f', .073);
    b(u, -d * .25, h + 14, 20, 25, 2, '#dae3d8', .077);
    b(u + 2.5, -d * .24, h + 16, 9, 13, .8, '#52737d', .079);
  }
  if (building.kind === 'medical') {
    b(0, 17, h + 9, 49, 43, 1.4, '#2c8aac', .080);
    b(0, 17, h + 10.5, 11.5, 30, .9, '#f4f2dd', .083);
    b(0, 17, h + 10.5, 30, 11.5, .9, '#f4f2dd', .083);
  } else if (building.kind === 'timing') {
    b(-12, 18, h + 8.9, 45, 40, 9, '#a0b1b1', .081, 3);
    b(-12, 18, h + 17.9, 45, 40, 1.5, '#dde6d9', .090);
    b(-10, 18, h + 19.4, 2.2, 2.2, 21, '#566d76', .093, 3);
    b(-10, 18, h + 37, 15.8, 1.8, 1.6, '#e8e7d2', .099);
  }
}

function rotatedPolygon(origin, shape, scale, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return shape.map(([u, v]) => [origin.x + (u * c - v * s) * scale, origin.y + (u * s + v * c) * scale]);
}

function addBoat(scene, x, y, yaw, size, start) {
  const origin = { x, y };
  const b = localBox(scene, origin, start, WATER, yaw);
  const hull = [
    [[-5, -13], [-2, -21], [2, -21], [6, -12], [6, 13], [-5, 13]],
    [[-7, -12], [-4, -21], [0, -26], [4, -21], [8, -12], [8, 17], [-7, 17]],
    [[-9, -12], [-5, -21], [0, -27], [5, -21], [9, -12], [9, 19], [-9, 19]],
  ];
  hull.forEach((shape, i) => scene.polygon({
    points: rotatedPolygon(origin, shape, size, yaw), z: WATER + i * size * 2.25,
    height: size * 2.25, color: ['#183e54', '#668ea7', '#e1e2ce'][i], start: start + .007 * i,
  }));
  b(0, 8 * size, 6.75 * size, 14 * size, 18 * size, 1.4 * size, '#c6b39d', .026);
  b(0, -4 * size, 6.75 * size, 12 * size, 18 * size, 6.5 * size, '#577f93', .029);
  b(0, -4 * size, 13.2 * size, 13 * size, 17 * size, 2 * size, '#f2f0dd', .043);
  b(0, -4 * size, 15.2 * size, 1.5 * size, 1.5 * size, 5 * size, '#6a7c81', .049);
}

function addScreens(track, scene) {
  const gantryPoint = track.at(28);
  for (const screen of track.screens) {
    const { width: w, x, y, gantry, id } = screen;
    const yaw = gantry ? gantryPoint.angle + Math.PI / 2
      : screen.yaw ?? (id === 'forest-live' ? .27 : id.startsWith('north') ? (id === 'north-west' ? .15 : id === 'north-east' ? -.15 : 0)
      : id === 'pit-live' ? -.40 : 0);
    const ground = id.startsWith('north') ? -16 : LAND;
    const start = gantry ? .787 : .75;
    const b = localBox(scene, screen, start, ground, yaw);
    const h = gantry ? 35 : Math.round(screen.height * .72);
    const lower = gantry ? 58 : 28;
    for (const side of [-1, 1]) {
      const u = side * (gantry ? w / 2 - 6 : w * .32);
      b(u, 0, 0, gantry ? 17 : 16, 19, 4.8, '#91a0a0', 0);
      b(u, 0, 4.8, gantry ? 9 : 8, 10, lower - 6, '#425664', .013, 5);
      b(u, 2, 8, 3, 7, lower - 9, '#8198a1', .024, 4);
      b(side * (w / 2 + 2), 0, lower - .3, 4.3, 8, h + .6, '#294052', .047, 4);
    }
    b(0, 0, lower + h - .3, w + 9.6, 9, 4.4, '#d2d9d0', .080);
    b(0, 0, lower - 3.2, w + 9, 9, 3.5, '#97a9a9', .076);
    scene.screen({ id, x, y, z: ground + lower, width: w, height: h, yaw, start: start + .082 });
    if (gantry) {
      b(0, 0, lower - 13, 57, 11, 9.5, '#192432', .062);
      for (let light = -2; light <= 2; light++) {
        b(light * 10.5, 5.9, lower - 10.7, 5.2, 1.3, 4.7, '#8f3a37', .066);
        b(light * 10.5, -5.9, lower - 10.7, 5.2, 1.3, 4.7, '#8f3a37', .066);
      }
    }
  }
}

function addDistanceBoard(scene, track, distance, digits) {
  const p = track.at(distance);
  const offset = 91;
  const sign = {
    x: p.x - Math.sin(p.angle) * offset,
    y: p.y + Math.cos(p.angle) * offset,
  };
  const b = localBox(scene, sign, .74, LAND, p.angle + Math.PI / 2);
  b(0, 0, 0, 2.4, 2.4, 22, '#828f94', 0, 4);
  b(0, 0, 18, 25, 3, 12, '#efefdb', .026);
  const numerals = {
    0: ['111','101','101','101','111'],
    1: ['010','110','010','010','111'],
    5: ['111','100','111','001','111'],
  };
  [...digits].forEach((digit, index) => {
    numerals[digit].forEach((row, v) => {
      [...row].forEach((pixel, u) => {
        if (pixel === '1') b((index - (digits.length - 1) / 2) * 6.3 + (u - 1) * 1.75, 1.72,
          26.2 - v * 1.37, 1.72, .43, 1.37, '#253f54', .032);
      });
    });
  });
}

const BLOSSOM = [
  ['#69465a','#96596f','#c2758e','#e697ae','#f7b8c9','#ffe0db'],
  ['#694657','#aa6b7b','#cb8490','#e5a3aa','#f1bdc1','#ffe4d9'],
  ['#805671','#a66a90','#c78db1','#deabcc','#f1c5dd','#ffe7ee'],
  ['#70525e','#a3727e','#c28f94','#dcaaa9','#f3cebd','#fff0d9'],
];
const FALL = [
  ['#5f4233','#86573a','#a4713d','#bd8841','#d3a74c','#e8bd6a'],
  ['#563d30','#7a4533','#ab5636','#c26b3a','#d89341','#f4b76e'],
  ['#4c4432','#81603d','#9f7445','#b9914b','#c6a455','#dcc473'],
  ['#654531','#864c35','#a76739','#c18242','#d09852','#ecbd74'],
];

function addPalm(scene, tree, desert) {
  const start = .545 + (tree.seed * .15);
  const yaw = tree.seed * Math.PI * 2;
  const b = localBox(scene, tree, start, LAND, yaw);
  const height = 36 + tree.seed * 32;
  for (let band = 0; band < 6; band++) {
    b(band * .8, 0, band * height / 6, 5.2, 5, height / 6,
      band % 2 ? '#887157' : '#ab8b62', band * .009, 2);
  }
  const green = desert ? ['#637542','#809051','#adb06a'] : ['#2b654e','#398467','#64ab73'];
  for (const [angle, reach] of [[0, 20], [1.27, 18], [2.5, 24], [3.79, 20], [5.0, 22]]) {
    const branch = localBox(scene, { x: tree.x + 4 * Math.cos(yaw), y: tree.y + 4 * Math.sin(yaw) }, start + .10, LAND, yaw + angle);
    branch(reach * .23, 0, height - 5, reach * .54, 7.8, 4.0, green[0], .005);
    branch(reach * .53, 0, height - 6.5, reach * .37, 5.6, 3.1, green[1], .014);
    branch(reach * .76, 0, height - 8, reach * .20, 3.6, 2.6, green[1], .019);
    branch(reach * .86, 0, height - 10.5, reach * .14, 2.3, 2.5, green[2], .025);
  }
  b(3, 0, height - 3, 10, 10, 5, green[2], .13);
}

function addFir(scene, tree, narrow) {
  const height = tree.height * (narrow ? 1.62 : 2.12);
  const width = tree.r * (narrow ? .76 : 1.43);
  const b = localBox(scene, tree, .515 + tree.seed * .07);
  const ink = narrow ? ['#25442e','#31573a','#50754a','#6e8754'] : ['#193d34','#2c5746','#3a6d52','#4e8363'];
  b(0, 0, 0, 4.9, 5, height * .4, '#594637');
  for (let i = 0; i < 8; i++) {
    const ratio = i / 8;
    const spread = width * (narrow ? .98 - ratio * .65 : 1 - ratio * .89);
    b(i * .29, 0, height * (.18 + ratio * .78), spread, spread * .92, height * .135,
      ink[Math.min(3, Math.floor(i / 2))], i * .009, 2);
  }
}

function addEventTree(scene, tree) {
  if (tree.climate === 'desert' || tree.climate === 'palm' && tree.seed > .33) {
    addPalm(scene, tree, tree.climate === 'desert');
  } else if (tree.climate === 'cypress' || tree.climate === 'autumn' && tree.seed < .39) {
    addFir(scene, tree, tree.climate === 'cypress');
  } else {
    addTree(scene, tree);
  }
}

const REGIONAL_SHELLS = {
  gulf: ['#8b6e54','#c1a283','#e8cc9f','#efe2bc','#8b6549','#42595c'],
  japan: ['#433c38','#74544a','#ded0b7','#efe2c9','#4a5659','#344b4d'],
  china: ['#374a57','#526a7c','#758f96','#bbc3bb','#a15148','#2a4b65'],
  monaco: ['#967459','#b88c73','#e6c598','#f0d2b1','#9d624d','#486967'],
  belgium: ['#536261','#777c72','#9b9b87','#c3b89e','#4b555e','#49625d'],
  italy: ['#8e7359','#b6946d','#d5b78d','#ecceb0','#945445','#647765'],
  singapore: ['#344956','#506b77','#a4b1b2','#bcd1c9','#426783','#25495c'],
};

function addLandmark(scene, building, profile) {
  const { width, depth } = building;
  const yaw = building.angle + Math.PI / 2;
  const b = localBox(scene, building, .58, LAND, yaw);
  b(0, 0, 0, width + 5, depth + 4, 6, '#76808a', 0, 2);
  if (profile === 'china') {
    const shaft = Math.min(width, depth) * .26;
    b(0, 0, 6, shaft, shaft, 104, '#87969b', .020, 12);
    b(0, 0, 83, shaft * .90, shaft * .90, 64, '#b8ac9d', .080, 8);
    for (const [middle, size] of [[69, 21], [112, 16]]) {
      for (let band = -3; band <= 3; band++) {
        const radius = size * Math.sqrt(1 - (band / 3.7) ** 2);
        const z = LAND + middle + band * size * .28;
        const points = Array.from({ length: 10 }, (_, sector) => {
          const angle = sector * Math.PI * .2;
          return [building.x + radius * Math.cos(angle), building.y + radius * Math.sin(angle)];
        });
        scene.polygon({ points, z, height: size * .285,
          color: band % 2 ? '#967584' : '#be687c', start: .665 + (middle - 60) * .001 + (band + 3) * .006 });
        if (band === 0) {
          for (let sector = 0; sector < 7; sector++) {
            const angle = sector * 2 * Math.PI / 7;
            scene.box({ x: building.x + Math.cos(angle) * radius * .94,
              y: building.y + Math.sin(angle) * radius * .94, z: z + 2,
              width: 2.5, depth: 2.5, height: 1.25, color: '#ef9fbd', start: .785, emissive: true });
          }
        }
      }
    }
    b(0, 0, 146, 3.2, 3.2, 23, '#d9b8a6', .16, 4);
    b(0, 0, 168, 4.1, 4.1, 4, '#ffa6bd', .19, 1, true);
    return;
  }

  for (const side of [-1, 0, 1]) {
    const slot = side * width * .32;
    b(slot, 0, 6, width * .24, depth * .49, 98, side ? '#6d8796' : '#7e9bab', .021, 8);
    for (let floor = 0; floor < 8; floor++) {
      const z = 17 + floor * 10.2;
      for (const face of [-1, 1]) {
        b(slot, face * depth * .249, z, width * .20, 2.2, 2.7,
          floor % 3 ? '#7ebacb' : '#f1cb9a', .046 + floor * .008, 1, true);
      }
    }
  }
  b(0, 0, 103, width * .96, depth * .52, 6, '#8a9a9b', .131);
  b(0, 0, 109, width * 1.06, depth * .49, 4, '#b5c4b0', .144);
  b(-width * .12, 0, 113, width * .68, depth * .35, 3.5, '#629b78', .15);
  b(width * .32, 0, 113, width * .11, depth * .34, 1.5, '#6ad6d8', .154, 1, true);
  for (const u of [-.38, -.19, .0, .19]) b(width * u, depth * .07, 116, 4.7, 4.7, 4.3, '#7eab78', .17);
}

function addRegionalBuilding(scene, building, profile, night) {
  if (building.landmark) {
    addLandmark(scene, building, profile);
    return;
  }
  const { width: w, depth: d, height, seed, pit } = building;
  const [foundation, trim, plaster, coping, roof, glazing] = REGIONAL_SHELLS[profile];
  const h = height;
  const yaw = building.angle + Math.PI / 2;
  const b = localBox(scene, building, .55 + (seed % .35) * .16, LAND, yaw);
  b(0, 0, 0, w + 9, d + 7, 5, foundation, 0, 2);
  b(0, 0, 5, w, d, h - 5, plaster, .028, 6);
  b(0, 0, h - 4, w + 3, d + 3, 4, coping, .072);
  const floors = Math.max(1, Math.floor(h / (pit ? 23 : 18)));
  for (const side of [-1, 1]) {
    for (let floor = 0; floor < floors; floor++) {
      const level = 7 + floor * (h - 10) / floors;
      let row = 0;
      for (let along = -d / 2 + 13; along < d / 2 - 7; along += pit ? 17 : 13) {
        const window = night && (row + floor * 2 + Math.floor(seed * 31)) % 4 !== 0
          ? (row % 2 ? '#e9ad7f' : '#83c7d8')
          : glazing;
        b(side * (w / 2 + .55), along, level, 1.8, pit ? 12 : 8,
          Math.min(12, (h - 11) / floors), window, .052 + floor * .009, 1, night && window !== glazing);
        if (profile === 'monaco' || profile === 'italy') {
          b(side * (w / 2 + 3), along, level - 1, 7, 10, 1.6, trim, .052 + floor * .010);
        }
        row++;
      }
    }
    b(0, side * (d / 2 + 1), 7, w * .68, 2.4, 8.5, glazing, .055);
  }

  if (['japan', 'belgium', 'italy'].includes(profile)) {
    const japanese = profile === 'japan';
    for (let layer = 0; layer < 7; layer++) {
      const cap = layer / 7;
      b(0, 0, h + layer * 2.5, w * ((japanese ? 1.15 : 1.09) - cap * .89),
        d * (japanese ? 1.17 - cap * .41 : 1.08 - cap * .085), 2.5,
        layer % 4 ? roof : trim, .084 + layer * .006);
    }
    if (japanese) {
      b(0, 0, h + 17.5, w * .32, d * .6, 13, trim, .125, 3);
      for (let cap = 0; cap < 5; cap++) {
        b(0, 0, h + 27 + cap * 2.5, w * (.61 - cap * .064), d * (.82 - cap * .065),
          2.5, roof, .135 + cap * .004);
      }
      b(0, d * .47, h + 11.5, 10, 6, 3.3, '#b3574b', .131);
    } else {
      b(w * .17, d * .24, h + 11, 6.5, 8, 15, trim, .126, 3);
      b(w * .17, d * .24, h + 26, 9, 11, 2.2, foundation, .135);
    }
  } else if (profile === 'gulf') {
    b(0, 0, h, w + 4, d + 4, 4, roof, .087);
    for (const edge of [-1, 1]) {
      b(edge * (w / 2 - 1), 0, h + 4, 4, d, 5, coping, .098);
      b(0, edge * (d / 2 - 1), h + 4, w, 4, 5, coping, .098);
    }
    b(w * .25, -d * .25, h + 4, 22, 20, 16, plaster, .110, 4);
    b(w * .25, -d * .25, h + 19, 26, 24, 4, coping, .129);
    b(w * .25, -d * .25 + 10, h + 12, 12, 2.8, 5.5, glazing, .132);
  } else if (profile === 'monaco') {
    b(0, 0, h, w * .89, d * .91, 5, roof, .089);
    for (let i = 0; i < 6; i++) b(0, (i - 2.5) * d / 6, h + 5, w * .83, 2.1, 2, trim, .106);
    b(0, -d * .24, h + 5, w * .49, d * .19, 8, coping, .114);
  } else {
    b(0, 0, h, w * .83, d * .87, 4, glazing, .088);
    b(0, 0, h + 4, w * .58, d * .63, 8, roof, .095);
    b(0, 0, h + 12, w * .65, d * .7, 2, coping, .117);
    if (!pit && h > 66) {
      b(0, 0, h + 14, w * .41, d * .54, 8, glazing, .112);
      b(0, 0, h + 22, 3.1, 3.1, 22, trim, .123, 3);
      b(0, 0, h + 44, 4.5, 4.5, 3, '#f5adb1', .137);
    }
  }
}

function addEventLamp(scene, lamp) {
  const { height } = lamp;
  const xp = lamp.side > 0 ? Math.PI : 0;
  const b = localBox(scene, lamp, .65, LAND, lamp.angle + Math.PI / 2 + xp);
  b(0, 0, 0, 6.8, 6.8, 3.7, '#536575', 0, 2);
  b(0, 0, 3.7, 2.3, 2.3, height - 3.7, '#92a4ac', .014, 8);
  b(8, 0, height - 1.3, 18, 2, 2, '#b7c8c6', .087);
  b(17, 0, height - 2.1, 6.6, 4.3, 3.6, '#53697a', .090);
  const yaw = lamp.angle + Math.PI / 2 + xp;
  scene.box({ x: lamp.x + 17 * Math.cos(yaw), y: lamp.y + 17 * Math.sin(yaw), z: LAND + height - 2.85,
    width: 6.5, depth: 4.0, height: .9, color: '#fff1bc', start: .75, yaw, emissive: true });
}

function buildEventProps(track, scene) {
  const { event, layout } = track;
  for (const tree of layout.forest) addEventTree(scene, tree);
  for (const stand of layout.stands) addStand(track, scene, stand);
  for (const building of layout.buildings) addRegionalBuilding(scene, building, event.architecture, event.time === 'night');
  for (const lamp of layout.lamps) addEventLamp(scene, lamp);
  if (layout.water) {
    const { x0, x1, y0, y1 } = layout.water;
    if (x0 > 0) {
      for (let y = y0 + 170; y < y1 - 130; y += 273) {
        addBoat(scene, x0 + Math.min(154, (x1 - x0) / 2), y, Math.PI / 2, 1 + y % 80 / 100, .711);
      }
    } else {
      for (let x = x0 + 150; x < x1 - 130; x += 245) {
        addBoat(scene, x, y0 + Math.min(156, (y1 - y0) / 2), 0, 1 + x % 85 / 100, .712);
      }
    }
  }
  addScreens(track, scene);
}

export function buildProps(track, scene) {
  if (track.event.id !== 'rio') {
    buildEventProps(track, scene);
    return;
  }
  const { forest, stands, buildings } = track.layout;
  for (const tree of forest) addTree(scene, tree);
  for (const stand of stands) addStand(track, scene, stand);
  buildings.forEach((building, index) => {
    if (building.kind === 'pit') addPit(scene, building, index);
    else addFacility(scene, building);
  });
  for (const [distance, label] of [[240, '150'], [350, '100'], [440, '50']]) {
    addDistanceBoard(scene, track, distance, label);
  }
  const random = randomFrom(33143);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      if ((row + col) % 4 === 1) continue;
      addBoat(scene, 1860 + col * 63, 783 + row * 105, (random() - .5) * .23, .69 + random() * .38, .646 + row * .007);
    }
  }
  addBoat(scene, 1880, 730, .14, 1.28, .669);
  addBoat(scene, 2057, 739, -.16, 1.44, .674);
  addBoat(scene, 2148, 975, .12, 1.27, .681);
  addScreens(track, scene);
}
