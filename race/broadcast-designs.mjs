const WIDTH = 576;
const HEIGHT = 192;

const VENUES = Object.freeze({
  rio: {
    title: 'RIO COAST', subtitle: 'BRAZIL • ATLANTIC GP',
    color: '#65e6bd', base: '#0b2f41', panel: '#115157', deep: '#071923',
    light: '#ffd371', mid: '#269787', motif: 'coast',
  },
  sakhir: {
    title: 'SAKHIR', subtitle: 'BAHRAIN • DESERT GP',
    color: '#ffc176', base: '#3d2128', panel: '#6b343f', deep: '#221620',
    light: '#ffcb71', mid: '#ce674b', motif: 'dunes',
  },
  suzuka: {
    title: 'SUZUKA', subtitle: 'JAPAN • BLOSSOM GP',
    color: '#ffaec7', base: '#392744', panel: '#582d4b', deep: '#201a33',
    light: '#ffd4e4', mid: '#ed749b', motif: 'blossom',
  },
  shanghai: {
    title: 'SHANGHAI', subtitle: 'CHINA • SPIRAL NIGHT GP',
    color: '#8df4ff', base: '#132c54', panel: '#1a3966', deep: '#0b1839',
    light: '#a5f7ff', mid: '#5271f1', motif: 'skyline',
  },
  'monte-carlo': {
    title: 'MONTE CARLO', subtitle: 'MONACO • HARBOR GP',
    color: '#ffad91', base: '#4a3034', panel: '#783e46', deep: '#281c2c',
    light: '#ffd19d', mid: '#d86856', motif: 'harbor',
  },
  spa: {
    title: 'SPA ARDENNES', subtitle: 'BELGIUM • FOREST GP',
    color: '#ffd77e', base: '#28392b', panel: '#474f30', deep: '#171f1a',
    light: '#ffd68a', mid: '#d5783f', motif: 'forest',
  },
  monza: {
    title: 'MONZA', subtitle: 'ITALY • PARK GP',
    color: '#ff9a9e', base: '#30252d', panel: '#4e3038', deep: '#191f29',
    light: '#fff1db', mid: '#ff656c', motif: 'speed',
  },
  'marina-bay': {
    title: 'MARINA BAY', subtitle: 'SINGAPORE • NIGHT GP',
    color: '#b7b3ff', base: '#262653', panel: '#303a70', deep: '#15152f',
    light: '#e1c9ff', mid: '#6596fa', motif: 'marina',
  },
});

function themeFor(event) {
  return VENUES[event?.id] ?? VENUES.rio;
}

export function venueDesign(event) {
  const { title, subtitle, color } = themeFor(event);
  return { title, subtitle, color, image: '' };
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function rect(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function circle(ctx, color, x, y, radius) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawCoast(ctx, theme) {
  circle(ctx, theme.light, 97, 47, 27);
  polygon(ctx, theme.deep, [[10, 99], [28, 83], [51, 82], [68, 50], [85, 54], [107, 83], [126, 79], [153, 96], [153, 127], [10, 127]]);
  polygon(ctx, theme.mid, [[10, 105], [37, 96], [59, 99], [87, 92], [112, 98], [153, 92], [153, 132], [10, 132]]);
  polygon(ctx, theme.color, [[11, 111], [43, 105], [65, 109], [92, 102], [118, 105], [152, 99], [152, 106], [118, 112], [92, 110], [64, 117], [43, 113], [11, 119]]);
}

function drawDunes(ctx, theme) {
  circle(ctx, theme.light, 109, 43, 27);
  polygon(ctx, '#9a4a46', [[10, 105], [31, 98], [61, 73], [89, 55], [115, 63], [148, 95], [153, 137], [10, 137]]);
  polygon(ctx, theme.mid, [[11, 117], [40, 98], [74, 81], [104, 72], [124, 76], [153, 100], [153, 128], [11, 128]]);
  polygon(ctx, theme.light, [[11, 124], [50, 101], [89, 88], [121, 88], [153, 98], [153, 105], [119, 99], [85, 100], [52, 112], [26, 127]]);
  polygon(ctx, theme.deep, [[12, 140], [52, 123], [83, 116], [122, 116], [153, 112], [153, 142], [12, 142]]);
}

function drawBlossom(ctx, theme) {
  polygon(ctx, theme.deep, [[10, 133], [47, 94], [77, 120], [102, 92], [153, 122], [153, 144], [10, 144]]);
  for (const [x, y, r] of [[79, 69, 21], [118, 36, 10], [48, 112, 8]]) {
    for (let index = 0; index < 5; index++) {
      const angle = Math.PI * 2 * index / 5 - Math.PI / 2;
      circle(ctx, index % 2 === 0 ? theme.light : theme.mid, x + Math.cos(angle) * r, y + Math.sin(angle) * r, r * .76);
    }
    circle(ctx, '#ffe1ad', x, y, r * .34);
  }
  polygon(ctx, theme.color, [[96, 102], [100, 94], [115, 92], [110, 103]]);
}

function drawSkyline(ctx, theme) {
  rect(ctx, theme.mid, 116, 25, 18, 3);
  rect(ctx, theme.light, 111, 43, 3, 3);
  rect(ctx, theme.color, 22, 43, 5, 5);
  polygon(ctx, '#5377ae', [[15, 123], [15, 93], [31, 93], [31, 77], [47, 77], [47, 98], [59, 98], [59, 123]]);
  polygon(ctx, theme.mid, [[94, 123], [94, 94], [103, 94], [103, 70], [119, 70], [119, 56], [139, 59], [139, 94], [151, 94], [151, 123]]);
  rect(ctx, theme.light, 75, 14, 3, 22);
  rect(ctx, theme.mid, 73, 39, 7, 83);
  circle(ctx, theme.color, 76, 51, 12);
  circle(ctx, theme.light, 76, 90, 18);
  rect(ctx, theme.base, 59, 87, 35, 4);
  rect(ctx, theme.mid, 12, 125, 140, 6);
  for (const x of [20, 34, 44, 104, 115, 128, 140]) rect(ctx, theme.color, x, 108, 3, 6);
}

function drawHarbor(ctx, theme) {
  circle(ctx, theme.light, 120, 41, 26);
  polygon(ctx, '#6f4250', [[12, 107], [36, 89], [61, 77], [83, 73], [111, 90], [152, 93], [151, 130], [12, 130]]);
  for (const [x, y, w] of [[13, 86, 17], [31, 69, 22], [55, 82, 16]]) {
    rect(ctx, theme.light, x, y, w, 119 - y);
    polygon(ctx, theme.mid, [[x - 3, y], [x + w / 2, y - 11], [x + w + 3, y]]);
    rect(ctx, theme.base, x + 5, y + 9, 4, 8);
  }
  polygon(ctx, '#42728a', [[10, 121], [152, 120], [152, 143], [10, 143]]);
  polygon(ctx, theme.light, [[79, 116], [111, 66], [141, 116]]);
  polygon(ctx, '#ff836b', [[104, 82], [104, 115], [83, 115]]);
  polygon(ctx, theme.color, [[69, 120], [152, 120], [140, 129], [80, 129]]);
}

function drawForest(ctx, theme) {
  polygon(ctx, '#a26b45', [[11, 115], [40, 78], [62, 94], [95, 48], [153, 106], [153, 139], [11, 139]]);
  polygon(ctx, '#d29160', [[73, 80], [95, 48], [120, 72], [98, 65], [89, 80], [86, 73]]);
  for (const [x, y, size, color] of [[33, 111, 24, '#7b985f'], [68, 121, 29, theme.mid], [115, 121, 32, '#92aa70'], [134, 131, 21, theme.light]]) {
    rect(ctx, theme.deep, x - 3, y - 7, 6, 22);
    polygon(ctx, color, [[x, y - size * 1.74], [x + size * .46, y - size * .78], [x + size * .27, y - size * .78], [x + size * .66, y], [x - size * .66, y], [x - size * .27, y - size * .78], [x - size * .46, y - size * .78]]);
  }
  polygon(ctx, theme.light, [[13, 141], [53, 132], [79, 133], [111, 140], [153, 134], [153, 141], [108, 146], [62, 139], [13, 147]]);
}

function drawSpeed(ctx, theme) {
  for (const [y, color] of [[41, '#55b488'], [66, theme.light], [91, theme.mid]]) {
    polygon(ctx, color, [[48, y], [151, y], [135, y + 16], [33, y + 16]]);
  }
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      if ((row + column) % 2 === 0) {
        polygon(ctx, theme.light, [[35 + column * 17 - row * 5, 105 + row * 12], [52 + column * 17 - row * 5, 105 + row * 12], [47 + column * 17 - row * 5, 117 + row * 12], [30 + column * 17 - row * 5, 117 + row * 12]]);
      }
    }
  }
  polygon(ctx, theme.mid, [[92, 121], [140, 121], [126, 134], [78, 134]]);
}

function drawMarina(ctx, theme) {
  circle(ctx, '#8469bf', 108, 41, 27);
  for (const [x, top, w] of [[28, 56, 23], [65, 51, 22], [103, 58, 22]]) {
    polygon(ctx, theme.mid, [[x, 122], [x + 5, top], [x + w, top], [x + w + 4, 122]]);
    for (let y = 72; y < 116; y += 11) rect(ctx, theme.light, x + 9, y, 8, 3);
  }
  polygon(ctx, theme.light, [[17, 43], [49, 41], [65, 34], [126, 38], [147, 45], [132, 55], [38, 55]]);
  for (const [x, y, w] of [[16, 127, 43], [79, 127, 67], [37, 137, 32], [109, 138, 39]]) rect(ctx, theme.color, x, y, w, 3);
}

const MOTIFS = {
  coast: drawCoast, dunes: drawDunes, blossom: drawBlossom, skyline: drawSkyline,
  harbor: drawHarbor, forest: drawForest, speed: drawSpeed, marina: drawMarina,
};

function cover(ctx, image) {
  const sourceW = image.naturalWidth ?? image.width;
  const sourceH = image.naturalHeight ?? image.height;
  if (!sourceW || !sourceH) return;
  const scale = Math.max(WIDTH / sourceW, HEIGHT / sourceH);
  const w = sourceW * scale;
  const h = sourceH * scale;
  ctx.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
}

function text(ctx, value, x, y, limit, size, headline) {
  if (!value) return;
  const family = headline ? ' "Chakra Petch", "Arial Black", system-ui, sans-serif' : ' system-ui, sans-serif';
  const style = headline ? 'italic 700 ' : '750 ';
  ctx.font = `${style}${size}px${family}`;
  const fitted = Math.min(size, size * limit / Math.max(ctx.measureText(value).width, 1));
  ctx.font = `${style}${fitted}px${family}`;
  ctx.fillText(value, x, y, limit);
}

export function drawBroadcast(canvas, content = {}, image, event) {
  const theme = themeFor(event);
  const ctx = canvas.getContext('2d');
  const title = content.title ?? theme.title;
  const subtitle = content.subtitle ?? theme.subtitle;
  const color = content.color ?? theme.color;
  ctx.save();
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  rect(ctx, theme.deep, 0, 0, WIDTH, HEIGHT);

  if (image) {
    cover(ctx, image);
    if (title || subtitle) {
      const shade = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      shade.addColorStop(0, '#080f20af');
      shade.addColorStop(1, '#080f20e0');
      rect(ctx, shade, 0, 0, WIDTH, HEIGHT);
    }
  } else {
    polygon(ctx, theme.base, [[128, 0], [WIDTH, 0], [WIDTH, 169], [87, 169]]);
    polygon(ctx, theme.panel, [[0, 0], [194, 0], [148, HEIGHT], [0, HEIGHT]]);
    polygon(ctx, theme.deep, [[181, 0], [193, 0], [147, HEIGHT], [135, HEIGHT]]);
    ctx.globalAlpha = .44;
    for (let x = 227; x <= 542; x += 35) rect(ctx, theme.light, x, 24, 15, 2);
    for (let x = 461; x < WIDTH; x += 24) {
      polygon(ctx, theme.panel, [[x, 167], [x + 12, 167], [x + 45, 38], [x + 33, 38]]);
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(6, 15);
    MOTIFS[theme.motif](ctx, theme);
    ctx.restore();
  }

  rect(ctx, color, 0, 0, WIDTH, 6);
  rect(ctx, color, 0, HEIGHT - 6, WIDTH, 6);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const textX = image ? 30 : 192;
  const available = WIDTH - textX - 26;
  ctx.fillStyle = '#fffbf6';
  text(ctx, title, textX, subtitle ? 88 : 97, available, image ? 66 : 62, true);
  if (subtitle) {
    if (title) rect(ctx, color, textX, 118, image ? 53 : 46, 4);
    ctx.fillStyle = color;
    text(ctx, subtitle, textX, title ? 145 : 96, available, 24, false);
  }
  ctx.restore();
}
