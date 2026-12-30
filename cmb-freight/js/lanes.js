/* Usual lanes from Colombo, as [longitude, latitude] points that keep to the water. Sea distances follow the points; air is the great circle. */
export const HOME = [79.84, 6.95];
const RED_SEA = [[78.2, 6.7], [73, 8.4], [60, 12], [51.6, 12.7], [45, 12.1], [43.3, 12.6], [41, 16], [38, 20.5], [34.6, 26.6], [32.6, 29.7], [32.4, 31.5]], MED = [...RED_SEA, [25, 33.7], [15, 36], [11, 37.7], [3, 37.3], [-2, 36.2], [-5.6, 35.95], [-9.4, 36.6]], EAST = [[79.9, 5.7], [82, 5.6], [94.5, 6.1], [97.8, 5.3], [100.6, 3], [103.2, 1.2]], CHINA = [...EAST, [104.4, 1.4], [106, 4], [111, 10.5], [116, 18.5], [120, 24.2], [122.4, 29.5]];
export const PORTS = [
  { place: 'Rotterdam', at: [4.1, 52], via: [...MED, [-9.9, 39], [-9.9, 43.6], [-5.6, 48.7], [-1, 50], [1.6, 51.1]], note: 'through Suez' },
  { place: 'New York', at: [-74, 40.6], via: [...MED, [-40, 40.6], [-68, 40.4]], note: 'through Suez' },
  { place: 'Dubai', at: [55.1, 25.1], via: [[78.2, 6.7], [75, 8.6], [62.5, 21], [59.4, 25], [56.7, 26.4]] },
  { place: 'Mumbai', at: [72.8, 18.9], via: [[78.2, 6.7], [76, 8], [73.4, 13]] },
  { place: 'Chittagong', at: [91.7, 22.2], via: [[79.9, 5.7], [82.2, 6.2], [87, 14], [91.3, 20.8]] },
  { place: 'Singapore', at: [103.8, 1.2], via: EAST, note: 'through the Malacca Strait' },
  { place: 'Shanghai', at: [121.9, 31.1], via: CHINA, note: 'through the Malacca Strait' },
  { place: 'Melbourne', at: [144.9, -38], via: [[79.9, 5.7], [92, -10], [112, -33], [118, -36.5], [140, -39.4], [144.4, -38.5]] },
  { place: 'Mombasa', at: [39.7, -4.1], via: [[78.2, 6.4], [60, 1.5]] },
];
const R = Math.PI / 180; export const nm = (a, b) => 3440.065 * 2 * Math.asin(Math.sqrt(Math.sin((b[1] - a[1]) * R / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin((b[0] - a[0]) * R / 2) ** 2));
export const seaMiles = p => [HOME, ...p.via, p.at].reduce((s, q, i, l) => i ? s + nm(l[i - 1], q) : 0, 0), airMiles = p => nm(HOME, p.at);
export const SHIP = 16, JET = 480;       // knots: a loaded container ship, a freighter aircraft
