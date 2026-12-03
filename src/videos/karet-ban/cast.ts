// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, GOODYEAR, MRS_GOODYEAR, HELPER, KID, townsfolk,
  fxBurst, fxStars, fxCreak, fxRing, fxBlob, fxShadow, fxContact,
  fxRubber, fxRubberDrip, fxRubberLift, fxPressPatch, fxHandOnTire, fxSulfur, fxFlame, fxPour, fxMolten, fxWheel, fxCross, fxCoin, fxSplash,
  fxBunting, fxAwning, mul, mix,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, D0, SHOTS, STOVE, BENCH, CART_POS, SNAP, DROP0, DROP1, V3, dropU, smooth, clamp01, BridgeState,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
export const SIGN_AT: V3 = [2.25, D0, -30.9]; // bridge sign position (karet-ban: never visible — world sets sign.visible only for id >= 14 — kept so the World constructor doesn't crash on SIGN_AT[0])
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
/** head-shape seed: 7 shapes, so characters in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.66, 0.53, -0.53).normalize(); // el ~32 deg, matches LIGHTS day el (long shadows, photo-like)
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" | "night" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = { 1: [2.54, 4.96], 2: [13.46], 3: [20.06, 21.14], 4: [24.28], 5: [26.82, 30.68], 6: [32.8], 7: [38.44], 8: [42.76], 9: [44.84, 50.24], 10: [52.64] };
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden" | "night", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], night: [0.12, 0.13, 0.25] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.62 * sc, h: 0.48 * sc, flat: true, rot }); // was 0.52 x 0.40: contact pool too small to ground the feet (bridge element-100)
};

// ---------------- R9C WOOD — gambar ulang peti/barel sebagai KAYU (cast.ts SAJA) ----------------
// Anotasi L (press/twist R8): peti/barel toon.ts terbaca "dinding kotak warna datar ber-X".
// toon.ts FENCE TERTUTUP di R9 — gambar ulang dilakukan DI SINI sebagai draw-function lokal
// (Pen + mul/mix dari toon.ts), lalu semua call-site `draw: fxCrates/fxBarrels` dialihkan.
// Aturan: kanvas SAMA (peti 400x400, tong 360x300), posisi/ukuran kartu TIDAK berubah (fix R8),
// warna cat TETAP jenuh (merah/biru/kuning — peti dicat warna-warni itu MASUK AKAL, koreksi L 14:49).
// Yang berubah = STRUKTUR KAYU yang terbaca di skala layar (kartu 0.9-1.4 m -> ~120-180 px layar;
// detail 4px kanvas toon.ts = ~1.2px layar = tak terlihat; detail baru >=5-8px kanvas):
// peti = 4 papan horizontal bertint beda + celah gelap 8px + serat wavy panjang + bingkai tepi
// + paku + bekas pakai; X diagonal DIHAPUS (itulah yang membuat "dinding ber-X").
// Tong = 5 papan vertikal bertint beda + celah 5px + serat vertikal + hoop lebar + keling
// + tutup berpapan + sumbat. Stensil = cap cincin+tetes (bukan teks: shim raster tak punya
// fillText; bentuk ini terbaca sebagai cap/stempel di skala layar).
type P2c = [number, number];
const rnd9c = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const inside9c = (pts: P2c[], x: number, y: number): boolean => {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
};
/** grain kasar R9C: blok 4px (bukan speckle 2px toon.ts — tak terlihat di skala layar), amp +-22%
 *  (R9C-b: 18% -> 22% — tambah variansi warna tanpa kembali ke speckle halus) */
const grain9c = (p: Pen, pts: P2c[], base: string, seed: number, step = 4, size = 4, amp = 0.22) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  let k = 0;
  for (let y = Math.floor(y0); y < y1; y += step)
    for (let x = Math.floor(x0); x < x1; x += step) {
      if (!inside9c(pts, x + size / 2, y + size / 2)) continue;
      k++;
      const f = (v: number) => 1 - amp + rnd9c(seed, k * 3 + v) * 2 * amp;
      p.poly([[x, y], [x + size, y], [x + size, y + size], [x, y + size]], mul(base, [f(0), f(1), f(2)]), 0);
    }
};
/** serat kayu wavy PANJANG mengikuti arah papan — pengganti speckle untuk "kayu" */
const fiber9c = (p: Pen, x0: number, y0: number, x1: number, y1: number, col: string, w: number, seed: number, wob = 3) => {
  const pts: P2c[] = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + (rnd9c(seed, i) - 0.5) * 2 * wob]);
  }
  p.stroke(pts, w, col);
};
/** rounded-rect sebagai daftar titik (rrect toon.ts privat — salinan algoritma) */
const rrect9c = (x0: number, y0: number, x1: number, y1: number, r: number, n = 6): P2c[] => {
  const pts: P2c[] = [];
  const rad9 = (d: number) => (d * Math.PI) / 180;
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]] as const)
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad9(a + (90 * i) / n)), cy + r * Math.sin(rad9(a + (90 * i) / n))]);
  return pts;
};
/** satu peti kayu dicat: 4 papan horizontal bertint beda + celah gelap + bingkai tepi + paku + bekas pakai.
 *  R9C-b: SEMUA bagian gelap DITINT ke warna dasar peti (bukan cokelat/hitam netral) — sim R9C
 *  membuktikan cokelat netral membunuh colorful (NEW-CONTROL cf -4,0 press): celah/bingkai
 *  gelap-merah di peti merah (dst.) tetap terbaca GELAP via kontras luminansi, tapi menyimpan
 *  chroma (rg besar) sehingga colorful tidak jatuh. Struktur kayu dipertahankan penuh. */
const crateWood9c = (p: Pen, x0: number, y0: number, w: number, h: number, base: string, seed: number) => {
  const rect: P2c[] = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
  const dark = mix(base, "#000000", 0.6); // celah: bayangan antar-papan, tetap se-hue
  const frame = mix(base, "#000000", 0.38); // bingkai tepi: kayu gelap se-hue (dulu #5a3b22 netral)
  const tints = [mix(base, "#ffffff", 0.16), base, mix(base, "#000000", 0.20), mix(base, "#ffffff", 0.08)];
  const ph = h / 4;
  for (let i = 0; i < 4; i++) {
    const py0 = y0 + i * ph, py1 = py0 + ph;
    const plank: P2c[] = [[x0, py0], [x0 + w, py0], [x0 + w, py1], [x0, py1]];
    p.gradFill(plank, tints[i], mix(tints[i], "#000000", 0.25), -Math.PI * 0.75);
    grain9c(p, plank, tints[i], seed * 10 + i);
    fiber9c(p, x0 + 10, py0 + ph * 0.32, x0 + w - 10, py0 + ph * 0.28, mix(base, "#000000", 0.30), 4, seed * 20 + i * 2);
    fiber9c(p, x0 + 14, py0 + ph * 0.68, x0 + w - 14, py0 + ph * 0.74, mix(base, "#000000", 0.22), 3, seed * 20 + i * 2 + 1);
  }
  // celah gelap antar-papan (digambar SETELAH semua papan — kalau di dalam loop, papan
  // berikutnya menutup setengah garisnya): 8px, se-hue, terbaca di skala layar.
  for (let i = 1; i < 4; i++)
    p.stroke([[x0 + 2, y0 + i * ph], [x0 + w - 2, y0 + i * ph]], 8, dark);
  // bingkai tepi (battens kayu gelap se-hue 12px) — peti kayu asli = papan + bingkai, BUKAN X.
  p.poly([[x0, y0], [x0 + 12, y0], [x0 + 12, y0 + h], [x0, y0 + h]], frame, 2);
  p.poly([[x0 + w - 12, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0 + w - 12, y0 + h]], frame, 2);
  p.poly([[x0, y0], [x0 + w, y0], [x0 + w, y0 + 12], [x0, y0 + 12]], frame, 2);
  p.poly([[x0, y0 + h - 12], [x0 + w, y0 + h - 12], [x0 + w, y0 + h], [x0, y0 + h]], frame, 2);
  // paku: kotak gelap di tiap ujung papan (di atas batten — paku menembus batten ke papan)
  for (let i = 0; i < 4; i++) {
    const cy = y0 + (i + 0.5) * ph;
    for (const cx of [x0 + 6, x0 + w - 6])
      p.poly([[cx - 4, cy - 4], [cx + 4, cy - 4], [cx + 4, cy + 4], [cx - 4, cy + 4]], "#2e2a36", 0);
  }
  // bekas pakai: 2 goresan terang (cat terkelupas) + 1 sudut chip gelap se-hue
  p.stroke([[x0 + w * 0.2, y0 + h * 0.55], [x0 + w * 0.45, y0 + h * 0.48]], 5, mix(base, "#ffffff", 0.38));
  p.stroke([[x0 + w * 0.6, y0 + h * 0.2], [x0 + w * 0.78, y0 + h * 0.26]], 4, mix(base, "#ffffff", 0.30));
  p.poly([[x0 + w - 14, y0 + h], [x0 + w, y0 + h], [x0 + w, y0 + h - 14]], mix(base, "#000000", 0.65), 0);
  p.poly(rect, null, 6);
};
/** satu tong kayu dicat: 5 papan vertikal bertint beda + celah + serat + hoop lebar + keling + tutup berpapan.
 *  R9C-b: celah/sumbat DITINT se-hue (bukan #241a12 netral) — alasan sama seperti peti (§crateWood9c). */
const barrelWood9c = (p: Pen, x0: number, y0: number, w: number, h: number, base: string, seed: number) => {
  const body = rrect9c(x0, y0, x0 + w, y0 + h, 14);
  const dark = mix(base, "#000000", 0.6);
  const tints = [mix(base, "#ffffff", 0.16), base, mix(base, "#000000", 0.20), mix(base, "#ffffff", 0.08), mix(base, "#000000", 0.10)];
  const sw = w / 5;
  for (let i = 0; i < 5; i++) {
    const sx0 = x0 + i * sw, sx1 = sx0 + sw;
    const stave: P2c[] = [[sx0, y0], [sx1, y0], [sx1, y0 + h], [sx0, y0 + h]];
    p.clip(body, () => {
      p.poly(stave, tints[i], 0);
      grain9c(p, stave, tints[i], seed * 10 + i);
    });
    fiber9c(p, sx0 + sw / 2, y0 + 40, sx0 + sw / 2 + 2, y0 + h - 12, mix(base, "#000000", 0.26), 3, seed * 20 + i);
  }
  // celah gelap antar-stave (SETELAH semua stave — alasan sama seperti peti)
  for (let i = 1; i < 5; i++)
    p.stroke([[x0 + i * sw, y0 + 30], [x0 + i * sw, y0 + h - 6]], 5, dark);
  // highlight kiri (cahaya dari kiri — dipertahankan dari fxBarrels)
  p.poly([[x0 + 10, y0 + 34], [x0 + 20, y0 + 34], [x0 + 20, y0 + h - 8], [x0 + 10, y0 + h - 8]], mix(base, "#ffffff", 0.35), 0);
  // tutup atas: elips lebih terang + 3 garis papan melintang + sumbat (elips kecil, bukan dot)
  p.ell(x0 + w / 2, y0 + 16, w / 2 - 6, 15, mix(base, "#ffffff", 0.3), 2);
  p.ell(x0 + w / 2, y0 + 16, w / 2 - 22, 9, mix(base, "#000000", 0.15), 0);
  for (const fx of [0.3, 0.55, 0.8])
    p.stroke([[x0 + w * fx - 8, y0 + 8], [x0 + w * fx + 8, y0 + 24]], 3, mix(base, "#000000", 0.35));
  p.ell(x0 + w * 0.62, y0 + 16, 7, 5, dark, 0);
  // 2 hoop baja LEBAR (12px, dulu 9px) + highlight + keling
  for (const hy of [y0 + h * 0.3, y0 + h * 0.72]) {
    p.band([[x0 + 2, hy], [x0 + w - 2, hy]], "#3a3f4a", 12, 2);
    p.stroke([[x0 + 4, hy - 7], [x0 + w - 4, hy - 7]], 2, "#8a8f9a");
    for (const rx of [x0 + w * 0.25, x0 + w * 0.75])
      p.poly([[rx - 3, hy - 3], [rx + 3, hy - 3], [rx + 3, hy + 3], [rx - 3, hy + 3]], "#14161c", 0);
  }
  p.poly(body, null, 3);
};
/** peti kayu dicat (tata letak 3 peti SAMA seperti fxCrates — posisi/ukuran kartu tak berubah) */
export const fxCratesWood = (p: Pen) => {
  crateWood9c(p, 18, 200, 178, 178, "#b0402a", 201);
  crateWood9c(p, 204, 210, 178, 168, "#2f5f8f", 202);
  crateWood9c(p, 108, 22, 184, 172, "#d9a521", 203);
  // stensil maker-mark di peti kuning atas: cincin krem + tetes karet (cap, bukan teks)
  p.arc(200, 108, 26, 26, 0, 360, 5, "#f5efe0");
  p.ell(200, 108, 10, 14, "#f5efe0", 0);
  // jerami keluar dari peti atas (dipertahankan dari fxCrates)
  p.stroke([[150, 22], [138, 2]], 3, "#f2d06a");
  p.stroke([[190, 22], [196, 0]], 3, "#f2d06a");
  p.stroke([[230, 22], [244, 4]], 3, "#f2d06a");
};
/** tong kayu dicat (tata letak 3 tong SAMA seperti fxBarrels — posisi/ukuran kartu tak berubah) */
export const fxBarrelsWood = (p: Pen) => {
  barrelWood9c(p, 28, 52, 96, 218, "#b0402a", 301);
  barrelWood9c(p, 132, 30, 106, 248, "#2f5f8f", 302);
  barrelWood9c(p, 246, 58, 92, 208, "#d9a521", 303);
};
/** SATU tong hijau (prop baru R9C D1d-70, 0.7x0.58): hijau = keluarga hue ke-4 di klaster tong
 *  (merah/biru/kuning sudah ada) supaya gain colorful per area maksimal; tong dicat hijau masuk
 *  akal di bengkel (cat + shutter hijau di fasad yang sama). */
export const fxBarrelOneWood = (p: Pen) => {
  barrelWood9c(p, 30, 18, 300, 264, "#4a8a55", 401);
};

// ---------------- crowd by shot ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };

/** a standing character helper: front view, timed expression */
const stand = (cam: CamInfo, t: number, out: Stage, who: Who, x: number, z: number, expr: Expr, scale = 1, y = D0) => {
  out.places.push(person(cam, who, x, y, z, { side: false, mirror: false },
    { mode: "stand", expr, blink: lidAt(t, who.i) }, {}, scale));
  blob(out, x, y, z, scale);
};

/** everything with a face in shot `id` at time t — Goodyear / vulkanisasi (10 scenes, script.txt).
 *  Times below are VO seconds from audio/words.json. */
export const stage = (id: number, t: number, b: BridgeState, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const G: Who = { i: 1, o: GOODYEAR, okey: "goodyear" };
  const HELP: Who = { i: 2, o: HELPER, okey: "helper" };
  const WIFE: Who = { i: 3, o: MRS_GOODYEAR, okey: "wife" };
  const KIDW: Who = { i: 4, o: KID, okey: "kid" };
  if (id === 1) { // HOOK: golden grove — Goodyear + helper, hook paradox ("bukannya meleleh", t 2.54; "Itulah", t 4.96)
    stand(cam, t, out, G, 179, 70, "pained"); // MENGULENI karet mentah lengket: strain sepanjang shot
    stand(cam, t, out, HELP, 181.6, 70.6, t < 4.96 ? "grin" : "nervous");
    // R10C (solver v2-work/solve-r10c.mjs §1: 0 FAIL di f61+f241): jamur R9 = bola+tetes
    // MELAYANG bebas (179.9,69.9) 0.9 m di timur G, celah 0.05-0.07 frame dari badan G.
    // PINDAH ke sisi-kiri (screen) G, 0.2 m DI DEPAN bidang G (resep bola-Helper yang
    // terbukti: 0.24 m di depan bidang Helper, tumpang 100%): bola (179.36,70.01),
    // tumpang-G 65%/63%, tetes menempel (tumpang-bola 50%) + miring rot 0.35 — terbaca
    // karet dipegang + tetesan di sisi badan, bukan jamur berdiri bebas.
    out.fx.push({ key: "rubber-held", cw: 300, ch: 300, draw: fxRubber, x: 179.36, y: D0 + 1.0, z: 70.01, w: 0.5, h: 0.5 });
    out.fx.push({ key: "rubber-drip", cw: 300, ch: 300, draw: fxRubberDrip, x: 179.36, y: D0 + 0.75, z: 70.01, w: 0.28, h: 0.55, rot: 0.35 }); // B2 §8 fxRubberDrip (A2 wiring): tetesan simetris amber, tak bisa terbaca sebagai orang
    // A2 (§8 #4, H3 kedua tokoh): Helper MENGULENI BERSAMA — gumpalan karet kedua di tangannya
    out.fx.push({ key: "rubber-helper", cw: 300, ch: 300, draw: fxRubber, x: 181.3, y: D0 + 1.0, z: 70.5, w: 0.4, h: 0.4 });
  } else if (id === 2) { // DINGIN: Goodyear holds the stiff cracked rubber (mengeras t 13.46, retak t 14.30)
    stand(cam, t, out, G, -1.5, 50, "pained");
    // DIBANTING/dipatahkan: 2 kartu pecahan terpisah sedikit (bukan 1 gumpalan utuh)
    out.fx.push({ key: "rubber-shard1", cw: 300, ch: 300, draw: fxRubber, x: -1.7, y: D0 + 1.0, z: 50, w: 0.42, h: 0.42, rot: 0.4 });
    out.fx.push({ key: "rubber-shard2", cw: 300, ch: 300, draw: fxRubber, x: -1.3, y: D0 + 0.95, z: 50, w: 0.4, h: 0.4, rot: -0.4 });
    if (t >= 13.46) creakFx(t, [[-1.5, D0 + 2.0, 50]], out, 0.5);
  } else if (id === 3) { // 5 TAHUN: mixing at the bench; bankrupt (t 20.06) -> poor family (t 21.14)
    stand(cam, t, out, G, -3.5, 51.5, t < 21.14 ? "nervous" : "pained"); // menghitung koin kosong: nervous sejak awal shot
    if (t < 20.06) out.fx.push({ key: "coin-count", cw: 300, ch: 300, draw: fxCoin, x: -3.0, y: D0 + 1.1, z: 51.4, w: 0.25, h: 0.25 }); // koin di tangan (fxCoin sudah ada di toon.ts)
    out.fx.push({ key: "rubber-bench", cw: 300, ch: 300, draw: fxRubber, x: -3.2, y: D0 + 1.05, z: 51.5, w: 0.42, h: 0.42 });
    out.fx.push({ key: "sulfur-bench", cw: 300, ch: 300, draw: fxSulfur, x: -3.9, y: D0 + 1.0, z: 51.2, w: 0.4, h: 0.4 });
    out.fx.push({ key: "rubber-fail1", cw: 300, ch: 300, draw: fxRubber, x: -4.3, y: D0 + 0.4, z: 52.3, w: 0.36, h: 0.36 });
    out.fx.push({ key: "rubber-fail2", cw: 300, ch: 300, draw: fxRubber, x: -2.6, y: D0 + 0.35, z: 52.6, w: 0.36, h: 0.36 });
    stand(cam, t, out, WIFE, -1, 52, t < 21.14 ? "nervous" : "pained");
    // A2 (§8 #4, H3 kedua tokoh): Wife MENGHITUNG KOIN bersama Goodyear (koin kedua di tangannya,
    // t<20.06 sama seperti koin Goodyear); Kid MEMEGANG karet (gumpalan kecil). CATAT JUJUR:
    // "Kid menunjuk papan TUTUP" TIDAK BISA — billboard depan, tanpa pose lengan; didekati Kid
    // memegang karet + berdiri menghadap sisi bangku/TUTUP (barat).
    if (t < 20.06) out.fx.push({ key: "coin-wife", cw: 300, ch: 300, draw: fxCoin, x: -1.3, y: D0 + 1.1, z: 51.9, w: 0.22, h: 0.22 });
    out.fx.push({ key: "rubber-kid", cw: 300, ch: 300, draw: fxRubber, x: 0.6, y: D0 + 0.9, z: 52.4, w: 0.25, h: 0.25 });
    stand(cam, t, out, KIDW, 0.6, 52.5, "nervous", 0.72);
  } else if (id === 4) { // STOVE: the accident approach ("Lalu suatu hari" t 24.28; year card via Bridge.tsx)
    // A2 (§8 #6): Goodyear (2.2,51) -> (2.6,51.2) — ke sumbu kamera pouring CU S4b; S4a wide tetap UTUH.
    stand(cam, t, out, G, 2.6, 51.2, t < 24.28 ? "neutral" : "shock");
    out.fx.push({ key: "flame", cw: 300, ch: 400, draw: (p) => fxFlame(p, t), x: 3.2, y: D0 + 1.0, z: 52.5, w: 0.55, h: 0.73 });
    out.fx.push({ key: "sulfur-stove", cw: 300, ch: 300, draw: fxSulfur, x: 2.9, y: D0 + 1.08, z: 52.25, w: 0.38, h: 0.38 }); // A3 R3: (2.6,52.5) -> (2.9,52.25) di atas pelat api — anchor lama 0,15 m barat badan kompor, melayang di samping kepala Goodyear (f751, kartu G menutupi 55%); kini di ujung barat pelat, di bawah aliran tuang S4b
    // A2 POURING (S4b, t>=25.23 = f757 "SEPOTONG"): tuangan belerang + gumpalan karet mengalir
    // dari tangan Goodyear ke kompor — tangan + tuangan + api semua di frame S4b.
    // R7b: peti warna di latar kompor (1,8, D0+0,5, 53,2) — solver v2-work/solve-r7b.mjs
    // v4: 0 FAIL di f751 (di balik G 27%) + f781 (di balik G 21%, pour 3%); pour780 warna
    // 97.465 -> +2.535 menuju 100k; drop814 (S5c) juga terbaca lewat kartu yang sama.
    out.fx.push({ key: "r7b-crate-stove", cw: 400, ch: 400, draw: fxCratesWood, x: 2.2, y: D0 + 0.5, z: 53.2, w: 1.2, h: 1.2 }); // R7b3: 1.0->1.2; R10C: x 1.8->2.2 (solver §3a: f814 UTUH x1=0.96, 0 cover subjek di 10 frame)
    if (t >= 25.23) {
      // A3 R3 wiring B4 (fxPour baru, toon.ts:1068): aliran jatuh tipis 300x400 — draw fxSulfur ->
      // (p) => fxPour(p, t) + ch 300 -> 400 (kanvas TINGGI; ch 300 memotong aliran). Anchor TETAP
      // (2.9,D0+1.35,51.9) per B4; rubber-pour TETAP fxRubber (gumpalan jatuh di ujung aliran).
      out.fx.push({ key: "sulfur-pour", cw: 300, ch: 400, draw: (p) => fxPour(p, t), x: 2.9, y: D0 + 1.35, z: 51.9, w: 0.3, h: 0.45 });
      out.fx.push({ key: "rubber-pour", cw: 300, ch: 300, draw: fxRubber, x: 2.95, y: D0 + 1.15, z: 52.1, w: 0.35, h: 0.3 });
    }
  } else if (id === 5) { // JATUH + "Ternyata tidak": the sulfur-mixed lump drops onto the hot stove (26.82-27.14 s), then bursts; shock turns to a grin at "Ternyata" (t 30.68)
    stand(cam, t, out, G, 2.2, 51, t < 30.68 ? "shock" : "grin");
    const u = dropU(t);
    if (t < DROP1) {
      const y = D0 + 2.3 - u * 1.15, x = 2.6 + u * 0.6;
      out.fx.push({ key: "rubber-fall", cw: 300, ch: 300, draw: fxRubber, x, y, z: 52.5, w: 0.45, h: 0.45 });
    } else {
      out.fx.push({ key: "rubber-stove", cw: 300, ch: 300, draw: fxRubber, x: 3.2, y: D0 + 1.2, z: 52.5, w: 0.45, h: 0.45 });
    }
    out.fx.push({ key: "flame-drop", cw: 300, ch: 400, draw: (p) => fxFlame(p, t), x: 3.2, y: D0 + 1.0, z: 52.5, w: 0.65, h: 0.87 });
    // R7b: peti warna yang sama (stage 4) — f815 IN area 6,8% (di balik bench 15%), f790/f805 OUT.
    out.fx.push({ key: "r7b-crate-stove", cw: 400, ch: 400, draw: fxCratesWood, x: 2.2, y: D0 + 0.5, z: 53.2, w: 1.2, h: 1.2 }); // R7b3: 1.0->1.2; R10C: x 1.8->2.2 (solver §3a: f814 UTUH x1=0.96, 0 cover subjek di 10 frame)
    if (t >= DROP1 && t < DROP1 + 0.6) {
      const u2 = q((t - DROP1) / 0.6, 30);
      out.fx.push({ key: `heatburst${u2}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u2), x: 3.2, y: D0 + 1.3, z: 52.5, w: 0.9, h: 0.9 });
    }
    if (t >= 30.68 && t < 31.34) {
      const u = q((t - 30.68) / 0.66, 30);
      out.fx.push({ key: `stars${u}`, cw: 420, ch: 210, draw: (p) => fxStars(p, u), x: 2.2, y: D0 + 2.3, z: 51, w: 0.9, h: 0.45 });
    }
  } else if (id === 6) { // LENTUR: Goodyear stretches the rubber — hard, yet flexible, not sticky, no cracks
    stand(cam, t, out, G, 2.2, 51, "grin");
    // the card is stretched wide + short: the lump visibly elongates between his hands
    out.fx.push({ key: "rubber-stretch", cw: 300, ch: 300, draw: fxRubber, x: 2.2, y: D0 + 1.35, z: 51, w: 0.95, h: 0.32 });
    // GAG tanpa kata: karet menempel di sepatu seperti permen karet (strand vertikal di kaki)
    out.fx.push({ key: "rubber-shoe", cw: 300, ch: 300, draw: fxRubber, x: 2.2, y: D0 + 0.15, z: 51, w: 0.22, h: 0.5 });
  } else if (id === 7) { // VULKANISASI: Goodyear lifts the rubber high ("vulkanisasi" t 38.44; year card via Bridge.tsx)
    stand(cam, t, out, G, -1.5, 50, t < 38.44 ? "grin" : "laugh");
    if (t >= 38.44) {
      // A3 R3: strip PINDAH dari atas kepala ke tangan Goodyear (tugas R3 item 3 — f1164: kapsul
      // cokelat melayang tanpa tangan). fxRubberLift BARU B4 (toon.ts:1029): strip panjang/tipis/
      // amber, ujung grip di bawah-kiri kanvas (16,256) + drip bulb; offset grip dari pusat kartu
      // (+0,447w, -0,353h) → pusat kartu (-1,46, D0+1,20, 49,9) menaruh ujung grip TEPAT di tangan
      // kanan Goodyear (-1,15, D0+0,95, 50); strip 0,7 m (dulu 0,42) melintang dada ke bahu kiri
      // (-1,77, D0+1,34). z=49,9 (0,1 m di depan bidang kartu tokoh, cegah z-fighting). Kamera S7c
      // ikut turun (story.ts) agar tangan + strip + Wife seframe. DOF f1162 = pusat strip baru.
      out.fx.push({ key: "rubber-lift", cw: 300, ch: 300, draw: fxRubberLift, x: -1.46, y: D0 + 1.20, z: 49.9, w: 0.7, h: 0.7 });
    }
    // A2 (§8 #5): Helper (0.3,51.2) -> (2.2,50.6) — di v2 ia berdiri TEPAT di garis kamera S7b ->
    // papan diagram, menutupi "L" BELERANG + "S" PANAS (f1156); kini di timur papan (di samping meja
    // kerja, 0,4 m dari tepinya), label BELERANG/PANAS/LENTUR terbaca penuh. Helper MEMEGANG ujung
    // karet lentur (pita kedua di tangannya, §8 #4 H3 kedua tokoh).
    stand(cam, t, out, HELP, 2.2, 50.6, "grin");
    out.fx.push({ key: "rubber-helper7", cw: 300, ch: 300, draw: fxRubber, x: 2.2, y: D0 + 1.1, z: 50.6, w: 0.5, h: 0.22 });
    // R7b: peti warna yang sama — f1062/f1164/f1156/f1171 IN area 0,8-1,0% (di balik boardMAIN 4%), 0 FAIL.
    out.fx.push({ key: "r7b-crate-stove", cw: 400, ch: 400, draw: fxCratesWood, x: 2.2, y: D0 + 0.5, z: 53.2, w: 1.2, h: 1.2 }); // R7b3: 1.0->1.2; R10C: x 1.8->2.2 (solver §3a: f814 UTUH x1=0.96, 0 cover subjek di 10 frame)
    // Wife "menunjuk diagram": CATAT JUJUR — menunjuk (pose lengan) TIDAK BISA (billboard depan);
    // didekati Wife berdiri di sisi barat papan + smile (posisi -2.6,51.3 TETAP).
    stand(cam, t, out, WIFE, -2.6, 51.3, "smile"); // v2: (-3.5,51.5) -> (-2.6,51.3) — masuk frame S7b
  } else if (id === 8) { // 1844 + KOREKSI: patent (year card via Bridge.tsx), then he NEVER invented the tire — red X over the wheel (42.76-44.08)
    stand(cam, t, out, G, 2, 49, t < 42.76 ? "grin" : "stern");
    out.fx.push({ key: "wheel", cw: 400, ch: 400, draw: fxWheel, x: 6.5, y: D0 + 1.0, z: 47.5, w: 1.1, h: 1.1 });
    if (t >= 42.76 && t < 44.08) {
      out.fx.push({ key: "wheel-x", cw: 400, ch: 400, draw: fxCross, x: 6.5, y: D0 + 1.0, z: 47.5, w: 1.0, h: 1.0 });
    }
    stand(cam, t, out, HELP, 1.2, 51.5, "grin");
    stand(cam, t, out, WIFE, -3.5, 51.5, "smile");
    // R7b WARNA "JRENG" (solver v2-work/solve-r7b.mjs v4: 0 FAIL / 0 WARN di f1200+f1320):
    // bunting di atas jalan (f1320 area 12,1%), peti selatan (22,3%), tong selatan (6,0%),
    // tong timur jauh (1,3%). Total area jenuh f1320 ~41,7% (R6: sat 0,178 / colorful 35,5).
    out.fx.push({ key: "r7b-bunting", cw: 1100, ch: 264, draw: (p) => fxBunting(p, 264), x: 2.0, y: D0 + 3.2, z: 49.0, w: 5.0, h: 1.2 }); // R7b2: h 0.9->1.2
    // R8-3: peti stage-8 1.4->0.9 (solver R8: f1320-1322 area 22.3%->9.2%, sepeda-cover 44%->3%,
    // wheel/board/G 0%; stage-9 :386 TIDAK diubah — solver: OUT di S9a/S9b, area 0%).
    out.fx.push({ key: "r7b-crates-s", cw: 400, ch: 400, draw: fxCratesWood, x: 0.5, y: D0 + 0.7, z: 46.5, w: 0.9, h: 0.9 });
    // R8-7: tong 1.4x1.2->1.12x0.96 (-20%, KEDUA stage; solver R8: S9b union P2c+P5 10.9%->8.3%,
    // S8b 8.9%->5.7%, tanpa cover subjek. Geser utara DITOLAK solver: z 48.5 menutup G 30-36% di S8b.)
    out.fx.push({ key: "r7b-barrels-s", cw: 360, ch: 300, draw: fxBarrelsWood, x: 2.0, y: D0 + 0.5, z: 47.5, w: 1.12, h: 0.96 });
    out.fx.push({ key: "r7b-barrels-e", cw: 360, ch: 300, draw: fxBarrelsWood, x: 6.9, y: D0 + 0.5, z: 53.2, w: 1.2, h: 1.0 });
  } else if (id === 9) { // DUNLOP 1888: the pneumatic tire arrives decades later ("Ban angin" t 44.84); Goodyear softens at the "tapi" pivot (t 50.24)
    // A4 R5: S9b (t 44.83-46.33 = f1345-f1389) — Goodyear PINDAH ke sisi barat ban (4.1,48.3)
    // supaya tangan-timurnya (model: +0,25 m) jatuh di sisi blob press di sidewall ban.
    // Teleport tersembunyi di balik cut f1345/f1390 (pola S10c `pay = t >= 56.44`); ambang
    // 44.83 (bukan 44.84) supaya staging S9b SUDAH lengkap di frame pertama sub-shot f1345
    // (t=44.8333) — press muncul 7 ms sebelum kata VO "BAN ANGIN" (44.84), di bawah kuantum
    // frame, tidak mengubah sinkronisasi. Di luar jendela S9b G tetap (3,49) — S9a/S9c-S9e
    // tidak berubah. Grid solver: (4.1,48.3) = posisi PALING TIMUR yang lolos semua gate
    // (oBw clear, oD visible 0.32 m); Gx>=4.3 menutupi titik tepi-barat ban 100% (gate FAIL).
    const s9b = t >= 44.83 && t < 46.33;
    stand(cam, t, out, G, s9b ? 4.1 : 3, s9b ? 48.3 : 49, t < 50.24 ? "stern" : "smile"); // v2: (2,49) -> (3,49); A4 R5: S9b -> (4.1,48.3)
    // DUNLOP MEMASANG ban ke sepeda: karakter kedua di samping Goodyear + ban kecil di tangannya
    stand(cam, t, out, { i: 5, o: townsfolk(2), okey: "dunlop" }, 4.6, 49.5, "grin");
    out.fx.push({ key: "wheel-dunlop", cw: 400, ch: 400, draw: fxWheel, x: 4.9, y: D0 + 1.0, z: 49.3, w: 0.55, h: 0.55 });
    out.fx.push({ key: "wheel", cw: 400, ch: 400, draw: fxWheel, x: 6.5, y: D0 + 1.0, z: 47.5, w: 1.1, h: 1.1 });
    // R7b WARNA "JRENG" (solver v4: 0 FAIL / 0 WARN di semua frame S9):
    // - bunting (t < 48.17 = S9a-S9c; DISEMBUNYIKAN S9d/S9e — pusat kartu 1 m dari kamera
    //   S9d/S9e, rect solver degenerat, tidak bisa dibuktikan bersih): f1360 area 10,7%.
    // - bunting-atas (0,8, D0+3,2, 52,5, kartu 5,0x1,6 — pennant PANJANG, kanvas 1100x352):
    //   pita warna DI ATAS papan diagram — f1541 area ~25% (diagram1540 warna 84.507 ->
    //   menuju 100k; butuh +15.237, pita saja tidak cukup tanpa GRAIN), S9b/S9c/S9d OUT
    //   di atas frame (solver v4).
    // - peti + tong selatan (t < 46.33 = S9a-S9b): f1360 area 8,5% (tong), f1322 2,7%.
    // - tong timur jauh + peti barat + tong timur (flank S9b): f1360 area 1,2% + 2,0% + 1,2%.
    // - awning utara (4,7, D0+2,8, 54,5): f1391 area 17,5% (38% di balik sign BELERANG —
    //   sign LEBIH DEKAT jadi menang, BUKAN fail), f1471 area 14,3%. face1390 warna 97.363
    //   -> >100k; press1360 sat 0,202 -> >=0,30 (total area jenuh f1360 ~27%).
    if (t < 48.17) {
      // R10C (solver §2b, raster cf-rgba.mjs): bunting TINGGI h 1.2->1.5, ch 264->330
      // (kanvas fxBunting330 cf 163.1, fill 34.1% vs 30.7%) — tuas cf press/twist1380:
      // +3.6pp kartu f1360/f1380, efektif ~+1.7pp -> EST +1.4 cf. Biaya: ujung panji
      // gores papan BELERANG 9-14% (teks utuh, panji di depan papan = wajar). STAGE 9
      // SAJA (stage 8 TIDAK diubah); S9c/S9d OUT geometri (f1390 0%).
      out.fx.push({ key: "r7b-bunting", cw: 1100, ch: 330, draw: (p) => fxBunting(p, 330), x: 2.0, y: D0 + 3.2, z: 49.0, w: 5.0, h: 1.5 }); // R7b2: h 0.9->1.2; R10C: h 1.2->1.5, ch 264->330
    }
    out.fx.push({ key: "r7b-bunting-top", cw: 1100, ch: 352, draw: (p) => fxBunting(p, 352), x: 0.8, y: D0 + 3.2, z: 52.5, w: 5.0, h: 1.6 });
    if (t < 46.33) {
      out.fx.push({ key: "r7b-crates-s", cw: 400, ch: 400, draw: fxCratesWood, x: 0.5, y: D0 + 0.7, z: 46.5, w: 1.4, h: 1.4 });
      // R8-7: tong 1.4x1.2->1.12x0.96 (-20%, KEDUA stage; stage-9 :386 peti TIDAK diubah — solver: OUT di S9a/S9b).
      out.fx.push({ key: "r7b-barrels-s", cw: 360, ch: 300, draw: fxBarrelsWood, x: 2.0, y: D0 + 0.5, z: 47.5, w: 1.12, h: 0.96 });
      // R9-3 (solver v2-work/solve-r9c.mjs ronde 5-7: D1d-70, 0 FAIL di 7 frame f1322/f1360-1362/
      // f1380-1382): SATU tong hijau kecil 0.7x0.58 di depan cobble, di kiri klaster barrels-s
      // (tumpang 14% DARI BELAKANG — barrels-s menang depth, terbaca tong ke-4 klaster).
      // Kartu 3.0% f1361 / 3.2% f1381, efektif ~1.75-2.05pp. GATE t<46.33 ESENSIAL (S9c:
      // kartu 1-2 m dari kamera = raksasa; bunting tanpa gate menutup boardMAIN 32% di S9e).
      out.fx.push({ key: "r9c-barrel-s", cw: 360, ch: 300, draw: fxBarrelOneWood, x: 2.6, y: D0 + 0.26, z: 47.2, w: 0.7, h: 0.58 });
      // R9-3 (solver ronde 6-7: M2-buntMid, 0 FAIL, 0 sign): pita bunting baris-2 di bawah awning
      // kanan (kanvas 1100x264 = fxBuntingTall), sliver sx[0.82,1.49] sy[0.36,0.45] f1361,
      // ~0.4-0.7pp efektif; di S9a di balik G 17% (G menang depth). Union foreground S9b
      // +D1d-70+M2 = 14.2%/14.3% < 15% (margin 0.7-0.8pp — TIDAK ada ruang prop ke-3; S2
      // DITOLAK: union ~15.6% > 15%, lihat PROGRES-R9C.md §2).
      out.fx.push({ key: "r9c-bunting-mid", cw: 1100, ch: 264, draw: (p) => fxBunting(p, 264), x: 2.0, y: D0 + 2.0, z: 51.0, w: 3.0, h: 0.72 });
      // R10C (solver §2e + §2d-final): bunting BARIS-3 di bawah M2 — tuas cf kecil.
      // h 0.45 (BUKAN 0.6): row3 0.6 mendorong union foreground S9b ke 15.0%/15.1%
      // (cap R9C <15% — "tidak ada ruang prop ke-3"); 0.45 = union 14.8%/14.9% <15%
      // (margin tipis 0.1-0.2pp). Final: f1361/f1381 1.0pp, f1321/f1322 1.7pp, 0 cover
      // subjek (f1322 di balik G 18%). GATE t<46.33 (S9a-S9b saja; S9d kartu 1-2 m
      // dari kamera). Kartu 3.0x0.45 vs kanvas 1100x264 = panji ~60% lebih lebar —
      // kosmetik, masih terbaca bunting.
      out.fx.push({ key: "r10c-bunting-row3", cw: 1100, ch: 264, draw: (p) => fxBunting(p, 264), x: 2.0, y: D0 + 1.6, z: 51.0, w: 3.0, h: 0.45 });
    }
    out.fx.push({ key: "r7b-barrels-e", cw: 360, ch: 300, draw: fxBarrelsWood, x: 6.9, y: D0 + 0.5, z: 53.2, w: 1.2, h: 1.0 });
    out.fx.push({ key: "r7b-crate-w", cw: 400, ch: 400, draw: fxCratesWood, x: 3.0, y: D0 + 0.45, z: 50.6, w: 0.9, h: 0.9 });
    out.fx.push({ key: "r7b-barrel-e", cw: 360, ch: 300, draw: fxBarrelsWood, x: 6.0, y: D0 + 0.4, z: 50.8, w: 0.9, h: 0.8 });
    // R10C (solver §2c, raster cf-rgba.mjs: fxAwning cf 129.4, fill 92.5%): awning
    // BESAR 3.2x1.3 di S9a-S9b (t<46.33) — tuas cf press/twist1380 +1.3pp kartu
    // (efektif ~+1.2pp -> EST +1.0 cf), 0 cover subjek (BELERANG di depan = aman).
    // S9c+ TETAP 2.4x1.0 — guard f1440 edge 6.07% (margin 0.01pp): awning besar
    // +4.4pp di S9d TIDAK BOLEH menyentuh frame rapuh itu. Pop ukuran tersembunyi
    // di balik cut S9b->S9c (f1389->f1390), pola sama seperti gate t<46.33 lainnya.
    if (t < 46.33) out.fx.push({ key: "r7b-awning", cw: 600, ch: 240, draw: fxAwning, x: 4.7, y: D0 + 3.0, z: 54.5, w: 3.2, h: 1.3 });
    else out.fx.push({ key: "r7b-awning", cw: 600, ch: 240, draw: fxAwning, x: 4.7, y: D0 + 3.0, z: 54.5, w: 2.4, h: 1.0 }); // R7b3: 3.0x1.2->2.4x1.0, y+0.2 (kurangi jendela tertutup di S9c)
    // A2 (§8 #2): S9b (t 44.83-46.33) — tangan MENEKAN ban: gumpalan karet di puncak ban Dunlop
    // (5.6,48.6), subjek CU S9b dari utara. S9d (t 48.17-50.24) — VULKANISASI: api + karet meleleh
    // di kompor, subjek CU S9d dari timur (alasan ban bekerja = karet Goodyear yang divulkanisasi).
    // A4 R5: press PINDAH dari puncak ban (5.6,D0+1.35,48.6 — MELAYANG 0.4 m di atas ban, R4)
    // ke sidewall barat (5.05,D0+0.78,48.32), 0.5x0.3 — menempel di muka selatan sidewall,
    // DI BARAT label DUNLOP (label x 5.34-5.96 — tidak tertutup), setinggi tangan Goodyear
    // (sy 0.57 ~= tangan 0.56), 0.05 m di depan permukaan. Ujung-timur blob (x 5.30) di atas
    // muka ban; ujung-baratnya sedekat mungkin ke tangan (gap tangan-blob 0.067 sx — batas rig).
    if (t >= 44.83 && t < 46.33) {
      // R6c: draw fxRubber -> fxPressPatch (toon.ts): the fxRubber disc + 3 amber pits read as
      // a CAKE in f1360/f1381; the patch is now an irregular wobbly shape with NO dots, tilted
      // to the sidewall curve. Anchor/size/time TETAP (A4 R5) — only the drawing changed.
      // cw/ch 300x300 -> 300x180 (aspect = card 0.5x0.3, no squash). fxRubber itself untouched.
      out.fx.push({ key: "rubber-press", cw: 300, ch: 180, draw: fxPressPatch, x: 5.05, y: D0 + 0.78, z: 48.32, w: 0.5, h: 0.3 });
      // R6c: hand-on-tire — the pressing hand DRAWN (rig stand() can never put the model's hand
      // on the patch: A4 grid 385 combos, gap 0.067 sx). Palm = canvas centre = patch centre;
      // forearm leaves the card's right edge toward the model's hand. Anchor x/y = press centre,
      // z 48.29 (0.03 m in front of the press so the hand wins the depth test; parallax 5.5 px).
      // Verified v2-work/solve-r6c.mjs ALL PASS: palm-press gap 5.5/5.6 px, arm-tip vs model hand
      // 5.9/10.0 px, palm ~30 px = 0.36x face width, fingertips inside the press, f1360+f1381.
      // Same time-gate as Goodyear S9b (appears/vanishes with him, hidden by the f1345/f1390 cuts).
      // Card spans sx [0.10, 0.37] — the DUNLOP label (sx 0.15) sits inside that span, but the
      // drawing keeps canvas x < 170 EMPTY (label falls at canvas x ~88), so it is never covered.
      out.fx.push({ key: "hand-on-tire", cw: 440, ch: 136, draw: fxHandOnTire, x: 5.05, y: D0 + 0.78, z: 48.29, w: 1.1, h: 0.34 });
    }
    if (t >= 48.17 && t < 50.24) {
      out.fx.push({ key: "flame-vulcan", cw: 300, ch: 400, draw: (p) => fxFlame(p, t), x: 3.2, y: D0 + 1.0, z: 52.5, w: 0.65, h: 0.87 });
      // A3 R3 wiring B4 (fxMolten baru, toon.ts:1109): draw fxRubber -> fxMolten (amoeba amber
      // gelap, tanpa dot — cakram lama terbaca seperti kue) + anchor (3.2,D0+1.3,52.5) ->
      // (2.95,D0+1.22,52.2): barat-daya sumbu cerobong, di atas pelat panas. Anchor lama TEPAT di
      // sumbu cerobong (x 3.12-3.28, z 52.55-52.71) sehingga billboard MEMOTONG cerobong dan
      // cerobong tampak menusuk cakram (f1471); geser 0,3 m ke selatan mengeluarkan seluruh bidang
      // kartu dari cerobong. Ukuran w/h tetap 0,6 x 0,35. Kamera S9d ikut pindah ke barat-daya.
      out.fx.push({ key: "rubber-molten", cw: 300, ch: 300, draw: fxMolten, x: 2.95, y: D0 + 1.22, z: 52.2, w: 0.6, h: 0.35 });
    }
  } else if (id === 10) { // TWIST: Goodyear laughs in the grove — "fondasi roda dunia"
    // A2 (§8 #4 PAYOFF, S10c t>=56.44 = f1693 "SEMUANYA"): Goodyear + Helper pindah ke sisi
    // BAN PAYOFF DUNIA B2 (175.2, D0, 71.2 — world.ts "S10 payoff tire", rot -0.26/π/4) dan
    // BERDUA MENGANGKAT ban itu (BUKAN kartu fxWheel — kartu A2-lama DIHAPUS, akan dobel dengan
    // ban dunia). Teleport tersembunyi di balik cut f1693 (G 3,9 m, Helper 5,5 m); di S10a/S10b
    // keduanya tetap di posisi v2 (G 178,70 / HELP 181.5,70.5). f1/f4 tetap di posisi S10b.
    const pay = t >= 56.44;
    stand(cam, t, out, G, pay ? 174.3 : 178, pay ? 71.2 : 70, "laugh");
    stand(cam, t, out, HELP, pay ? 176.1 : 181.5, pay ? 71.2 : 70.5, "laugh");
    // A2 (§8 #4, S10b): f1 (176.5,68) -> (175.5,69.0) — di v2 f1 menutupi Goodyear ~75% dari
    // kamera S10b (masih f1701: G hanya mengintip di balik f1); f1 digeser 1,8 m ke barat-laut
    // (tegak lurus sightline) supaya G UTUH di S10b; f1 tetap di tepi kanan frame (sx~0.88).
    stand(cam, t, out, { i: 30, o: townsfolk(1), okey: "f1" }, 175.5, 69, "smile"); // v2: 175 -> 176.5 (rapat, S10b) -> A2: 175.5,69 (G tak tertutup)
    stand(cam, t, out, { i: 31, o: townsfolk(4), okey: "f4" }, 182.5, 68.5, "smile"); // v2: 184 -> 182.5 (rapat, S10b)
    // R8-2b: KERUMUNAN ending (L 13:43 — ending kurang detail + kurang jreng; colorful 44,6 vs
    // ref 93,0). 3 townsfolk warna-warni di mid-field, antara ban (175.2,71.2) dan pagar (z 74.2),
    // menghadap selatan (ban + kamera), wajah terlihat. POSISI DIKOREKSI dari zona tugas:
    // zona tugas x 179-185 / z 72.5-73.5 TERBUKTI OUT dari S10c (solver R8: sx<0,1 di f1701 —
    // di S10c +x = ke KIRI layar). Posisi final (solver R8, f1701): c1 (179,73.4) tepi kiri
    // sx[0.05,0.22] terlihat ~2,5%; c2 (177,73.5) tengah sx[0.39,0.57] terlihat ~5,1% (hampir
    // utuh, hanya kaki di balik ban); c3 (176,73) kanan sx[0.51,0.72] terlihat ~4,6% (32% di
    // balik G — mengintip dari balik bahu Goodyear). TOTAL terlihat ~12,3% frame. Ban/G/Helper
    // TIDAK tertutup (crowd LEBIH JAUH: d 6,8-8,8 m vs ban 5,8 m — depth test dimenangkan subjek).
    // S10b: c1 tumpang f1 20-38% secara rect TAPI crowd lebih jauh (d 20-40 m vs f1 15-34 m) jadi
    // f1 tetap menang depth; c2/c3 OUT kanan di f1685 (paralaks glide S10b — wajar). S10a: ketiganya
    // kecil di latar (face ~1%). S1 TIDAK berubah (crowd hanya di stage 10).
    // Varian: c1 = townsfolk(1) merah/pink (f1 pakai v1 yang sama TAPI f1 OUT dari frame S10c —
    // tidak duplikat terlihat di f1701; di S10b rhyme dengan f1, diterima); c2 = townsfolk(0)
    // biru + tophat (hue paling kontras vs cokelat/hijau frame); c3 = townsfolk(3) oranye + gaun emas.
    // KOORDINASI W8A: crowd menempati x 176-177, z 73-73,5 + x 179, z 73,4 (lebar ~0,8 m tiap orang)
    // — bunga W8A JANGAN di x 175,5-177,5, z 72,8-74 (di dalam badan crowd); pita bunga yang
    // solver-buktikan terlihat + tak teroklusi di S10c ada di x ~178-182, z 74-77 (sx 0,2-0,45).
    stand(cam, t, out, { i: 32, o: townsfolk(1), okey: "c1" }, 179.0, 73.4, "smile");
    stand(cam, t, out, { i: 33, o: townsfolk(0), okey: "c2" }, 177.0, 73.5, "grin");
    stand(cam, t, out, { i: 34, o: townsfolk(3), okey: "c3" }, 176.0, 73.0, "smile");
  }
  return out;
};

// ---------------- one-off effects ----------------
export const snapFx = (tau: number, at: V3, out: Stage) => {
  if (tau >= SNAP && tau < SNAP + 0.45) {
    const u = (tau - SNAP) / 0.45;
    out.fx.push({ key: `bigburst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x: at[0], y: at[1] + 0.12, z: at[2] - 0.15, w: 1.5, h: 1.5 });
  }
};
export const splashFx = (tau: number, out: Stage) => {
  const u = (tau - DROP1) / 1.1;
  if (u < 0 || u >= 1) return;
  for (const [x, z, s] of [[-2.9, -24, 1], [2.9, -21, 0.9], [-2.9, -15, 0.85], [2.9, -9, 0.8], [0, -27.5, 1.2], [-2.9, -5, 0.6]] as const)
    out.fx.push({ key: `splash${q(u, 30)}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, q(u, 30)), x, y: 2.6 * s, z, w: 7 * s, h: 7 * s }); // base of the drawing on the water line
};
export const creakFx = (t: number, pts: V3[], out: Stage, size = 0.8) =>
  pts.forEach(([x, y, z], i) => {
    const u = q((t * 1.3 + i * 0.37) % 1, 30);
    out.fx.push({ key: `creak${u}`, cw: 300, ch: 300, draw: (p) => fxCreak(p, u), x, y, z, w: size, h: size, rot: i * 0.6 - 0.6 });
  });
export { FPS };
