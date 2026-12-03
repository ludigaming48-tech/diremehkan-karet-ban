// Our own flat 2D cartoon cast (riflemen, officer, townsfolk, kid, parent) + 2D effects, drawn on a canvas.
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.96, 0.86, 0.84]; // measured shadow/lit ratio on skin heads
const SH_CLOTH: C3 = [0.64, 0.66, 0.74]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];

export type Build = "adult" | "stout" | "kid";
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string;
  build?: Build; glasses?: boolean;
};
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const RIFLEMAN: Outfit = { jacket: "#357650", pants: "#3d4440", boots: INK, hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true };
export const OFFICER: Outfit = { ...RIFLEMAN, hat: "shako_tall", buttons: "#e8c45a", sash: "#c0353a", sword: true, moustache: "#4a3020", rifle: false, belt: null, build: "stout" };
export const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid" };
export const PARENT: Outfit = { jacket: "#7b5ac9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a" };
/** Kentang Parmentier cast (STUDY-KENTANG.md §5): Parmentier white hair + glasses + blue coat + gold buttons;
 *  farmer red cap + brown coat; French guard blue coat + white cross-belt + shako; noblewoman blonde hair + dress. */
export const PARMENTIER: Outfit = { jacket: "#2f5cb5", pants: "#3b3f52", boots: "#2e2a36", hat: "hair", hair: "#f2f0ea", buttons: "#e8c45a", glasses: true };
/** Karet-ban Goodyear (STUDY.md §a): American inventor, 1839 — charcoal coat + white hair + glasses,
 *  distinct from Parmentier's blue coat so the two serials never read as the same man. */
export const GOODYEAR: Outfit = { jacket: "#3a3f4a", pants: "#33363e", boots: "#2e2a36", hat: "hair", hair: "#f2f0ea", buttons: "#e8c45a", glasses: true };
/** Goodyear's wife (townsfolk dress variant, dark shawl) and workshop helper (brown coat, flat cap). */
export const MRS_GOODYEAR: Outfit = { jacket: "#5d4a6a", pants: "#3b3f52", boots: "#4a3426", hat: "bonnet", dress: "#7a5a8a", skin: "#f5c9a0" };
export const HELPER: Outfit = { jacket: "#6a4a2a", pants: "#4a3b2a", boots: "#4a3426", hat: "cap", cap: "#3a3f4a" };
export const FARMER: Outfit = { jacket: "#8a5a34", pants: "#4a3b2a", boots: "#4a3426", hat: "cap", cap: "#c22e2e" };
export const GUARD: Outfit = { jacket: "#2f4fa0", pants: "#2e3a55", boots: "#1d1b22", hat: "shako", belt: "#f1efe6", buttons: "#e8c45a", rifle: true };
export const NOBLE: Outfit = { jacket: "#c25a7a", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#f2d06a", dress: "#e8b4c8" };
export const SKINS = [SKIN, "#f5c9a0", "#ecd0b6", "#c99067"];

export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { ...RIFLEMAN, skin: SKINS[v % 4] };
  if (v % 4 === 1) o.moustache = "#4a3426";
  if (v % 4 === 3) o.moustache = "#2a201a";
  return { ...o, ...extra };
};

export const townsfolk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9"];
  const o: Outfit = { jacket: coats[v % 6], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4] };
  return v % 2 ? { ...o, hat: "bonnet", dress: ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3] } : { ...o, hat: "tophat" };
};

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
    gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
  nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5), nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
  asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: 0.008, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK }> = {
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
const eyeKind = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, skin: string) => {
  const lx = x + look * 3 * u, lw = 3.8 * u;
  switch (kind) {
    case "dot": p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0); break;
    case "small": p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey], [x + 9 * u, ey]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "shock": case "shockHalf":
      p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
      if (kind === "shockHalf") { p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360); p.stroke([[x - 11 * u, ey], [x + 11 * u, ey]], 2.6 * u); }
      break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
  }
};

/** face v2 (front / 3-4). u = 1 % of the head path width W. Eyes 26u apart on the centre line, brows 20u up, mouth 20u
 *  down, everything slid toward the facing side. No blush, no catchlights. */
const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false, glasses = false) => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
  const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
    eye(p, kind, x, ey, u, side, look, skin);
    const [dI, dO] = F.brow, by = ey - (brim ? 17 : 20) * u;
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
    else taper(p, [x - side * 8.5 * u, by + dI * u], [x + side * 8.5 * u, by + dO * u], 5 * u, 2.5 * u);
  }
  if (glasses) { // round spectacles: two lens rings + bridge + temple arms
    for (const side of [-1, 1]) p.ell(fx + side * ex, ey, 11.5 * u, 11.5 * u, null, 2.2 * u);
    p.stroke([[fx - ex + 10 * u, ey - 2 * u], [fx + ex - 10 * u, ey - 2 * u]], 2 * u);
    p.stroke([[fx - ex - 11 * u, ey - 4 * u], [fx - ex - 24 * u, ey - 8 * u]], 2 * u);
    p.stroke([[fx + ex + 11 * u, ey - 4 * u], [fx + ex + 24 * u, ey - 8 * u]], 2 * u);
  }
  const mx = cx + 8 * u * facing, my = cy + 20 * u;
  mouth(p, F.mouth, mx, my, u);
  if (moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 12.5 * u], [mx + s * (stout ? 19 : 15) * u, cy + (stout ? 10.5 : 15) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge; no skin bump nose, no ear */
const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false) => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey, u, 1, 0.6, skin);
  const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
  if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
  else taper(p, [ex + 8 * u, by + dI * u], [ex - 7 * u, by - u + dO * u], 5 * u, 2.5 * u);
  p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47.5 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u);
  mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
  if (moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + (stout ? 11.5 : 16) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- hats ----------------
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
/** parts of a hat that sit behind the head (bonnet) */
const hatBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean) => {
  if (o.hat !== "bonnet") return;
  const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, { ...H, a: H.a * 1.17, b: H.b * 1.13, asym: 0, egg: 0.04, seed: H.seed + 3 });
  p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
  p.inkRing(bb, ow * 0.85, thick);
};

const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5)); // tilt with the head, +-2 deg extra
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "cap" || o.hat === "hair") {
    const cut = crown + (o.hat === "cap" ? 0.3 : 0.42) * HH;
    const keep = (x: number, y: number) => y < cut || (side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (o.hat === "hair") { // scalloped lower edge
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "cap" ? o.cap! : o.hair!;
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    p.poly(arc, null, ow);
    if (o.hat === "hair") {
      const s = side ? -1 : facing || 1;
      p.stroke([[cx + s * 10 * u, cut - 30 * u], [cx + s * 2 * u, cut - 12 * u]], 1.2 * u);
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
      }
    }
  } else if (o.hat === "tophat") {
    const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    // R8-1: mahkota R7 DATAR TOTAL (raster-hat: edge internal 0,00%, 36 warna) — satu-satunya
    // gagal edge twist1440 (5,72%). TEKSTUR SAJA, bentuk/ukuran TETAP: grain felt + sheen
    // di sisi cahaya + pita berpola emas + gesper. Muka tidak disentuh (desain INK: muka halus).
    grain(p, body, col, seed + 7, 2, 2, 0.30); // R8-1: speckle felt (amp 0,30 > peti 0,22 — dasar nyaris-hitam butuh jitter relatif lebih besar)
    const sS = Math.cos(light) < 0 ? -1 : 1; // sheen di sisi cahaya mahkota
    p.clip(body, () => {
      const sx0 = cx + sS * wt * 0.42, sx1 = cx + sS * wt * 0.72;
      p.poly(R([[sx0, yb - ht + 2 * u], [sx1, yb - ht + 2 * u], [sx1, yb - 0.2 * HH], [sx0, yb - 0.2 * HH]]), mix(col, "#ffffff", 0.22), 0);
    });
    p.clip(body, () => {
      p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u);
      // R8-1: pita berpola — 2 garis emas di tepi atas/bawah pita + gesper emas tengah
      const bandY = yb - 0.13 * HH, bandH = 0.14 * HH;
      p.stroke(R([[cx - wt, bandY - bandH * 0.32], [cx + wt, bandY - bandH * 0.32]]), 1.6 * u, "#e8c45a");
      p.stroke(R([[cx - wt, bandY + bandH * 0.32], [cx + wt, bandY + bandH * 0.32]]), 1.6 * u, "#e8c45a");
      const bw = 7 * u, bh = bandH * 0.32;
      p.poly(R([[cx - bw, bandY - bh], [cx + bw, bandY - bh], [cx + bw, bandY + bh], [cx - bw, bandY + bh]]), "#e8c45a", 1.2 * u);
    });
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : 0), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | ["hammer", number];

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 },
  stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 },
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
};

const footStroke = (p: Pen, a: P2, b: P2, w: number, col: string) => {
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};

export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  // body bob 5 % (march) / 3 % (stroll) of the height, lowest at contact (phase 0 and 0.5)
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u;
  const legCol = mix(o.pants, INK, 0.55), armCol = mix(o.jacket, INK, 0.5), footCol = o.boots;
  const legW = 5.8 * u, footW = 7.5 * u;
  // ---- legs + feet (not rotated) ----
  p.rot = null;
  if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 15 * u, hipY], k: P2 = [300 + side * 36 * u, hipY + 0.2 * HH], f: P2 = [300 + side * 44 * u, sole - 8 * u];
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 12 * u, f[1] - 5 * u], footW, footCol);
    }
  } else if (mode === "fall") {
    const legs: [P2, P2, P2][] = [
      [[300 - 15 * u, hipY], [300 - 46 * u, hipY + 0.5 * HH], [300 - 70 * u, hipY + 0.72 * HH]],
      [[300 + 15 * u, hipY], [300 + 50 * u, hipY + 0.45 * HH], [300 + 76 * u, hipY + 0.22 * HH]],
    ];
    legs.forEach(([h, k, f], i) => {
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, f, [f[0] + (i ? 14 : -14) * u, f[1] + (i ? -6 : 4) * u], footW, footCol);
    });
  } else if (o.dress) {
    for (const side of [-1, 1]) {
      const fx = 300 + side * 12 * u, fy = sole - 4 * u;
      p.stroke([[fx, sole - 0.4 * HH], [fx + side * u, fy]], legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + u], footW, footCol);
    }
  } else {
    const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
      const k: P2 = [(hx + fx) / 2 + side * (1.5 * u + up * 0.16), (hipY + fy) / 2 - up * 0.08];
      p.stroke(curve([hx, hipY], k, [fx, fy]), legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u], footW, footCol);
    }
  }
  // ---- upper body: rotates about the hips (tilt + a small weight-shift sway on every step) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const dress = !!o.dress && mode !== "sit" && mode !== "fall";
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: o.build === "stout" ? 0.17 : 0.12,
    asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const sh = (side: number): P2 => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
    const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return [S, [ex, S[1] + 0.48 * HH], [hx, chin + 1.04 * HH - Math.abs(fwd) * 9 * u]];
  };
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  // rifle at the order: butt by the right hip, held by the hanging right hand, muzzle past the crown
  const R0: P2 = [300 + 47 * u, torsoBot + 0.12 * HH], R1: P2 = [300 + 64 * u, crown - 0.32 * HH];
  const rifle = !!o.rifle && (mode === "march" || mode === "stand" || mode === "stroll");
  type Arm = { pts: [P2, P2, P2]; front: boolean };
  const arms: Arm[] = [];
  if (mode === "sit") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false });
  else if (mode === "fall") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.15 * T.a + 12 * u), sh(side)[1] - 0.25 * HH], [tcx + side * (1.3 * T.a + 24 * u), sh(side)[1] - 0.68 * HH]], front: false });
  else {
    arms.push({ pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw), front: false });
    if (rifle) {
      const G = lerp2(R0, R1, 0.1);
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G], front: false });
    } else if (wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.1 * T.a + 10 * u + 3 * u * wave, S[1] - 0.22 * HH], [tcx + 1.18 * T.a + 16 * u + 12 * u * wave, S[1] - 0.6 * HH]], front: false });
    } else if (prop === "icecream") {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]], front: true });
    } else if (Array.isArray(prop)) {
      const S = sh(1), k = clamp(prop[1], 0, 1);
      const E = lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k);
      const Hd = lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else arms.push({ pts: hang(1, sw), front: false });
  }
  const drawArm = (a: Arm) => { p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol); p.dot(a.pts[2][0], a.pts[2][1], 5.5 * u); };
  // behind the body: rifle, sword, arms
  if (rifle) {
    p.band([R0, R1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(R0, R1, 0.6), R1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (o.sword && mode !== "sit") {
    const s0: P2 = [tcx - 0.75 * T.a, torsoBot - 0.2 * HH];
    p.band([s0, [s0[0] - Math.sin(rad(25)) * 0.8 * HH, s0[1] + Math.cos(rad(25)) * 0.8 * HH]], "#c9ccd2", 3 * u, 1.2 * u, "round");
  }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso / dress: shaded fill -> clothing clipped to it -> thick-thin ink ring
  if (dress) {
    const D: Blob = { a: 0.5 * W * 0.98, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, o.dress!, mul(o.dress!, SH_CLOTH), light);
    p.inkRing(dp, ow, thick);
    const Sw: Blob = { a: 0.37 * W, b: 0.3 * HH, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 8 };
    const sp = blobPts(300, chin + 0.12 * HH, Sw);
    p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.inkRing(sp, ow * 0.9, thick);
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.clip(tp, () => {
      if (o.belt) {
        for (const s of [-1, 1]) p.band([[tcx - s * 0.75 * T.a, chin - 0.05 * HH], [tcx + s * 0.8 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
        const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
        p.poly([[xc - 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc + 3.5 * u], [xc - 3.5 * u, yc + 3.5 * u]], "#d9dde0", 1.5 * u);
      }
      if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
      for (let i = 0; i < 4; i++) {
        const y = chin + 0.12 * HH + i * 0.2 * HH;
        if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
        p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK); p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
      }
    });
    if (o.sash) { const s = facing || 1; p.poly([[tcx + s * 0.55 * T.a, torsoBot - 0.3 * HH], [tcx + s * 0.75 * T.a, torsoBot + 0.05 * HH], [tcx + s * 0.45 * T.a, torsoBot + 0.02 * HH]], o.sash, 1.6 * u); }
    p.inkRing(tp, ow, thick);
  }
  // in front of the body: hands holding props
  for (const a of arms) if (a.front) {
    drawArm(a);
    const [hx, hy] = a.pts[2];
    if (prop === "icecream") {
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx, hy + 7 * u]], "#e0a35a", 1.8 * u);
      p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    } else if (Array.isArray(prop)) {
      const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
      const Rh = (pts: P2[]) => rotPts(pts, ang, hx, hy);
      p.band(Rh([[hx, hy + 12 * u], [hx, hy - 44 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
      p.poly(Rh([[hx - 12 * u, hy - 58 * u], [hx + 20 * u, hy - 58 * u], [hx + 20 * u, hy - 42 * u], [hx - 12 * u, hy - 42 * u]]), "#7d848c", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    }
  }
  if (prop === "shako") { // carried by the left hand
    const [hx, hy] = arms[0].pts[2];
    p.poly([[hx - 14 * u, hy + 3 * u], [hx + 14 * u, hy + 3 * u], [hx + 16 * u, hy + 30 * u], [hx - 16 * u, hy + 30 * u]], "#3a3d47", 2.2 * u);
    p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
    p.dot(hx, hy, 5.5 * u);
  }
  // ---- head: rotates with the body, plus its own tilt about the chin ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  hatBehind(p, o, H, 300, hc, light, thick, ow, false);
  const hp = blobPts(300, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
  faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, o.build === "stout", o.glasses);
  p.rot = null;
};

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "swing" | "push"; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
  const thick = thickAngle(light), ow = 5 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), footCol = o.boots;
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid in world space, so the foot leaves and lands at zero ground speed
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = 4 + 3 * Math.cos(2 * two * phase); // 7 deg at contact, 1 deg at passing
    nearFwd = nL.x / (S / 2);
  } else if (mode === "push") {
    hipY = ankY - 0.87 * legLen;
    legs.push({ ank: [300 - 0.5 * legLen, ankY], pitch: rad(-8), near: false }, { ank: [300 + 0.32 * legLen, ankY], pitch: 0, near: true });
    lean = 14 * pose;
  } else if (mode === "swing") {
    hipY = SWING_HIP;
    const a = rad(60 * pose);
    for (const [dx, near] of [[-6, false], [0, true]] as const) {
      const knee: P2 = [300 + l1 * 0.98 + dx * u, hipY + 6 * u];
      legs.push({ ank: [knee[0] + l2 * Math.sin(a), knee[1] + l2 * Math.cos(a)], pitch: -a * 0.5, near });
    }
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = mode === "swing" ? ([300 + l1 * 0.98 + (L.near ? 0 : -6 * u), hipY + 6 * u] as P2) : ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    p.stroke([hp0, knee, L.ank], 5.8 * u, L.near ? nearCol : farCol);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u],
      7.5 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.36 : 0.31) * W, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const armCol = mix(o.jacket, INK, 0.5), farArm = mix(o.jacket, INK, 0.68);
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const rifle = !!o.rifle && (mode === "march" || mode === "stand");
  const B0: P2 = [tcx + 0.72 * T.a, chin + 0.58 * HH], B1: P2 = [tcx - 0.95 * T.a - 22 * u, crown - 0.4 * HH];
  let near: [P2, P2, P2], far: [P2, P2, P2] | null;
  if (mode === "swing") { near = [S, [S[0] + 12 * u, S[1] - 0.16 * HH], [300 + 6 * u, chin - 0.3 * HH]]; far = [S, [S[0] + 8 * u, S[1] - 0.18 * HH], [300 + 2 * u, chin - 0.36 * HH]]; }
  else if (mode === "push") {
    const reach = 0.55 * HH + 0.45 * HH * pose;
    let hN: P2 = [S[0] + reach, S[1] + 0.06 * HH];
    if (opts.hand) {
      // target is in final canvas units; the arm is drawn inside the lean rotation, so undo it
      const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
      const tg: P2 = [300 + dx * Math.cos(th) - dy * Math.sin(th), hipY + dx * Math.sin(th) + dy * Math.cos(th)];
      hN = [hN[0] + (tg[0] - hN[0]) * pose, hN[1] + (tg[1] - hN[1]) * pose];
    }
    near = [S, [(S[0] + hN[0]) / 2, (S[1] + hN[1]) / 2 + 0.06 * HH], hN];
    far = [S, [(S[0] + hN[0]) / 2 - 4 * u, (S[1] + hN[1]) / 2 - 0.02 * HH], [hN[0] - 6 * u, hN[1] - 0.08 * HH]];
  } else if (rifle) { near = [S, [S[0] - 4 * u, S[1] + 0.42 * HH], B0]; far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0); }
  else { near = swingArm(rad(-30) * nearFwd); far = mode === "march" ? swingArm(rad(30) * nearFwd) : null; }
  if (far) { p.stroke(curve(far[0], far[1], far[2]), 5.2 * u, farArm); p.dot(far[2][0], far[2][1], 5.5 * u); }
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => {
    if (o.belt) p.band([[tcx - 0.65 * T.a, chin - 0.05 * HH], [tcx + 0.75 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
    if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
    if (!o.dress) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.24 * HH; p.dot(tcx + 0.8 * T.a, y, 3 * u, INK); p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
  });
  p.inkRing(tp, ow, thick);
  if (rifle) {
    p.band([B0, B1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(B0, B1, 0.6), B1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  p.stroke(curve(near[0], near[1], near[2]), 5.2 * u, armCol); p.dot(near[2][0], near[2][1], 5.5 * u);
  // ---- head ----
  const hx = 300 + 4 * u;
  hatBehind(p, o, H, hx, hc, light, thick, ow, true);
  const hp = blobPts(hx, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
  faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout");
  p.rot = null;
};

/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1.
 *  B2 §8: the old rays were pale triangles with a THICK INK outline (up to 8 px) — at 0.8 m on screen the
 *  outline swallowed the fill, so every burst (S5 heat, S7 lift, S8 big) read as BLACK SPIKES, and over the
 *  dark fxRubber blob the S7c lift read as a "bola hitam berduri" (f1164). Now: solid gold rays with NO ink
 *  outline, a soft radial glow behind them, shorter + fewer rays — a gold sparkle, never a black star. */
export const fxBurst = (p: Pen, t: number, col = "#ffd23e", rays = 8, r0 = 40, r1 = 190) => {
  const c = 250, e = 1 - (1 - t) ** 3, g = p.g;
  // soft gold glow behind the rays (fades as the burst expands)
  const gr = g.createRadialGradient(c, c, 10, c, c, r1);
  gr.addColorStop(0, `rgba(255,210,62,${(0.55 * (1 - t)).toFixed(3)})`);
  gr.addColorStop(0.6, `rgba(255,210,62,${(0.22 * (1 - t)).toFixed(3)})`);
  gr.addColorStop(1, "rgba(255,210,62,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, r1, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.15), c + r0 * 0.5 * Math.sin(a + 0.15)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.15), c + r0 * 0.5 * Math.sin(a - 0.15)]], i % 2 ? col : "#fff3b0", 0);
  }
  if (t < 0.6) p.ell(c, c, r0 * (1.1 - 0.5 * t), r0 * (1.1 - 0.5 * t), "#fff3b0", 0);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** ---- Kentang Parmentier icons (floating reaction props, billboarded) ---- */
/** gold coin on a 300 x 300 canvas: gold disc, darker rim, star cut */
export const fxCoin = (p: Pen) => {
  p.ell(150, 150, 120, 120, "#f2c230", 10);
  p.ell(150, 150, 92, 92, "#e8a91c", 6);
  p.ell(150, 150, 92, 92, null, 0);
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, r = i % 2 ? 26 : 58; pts.push([150 + r * Math.cos(a), 150 + r * Math.sin(a)]); }
  p.poly(pts, "#fff3b0", 6);
};
/** king's crown on a 400 x 300 canvas: gold band + three points + red jewels */
export const fxCrown = (p: Pen) => {
  p.poly([[80, 240], [80, 120], [150, 180], [200, 80], [250, 180], [320, 120], [320, 240]], "#f2c230", 10);
  p.poly([[80, 240], [320, 240], [320, 268], [80, 268]], "#e8a91c", 8);
  p.dot(200, 254, 10, "#d42f2f"); p.dot(130, 254, 8, "#2f6fd4"); p.dot(270, 254, 8, "#2f6fd4");
  p.dot(200, 96, 10, "#d42f2f");
};
/** a golden potato with sparkle, on a 300 x 300 canvas (the "emas" beat) */
export const fxPotato = (p: Pen) => {
  p.ell(150, 165, 95, 72, "#e8b23a", 9);
  p.ell(120, 140, 14, 9, "#b97f1e", 0); p.ell(185, 185, 12, 8, "#b97f1e", 0); p.ell(165, 130, 9, 6, "#b97f1e", 0);
  p.ell(118, 132, 16, 10, "#ffe9a8", 0);
  for (const [x, y, r] of [[248, 60, 26], [52, 70, 18], [262, 150, 14]] as const) {
    p.stroke([[x - r, y], [x + r, y]], 6, "#fff3b0"); p.stroke([[x, y - r], [x, y + r]], 6, "#fff3b0");
  }
};
/** a carried sack on a 300 x 300 canvas: tied brown sack with potato tops */
export const fxSack = (p: Pen) => {
  p.poly([[90, 260], [95, 150], [150, 120], [205, 150], [210, 260]], "#a8744a", 9);
  p.poly([[128, 128], [172, 128], [160, 92], [140, 92]], "#8a5a34", 8);
  p.ell(150, 88, 22, 12, "#8a5a34", 6);
  p.ell(130, 150, 18, 13, "#e8b23a", 0); p.ell(172, 168, 15, 11, "#e8b23a", 0);
};
/** a pig, side view, on a 600 x 300 canvas: pink body, snout, floppy ear, curly tail, four legs */
export const fxPig = (p: Pen) => {
  p.ell(300, 180, 190, 105, "#f2a0a8", 10);
  p.ell(120, 165, 78, 68, "#f2a0a8", 10);
  p.poly([[70, 110], [95, 60], [125, 105]], "#f2a0a8", 8);
  p.ell(52, 168, 34, 24, "#e87e8a", 8);
  p.dot(40, 168, 5, INK); p.dot(64, 168, 5, INK);
  p.dot(105, 150, 7, INK);
  p.stroke([[480, 180], [512, 168], [512, 192], [486, 200]], 7, INK);
  for (const x of [180, 250, 350, 420]) p.stroke([[x, 260], [x, 292]], 14, INK);
  p.ell(300, 130, 60, 26, "#f7b7bd", 0);
  p.ell(150, 235, 40, 18, "#e8b23a", 6); p.ell(200, 242, 30, 14, "#e8b23a", 6);
};
/** apothecary (mortar + pestle) sign on a 700 x 520 canvas: green roundel, white mortar bowl + pestle */
export const fxApothecary = (p: Pen) => {
  const g = p.g;
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  p.ell(350, 260, 190, 190, "#2f7a4b", 10);
  p.ell(350, 260, 190, 190, null, 0);
  p.poly([[250, 260], [450, 260], [420, 350], [280, 350]], "#f6ecd2", 9);
  p.poly([[240, 240], [460, 240], [450, 268], [250, 268]], "#f6ecd2", 8);
  p.stroke([[400, 250], [470, 150]], 22, "#f6ecd2");
  p.dot(478, 142, 16, "#f6ecd2");
};

/** ---- Karet-ban icons (Goodyear / vulkanisasi) ---- */
/** a lump of raw rubber on a 300 x 300 canvas: warm amber-brown glossy blob (the "menyebalkan" hook).
 *  B2 §8: the old lump was near-black #2e2620 with a 9 px INK outline + a drip strand with a dot — on the
 *  tall drip card (0.28 x 0.55, S1 f61/f241) it read as a LITTLE BLACK PERSON (round head + body + legs),
 *  and under the old black burst the S7c lift read as a spiky black ball (f1164). Now: warm amber #7a4a22
 *  with a dark-BROWN rim (not black ink), a big gloss highlight, amber pits — clearly sticky rubber, never
 *  a figure. The drip strand is GONE from the base lump (it made the "legs"); the drip has its own
 *  fxRubberDrip teardrop below. Same silhouette family as fxPotato so the kit stays coherent. */
export const fxRubber = (p: Pen) => {
  p.ell(150, 168, 100, 76, "#3a2410", 0); // warm dark-brown rim (drawn first, slightly larger)
  p.ell(150, 165, 94, 71, "#7a4a22", 0); // amber-brown rubber body
  p.ell(150, 148, 78, 50, "#8f5a28", 0); // lighter warm crown
  p.ell(112, 128, 26, 15, "#f7d9a0", 0); // gloss highlight: wet, sticky surface
  p.ell(140, 118, 12, 7, "#ffe9b8", 0);
  p.ell(120, 178, 14, 9, "#4a2c14", 0); p.ell(185, 185, 12, 8, "#4a2c14", 0); p.ell(168, 132, 9, 6, "#4a2c14", 0); // amber pits
};
/** a pressed rubber PATCH on the tyre sidewall, 300 x 180 canvas (aspect = the 0.5 x 0.3 card,
 *  so nothing is squashed). R6c §8 #2: the old press card drew fxRubber here and read as a CAKE
 *  in f1360/f1381 — a symmetric disc + exactly 3 dark pits. This is a different object: an
 *  IRREGULAR wobbly patch (16-pt outline, +/-20% wobble, east end pinched to a taper, west end
 *  blunt), long axis tilted -12 deg to follow the sidewall curve, warm rubber colours from the
 *  fxRubber family, ONE narrow horizontal gloss streak on the upper edge + two thin pressed
 *  creases along the long axis + a darker contact edge at the bottom. ZERO dots, ZERO pits,
 *  ZERO symmetric ellipses for the body — nothing round to read as a cake. Same anchor/size/
 *  time as the old press card (cast.ts "rubber-press", (5.05, D0+0.78, 48.32), 0.5 x 0.3,
 *  t 44.83-46.33); the fix is entirely INSIDE the canvas. */
export const fxPressPatch = (p: Pen) => {
  const CX = 150, CY = 90, ROT = -12 * Math.PI / 180, c = Math.cos(ROT), s = Math.sin(ROT);
  const rotPt = ([x, y]: [number, number]): [number, number] => [CX + (x - CX) * c - (y - CY) * s, CY + (x - CX) * s + (y - CY) * c];
  const outline = (rx: number, ry: number, dy: number, sc = 1): [number, number][] => {
    const pts: [number, number][] = [];
    for (let i = 0; i < 24; i++) { // R6c-raster2: 16 pts read as a faceted slab — 24 pts smooth the edge
      const a = (i / 24) * Math.PI * 2;
      const wob = 1 + 0.13 * Math.sin(i * 2.3 + 0.7) + 0.07 * Math.sin(i * 4.1 + 2.0); // +/-20% wobble (fxMolten pattern) — never a disc
      const pinch = 1 - 0.45 * Math.max(0, Math.cos(a)) ** 3; // east end pinched to a taper (the end by Goodyear's hand)
      pts.push(rotPt([CX + rx * wob * Math.cos(a) * sc, CY + dy + ry * wob * Math.sin(a) * sc * pinch]));
    }
    return pts;
  };
  // R6c-raster: rim rx 134 sampled to canvas x 308.7 (>300 — east tip sliced by the canvas
  // edge). Shrunk so the worst-case wobble (x1.20) + -12 deg rotation stays inside 300x180.
  p.poly(outline(108, 50, 4, 1.04), "#3a2410", 0); // dark rim (slightly larger, offset down)
  p.poly(outline(104, 48, 0), "#7a4a22", 0); // warm amber-rubber body
  p.poly(outline(88, 38, -8, 0.82), "#8f5a28", 0); // warmer crown, offset up (sunlit side)
  // ONE NARROW gloss streak along the upper edge (thin flat ellipse, tilted with the patch).
  // R6c-raster2: rx 92 read as a giant pale blade across the patch — now 55x4, a slit of light.
  p.ell(150, 56, 55, 4, "#f7d9a0", 0, 0, 360, -12);
  // two thin pressed creases along the long axis (finger pressure ridges — strokes, never dots)
  p.stroke([[48, 96], [150, 104], [252, 92]], 4, "#4a2c14");
  p.stroke([[66, 118], [150, 124], [234, 114]], 3, "#4a2c14");
  // darker contact edge where the patch meets the tyre (bottom arc only)
  p.arc(150, 90, 100, 42, 20, 160, 4, "#2e1c0c");
};
/** a hand PRESSING the patch, 440 x 136 canvas (aspect = the 1.1 x 0.34 card). R6c §8 #2:
 *  the rig stand() can never put the model's hand on the patch (A4: 385 combos, gap 0.067 sx),
 *  so the pressing hand is DRAWN: back of Goodyear's hand (skin #ffe2c2, his SKIN default),
 *  palm dead-centre of the canvas, 4 fingers pressing DOWN over the patch's lower half, thumb
 *  on the upper-left of the palm, wrist + forearm leaving the RIGHT edge toward the model's
 *  hand, jacket cuff (#3a3f4a, Goodyear's jacket) at the right edge covering the join.
 *  HARD RULE — canvas x < 170 stays EMPTY: the DUNLOP label (sx 0.151) falls at canvas x ~88
 *  inside this card's span, and any pixel there would cover it. Palm 46 px wide on canvas =
 *  0.115 m in world = ~30 px on screen = ~1/3 of Goodyear's face width (solve-r6c.mjs).
 *  Nails are small pale ellipses at the fingertips (never dots); no p.dot anywhere here. */
export const fxHandOnTire = (p: Pen) => {
  const SKIN = "#ffe2c2", SH = "#e8b98f", CR = "#c98d5f";
  // R7d (b): lengan TIDAK LAGI lurus — siku menekuk ~10 deg di x 335. Garis tengah lama
  // (440,57)-(242,64) lurus; kini: pergelangan (242,64) -> siku (335,69) -> bahu (440,57).
  // Siku 8 px di BAWAH garis lurus (garis di x 335 = y 60,7) -> segmen 1 turun 3 deg,
  // segmen 2 naik 6,5 deg = tekuk ~9,6 deg, terbaca sebagai siku yang menekuk saat menekan.
  // Ujung lengan TETAP di tepi kanan y 57 (solve-r6c: arm-tip (440,57) vs tangan model
  // 5,9/10,0 px — menggesernya ke y 48 akan menambah gap ~20 px dan memutus sambungan).
  // Elips siku (di bawah segmen) menutup celah di sudut dalam tekukan.
  p.ell(335, 69, 19, 17, SKIN, 2);
  // segmen 1 — lengan bawah (telanjang): pergelangan (242,64) -> siku (335,69)
  p.poly([[242, 50], [335, 53], [335, 85], [242, 78]], SKIN, 2);
  // segmen 2 — lengan atas (telanjang sampai manset): siku (335,69) -> bahu (440,57)
  p.poly([[335, 53], [440, 38], [440, 76], [335, 85]], SKIN, 2);
  p.stroke([[248, 52], [330, 55]], 3, SH); // shading tepi atas segmen 1
  p.stroke([[340, 52], [436, 40]], 3, SH); // shading tepi atas segmen 2
  // R7d (b): manset LEBIH LEBAR (x 392-440 -> 360-440) + KONTRAST. Manset lama #3a3f4a
  // (warna jaket Goodyear) tidak terbaca di atas lengan model yang sama warnanya (f1361).
  // Kini: isi #4a505e (satu tingkat lebih terang dari jaket) + piping emas #e8c45a di tiga
  // sisi + DUA kancing emas besar (dulu satu, 7x5). Manset menutupi sambungan di tepi kanan.
  p.poly([[360, 36], [440, 32], [440, 80], [360, 82]], "#4a505e", 2);
  p.stroke([[362, 38], [362, 80]], 3, "#e8c45a"); // piping emas di tepi kiri manset
  p.stroke([[362, 38], [438, 34]], 2, "#e8c45a"); // piping tepi atas
  p.stroke([[362, 80], [438, 78]], 2, "#e8c45a"); // piping tepi bawah
  p.ell(382, 58, 8, 6, "#e8c45a", 2); // kancing emas 1 (lebih besar dari R6c 7x5)
  p.ell(414, 58, 8, 6, "#e8c45a", 2); // kancing emas 2
  // thumb: short tapered limb on the upper-left of the palm, angled down-left.
  // R6c-raster2: the old thumb floated detached (8 px gap to the palm) with an oversized
  // thumbnail blob — now it OVERLAPS the palm's left edge and the nail is smaller.
  p.poly([[206, 64], [216, 56], [198, 88], [190, 98], [182, 90], [194, 60]], SKIN, 2);
  p.ell(185, 93, 5, 4, "#f7e8d8", 0, 0, 360, -40); // thumbnail
  // R7d (c): telapak LEBIH BESAR — 46 -> 58 px (+26%). Pusat TETAP (220,62) = pusat patch
  // (solve-r6c: palm-press gap 5,5/5,6 px — pusat tidak boleh pindah). Tepi kiri 191, kanan
  // 253; ATURAN KERAS TETAP: kanvas x < 170 KOSONG (label DUNLOP di kanvas x ~88).
  p.poly([[191, 44], [222, 34], [249, 44], [253, 66], [246, 92], [216, 96], [192, 90], [188, 60]], SKIN, 2);
  p.ell(238, 80, 12, 8, SH, 0); // heel shading, lower-right of the palm
  p.stroke([[196, 50], [220, 46], [244, 50]], 2, CR); // knuckle line across the palm top
  // 4 fingers pressing DOWN: R7d (c) jari LEBIH TEBAL 10 -> 13 px, ujung TETAP <= y 128
  // (di dalam patch). Knuckle y 88-90, ujung 114-126 — sama seperti R6c, hanya lebih lebar.
  const fingers: [[number, number], [number, number], [number, number], [number, number], number][] = [
    [[196, 88], [209, 88], [205, 120], [194, 120], 120], // index
    [[209, 90], [222, 90], [220, 126], [210, 126], 126], // middle (longest)
    [[222, 90], [235, 90], [235, 124], [224, 124], 124], // ring
    [[235, 88], [246, 88], [248, 114], [240, 114], 114], // pinky
  ];
  for (const [a, b, d, e, tipY] of fingers) {
    p.poly([a, b, d, e], SKIN, 2);
    const mx = (a[0] + b[0]) / 2, tx = (d[0] + e[0]) / 2;
    p.stroke([[mx - 3, 92], [tx - 3, tipY - 8]], 2, CR); // finger crease
    p.ell(tx, tipY - 6, 3, 4.5, "#f7e8d8", 0); // nail (pale ellipse, not a dot) — R6c-raster2: was 4x6, read as white pills
    p.arc(tx, tipY - 1, 6, 4, 0, 180, 2, SH); // pressed-contact shading under the fingertip
  }
};
/** a falling rubber droplet on a 300 x 300 canvas: tall teardrop, pointed top + round bulb + gloss streak.
 *  B2 §8: for the S1 drip card (cast.ts "rubber-drip", 0.28 x 0.55) — a teardrop can never read as a person:
 *  no head/body split, no legs. A2 wiring: draw: fxRubberDrip on the rubber-drip fx (cast.ts); until then the
 *  new amber fxRubber already fixes the black-figure read. */
export const fxRubberDrip = (p: Pen) => {
  p.poly([[150, 28], [198, 150], [102, 150]], "#3a2410", 0); // rim: tapered top
  p.ell(150, 185, 66, 76, "#3a2410", 0); // rim: round bulb
  p.poly([[150, 42], [190, 150], [110, 150]], "#7a4a22", 0); // amber taper
  p.ell(150, 183, 60, 70, "#7a4a22", 0); // amber bulb
  p.ell(150, 168, 46, 54, "#8f5a28", 0); // lighter core
  p.ell(128, 150, 11, 42, "#f7d9a0", 0); // gloss streak down the droplet
  p.ell(138, 108, 8, 16, "#ffe9b8", 0);
};
/** a strip of rubber pulled taut on a 300 x 300 canvas: a LONG, THIN, glossy AMBER strip with
 *  TAPERED POINTED ends (never a fat capsule) — an ARC from the grip end (bottom-left, by
 *  Goodyear's hand) to the far end (top-right). R4 §8 #7: the B4 strip was a STRAIGHT diagonal
 *  tapered band and rendered in f1164/f1156 as a rigid yellow stick floating mid-air. This one is
 *  a quadratic-Bezier ARC (grip (18,262) -> control (110,128) -> far tip (282,90)): it bows ~30 px
 *  up-left of the straight chord, leaves the hand steeply and flattens toward the far tip — a strip
 *  being PULLED, not a stick. Same tapering band (2 px at the ends, 13 px at the belly), bright
 *  amber (#b07a35 body, #e8a94e top face, #ffe9b8 gloss), a dark under-edge drawn as a separate
 *  offset band (not a fat rim), a drip bulb at the FAR end (the pulled end drips) + the grip bulb
 *  at Goodyear's hand. Same signature (p) — cast.ts "rubber-lift" (0.7 x 0.7 at (-1.46, D0+1.20,
 *  49.9)) unchanged; the grip end (18,262) is still Goodyear's right hand (-1.15, D0+0.95, 49.9). */
export const fxRubberLift = (p: Pen) => {
  const P0: [number, number] = [18, 262], P1: [number, number] = [110, 128], P2: [number, number] = [282, 90];
  const C = (s: number): [number, number] => { // quadratic Bezier centreline
    const a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s;
    return [a * P0[0] + b * P1[0] + c * P2[0], a * P0[1] + b * P1[1] + c * P2[1]];
  };
  const N = (s: number): [number, number] => { // unit normal, same side as the old (0.531, 0.848)
    const dx = 2 * (1 - s) * (P1[0] - P0[0]) + 2 * s * (P2[0] - P1[0]);
    const dy = 2 * (1 - s) * (P1[1] - P0[1]) + 2 * s * (P2[1] - P1[1]);
    const L = Math.hypot(dx, dy) || 1;
    return [-dy / L, dx / L];
  };
  // R5 §8 #3 — STRETCHED rubber, not a rod: the R4 formula (2 + 11*sin(πs)^0.8) was THICKEST
  // in the middle (13 px) and thin at the ends — a golden bar. Real pulled rubber is the
  // opposite: thin where it stretches (middle, 5 px), thick where it grips + drips (ends, 13 px).
  const th = (s: number) => 5 + 8 * Math.abs(2 * s - 1) ** 1.5; // half-thickness: 5 at belly, 13 at ends
  const band = (dy: number, scale: number): [number, number][] => {
    const top: [number, number][] = [], bot: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const s = i / 10, t = th(s) * scale, [cx, cy] = C(s), [nx, ny] = N(s);
      top.push([cx + nx * t, cy + dy + ny * t]);
      bot.push([cx - nx * t, cy + dy - ny * t]);
    }
    return [...top, ...bot.reverse()];
  };
  const bandSeg = (s0: number, s1: number, dy: number, scale: number): [number, number][] => {
    const top: [number, number][] = [], bot: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const s = s0 + ((s1 - s0) * i) / 8, t = th(s) * scale, [cx, cy] = C(s), [nx, ny] = N(s);
      top.push([cx + nx * t, cy + dy + ny * t]);
      bot.push([cx - nx * t, cy + dy - ny * t]);
    }
    return [...top, ...bot.reverse()];
  };
  p.poly(band(5, 1.15), "#3a2410", 0); // dark under-edge, offset down so it peeks below the amber
  p.poly(band(0, 1), "#b07a35", 0); // bright amber body
  p.poly(band(-4, 0.55), "#e8a94e", 0); // warm top face (upper half of the band)
  p.poly(bandSeg(0.3, 0.7, -4, 0.5), "#f2c063", 0); // R5: bright amber belly — the stretched middle catches the light (bright centre, dark ends)
  // gloss line along the top edge of the arc
  const gl: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const s = 0.08 + (0.84 * i) / 8, [cx, cy] = C(s), [nx, ny] = N(s);
    gl.push([cx + nx * 2, cy - 3 + ny * 2]);
  }
  p.line(gl, "#ffe9b8", 5, false);
  // drip bulb at the FAR end (the pulled end drips) + grip bulb at Goodyear's hand: both ends visible
  p.ell(18, 262, 10, 13, "#7a4a22", 0);
  p.ell(15, 258, 4, 6, "#ffe9b8", 0);
  // R5: far drip bulb MUCH bigger (11x9 -> 18x15) + a small drop falling off it — the far end
  // is where the rubber drips, so it must read as a drip, not a dot.
  p.ell(282, 90, 18, 15, "#7a4a22", 0);
  p.ell(276, 84, 6, 5, "#ffe9b8", 0);
  p.line([[282, 102], [282, 116]], "#7a4a22", 6, false);
  p.ell(282, 124, 7, 9, "#7a4a22", 0);
};
/** a falling pour stream on a 300 x 400 canvas (tall): a thin wobbling amber-yellow stream with a
 *  source blob at the top, a gloss line down its centre, and three detached droplets falling below
 *  it; t in 0..1 animates the droplets' fall. B4 §8 R3: the S4b pour (f781) read as "serpih kuning
 *  melayang + cakram cokelat" — fxSulfur crystals + an fxRubber lump, no falling stream, no vessel
 *  tilt. This is the stream itself. WIRING (A3, cast.ts): "sulfur-pour" (2.9, D0+1.35, 51.9,
 *  w 0.3 h 0.45) draw: fxSulfur -> draw: (p) => fxPour(p, t), cw 300 ch 400 (tall canvas);
 *  "rubber-pour" keeps fxRubber (the falling lump) — stream + lump together read as one pour. */
export const fxPour = (p: Pen, t: number) => {
  const wob = (y: number) => 6 * Math.sin(y * 0.045 + t * 6);
  const half = (y: number) => 8 - (y / 400) * 2 + (y > 260 ? (y - 260) * 0.06 : 0); // 8 -> 6, gathers at the base
  const left: [number, number][] = [], right: [number, number][] = [];
  for (let y = 8; y <= 296; y += 16) {
    left.push([150 - half(y) + wob(y), y]);
    right.push([150 + half(y) + wob(y), y]);
  }
  const stream: [number, number][] = [...left, ...right.reverse()];
  p.poly(stream, "#e8a51e", 0); // amber stream body
  // yellow sulfur top half (the mixture is sulfur-yellow where it leaves the hand)
  const topHalf: [number, number][] = [];
  for (let y = 8; y <= 168; y += 16) topHalf.push([150 - half(y) + wob(y), y]);
  for (let y = 168; y >= 8; y -= 16) topHalf.push([150 + half(y) + wob(y), y]);
  p.poly(topHalf, "#f2d95c", 0);
  // gloss line down the centre of the stream
  const gl: [number, number][] = [];
  for (let y = 20; y <= 280; y += 20) gl.push([147 + wob(y), y]);
  p.line(gl, "#fff3b0", 4, false);
  // dark edge lines so the thin stream separates from the bright stove behind it
  p.stroke(left, 2, "#a8741a");
  p.stroke(right, 2, "#a8741a");
  // source blob where the stream leaves the hand / lump
  p.ell(150, 12, 22, 12, "#f2d95c", 0);
  p.ell(144, 9, 8, 4, "#fff3b0", 0);
  // three detached droplets, falling with t (wrap so the motion loops)
  for (const [dx, base, rx, ry] of [[0, 318, 10, 14], [-13, 348, 7, 10], [13, 366, 5, 8]] as const) {
    const yy = base + ((t * 40 + dx * 3) % 26);
    p.ell(150 + dx + wob(yy), yy, rx, ry, "#e8a51e", 0);
    p.ell(150 + dx + wob(yy) - 3, yy - 4, rx * 0.3, ry * 0.35, "#fff3b0", 0);
  }
};
/** molten rubber on the hot stove, 300 x 300 canvas: an ELONGATED wobbly puddle — wider than tall
 *  (236 x 84 px), darker than raw rubber (#5e3a17 body, #7a4a22 crown), ONE thin horizontal gloss
 *  streak, a bright rim on the sunlit upper edge, and ONE droplet falling from the right edge.
 *  R5 §8 #2: the R4 puddle sat in the MIDDLE of the canvas (centre y 158) while the card's
 *  bottom (y 204-300) was empty — the puddle's lower edge floated ~0.1 m above the plate, and
 *  f1471 read it as a plate/bread disc. The puddle now sits at the BOTTOM of the canvas
 *  (centre y 232, bottom edge y ~262, 38 px from the card's bottom edge = the plate's front
 *  edge), flatter (ry 30) + wobble ±20% (was ±8%) + a WIDE gloss streak + ONE BIG droplet
 *  falling off the puddle's lower-right edge to the card's bottom edge. Anchor unchanged
 *  (2.95, D0+1.22, 52.2, w 0.6 h 0.35) — the fix is entirely INSIDE the canvas. */
export const fxMolten = (p: Pen) => {
  const puddle = (rx: number, ry: number, dy: number): [number, number][] => {
    const pts: [number, number][] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const wob = 1 + 0.13 * Math.sin(i * 2.3 + 0.7) + 0.07 * Math.sin(i * 4.1 + 2.0); // R5: ±20% wobble (was ±8%) — a very irregular edge, never a disc
      pts.push([150 + rx * wob * Math.cos(a), 232 + dy + ry * wob * Math.sin(a)]); // R5: centre y 232 — puddle sits at the card's bottom edge, ON the plate
    }
    return pts;
  };
  p.poly(puddle(132, 30, 4), "#2e1c0c", 0); // dark rim (slightly larger, offset down)
  p.poly(puddle(126, 27, 0), "#5e3a17", 0); // dark amber body — darker than raw rubber
  p.poly(puddle(100, 18, -8), "#7a4a22", 0); // warmer crown, offset up (sunlit side)
  // ONE WIDE gloss streak across the puddle (was: a 26x3 oval = a pale eye)
  p.ell(140, 216, 100, 12, "#f7d9a0", 0, 0, 360, -2);
  // ONE BIG droplet falling from the puddle's lower-right edge (x 210 -> bottom y ~259 on the
  // rim ellipse) down to the card's bottom edge (the plate's front edge): the trail + a 13x9 bulb
  p.line([[210, 258], [210, 276]], "#5e3a17", 8, false);
  p.ell(210, 284, 13, 9, "#5e3a17", 0);
  p.ell(206, 280, 4, 5, "#f7d9a0", 0);
  // bright rim on the sunlit upper edge (hard highlight = molten sheen)
  p.arc(150, 232, 118, 26, 200, 330, 5, "#e8a94e");
};
/** sulfur chunks on a 300 x 300 canvas: sharp yellow crystals (belerang — the yellow that changes everything) */
export const fxSulfur = (p: Pen) => {
  p.poly([[60, 240], [90, 130], [150, 100], [185, 165], [150, 250]], "#e8c832", 9);
  p.poly([[170, 250], [210, 150], [250, 180], [240, 250]], "#d4b41e", 8);
  p.poly([[95, 135], [130, 115], [150, 150], [115, 165]], "#f7e05a", 0);
  p.dot(120, 210, 6, "#b89a12"); p.dot(200, 210, 6, "#b89a12");
};
/** stove flame on a 300 x 400 canvas; t in 0..1 flickers the flame height (the kompor that never melts the rubber).
 *  B4 §8 R3: the old flame drew its body at canvas y 190-410 (centre cy 300) — on the flame cards
 *  (y D0+1.0, h 0.87) that maps to world D0+0.56..D0+1.02, i.e. the whole bright body sat INSIDE
 *  the brick stove body (top D0+0.95) and behind the yellow top slab (D0+1.0-1.05): f751/f781/f1471
 *  show NO flame at all. This version puts the flame body in the TOP of the canvas (base ~y 205 =
 *  world D0+1.0, exactly the stove top; tip ~y 10), so it rises visibly ABOVE the stove from every
 *  camera. Bigger + brighter too: wider outer tongue, three tongues, white-hot core, soft outer glow,
 *  rising embers. Same signature (p, t) — cast.ts flame / flame-drop / flame-vulcan unchanged. */
export const fxFlame = (p: Pen, t: number) => {
  const g = p.g;
  // R4 §8 #5 — FLAME REDRAWN (was: nested radial ellipses = an orange disc; f1471 + f751 read it
  // as a flat disc, never a flame). Now 3 ASYMMETRIC TEARDROP TONGUES, different heights/leans:
  // main (tall, leans right, tip ~y14), right (tip ~y78), left (tip ~y108) — each a wide base
  // tapering to a pointed tip, layered red #c93a12 / orange #f28c1e / yellow #ffd23e + a WHITE-HOT
  // core in the main tongue only. The radial glow is SHRUNK (r130 alpha 0.4 -> r70 alpha 0.18) —
  // the glow was what swallowed the tongues into a disc. The card's base (stove top) is canvas
  // y ~210. Same anchor, same 300x400 canvas.
  const flick = Math.sin(t * 3.1) * 0.5 + Math.sin(t * 7.3 + 1.2) * 0.5;
  // small + faint glow, centred on the base (it no longer swallows the tongues)
  g.save();
  const rg = g.createRadialGradient(150, 150, 0, 150, 150, 70);
  rg.addColorStop(0, "rgba(255, 160, 60, 0.18)"); rg.addColorStop(1, "rgba(255, 160, 60, 0)");
  g.fillStyle = rg; g.fillRect(0, 0, 300, 400);
  g.restore();
  const tg = (x0: number, yTip: number, yBase: number, wB: number, lean: number) => {
    // one teardrop: a pointed tip + a rounded wide base, in 3 layered colours, NO ink outline
    // (the colour steps themselves make the edges — a hard ink outline would flatten it into a cutout)
    for (const [col, sc, dy] of [["#c93a12", 1.0, 0], ["#f28c1e", 0.72, 8], ["#ffd23e", 0.42, 16]] as const) {
      p.poly([[x0 + lean, yTip + dy],
        [x0 + lean + wB * sc * 0.62, yTip + (yBase - yTip) * 0.38 + dy],
        [x0 + lean + wB * sc * 0.5, yBase + dy],
        [x0 + lean - wB * sc * 0.5, yBase + dy],
        [x0 + lean - wB * sc * 0.62, yTip + (yBase - yTip) * 0.38 + dy]], col as string, 0);
    }
  };
  tg(138, 14 + flick * 5, 214, 74, 18);   // MAIN tongue: tallest, leans right
  tg(214, 78 + flick * 3, 210, 46, 10);   // right tongue, shorter
  tg(76, 108 + flick * 4, 212, 44, -12);  // left tongue, shortest, leans left
  p.poly([[150, 118], [168, 152], [162, 206], [138, 206], [132, 152]], "#fff6c8", 0); // white-hot core, main tongue only
  // rising embers (rise with t)
  for (const [ex, ey, er] of [[112, 62, 5], [192, 44, 4], [150, 26, 4]] as const) {
    const yy = ey - ((t * 36) % 30);
    p.dot(ex, yy, er, "#ffd23e");
  }
};
/** a bicycle wheel / tire on a 400 x 400 canvas: black tire ring, grey rim, spokes, hub.
 *  It stands in for the pneumatic tire Goodyear did NOT invent (Dunlop 1888) — shot 9 pairs it with fxCross.
 *  R5 §8 #5 — the 0.34 m of wheel visible in f1320 read as a black disc + a red X (a prohibition
 *  sign), because the tire had no tread and the rim was mid-grey. TREAD: 12 raised blocks around
 *  the tire's outer edge (lighter rubber, tangential) + a BRIGHTER rim (#8a8a8a -> #b0b0b0) so the
 *  visible sliver reads as a WHEEL. The X itself is fxCross (cast.ts, story beat) — NOT removed. */
export const fxWheel = (p: Pen) => {
  p.ell(200, 200, 175, 175, "#1d1b22", 10); // tire
  for (let i = 0; i < 12; i++) { // tread blocks straddling the tire's outer edge (r 175)
    const a = rad(i * 30 + 15);
    p.ell(200 + 178 * Math.cos(a), 200 + 178 * Math.sin(a), 22, 12, "#3a3330", 0, 0, 360, i * 30 + 105);
  }
  p.ell(200, 200, 140, 140, "#f6f1e6", 8); // rim outer
  p.ell(200, 200, 128, 128, "#b0b0b0", 0); // rim (R5: brighter — was #8a8a8a)
  for (let i = 0; i < 12; i++) {
    const a = rad(i * 30);
    p.stroke([[200 + 18 * Math.cos(a), 200 + 18 * Math.sin(a)], [200 + 122 * Math.cos(a), 200 + 122 * Math.sin(a)]], 5, "#5a5a5a");
  }
  p.ell(200, 200, 22, 22, "#3a3f4a", 8);
};
/** bold red X on a 400 x 400 canvas: "tidak pernah" — Goodyear did NOT invent the tire */
export const fxCross = (p: Pen) => {
  for (const [a, b] of [[[60, 60], [340, 340]], [[340, 60], [60, 340]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 46, "#ffffff");
    p.stroke([a, b], 32, "#d42f2f");
  }
};

/** R7b WARNA "JRENG" — 4 kartu prop latar S9/S8 (cast.ts "r7b-*"): semua PEKAT + saling
 *  kontras (merah/kuning/biru/hijau pekat, BUKAN pastel), tiap permukaan bergradien supaya
 *  hitungan warna naik (gradien = ratusan warna unik per bentuk). Kanvas transparan di luar
 *  gambar (alphaTest 0.5 memotong sisanya) — TIDAK ADA latar persegi. */

/** R7b GRAIN (butir warna): kartu fx TIDAK BOLEH polos — bidang datar (sekalipun
 *  bergradien) hanya menyumbang ratusan warna unik, sementara batu/bata/aspal dunia yang
 *  digantikannya menyumbang ribuan (ukur wilayah R6: P2 f1320 31.946 warna, 10.802 di antaranya
 *  unik untuk wilayah itu). Grain = bintik 3x3 px rapat (step 3 = cakupan penuh) dengan
 *  jitter INDEPENDEN per kanal (+-22%) di sekitar warna dasar bentuk — tiap bintik hampir
 *  pasti triple RGB baru, jadi palet gambar mendekati jumlah bintik (ribuan-belas ribu).
 *  Bintik digambar SETELAH isi bentuk, SEBELUM outline/detail — outline tetap tajam dan
 *  menutup rembesan 1 px di tepi. Deterministik (rnd ber-seed) supaya gambar stabil.
 *  Uji raster (raster.mjs): fxCrates ~11 ribu warna unik (dulu 263). */
const inside = (pts: [number, number][], x: number, y: number): boolean => {
  let ok = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok;
  }
  return ok;
};
const grain = (p: Pen, pts: [number, number][], base: string, seed: number, step = 2, size = 2, amp = 0.22) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  let k = 0;
  for (let y = Math.floor(y0); y < y1; y += step)
    for (let x = Math.floor(x0); x < x1; x += step) {
      if (!inside(pts, x + size / 2, y + size / 2)) continue;
      k++;
      const f = (v: number) => 1 - amp + rnd(seed, k * 3 + v) * 2 * amp;
      p.poly([[x, y], [x + size, y], [x + size, y + size], [x, y + size]], mul(base, [f(0), f(1), f(2)]), 0);
    }
};

/** tali bendera pennant, kanvas 1100 x 200 (kartu 5,0 x 0,9). Tali melengkung turun
 *  (sag 24 px) + 17 pennant segitiga gantung, 6 warna pekat berselang-seling. Tiap pennant:
 *  gradFill (terang->gelap) + segitiga dalam lebih terang + ujung lebih gelap — 3 nuansa
 *  per warna. Dipakai P1 (2,0, D0+3,2, 49,0) + P1b (0,8, D0+3,2, 52,5). */
export const fxBunting = (p: Pen, H = 200) => {
  const COLS = ["#d21f2b", "#ffc400", "#1455d9", "#0a9d4d", "#ff6a00", "#d63384"];
  const SH = ["#8a1420", "#c78f00", "#0b3a9e", "#066b34", "#b34a00", "#96225c"];
  const ropeY = (x: number) => 28 + 24 * Math.sin((Math.PI * x) / 1100) ** 1.5;
  // tali: dua garis (gelap + highlight) mengikuti lengkung
  const rope: [number, number][] = [], ropeHi: [number, number][] = [];
  for (let i = 0; i <= 22; i++) { const x = (1100 * i) / 22; rope.push([x, ropeY(x)]); ropeHi.push([x, ropeY(x) - 3]); }
  p.stroke(rope, 5, "#4a3426");
  p.stroke(ropeHi, 2, "#8a6a4a");
  const tipD = H - 104; // panjang pennant mengikuti tinggi kanvas (P1: 96 px, P1b: 248 px)
  for (let i = 0; i < 17; i++) {
    const x0 = 8 + i * 64, x1 = x0 + 56, xc = (x0 + x1) / 2, yT = ropeY(xc), tipY = yT + tipD;
    const base = COLS[i % 6], sh = SH[i % 6];
    const tri: [number, number][] = [[x0, yT], [x1, yT], [xc, tipY]];
    p.gradFill(tri, base, sh, rad(-135)); // gradien terang (atas-kiri) -> gelap
    grain(p, tri, base, 100 + i); // R7b GRAIN: bintik rapat per kanal (palet pennant ~ ribuan warna)
    // segitiga dalam lebih terang (cahaya di tengah pennant) + ujung lebih gelap
    p.poly([[x0 + 10, yT + 4], [x1 - 10, yT + 4], [xc, tipY - tipD * 0.31]], mix(base, "#ffffff", 0.28), 0);
    p.poly([[xc - 9, tipY - tipD * 0.35], [xc + 9, tipY - tipD * 0.35], [xc, tipY]], mix(base, "#000000", 0.3), 0);
    p.poly(tri, null, 3); // outline tipis saja (p.poly fill=null = outline only)
  }
};

/** tumpukan peti warna-warni, kanvas 400 x 400 (kartu 1,4 x 1,4). 3 peti: merah + biru
 *  di bawah, kuning di atas (offset). Tiap peti: gradFill + garis papan + bingkai kayu gelap
 *  + palang diagonal + paku sudut. Dipakai P2 (0,5, D0+0,7, 46,5) + P5 (3,0, D0+0,45, 50,6)
 *  + P7 (1,8, D0+0,5, 53,2). */
export const fxCrates = (p: Pen) => {
  const crate = (x0: number, y0: number, w: number, h: number, base: string, sh: string, frame: string, seed: number) => {
    const rect: [number, number][] = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
    p.gradFill(rect, base, sh, rad(-135));
    grain(p, rect, base, seed); // R7b GRAIN: kayu bertekstur (palet peti ~ ribuan warna)
    // garis papan horizontal (2, lebih gelap dari muka)
    const dk = mix(base, "#000000", 0.25);
    p.stroke([[x0 + 6, y0 + h * 0.36], [x0 + w - 6, y0 + h * 0.36]], 4, dk);
    p.stroke([[x0 + 6, y0 + h * 0.68], [x0 + w - 6, y0 + h * 0.68]], 4, dk);
    // palang diagonal (bingkai dalam) + bingkai luar kayu gelap
    p.stroke([[x0 + 8, y0 + 8], [x0 + w - 8, y0 + h - 8]], 7, frame);
    p.stroke([[x0 + w - 8, y0 + 8], [x0 + 8, y0 + h - 8]], 7, frame);
    p.poly(rect, null, 8); // bingkai luar (outline tebal, warna INK via poly default)
    // paku sudut (kotak kecil, bukan dot — konsisten dengan larangan dot di patch)
    for (const [cx, cy] of [[x0 + 14, y0 + 14], [x0 + w - 14, y0 + 14], [x0 + 14, y0 + h - 14], [x0 + w - 14, y0 + h - 14]] as [number, number][])
      p.poly([[cx - 5, cy - 5], [cx + 5, cy - 5], [cx + 5, cy + 5], [cx - 5, cy + 5]], "#2e2a36", 0);
  };
  crate(18, 200, 178, 178, "#d21f2b", "#8a1420", "#5a3b22", 201); // merah, bawah-kiri
  crate(204, 210, 178, 168, "#1455d9", "#0b3a9e", "#5a3b22", 202); // biru, bawah-kanan
  crate(108, 22, 184, 172, "#ffc400", "#c78f00", "#5a3b22", 203); // kuning, atas (offset)
  // jerami keluar dari peti atas (garis-garis kuning pucat)
  p.stroke([[150, 22], [138, 2]], 3, "#f2d06a");
  p.stroke([[190, 22], [196, 0]], 3, "#f2d06a");
  p.stroke([[230, 22], [244, 4]], 3, "#f2d06a");
};

/** 3 tong berdiri, kanvas 360 x 300 (kartu 1,2 x 1,0). Merah + biru (tengah, lebih besar,
 *  di depan) + kuning. Tiap tong: badan gradFill horizontal + tutup elips + 2 hoop baja +
 *  garis papan vertikal + highlight. Dipakai P2c (2,2, D0+0,5, 47,5) + P4 (6,9, D0+0,5, 53,2)
 *  + P6 (6,0, D0+0,4, 50,8). */
export const fxBarrels = (p: Pen) => {
  const barrel = (x0: number, y0: number, w: number, h: number, base: string, sh: string, seed: number) => {
    const r = 14;
    const body = rrect(x0, y0, x0 + w, y0 + h, r);
    p.gradFill(body, base, sh, rad(180)); // cahaya dari kiri
    grain(p, body, base, seed); // R7b GRAIN: tong bertekstur
    // tutup atas (elips, lebih terang) + lingkaran dalam tutup
    p.ell(x0 + w / 2, y0 + 16, w / 2 - 6, 15, mix(base, "#ffffff", 0.3), 2);
    p.ell(x0 + w / 2, y0 + 16, w / 2 - 22, 9, mix(base, "#000000", 0.15), 0);
    // 2 hoop baja (band gelap + highlight tipis)
    for (const hy of [y0 + h * 0.3, y0 + h * 0.72]) {
      p.band([[x0 + 2, hy], [x0 + w - 2, hy]], "#3a3f4a", 9, 2);
      p.stroke([[x0 + 4, hy - 6], [x0 + w - 4, hy - 6]], 2, "#8a8f9a");
    }
    // garis papan vertikal (3, lebih gelap) + highlight kiri
    const dk = mix(base, "#000000", 0.22);
    for (const fx of [0.3, 0.55, 0.8])
      p.stroke([[x0 + w * fx, y0 + 34], [x0 + w * fx, y0 + h - 8]], 3, dk);
    p.poly([[x0 + 10, y0 + 34], [x0 + 20, y0 + 34], [x0 + 20, y0 + h - 8], [x0 + 10, y0 + h - 8]], mix(base, "#ffffff", 0.35), 0);
    p.poly(body, null, 3); // outline luar tipis
  };
  barrel(28, 52, 96, 218, "#d21f2b", "#8a1420", 301); // merah
  barrel(132, 30, 106, 248, "#1455d9", "#0b3a9e", 302); // biru (tengah, lebih besar)
  barrel(246, 58, 92, 208, "#ffc400", "#c78f00", 303); // kuning
};

/** kanopi/tenda pasar bergaris, kanvas 600 x 240 (kartu 3,0 x 1,2). 8 lajur vertikal:
 *  merah/biru/hijau/oranye pekat berselang-seling krem — kontras tinggi, ujung bawah
 *  bergerigi setengah-lingkaran (scallop). Tiap lajur gradFill vertikal + outline tipis.
 *  Dipakai P8c (4,7, D0+2,8, 54,5) — pita warna di atas papan S9c/S9d. */
/** Kanopi pasar, kanvas 600 x 240 (kartu 3,0 x 1,2). 12 lajur vertikal (50 px,
 *  6 warna jenuh + krem selang-seling) + pita trim horizontal navy + garis emas +
 *  kelim tengah tiap lajur (lipatan kain) + valance merah gelap + scallop bawah.
 *  R7b: lajur rapat + trim + kelim = DENSITAS TEPI TINGGI — kanopi v1 (8 lajur polos)
 *  menutup jendela gedung di S9c dan MENURUNKAN edge face1390 6,77->5,68 / twist1440
 *  6,12->5,06 (simulasi komposit) karena tepi jendela yang tertutup > tepi kanopi.
 *  Dipakai P8c (4,7, D0+2,8, 54,5) — stage 9. */
export const fxAwning = (p: Pen) => {
  const COLS = ["#d21f2b", "#ffc400", "#1455d9", "#0a9d4d", "#ff6a00", "#d63384"];
  const SH = ["#8a1420", "#c78f00", "#0b3a9e", "#066e37", "#b34a00", "#96205c"];
  // lajur terang: BUKAN krem pucat (sat ~0,15 — mendesaturasi, pelajaran D5a "tekstur
  //  PUTIH mendesaturasi") tapi biru-langit pucat / emas pucat (sat ~0,30) selang-seling.
  const LIGHTS = ["#cfe4ff", "#ffe9a8"], LIGHTSH = ["#a8c8e8", "#e0bd6e"];
  const NW = 12, SW = 600 / NW; // 12 lajur @ 50 px
  // valance atas (pita merah gelap + highlight) — seperti v1
  p.gradFill([[0, 0], [600, 0], [600, 16], [0, 16]], "#8a1420", "#5f0d16", rad(-135));
  p.stroke([[0, 16], [600, 16]], 2, "#5f0d16");
  for (let i = 0; i < NW; i++) {
    const x0 = i * SW, x1 = x0 + SW;
    const sat = i % 2 === 0, ci = (i / 2) | 0;
    const li = ((i - 1) / 2) | 0; // indeks lajur terang (i ganjil)
    const base = sat ? COLS[ci % 6] : LIGHTS[li % 2], sh = sat ? SH[ci % 6] : LIGHTSH[li % 2];
    const rect: [number, number][] = [[x0, 16], [x1, 16], [x1, 196], [x0, 196]];
    p.gradFill(rect, base, sh, rad(-135));
    grain(p, rect, base, 500 + i); // R7b GRAIN: kain bertekstur (palet kanopi ~ ribuan warna)
    // kelim tengah lajur (lipatan kain, 30% lebih gelap — langkah Sobel cukup untuk edge T=120)
    const seam = mix(base, "#000000", 0.3);
    p.stroke([[(x0 + x1) / 2, 18], [(x0 + x1) / 2, 194]], 4, seam);
    p.poly(rect, null, 2); // outline tipis antar-lajur
  }
  // pita trim horizontal (navy, kontras dengan semua lajur) + garis emas tepi — tepi
  //  horizontal panjang (kanopi v1 hanya punya tepi vertikal + scallop).
  const band: [number, number][] = [[0, 104], [600, 104], [600, 128], [0, 128]];
  p.gradFill(band, "#1e2f6e", "#14204d", rad(-135));
  grain(p, band, "#1e2f6e", 599);
  p.stroke([[0, 102], [600, 102]], 2, "#ffc400"); // garis emas atas
  p.stroke([[0, 130], [600, 130]], 2, "#ffc400"); // garis emas bawah
  p.stroke([[0, 104], [600, 104]], 2, "#14204d");
  p.stroke([[0, 128], [600, 128]], 2, "#14204d");
  // pita kedua (INK gelap + garis emas) — R7b3: kanopi butuh LEBIH BANYAK tepi horizontal
  //  (simulasi: kanopi menutupi tepi jendela gedung di S9c, edge face1390/twist1440 turun
  //  di bawah 6%; pita kedua + kanopi diperkecil memulihkan margin edge).
  const band2: [number, number][] = [[0, 158], [600, 158], [600, 178], [0, 178]];
  p.gradFill(band2, "#241726", "#17101c", rad(-135));
  grain(p, band2, "#241726", 598);
  p.stroke([[0, 156], [600, 156]], 2, "#ffc400"); // garis emas atas pita kedua
  p.stroke([[0, 158], [600, 158]], 2, "#17101c");
  p.stroke([[0, 178], [600, 178]], 2, "#17101c");
  // scallop bawah: SETENGAH-lingkaran (ry 32, lebih dalam dari v1) — fill setengah-cakram
  //  + outline busur saja (p.arc, tanpa tali busur).
  for (let i = 0; i < NW; i++) {
    const x0 = i * SW, x1 = x0 + SW;
    const sat = i % 2 === 0, ci = (i / 2) | 0;
    const li2 = ((i - 1) / 2) | 0;
    const base = sat ? COLS[ci % 6] : LIGHTS[li2 % 2];
    p.ell((x0 + x1) / 2, 196, SW / 2 - 1, 32, base, 0, 0, 180);
    p.arc((x0 + x1) / 2, 196, SW / 2 - 1, 32, 0, 180, 2);
  }
};
