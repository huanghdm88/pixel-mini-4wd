// Playable closed routes adapted from the supplied race calendar silhouettes.
// Each alternate event has its own scale, landmarks and starting straight.
const rioRoute = [
  [1273,1900],[1252,1700],[1222,1430],[1175,1300],[1100,1160],
  [1075,1010],[1100,890],[1160,800],[1285,670],[1350,531],
  [1378,404],[1310,309],[1174,265],[1020,246],[890,246],
  [812,278],[780,356],[812,434],[890,466],[1010,466],
  [1090,480],[1130,520],[1135,585],[1095,650],[1005,720],
  [930,797],[908,913],[882,995],[794,1054],[770,1114],
  [790,1180],[873,1252],[933,1369],[960,1519],[948,1636],
  [883,1734],[765,1812],[646,1901],[553,2020],[513,2175],
  [528,2312],[602,2432],[731,2523],[902,2570],[1090,2570],
  [1230,2517],[1302,2417],[1310,2260],[1285,2010],
];

const events = [
  {
    id: 'rio', name: 'Rio Coast', country: 'Brazil', code: 'BRA', time: 'day', kind: 'Coastal',
    description: 'A tropical shoreline circuit with a long pit straight and a forest hairpin.',
    accent: '#60e2c5', grass: '#537738', gravel: '#d9b778',
    climate: 'tropical', architecture: 'coast', width: 2200, height: 2900, roadHalf: 58,
    points: rioRoute,
  },
  {
    id: 'sakhir', name: 'Sakhir Desert', country: 'Bahrain', code: 'BHR', time: 'dusk', kind: 'Desert',
    description: 'Long straights and tightening turns among palms and sandstone pavilions.',
    accent: '#ffae71', grass: '#977046', gravel: '#cf9b61',
    climate: 'desert', architecture: 'gulf', width: 3100, height: 2850, roadHalf: 55,
    route: [[47,78],[62,78],[77,78],[83,76],[84,72],[80,66],[73,57],[67,47],[62,41],
      [58,44],[56,49],[58,54],[64,58],[70,62],[70,66],[64,69],[51,68],[40,68],[33,66],
      [34,62],[39,59],[46,59],[49,57],[48,53],[43,49],[35,47],[31,39],[27,34],[23,31],[20,32],[19,35],
      [19,43],[17,55],[15,68],[16,75],[24,78],[33,78]],
  },
  {
    id: 'suzuka', name: 'Suzuka Esses', country: 'Japan', code: 'JPN', time: 'day', kind: 'Technical',
    description: 'Linked S-curves, flowering groves and low timber pit buildings.',
    accent: '#ff9fc2', grass: '#507e55', gravel: '#c9b98f',
    climate: 'spring', architecture: 'japan', width: 3300, height: 2800, roadHalf: 52,
    route: [[30,72],[21,68],[16,61],[16,55],[20,52],[27,56],[34,59],[40,57],[42,51],[40,46],
      [34,43],[27,41],[24,36],[25,31],[30,29],[36,32],[45,38],[53,39],[57,34],[58,27],
      [63,22],[68,22],[72,27],[72,34],[76,40],[84,46],[87,54],[85,61],[80,63],
      [74,61],[68,53],[62,49],[58,53],[58,59],[53,65],[47,71],[39,74]],
  },
  {
    id: 'shanghai', name: 'Shanghai Spiral', country: 'China', code: 'CHN', time: 'night', kind: 'Technical',
    description: 'A tightening spiral and a fast back straight under cool city lights.',
    accent: '#71e2ff', grass: '#456250', gravel: '#8b8d75',
    climate: 'formal', architecture: 'china', width: 3200, height: 2850, roadHalf: 53,
    route: [[45,78],[61,78],[76,78],[84,77],[85,73],[80,69],[72,69],[63,69],[53,68],
      [49,65],[49,60],[54,57],[56,52],[52,45],[50,38],[54,32],[65,30],[74,31],[78,28],
      [74,24],[66,22],[54,22],[42,24],[38,22],[36,18],[32,15],[27,15],[23,20],[23,25],[27,30],
      [32,31],[34,35],[31,40],[27,50],[24,60],[20,69],[16,74],[16,77],[20,79],[24,80],[28,79],[35,78]],
  },
  {
    id: 'monte-carlo', name: 'Monte Carlo Harbor', country: 'Monaco', code: 'MCO', time: 'dusk', kind: 'Street',
    description: 'A harbor sprint past terracotta balconies and a tight hillside hairpin.',
    accent: '#ff9273', grass: '#6f815f', gravel: '#cbc2a2',
    climate: 'mediterranean', architecture: 'monaco', width: 3100, height: 2650, roadHalf: 49,
    route: [[33,64],[26,65],[19,67],[16,64],[16,59],[20,52],[22,46],[22,39],[26,32],
      [30,26],[35,25],[40,30],[49,34],[58,39],[65,40],[70,36],[71,30],[73,26],[79,23],
      [84,24],[86,29],[87,34],[85,39],[82,43],[77,49],[70,53],[63,54],[55,51],[47,48],
      [41,44],[34,40],[31,42],[31,47],[34,52],[39,53],[46,54],[48,58],[43,61]],
  },
  {
    id: 'spa', name: 'Spa Ardennes', country: 'Belgium', code: 'BEL', time: 'day', kind: 'Forest',
    description: 'Fast sweeps in an autumn forest with ridge-line terraces and stone lodges.',
    accent: '#ffc45f', grass: '#5c7149', gravel: '#b2a486',
    climate: 'autumn', architecture: 'belgium', width: 3300, height: 2850, roadHalf: 56,
    route: [[33,56],[24,62],[16,65],[15,61],[21,55],[29,49],[37,43],[46,37],[56,31],[67,26],
      [77,23],[83,23],[88,21],[91,25],[90,31],[87,33],[82,31],[76,32],[69,35],[66,40],[67,46],
      [72,50],[78,52],[80,57],[77,62],[78,68],[83,72],[83,76],[78,79],[73,78],[68,74],
      [66,67],[62,62],[56,60],[51,61],[46,64],[43,63],[41,57]],
  },
  {
    id: 'monza', name: 'Monza Park', country: 'Italy', code: 'ITA', time: 'day', kind: 'Speed',
    description: 'Long parkland straights, late braking and shaded Lombardy courtyards.',
    accent: '#fa8589', grass: '#658248', gravel: '#d2ba8a',
    climate: 'cypress', architecture: 'italy', width: 3300, height: 2700, roadHalf: 56,
    route: [[51,73],[65,73],[78,73],[86,72],[89,68],[87,64],[82,63],[72,63],[61,63],[57,59],
      [53,58],[49,54],[44,51],[39,46],[34,41],[30,36],[27,29],[22,25],[17,26],[14,31],[16,37],
      [20,41],[20,46],[19,50],[21,54],[23,56],[24,61],[24,66],[28,72],[34,74],[41,73]],
  },
  {
    id: 'marina-bay', name: 'Marina Bay', country: 'Singapore', code: 'SGP', time: 'night', kind: 'Street',
    description: 'A floodlit waterfront street race framed by palms, towers and the harbor.',
    accent: '#8f9dff', grass: '#3e6458', gravel: '#84928a',
    climate: 'palm', architecture: 'singapore', width: 3150, height: 2850, roadHalf: 51,
    route: [[48,62],[60,62],[73,62],[82,61],[85,55],[85,44],[84,32],[81,23],[77,21],[74,23],
      [76,33],[76,43],[73,48],[67,49],[59,47],[51,43],[44,38],[38,36],[31,34],[26,37],
      [21,47],[17,55],[14,64],[18,73],[23,78],[27,73],[29,62],[32,55],[36,53],[40,56],[44,60]],
  },
];

export const EVENTS = Object.freeze(events.map((event, index) => {
  const { route, points, ...details } = event;
  const controls = points ?? route.map(([x, y]) => [x * event.width / 100, y * event.height / 100]);
  return Object.freeze({
    ...details,
    controls: Object.freeze(controls.map(point => Object.freeze(point))),
    seed: 91737 + index * 4681,
    round: index + 1,
    laps: 3,
  });
}));
