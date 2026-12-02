// Timeline of the karet-ban short (Goodyear / vulkanisasi): shots timed to audio/words.json (145 words, 64.03 s),
// camera grammar from the Kentang v3 template: continuous slow push-ins; symmetric ease-in-out glides ~23 f;
// big reframes are cuts; impacts are 7-frame kicks that flip sign every frame; no hand-held float.
// Years shown on screen: 1839 (the stove accident) and 1844 (the patent) — big year cards (Bridge.tsx).
// FACT CHECK (STUDY.md): Goodyear did NOT invent the tire — the pneumatic tire is Dunlop 1888. The script
// corrects this in shot 9 ("Goodyear tidak pernah menciptakan ban"); no visual/kinetic text may claim otherwise.
// Places (v3 world coords, ground y = D0 = 6): rubber grove east of town centred [180, D0, 70] (the FIELD),
// workshop yard = town square around [0, D0, 44] (cobble quay + house fronts), stove at [3.2, D0, 52.5],
// workbench at [-3.5, D0, 51.5], cart (wheel) at [6.5, D0, 47.5].
export const FPS = 30;
export const TOTAL = 1921; // ceil(64.035 * 30)
export const D0 = 6.0; // ground height (m)
export const HALF = 27;
export const FILES = [-1.65, -0.55, 0.55, 1.65];
export const ROW_GAP = 1.3;
export const COUNT = 74;
export const PARK: V3 = [70, D0, -75];
export const FIELD: V3 = [180, D0, 70]; // rubber grove centre (reuses the Kentang field)
export const GATE: V3 = [150, D0, 48]; // grove gate + GOODYEAR sign
export const SQUARE: V3 = [0, D0, 44]; // workshop yard (town square)
export const STOVE: V3 = [3.2, D0, 52.5]; // Goodyear's stove — the accident happens here
export const BENCH: V3 = [-3.5, D0, 51.5]; // workbench where he mixes rubber + sulfur
export const CART_POS: V3 = [6.5, D0, 47.5]; // cart whose wheel stands in for the (not yet invented) tire
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- story physics (kept from the Kentang template; karet-ban uses no deck physics) ----------------
export const front = (tau: number) => 26 - 1.6 * (tau - 4.4);
export const marchPhase = (tau: number) => ((tau % 1) + 1) % 1;
export const SNAP = 28.9; // "jatuh!" — the sulfur-mixed lump hits the hot stove; also the impact kick time
export const DROP0 = 28.48, DROP1 = 29.16; // the lump falls (word "jatuh" 28.48-29.16 s)
export const amp = (tau: number) =>
  lin([[14.85, 0], [17.8, 0.07], [21.4, 0.13], [27.4, 0.26], [33.0, 0.46], [SNAP, 0.55], [SNAP + 0.35, 0.0]], tau);
export const stomp = (tau: number) => lin([[21.4, 1.0], [27.4, 1.35], [33, 1.5]], tau);
export const shapeZ = (z: number) => (Math.abs(z) < HALF ? Math.cos((Math.PI * z) / (2 * HALF)) : 0);
export const dropW = (z: number) => smooth((20 - z) / 26);
export const dropU = (tau: number) => (tau < DROP0 ? 0 : Math.min(1, ((tau - DROP0) / (DROP1 - DROP0)) ** 2));
export const DROP_H = 6.6;

export type BridgeState = { bounce: number; drop: number; snap: number; collapsed: boolean };
export const deckY = (z: number, b: BridgeState) => D0 + b.bounce * shapeZ(z) - b.drop * DROP_H * dropW(z);

// ---------------- shots (frames from words.json; see research/03-karet-ban/script.txt) ----------------
export type Light = "day" | "golden" | "night";
export type Crowd = "field" | "square" | "garden" | "nightfield" | "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 248, light: "golden", crowd: "field", tau: (t) => t }, // HOOK: golden grove — sticky sap, "barang yang menyebalkan"
  { id: 2, a: 248, b: 333, light: "day", crowd: "square", tau: (t) => t }, // DINGIN: stiff cracked rubber in Goodyear's hands
  { id: 3, a: 333, b: 607, light: "day", crowd: "square", tau: (t) => t, towns: true }, // 5 TAHUN: mixing at the bench, bankrupt, poor family
  { id: 4, a: 607, b: 752, light: "golden", crowd: "square", tau: (t) => t }, // 1839: flash -> stove, the accident ("kecelakaan")
  { id: 5, a: 752, b: 914, light: "golden", crowd: "square", tau: (t) => t }, // JATUH: sulfur rubber drops onto the hot stove
  { id: 6, a: 914, b: 1068, light: "day", crowd: "square", tau: (t) => t }, // TERNYATA TIDAK: he expected melt — it didn't
  { id: 7, a: 1068, b: 1229, light: "day", crowd: "square", tau: (t) => t }, // LENTUR: hardens, stays flexible, not sticky, no cracks
  { id: 8, a: 1229, b: 1478, light: "day", crowd: "square", tau: (t) => t }, // VULKANISASI + 1844: patent, triumph
  { id: 9, a: 1478, b: 1800, light: "day", crowd: "square", tau: (t) => t }, // KOREKSI: he NEVER invented the tire (Dunlop 1888) — wheel + red X
  { id: 10, a: 1800, b: TOTAL, light: "golden", crowd: "field", tau: (t) => t }, // TWIST: high wide over grove + yard, "fondasi roda dunia"
];
/** crossfades (frames) at place/time changes; a white 4-frame flash at the start of shot 4 (the 1839 card) */
export const XFADE: Record<number, number> = { 2: 8, 4: 8, 10: 8 };
export const FLASH_AT = 607;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** layers to draw at frame f: base shot, plus the next shot fading in during a crossfade */
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** karet-ban world is static: no deck bounce, no collapse, no snap */
export const bridgeState = (id: number, t: number): BridgeState => ({ bounce: 0, drop: 0, snap: 0, collapsed: false });

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
/** reference camera ease: symmetric smootherstep (attack = release, ~10 f each on a 23 f move) */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const Fz = (id: number, f: number) => front(SHOTS[id - 1].tau(T(f)));
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (with 8 f soft edges) for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: camera slides toward the look point by factor k */
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
/** zoom push (camera stays put, for lenses next to walls/houses): tan(fov/2) shrinks by k */
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
/** a roll-only move on top of an existing framing */
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

// near-left anchorage where the bolt lives (kept for world.ts; inert in the karet-ban world)
export const ANCHOR: V3 = [-2.7, D0 + 0.62, -37];
export const snapEnd = (snap: number): V3 => {
  const u = easeOut(snap);
  return [ANCHOR[0] - 0.6 * u, ANCHOR[1] + 5.5 * u - 2.0 * u * u, ANCHOR[2] + 4.5 * u];
};

// ---- framings (f -> camera); each pushes in from the frame its key starts ----
// shot 1 (hook, golden grove): wide of Goodyear + worker among the rubber trees -> MS of the two
const S1a = (f: number) => dolly([173, D0 + 2.4, 59], [180, D0 + 1.6, 70], pushK(f, 0, 0.0025), { fov: 44 });
const S1b = (f: number) => dolly([177.2, D0 + 1.7, 63.5], [180, D0 + 1.5, 70], pushK(f, 40, 0.002), { fov: 40, roll: -0.03 });
// shot 2 (cold yard): high crane down the street -> street level, Goodyear holds the stiff rubber;
// cut to CU on "dingin" (f 277)
const S2a = (f: number) => zoom([0, D0 + 9, 36], [-1, D0 + 2, 54], 50, pushK(f, 248, 0.002));
const S2b = (f: number) => dolly([-0.5, D0 + 2.0, 46.5], [-1.5, D0 + 1.7, 50], pushK(f, 277, 0.0025), { fov: 36 });
// shot 3 (5 years at the bench): workbench wide -> family CU on "bangkrut" (f 545)
const S3a = (f: number) => dolly([-6.5, D0 + 2.2, 46], [-3.5, D0 + 1.5, 51.5], pushK(f, 333, 0.002), { fov: 42 });
const S3b = (f: number) => dolly([-4.5, D0 + 1.9, 47.5], [-2.5, D0 + 1.6, 51.5], pushK(f, 440, 0.002), { fov: 38 });
const S3c = (f: number) => dolly([-2.5, D0 + 1.8, 48.5], [-1, D0 + 1.6, 51.5], pushK(f, 545, 0.0025), { fov: 34 });
// shot 4 (1839, stove): stove wide -> CU on the stove ("kecelakaan", f 690)
const S4a = (f: number) => dolly([0, D0 + 3, 45], [3.2, D0 + 1.5, 52.5], pushK(f, 607, 0.002), { fov: 44 });
const S4b = (f: number) => dolly([2, D0 + 1.8, 48.5], [3.2, D0 + 1.2, 52.5], pushK(f, 690, 0.002, 0.005, 30), { fov: 36 });
// shot 5 (the drop): CU stove top -> tighter cut as the lump falls (f 850, "jatuh" 854)
const S5a = (f: number) => dolly([2.5, D0 + 2.2, 49], [3.2, D0 + 1.4, 52.5], pushK(f, 752, 0.002), { fov: 38 });
const S5b = (f: number) => dolly([2.7, D0 + 1.9, 50], [3.2, D0 + 1.25, 52.5], pushK(f, 850, 0.0025), { fov: 34 });
// shot 6 (ternyata tidak): Goodyear CU, punch push on "Ternyata" (f 1030)
const S6a = (f: number) => dolly([1.5, D0 + 1.9, 48], [2.2, D0 + 1.7, 51], pushK(f, 914, 0.002, 0.006, 35), { fov: 36 });
// shot 7 (lentur): MS Goodyear stretching the rubber -> CU hands on "lentur" (f 1130)
const S7a = (f: number) => dolly([1.5, D0 + 1.9, 48], [2.2, D0 + 1.6, 51], pushK(f, 1068, 0.002), { fov: 40 });
const S7b = (f: number) => dolly([2.6, D0 + 1.7, 50], [2.8, D0 + 1.5, 52], pushK(f, 1130, 0.0025), { fov: 34 });
// shot 8 (vulkanisasi + 1844): yard wide -> triumph CU on "Vulkanisasi" (f 1371)
const S8a = (f: number) => dolly([0, D0 + 6, 38], [0, D0 + 2, 52], pushK(f, 1229, 0.002), { fov: 44 });
const S8b = (f: number) => dolly([1, D0 + 2.2, 47], [2, D0 + 1.8, 51], pushK(f, 1371, 0.002, 0.005, 30), { fov: 36 });
// shot 9 (correction): MS Goodyear + cart wheel -> CU wheel on "ban angin" (f 1561)
const S9a = (f: number) => dolly([1, D0 + 2, 43], [4, D0 + 1.6, 48], pushK(f, 1478, 0.002), { fov: 42 });
const S9b = (f: number) => dolly([4.5, D0 + 1.5, 44.5], [6, D0 + 1.2, 48], pushK(f, 1561, 0.0025), { fov: 34 });
// shot 10 (twist): high wide from town toward the grove, gardens/trees + yard
const S10a = (f: number) => dolly([150, D0 + 12, 40], [180, D0 + 1, 70], pushK(f, 1800, 0.0016), { fov: 44 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 40, dur: 30, s: S1b },
  ],
  2: [
    { f: 248, s: S2a },
    { f: 277, cut: true, s: S2b }, // cut on "dingin"
  ],
  3: [
    { f: 333, s: S3a },
    { f: 440, dur: 24, s: S3b },
    { f: 545, cut: true, s: S3c }, // cut on "bangkrut"
  ],
  4: [
    { f: 607, s: S4a },
    { f: 690, dur: 24, s: S4b },
  ],
  5: [
    { f: 752, s: S5a },
    { f: 850, cut: true, s: S5b }, // cut as the lump falls ("jatuh" f 854)
  ],
  6: [{ f: 914, s: S6a }],
  7: [
    { f: 1068, s: S7a },
    { f: 1130, cut: true, s: S7b }, // cut on "lentur"
  ],
  8: [
    { f: 1229, s: S8a },
    { f: 1371, cut: true, s: S8b }, // cut on "Vulkanisasi"
  ],
  9: [
    { f: 1478, s: S9a },
    { f: 1561, cut: true, s: S9b }, // cut on "ban angin"
  ],
  10: [{ f: 1800, s: S10a }],
};

// impact kicks: the image offset flips sign every frame, decays to 0 in 7 f; they start on the first frame
// at/after the event. One kick: the lump hits the hot stove (28.9 s, f 867).
const KICKS: [number, number][] = [[SNAP, 1.2]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
/** frame at which the current key's move has finished (for picking billboard views per key, not per frame) */
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens: depth of field + foreground framing ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const eyesAt = (x: number, z: number) => (f: number): V3 => [x, D0 + 1.6, z];
export const DOF: Dof[] = [
  { f: 0, cInf: 12, focus: eyesAt(180, 70) }, // hook MS: the two men sharp, grove soft
  { f: 40, dur: 30, cInf: 14, focus: eyesAt(180, 70) },
  { f: 248, cInf: 0 }, // yard aerial (establishing)
  { f: 277, cInf: 14, focus: eyesAt(-1.5, 50) }, // cold CU: Goodyear + stiff rubber
  { f: 333, cInf: 0 }, // workbench wide
  { f: 440, dur: 24, cInf: 10, focus: eyesAt(-2.5, 51.5) }, // mixing
  { f: 545, cInf: 14, focus: eyesAt(-1, 51.5) }, // family CU on "bangkrut"
  { f: 607, cInf: 0 }, // stove wide
  { f: 690, dur: 24, cInf: 12, focus: () => [3.2, D0 + 1.2, 52.5] }, // stove CU
  { f: 752, cInf: 12, focus: () => [3.2, D0 + 1.3, 52.5] }, // drop CU
  { f: 850, cInf: 14, focus: () => [3.2, D0 + 1.2, 52.5] },
  { f: 914, cInf: 14, focus: eyesAt(2.2, 51) }, // "ternyata tidak" CU
  { f: 1068, cInf: 10, focus: eyesAt(2.2, 51) }, // stretching MS
  { f: 1130, cInf: 14, focus: () => [2.8, D0 + 1.4, 52] }, // hands CU
  { f: 1229, cInf: 0 }, // triumph wide
  { f: 1371, cInf: 12, focus: eyesAt(2, 51) }, // Goodyear lifts the rubber
  { f: 1478, cInf: 10, focus: eyesAt(4, 48) }, // Goodyear + cart wheel MS
  { f: 1561, cInf: 12, focus: () => [6, D0 + 1.0, 48] }, // wheel CU
  { f: 1800, cInf: 0 }, // twist wide
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
/** what the lens focuses on (DOF): the DOF table's focus point, else the camera look point */
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

/** near framing objects: none in v1 (grove/yard framings are kept clear of the lens) */
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
