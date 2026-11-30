import { EVENTS } from './circuits.mjs';

/* Original procedural circuit, hand traced from the supplied aerial reference.
 * World coordinates remain unsquashed. The game camera owns the projection. */
const mod=(x,n)=>((x%n)+n)%n;
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function rng(seed=91737){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}

export function createTrack(eventId = 'rio') {
  const event = EVENTS.find(entry => entry.id === eventId) ?? EVENTS[0];
  const { width, height, roadHalf, controls } = event;
  const dense=[];
  for(let i=0;i<controls.length;i++){
    const a=controls[mod(i-1,controls.length)],b=controls[i],c=controls[(i+1)%controls.length],d=controls[(i+2)%controls.length];
    const steps=Math.max(12,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/3));
    for(let j=0;j<steps;j++){
      const t=j/steps,t2=t*t,t3=t2*t;
      const point={x:.5*((2*b[0])+(-a[0]+c[0])*t+(2*a[0]-5*b[0]+4*c[0]-d[0])*t2+(-a[0]+3*b[0]-3*c[0]+d[0])*t3),y:.5*((2*b[1])+(-a[1]+c[1])*t+(2*a[1]-5*b[1]+4*c[1]-d[1])*t2+(-a[1]+3*b[1]-3*c[1]+d[1])*t3)};
      if(!dense.length||Math.hypot(point.x-dense.at(-1).x,point.y-dense.at(-1).y)>1)dense.push(point);
    }
  }
  const roundApex = event.id === 'sakhir' || event.id === 'shanghai' ? 87 : event.id === 'spa' ? 68 : 58;
  const samples = event.id === 'rio' ? dense : smoothRoute(dense, roundApex);
  let length=0;
  for(let i=0;i<samples.length;i++){
    const p=samples[i],q=samples[(i+1)%samples.length];
    p.distance=length;p.s=length;p.segmentLength=Math.hypot(q.x-p.x,q.y-p.y);p.angle=Math.atan2(q.y-p.y,q.x-p.x);length+=p.segmentLength;
  }
  for(let i=0;i<samples.length;i++){
    const before=samples[mod(i-3,samples.length)],after=samples[(i+3)%samples.length];
    const da=Math.atan2(Math.sin(after.angle-before.angle),Math.cos(after.angle-before.angle));
    samples[i].curvature=da/Math.max(1,Math.hypot(after.x-before.x,after.y-before.y));
  }
  function at(distance){
    const s=mod(distance,length);let lo=0,hi=samples.length-1;
    while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(samples[mid].distance<=s)lo=mid;else hi=mid-1;}
    const a=samples[lo],b=samples[(lo+1)%samples.length],t=clamp((s-a.distance)/a.segmentLength,0,1);
    return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),angle:a.angle,curvature:lerp(a.curvature,b.curvature,t),distance:s,s};
  }
  // Grid accelerates on-track projection while preserving exact segment distances.
  const cell=150,grid=new Map();
  for(let i=0;i<samples.length;i++){
    const a=samples[i],b=samples[(i+1)%samples.length];
    const x0=Math.floor(Math.min(a.x,b.x)/cell),x1=Math.floor(Math.max(a.x,b.x)/cell),y0=Math.floor(Math.min(a.y,b.y)/cell),y1=Math.floor(Math.max(a.y,b.y)/cell);
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const key=x+','+y;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(i);}
  }
  function nearest(x,y){
    const gx=Math.floor(x/cell),gy=Math.floor(y/cell),ids=new Set();
    for(let xx=gx-2;xx<=gx+2;xx++)for(let yy=gy-2;yy<=gy+2;yy++)for(const i of grid.get(xx+','+yy)||[])ids.add(i);
    const candidates=ids.size?ids:samples.keys();let best=Infinity,result=null;
    for(const i of candidates){
      const a=samples[i],b=samples[(i+1)%samples.length],dx=b.x-a.x,dy=b.y-a.y,t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy),0,1),px=a.x+dx*t,py=a.y+dy*t,d2=(x-px)**2+(y-py)**2;
      if(d2<best){best=d2;const offset=(x-px)*-Math.sin(a.angle)+(y-py)*Math.cos(a.angle);result={distance:mod(a.distance+t*a.segmentLength,length),offset,x:px,y:py,angle:a.angle,distanceToRoad:Math.sqrt(d2),curvature:a.curvature};}
    }
    return result;
  }

  const bounds = samples.reduce((box, point) => ({
    minX: Math.min(box.minX, point.x), maxX: Math.max(box.maxX, point.x),
    minY: Math.min(box.minY, point.y), maxY: Math.max(box.maxY, point.y),
  }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
  const route = { event, bounds, length, roadHalf, width, height, samples, at, nearest };
  if (event.id !== 'rio') return { ...route, ...buildEventLayout(route) };

  const random=rng(),trees=[],buildings=[],stands=[];
  const gantryPoint = at(28);
  const screens=[
    {id:'start-gantry',x:gantryPoint.x,y:gantryPoint.y,width:162,height:46,z:24,gantry:true},
    {id:'pit-live',x:1453,y:1363,width:180,height:92,z:32,label:'LIVE RACE'},
    {id:'forest-live',x:730,y:1640,width:166,height:84,z:26,label:'LIVE RACE'},
    {id:'north-west',x:846,y:164,width:156,height:72,z:24},
    {id:'north-live',x:1065,y:140,width:174,height:80,z:28},
    {id:'north-east',x:1292,y:172,width:156,height:72,z:24},
    {id:'south-live',x:995,y:2783,width:184,height:90,z:28,label:'LIVE RACE'}
  ];
  // Rectangles reserve the reference paddock, marina, kart track and access roads.
  const clearRect=(x,y)=>
    (x>1335&&x<1775&&y>1190&&y<2620)||
    (x>1190&&x<1735&&y>780&&y<1190)||
    (x>1730&&y>630&&y<1270)||
    (x>1050&&x<1195&&y>1320&&y<1980);
  for(let y=170;y<height-90;y+=34)for(let x=65;x<width-65;x+=34){
    const xx=x+(random()-.5)*29,yy=y+(random()-.5)*29;
    if(isWater(xx,yy)||clearRect(xx,yy)||nearest(xx,yy).distanceToRoad<roadHalf+34||screens.some(s=>Math.abs(xx-s.x)<s.width*.67&&Math.abs(yy-s.y)<120))continue;
    if(random()<.11)continue;
    trees.push({x:xx,y:yy,r:15+random()*12,height:24+random()*17,tone:Math.floor(random()*4),seed:random()});
  }
  // Grandstands follow the outer side of both end hairpins and the pit-straight infield.
  for(let s=0;s<length;s+=112){
    const p=at(s);
    if((p.y<550&&p.x>730&&p.curvature<-.0005)||(p.y>2280&&p.curvature<-.0005)){
      const n=135;stands.push({x:p.x-Math.sin(p.angle)*n,y:p.y+Math.cos(p.angle)*n,angle:p.angle,width:105,depth:48,z:28,seed:s});
    }
  }
  for(let y=1390;y<1900;y+=113)stands.push({x:1110+(y-1390)*.075,y,angle:-Math.PI/2,width:105,depth:48,z:31,seed:y});
  for(let y=1510;y<2270;y+=170)buildings.push({x:1405+(y-1510)*.075,y,width:139,depth:147,z:56,roof:'blue',kind:'pit'});
  buildings.push({x:1595,y:1480,width:164,depth:179,z:69,roof:'white',kind:'medical'});
  buildings.push({x:1518,y:2440,width:142,depth:161,z:49,roof:'white',kind:'timing'});
  buildings.push({x:1667,y:2050,width:115,depth:208,z:48,roof:'white',kind:'paddock'});
  // Remove trees where grandstands occupy their fixed, known footprint.
  const forest=trees.filter(t=>!stands.some(s=>Math.hypot(t.x-s.x,t.y-s.y)<84)&&!buildings.some(b=>Math.abs(t.x-b.x)<b.width/2+30&&Math.abs(t.y-b.y)<b.depth/2+35));
  function isWater(x,y){
    return y<102+25*Math.sin(x*.0035)||(x>1950+75*Math.sin(y*.005)&&y<740)||(x>1745&&y>680&&y<1150);
  }

  return { ...route, screens, layout: { forest, stands, buildings } };
}

// Fill cleared plots beside each circuit without placing fixtures in its runoff.
function buildEventLayout(track) {
  const { event, length, roadHalf, width, height, bounds, at, nearest } = track;
  const random = rng(event.seed);
  const occupied = [];
  const forest = [];
  const stands = [];
  const buildings = [];
  const lamps = [];
  const hills = [];
  const water = event.architecture === 'monaco'
    ? { x0: 0, x1: width, y0: bounds.maxY + roadHalf + 70, y1: height }
    : event.architecture === 'singapore'
      ? { x0: bounds.maxX + roadHalf + 59, x1: width, y0: 0, y1: height }
      : null;

  function inWater(x, y, margin = 0) {
    return water && x > water.x0 - margin && x < water.x1 + margin &&
      y > water.y0 - margin && y < water.y1 + margin;
  }

  function offset(point, lateral) {
    return { x: point.x - Math.sin(point.angle) * lateral, y: point.y + Math.cos(point.angle) * lateral };
  }

  function clear(x, y, radius, gap = 9) {
    if (x < radius + 12 || x > width - radius - 12 || y < radius + 12 || y > height - radius - 12 ||
      inWater(x, y, radius + 18) || nearest(x, y).distanceToRoad < roadHalf + radius + 22) return false;
    return occupied.every(lot => Math.hypot(x - lot.x, y - lot.y) > radius + lot.radius + gap);
  }

  function claim(x, y, radius) {
    occupied.push({ x, y, radius });
    return { x, y };
  }

  function trackside(station, radius, margin, side, distance = 130) {
    const point = at(station);
    for (const amount of [distance, distance + 42, distance + 82, distance + 135]) {
      for (const direction of [side, -side]) {
        const { x, y } = offset(point, direction * (amount + margin));
        if (clear(x, y, radius)) return { ...claim(x, y, radius), angle: point.angle, side: direction };
      }
    }
    return null;
  }

  const pit = [];
  const pitSide = event.architecture === 'monaco' ? -1 : 1;
  for (const distance of [-230, -70, 100, 270]) {
    const lot = trackside(distance, 60, 7, pitSide, 178);
    if (!lot) continue;
    buildings.push({ ...lot, width: 88, depth: 98, height: 35 + random() * 22, pit: true, seed: random() });
    pit.push(lot);
  }

  for (const distance of [-125, 40, length * .28, length * .47, length * .62, length * .81]) {
    const lot = trackside(distance, 48, 0, -pitSide);
    if (lot) stands.push({ ...lot, width: 82, depth: 35, z: 24, seed: distance });
  }

  const start = at(28);
  const screens = [{
    id: 'start-gantry', x: start.x, y: start.y,
    width: roadHalf * 2.63, height: 46, z: 24, gantry: true,
  }];
  for (let index = 0; index < 6; index++) {
    const station = length * (.085 + index * .146);
    const side = index % 2 ? -1 : 1;
    let lot;
    for (const shift of [0, 62, -62, 125, -125, 195, -195]) {
      lot = trackside(station + shift, 78, 5, side, 157);
      if (lot) break;
    }
    for (let alternative = 0; !lot && alternative < 20; alternative++) {
      lot = trackside(length * (alternative + .57) / 20, 78, 0, side, 168);
    }
    if (lot) screens.push({
      id: `event-board-${index + 1}`, ...lot,
      yaw: lot.angle + Math.PI / 2 + (lot.side > 0 ? Math.PI : 0),
      width: index % 2 ? 136 : 149, height: 58, z: 24,
    });
  }

  const townDensity = ['china', 'monaco', 'singapore'].includes(event.architecture) ? 33 : 15;
  for (let index = 0, placed = 0; index < 100 && placed < townDensity; index++) {
    const station = length * random();
    const radius = 47 + random() * 23;
    const lot = trackside(station, radius, 15, index % 2 ? pitSide : -pitSide, 210 + random() * 165);
    if (!lot) continue;
    const city = ['china', 'monaco', 'singapore'].includes(event.architecture);
    buildings.push({
      ...lot, width: radius * (1 + random() * .36), depth: radius * (1 + random() * .21),
      height: (city ? 43 : 24) + random() * (city ? 96 : 31), seed: random(),
      landmark: placed === 0 && ['china', 'singapore'].includes(event.architecture),
    });
    placed++;
  }

  if (event.time !== 'day') {
    for (let station = 110; station < length; station += event.time === 'night' ? 191 : 286) {
      const lot = trackside(station, 9, 0, 1, roadHalf + 35);
      if (lot) lamps.push({ ...lot, height: 49 + random() * 12 });
    }
  }

  const hilly = ['desert', 'autumn', 'mediterranean'].includes(event.climate);
  if (hilly) {
    for (let index = 0; index < 80 && hills.length < 14; index++) {
      const x = 140 + random() * (width - 280);
      const y = 140 + random() * (height - 280);
      const radius = 52 + random() * 87;
      if (nearest(x, y).distanceToRoad < roadHalf + radius + 100 || !clear(x, y, radius)) continue;
      hills.push({ ...claim(x, y, radius), radius, height: 21 + random() * 44 });
    }
  }

  const urban = ['formal', 'palm', 'mediterranean'].includes(event.climate);
  const spacing = event.climate === 'desert' ? 84 : urban ? 67 : event.climate === 'spring' ? 56 : 51;
  for (let y = 43; y < height - 35; y += spacing) {
    for (let x = 43; x < width - 35; x += spacing) {
      const xx = x + (random() - .5) * spacing * .66;
      const yy = y + (random() - .5) * spacing * .66;
      if (inWater(xx, yy, 18) || occupied.some(lot => Math.hypot(xx - lot.x, yy - lot.y) < lot.radius + 21)) continue;
      const routeDist = nearest(xx, yy).distanceToRoad;
      if (routeDist < roadHalf + 55 || random() > (routeDist < 178 ? .87 : urban ? .43 : .71)) continue;
      if (event.climate === 'desert' && Math.sin(xx / 143) + Math.cos(yy / 173) < .75) continue;
      forest.push({ x: xx, y: yy, r: 12 + random() * 15, height: 20 + random() * 25,
        tone: Math.floor(random() * 4), seed: random(), climate: event.climate });
    }
  }
  return { screens, layout: { forest, stands, buildings, lamps, hills, water, pit } };
}

// Sample the spline evenly before rounding tight apexes with a distance-based
// filter. The same result drives the road mesh, start grid and simulation.
function smoothRoute(points, radius) {
  const cumulative = [0];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    cumulative.push(cumulative[i] + Math.hypot(a.x - b.x, a.y - b.y));
  }
  const length = cumulative.at(-1);
  const size = Math.ceil(length / 3);
  let segment = 0;
  let samples = Array.from({ length: size }, (_, i) => {
    const distance = length * i / size;
    while (cumulative[segment + 1] <= distance) segment++;
    const t = (distance - cumulative[segment]) / (cumulative[segment + 1] - cumulative[segment]);
    const a = points[segment], b = points[(segment + 1) % points.length];
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
  });
  const window = Math.max(2, Math.round(radius * size / length));
  for (let pass = 0; pass < 2; pass++) {
    samples = samples.map((_, index) => {
      let x = 0, y = 0;
      for (let offset = -window; offset <= window; offset++) {
        const point = samples[mod(index + offset, size)];
        x += point.x;
        y += point.y;
      }
      return { x: x / (window * 2 + 1), y: y / (window * 2 + 1) };
    });
  }
  return samples;
}
