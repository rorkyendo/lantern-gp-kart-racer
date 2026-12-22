// Four original festival circuits. Each is a list of road sections
// (enter / hold / leave, curve, hill) plus a palette and scenery set,
// expanded once into fixed-length segments for the pseudo-3D renderer.
import { makeRng, lerp } from "./rng.js";

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 2000;

export const TRACKS = [
  {
    id: "market", name: "Lantern Market", place: "Old Town · Dusk", laps: 3, aiPace: 0.985,
    blurb: "Stalls, lanterns, one sneaky alley.",
    palette: { skyTop: "#2b1b4d", skyMid: "#7a2e5e", skyBot: "#f28c4b", sun: "#ffd98a",
      far: "#4a2a63", near: "#35204e", groundA: "#5d3a5e", groundB: "#533354",
      roadA: "#4c4257", roadB: "#463c50", rumbleA: "#e8e3d8", rumbleB: "#c94f4f", lane: "#f7d774" },
    scenery: ["stall", "lanternPost", "banner", "stall", "tree"],
    sections: [
      [25, 25, 25, 0, 0], [30, 30, 30, 2, 12], [25, 25, 25, -3, -8], [20, 20, 20, 0, 20],
      [35, 35, 35, 4, -14], [25, 25, 25, -2, 6], [30, 30, 30, -5, 0], [25, 25, 25, 1, -18],
      [30, 30, 30, 3, 10], [25, 25, 25, 0, 0],
    ],
    shortcutSection: 6, shortcutSide: -1,
    map: [[0.18,0.82],[0.10,0.55],[0.24,0.34],[0.48,0.40],[0.62,0.16],[0.86,0.20],[0.92,0.46],[0.74,0.62],[0.82,0.86],[0.52,0.92],[0.34,0.76]],
  },
  {
    id: "bamboo", name: "Bamboo Ridge", place: "Highland · Morning", laps: 3, aiPace: 1.0,
    blurb: "Bamboo switchbacks; drift hairpins.",
    palette: { skyTop: "#7ec8e3", skyMid: "#bfe6d8", skyBot: "#fdf3c9", sun: "#fff6c9",
      far: "#5e9e7a", near: "#3f7d5c", groundA: "#6fae5f", groundB: "#65a356",
      roadA: "#5b5b60", roadB: "#54545a", rumbleA: "#f4f1e6", rumbleB: "#3e8e5a", lane: "#ffffff" },
    scenery: ["bamboo", "tree", "bamboo", "rock", "banner"],
    sections: [
      [25, 25, 25, 0, 10], [30, 30, 30, -4, 26], [25, 25, 25, 5, -20], [30, 30, 30, -6, 14],
      [20, 20, 20, 0, -30], [35, 35, 35, 4, 22], [25, 25, 25, -3, -12], [30, 30, 30, 6, 8],
      [25, 25, 25, -2, -16], [25, 25, 25, 0, -2],
    ],
    shortcutSection: 3, shortcutSide: 1,
    map: [[0.22,0.88],[0.12,0.62],[0.34,0.52],[0.26,0.30],[0.48,0.14],[0.72,0.26],[0.64,0.48],[0.88,0.56],[0.84,0.84],[0.52,0.90],[0.38,0.72]],
  },
  {
    id: "harbor", name: "Harbor Lights", place: "Night Port · Clear", laps: 3, aiPace: 1.015,
    blurb: "Cranes, beams, fast and wide.",
    palette: { skyTop: "#0b1e3f", skyMid: "#17406e", skyBot: "#3f7fae", sun: "#eaf6ff",
      far: "#16324f", near: "#0f2740", groundA: "#274b5e", groundB: "#224354",
      roadA: "#39424f", roadB: "#343d49", rumbleA: "#dfe9f2", rumbleB: "#2e7fb8", lane: "#aee2ff" },
    scenery: ["crane", "lanternPost", "crate", "banner", "crate"],
    sections: [
      [30, 30, 30, 0, 0], [35, 35, 35, 3, 8], [25, 25, 25, -2, -6], [40, 40, 40, -4, 16],
      [25, 25, 25, 2, -18], [30, 30, 30, 5, 4], [25, 25, 25, -5, 12], [35, 35, 35, 1, -10],
      [25, 25, 25, -3, 0], [25, 25, 25, 0, -6],
    ],
    shortcutSection: 5, shortcutSide: -1,
    map: [[0.14,0.78],[0.16,0.44],[0.38,0.30],[0.56,0.44],[0.78,0.22],[0.92,0.42],[0.80,0.68],[0.90,0.88],[0.56,0.94],[0.36,0.80],[0.24,0.90]],
  },
  {
    id: "ember", name: "Ember Caldera", place: "Volcano Rim · Final", laps: 3, aiPace: 1.03,
    blurb: "Lava glow, the sharpest bends.",
    palette: { skyTop: "#1c0f1e", skyMid: "#571f2b", skyBot: "#c64b2a", sun: "#ffb36b",
      far: "#3d1a24", near: "#2b1219", groundA: "#4a2c2c", groundB: "#422626",
      roadA: "#453b3d", roadB: "#3f3538", rumbleA: "#f2e2c9", rumbleB: "#d96c2c", lane: "#ffc46b" },
    scenery: ["rock", "emberVent", "banner", "rock", "lanternPost"],
    sections: [
      [25, 25, 25, 0, 14], [30, 30, 30, -5, -10], [25, 25, 25, 6, 24], [30, 30, 30, -4, -26],
      [20, 20, 20, 3, 18], [35, 35, 35, -6, -8], [25, 25, 25, 5, 12], [30, 30, 30, -3, -20],
      [25, 25, 25, 4, 6], [25, 25, 25, 0, -10],
    ],
    shortcutSection: 2, shortcutSide: 1,
    map: [[0.20,0.86],[0.08,0.58],[0.28,0.42],[0.22,0.18],[0.50,0.10],[0.68,0.32],[0.90,0.28],[0.94,0.58],[0.72,0.72],[0.78,0.92],[0.44,0.94],[0.32,0.74]],
  },
];

function lastY(segments) { return segments.length ? segments[segments.length - 1].p2.world.y : 0; }

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n, curve,
    p1: { world: { y: lastY(segments), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    sprites: [], boxes: [], coins: [], pads: [], slick: null,
    shortcut: 0, start: false, finish: false, fog: 0,
    color: Math.floor(n / RUMBLE_LENGTH) % 2,
  });
}

function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, curve * (n / enter), lerp(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, lerp(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, curve * (1 - n / leave), lerp(startY, endY, (enter + hold + n) / total));
}

export function buildTrack(def, seed = 7) {
  const rng = makeRng(seed * 1000 + def.id.length * 131);
  const segments = [];
  const sectionStarts = [];
  def.sections.forEach(([enter, hold, leave, curve, hill]) => {
    sectionStarts.push(segments.length);
    addRoad(segments, enter, hold, leave, curve, hill);
  });
  // Flatten the join so the loop closes smoothly.
  const totalY = lastY(segments);
  segments.forEach((s, i) => {
    const t = i / segments.length;
    s.p1.world.y -= totalY * t;
    s.p2.world.y -= totalY * ((i + 1) / segments.length);
  });
  const length = segments.length * SEGMENT_LENGTH;

  // Scenery on both verges, denser near banners and arches.
  segments.forEach((s, i) => {
    if (i % 4 === 0) s.sprites.push({ type: rng.pick(def.scenery), offset: rng.range(2.1, 3.4) * (rng.chance(0.5) ? -1 : 1), scale: rng.range(0.85, 1.25) });
    if (i % 9 === 4) s.sprites.push({ type: rng.pick(def.scenery), offset: rng.range(2.4, 4.2) * (rng.chance(0.5) ? -1 : 1), scale: rng.range(1.0, 1.5) });
    if (i % 55 === 20) s.sprites.push({ type: "arch", offset: 0, scale: 1 });
  });
  segments[2].sprites.push({ type: "arch", offset: 0, scale: 1.15 });
  segments[0].start = true; segments[1].start = true;
  segments[segments.length - 1].finish = true;

  // Item-box rows of three, coin arcs and boost pads. Keep pickups clear
  // of the start/finish straight so none loom in the camera at the grid.
  for (let i = 40; i < segments.length - 80; i += 42) {
    [-0.55, 0, 0.55].forEach((x) => segments[i].boxes.push({ x, taken: 0 }));
  }
  for (let i = 24; i < segments.length - 80; i += 58) {
    const baseX = rng.range(-0.6, 0.6);
    for (let k = 0; k < 5; k++) segments[i + k * 2].coins.push({ x: baseX + Math.sin(k / 4 * Math.PI) * 0.25, taken: false });
  }
  for (let i = 70; i < segments.length - 80; i += 95) {
    segments[i].pads.push({ x: rng.range(-0.45, 0.45) });
    segments[i + 1].pads.push({ x: segments[i].pads[0].x });
  }
  // The shortcut: an inside alley strip where off-road drag is waived.
  const scStart = sectionStarts[def.shortcutSection] + 8;
  for (let i = scStart; i < Math.min(scStart + 46, segments.length); i++) {
    segments[i].shortcut = def.shortcutSide;
    if (i % 12 === 0) segments[i].sprites.push({ type: "shortcutSign", offset: def.shortcutSide * 1.7, scale: 1 });
  }

  // Minimap outline: each circuit's hand-drawn loop shape.
  const mapPoints = def.map.map(([x, y]) => ({ x, y }));

  return { def, segments, length, mapPoints, shortcutStart: scStart };
}

// Point on the minimap loop at a lap fraction (0..1), by arc length.
export function mapPointAt(track, fraction) {
  const pts = track.mapPoints;
  const lengths = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    lengths.push(len); total += len;
  }
  let want = ((fraction % 1) + 1) % 1 * total;
  for (let i = 0; i < pts.length; i++) {
    if (want <= lengths[i]) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const t = lengths[i] ? want / lengths[i] : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    want -= lengths[i];
  }
  return pts[0];
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[(idx + n) % n];
}
