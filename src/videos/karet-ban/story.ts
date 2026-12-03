// Timeline of the karet-ban short (Goodyear / vulkanisasi): shots timed to audio/words.json (159 kata tampil, 58.04 s),
// camera grammar from the Kentang v3 template: continuous slow push-ins; symmetric ease-in-out glides ~23 f;
// big reframes are cuts; impacts are 7-frame kicks that flip sign every frame; no hand-held float.
// Years shown on screen: 1839 (the hook), 1844 (the patent), 1888 (Dunlop) — big year cards (Bridge.tsx).
// FACT CHECK (STUDY.md): Goodyear did NOT invent the tire — the pneumatic tire is Dunlop 1888. The script
// corrects this in shot 9 ("Goodyear tidak pernah menciptakan ban"); no visual/kinetic text may claim otherwise.
// Places (v3 world coords, ground y = D0 = 6): rubber grove east of town centred [180, D0, 70] (the FIELD),
// workshop yard = town square around [0, D0, 44] (cobble quay + house fronts), stove at [3.2, D0, 52.5],
// workbench at [-3.5, D0, 51.5], cart (wheel) at [6.5, D0, 47.5].
export const FPS = 30;
export const TOTAL = 1742; // ceil(58.036 * 30)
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
export const SNAP = 26.98; // "jatuh!" — the sulfur-mixed lump hits the hot stove; also the impact kick time
export const DROP0 = 26.82, DROP1 = 27.14; // the lump falls (word "jatuh" 26.82-27.14 s)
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
  { id: 1, a: 0, b: 257, light: "day", crowd: "field", tau: (t) => t }, // HOOK: grove — hook paradox + "tahun 1839"
  { id: 2, a: 257, b: 436, light: "day", crowd: "square", tau: (t) => t }, // DINGIN: stiff cracked rubber in Goodyear's hands
  { id: 3, a: 436, b: 724, light: "day", crowd: "square", tau: (t) => t, towns: true }, // 5 TAHUN: mixing at the bench, bankrupt, poor family
  { id: 4, a: 724, b: 805, light: "day", crowd: "square", tau: (t) => t }, // STOVE: "Lalu suatu hari..." approach, ends at "jatuh"
  { id: 5, a: 805, b: 936, light: "day", crowd: "square", tau: (t) => t }, // JATUH + "Ternyata tidak": drop (26.82) then surprise
  { id: 6, a: 936, b: 1062, light: "day", crowd: "square", tau: (t) => t }, // LENTUR: hardens, stays flexible, not sticky, no cracks
  { id: 7, a: 1062, b: 1173, light: "day", crowd: "square", tau: (t) => t }, // VULKANISASI: "Belerang dan panas..." reveal + lift
  { id: 8, a: 1173, b: 1322, light: "day", crowd: "square", tau: (t) => t }, // 1844 + KOREKSI: patent, then "Goodyear tidak pernah menciptakan ban" + wheel X
  { id: 9, a: 1322, b: 1573, light: "day", crowd: "square", tau: (t) => t }, // DUNLOP 1888 + "tanpa karet Goodyear": wheel CU, pivot to smile
  { id: 10, a: 1573, b: TOTAL, light: "day", crowd: "field", tau: (t) => t }, // TWIST: high wide over grove + yard, "fondasi roda dunia"
];
/** crossfades (frames) at place/time changes; a white 4-frame flash at the start of shot 4 (the stove) */
export const XFADE: Record<number, number> = { 2: 8, 4: 8, 10: 8 };
export const FLASH_AT = 724;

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
// shot 1 (hook, day grove): LOW-ANGLE wide of Goodyear + worker among the rubber trees -> medium 3/4 of the two
const S1a = (f: number) => dolly([173, D0 + 0.9, 59], [180, D0 + 2.1, 70], pushK(f, 0, 0.0025), { fov: 44 });
const S1b = (f: number) => dolly([176.0, D0 + 1.9, 62.5], [180.2, D0 + 1.5, 70.3], pushK(f, 41, 0.0015), { fov: 48, roll: -0.03 });
// shot 2 (cold yard): high crane down the street -> street level, Goodyear holds the stiff rubber;
// cut to CU on "dingin" (f 380)
const S2a = (f: number) => zoom([0, D0 + 9, 36], [-1, D0 + 2, 54], 50, pushK(f, 257, 0.002));
const S2b = (f: number) => dolly([2.5, D0 + 2.0, 48.5], [-1.5, D0 + 1.6, 50], pushK(f, 380, 0.0025), { fov: 36 });
// shot 3 (5 years at the bench): workbench wide -> family medium on "bangkrut" (f 602)
// A2: S3b PULL-BACK (bukan push-in): kamera mundur ke (-7.0,45.0) supaya G + Wife + Kid
// SEMUA muat — di v2 S3b (-6.0,46.0) Kid di tepi kiri (f601) dan G di tepi kanan;
// S3c v2 (-3.0,48.8) LEBIH PARAH: Goodyear + Kid SAMA SEKALI di luar frame f602-724
// (terbukti still element-602.jpeg: hanya Wife + papan). S3c baru = medium-wide keluarga
// dari SELATAN (-1.45,41.5) fov 56, pushK lambat 0.001 (di f724 G masih di dalam frame).
const S3a = (f: number) => dolly([-7.5, D0 + 2.4, 44.8], [-2.5, D0 + 1.5, 51.8], pushK(f, 436, 0.002), { fov: 50 }); // look geser 0.3 timur: KID (0.6,52.5) lolos tepi kiri (v2: EDGE-CUT x=0.07)
const S3b = (f: number) => dolly([-7.0, D0 + 2.1, 45.0], [-2.1, D0 + 1.6, 51.8], pushK(f, 548, 0.002), { fov: 48 });
const S3c = (f: number) => dolly([-1.45, D0 + 2.2, 41.5], [-1.45, D0 + 1.5, 51.8], pushK(f, 602, 0.001), { fov: 56 });
// shot 4 (stove approach): stove wide FROM THE SOUTHEAST looking NW (latar: papan + gumpalan karet +
// belerang + stall; S4a lama dari selatan berbagi 7 landmark dgn S5, jaccard 0.70 GAGAL — utara
// DIBATALKAN: papan diagram (0.8,53.2) menghalangi sightline ke halaman dari utara; timur DIBATALKAN:
// kamera masuk footprint rumah timur + rak menutupi kompor) -> POURING CU on "SEPOTONG" (f 757):
// Goodyear MENUANG campuran (belerang/karet) ke kompor — tangan + tuangan + api terlihat (§8 #6).
// A2: G digeser (2.2,51)->(2.6,51.2) (cast.ts) supaya di sumbu kamera; S4b lama (CU kompor dari
// (2,48.5)) DIBATALKAN — dari situ G 26° off-axis (di luar frame) + api di tepi. S4b v1-A2 (CU dari
// selatan (2.9,47.8)) DIBATALKAN JUGA — kartu G (73% tinggi, 50% lebar frame di 3,2 m) menutupi
// KEDUA titik tuangan + nyaris menutupi api (proyeksi+oklusi: pour-sulfur/pour-rubber OCCLUDED
// by char:G). S4b FINAL dari TENGGARA (4.3,47.8): G di kiri (x~0.30), tuangan di tengah (x~0.46),
// kompor/api di kanan (x~0.77) — ketiganya terpisah di layar, tak ada yang menutupi.
const S4a = (f: number) => dolly([4.6, D0 + 2, 44], [3.0, D0 + 1.3, 52.3], pushK(f, 724, 0.002), { fov: 44 }); // A3 R3: 5.2 -> 4.6 + look (2.7,52) -> (3.0,52.3) — api kini TEPAT di tengah (x~0.44, dulu 0.33) + sinar ke api lepas 0,29 m dari tepi barat board2 (dulu 0,09 m); G UTUH di kanan (x~0.69). fxFlame BARU B4 (badan api di atas kanvas) membuat api terbaca 15% lebar frame; sulfur-stove pindah ke pelat api (cast.ts)
const S4b = (f: number) => dolly([4.3, D0 + 1.7, 47.8], [2.7, D0 + 1.2, 52.0], pushK(f, 757, 0.002), { fov: 48 });
// shot 5 (the drop): CU stove top -> LOW-ANGLE cluster cut (f 814) -> CU flame (f 824) -> tighter cut as the lump falls (f 884, "jatuh" f 805); punch on "Ternyata" (f 920)
const S5a = (f: number) => dolly([2.5, D0 + 2.2, 49], [3.2, D0 + 1.4, 52.5], pushK(f, 805, 0.002), { fov: 38 });
const S5c = (f: number) => dolly([-0.8, D0 + 0.7, 47.2], [2.4, D0 + 1.6, 52.3], pushK(f, 814, 0.002), { fov: 40 });
const S5d = (f: number) => dolly([4.6, D0 + 1.4, 50.6], [3.2, D0 + 1.2, 52.5], pushK(f, 824, 0.0025), { fov: 32 });
const S5b = (f: number) => dolly([2.7, D0 + 1.9, 50], [3.2, D0 + 1.25, 52.5], pushK(f, 884, 0.0025, 0.006, 35), { fov: 34 });
// shot 6 (lentur): MS Goodyear stretching the rubber, shot FROM THE NORTHWEST looking ESE (latar: kompor +
// belerang + rak/ban/sepeda + rumah timur + menara gereja; meja kerja rendah jadi foreground bawah, TIDAK
// menutupi Goodyear — sightline lewat UTARA meja. S6a lama dari tenggara berbagi latar dgn S7, jaccard 0.67
// GAGAL; versi UTARA (0.5,56) DIBATALKAN — papan diagram 2,66 m di depan lensa, menutupi Goodyear penuh)
// -> EXTREME CU hands + stretched rubber on "lentur" (f 984)
const S6a = (f: number) => dolly([-5, D0 + 2.2, 50], [2.2, D0 + 1.6, 51], pushK(f, 936, 0.002), { fov: 42 });
const S6b = (f: number) => dolly([4.2, D0 + 1.6, 50.2], [2.2, D0 + 1.35, 51], pushK(f, 984, 0.0025), { fov: 30 });
// shot 7 (vulkanisasi): yard wide -> SOUTH medium reveal on "vulkanisasi" (f 1153, diagram readable behind the group) -> CU lifted rubber (f 1162) -> WEST medium, group reaction (f 1171)
const S7a = (f: number) => dolly([0, D0 + 6, 38], [0, D0 + 2, 52], pushK(f, 1062, 0.002), { fov: 44 });
const S7b = (f: number) => dolly([-0.5, D0 + 2.6, 38.5], [0.2, D0 + 1.7, 51.5], pushK(f, 1153, 0.002, 0.005, 30), { fov: 52 });
// A3 R3 S7c: kamera TURUN + MAJU (-1.0,46.4) -> (-1.2,45.5), look (-1.8,D0+1.95,50.2) -> (-1.9,D0+1.4,50.5),
// fov 48 TETAP: strip karet PINDAH (cast.ts) dari atas kepala Goodyear ke tangan kanannya — ujung grip
// di (-1.15,D0+0.95,49.9), strip 0,7 m melintang dada (lebar ~28% frame, dulu 23%). Kamera lama
// memotong Goodyear (POTONG, kepala keluar frame) karena look terlalu tinggi; look baru D0+1.4
// menaruh G UTUH (51% tinggi) + Wife UTUH (x~0.69) + strip di tengah (x 0.21-0.48). Helper keluar
// frame kiri (bukan subjek CU ini — A1TABLE "G solo" TETAP).
const S7c = (f: number) => dolly([-1.2, D0 + 2.2, 45.5], [-1.9, D0 + 1.4, 50.5], pushK(f, 1162, 0.0025), { fov: 48 });
// A2 S7d: kamera mundur ke barat-daya (-7.0,41.0) fov 52 — Helper pindah ke (2.2,50.6) (§8 #5)
// membuat trio membentang 4,8 m; dari S7d v2 (-5.5,43.5) Helper jatuh di luar frame kiri.
const S7d = (f: number) => dolly([-7.0, D0 + 3.0, 41.0], [-0.2, D0 + 1.8, 51.2], pushK(f, 1171, 0.002), { fov: 52 });
// shot 8 (1844 + koreksi): MS Goodyear + cart wheel FROM THE WEST, looking east (latar: rak/ban/sepeda +
// rumah timur + menara gereja; S8a lama dari utara berbagi 15 landmark dgn S9, jaccard 0.83 GAGAL;
// HELP/WIFE di luar frame dari barat — subjek S8 = Goodyear + roda) -> MEDIUM SW on "Tapi ingat" (f 1259):
// Goodyear + cart + ban Dunlop + roda-X semua terlihat, kamera >=7 m dari ban (koordinasi B)
const S8a = (f: number) => dolly([-5, D0 + 3, 46.5], [3.5, D0 + 1.5, 48.6], pushK(f, 1173, 0.002), { fov: 44 }); // look geser ke Goodyear: v2 G EDGE-CUT x=0.86
const S8b = (f: number) => dolly([-4, D0 + 2.2, 44.5], [4.9, D0 + 1.3, 49], pushK(f, 1259, 0.002), { fov: 54 }); // R6b: pos z 42.5 -> 44.5 + look (3.75,48.3) -> (4.9,49) + fov 52 -> 54 — A4 (R5) MEMBUNUH roda+X tanpa sengaja: kamera maju memendekkan sight-line S8b (len 12.24 -> 9.72 m) + S9a rev2 berbelok ke barat, sehingga rumah-timur #1 (fasad x=6, z 46-55, h 9.8; kartu wheel 0,5 m di DALAM volumenya) yang tadinya DIHAPUS sight-line (R3: 22 sinar) kini HIDUP dan menelan kartu 100% (ray-cast 9/9 tertutup fasad, t 0.944-0.986). Kamera baru memanjangkan len: sinar -0,6 f1259 menembus AABB rumah #1 di t=9,73 (slack 0,29 m, 36 sinar) -> rumah #1 DIHAPUS (bersih: 0 rumah lain), latar kembali seperti R3/R4 (langit + rumah jauh, BUKAN fasad tan). Solver 4-frame (f1283/1300/1320/1321): G UTUH h 30-33% x 0.83-0.86, wheel UTUH vis 1,10 m (sx 0.13-0.15, sy 0,52), tyre vis 1,00 m, sliver gerobak 10,7% -> 7,6% (R5: 11,2% -> 8,5%), dist 9,5-10,2 m, BG 23. Alternatif: (-4.5,44.5,4.9,49,52) slack 0,25 m. Catatan koordinator: S8a/S9a ikut kehilangan fasad-E1 di latar (efek global penghapusan rumah — sama seperti R3/R4); verifikasi akhir = crop-zoom render, BUKAN proj-a (proj-a tidak memodelkan rumah).
// shot 9 (Dunlop 1888): RE-STAGE TOTAL (§8 #2, A2) — S9b v2 GAGAL (kamera tenggara (10,39)
// menembus gerobak: badan Goodyear tersembunyi, sepeda tak terlihat, ban setengah tertutup;
// terbukti stills f1381 + f1441). S9b lama DIHAPUS. Kunci baru (semua CUT di kata VO):
// S9a head-on wide TETAP (f1322 bagus) -> S9b CU tangan MENEKAN ban, DARI BARAT-DAYA (f1345 "BAN ANGIN":
// A3 R3: S9b v2-A2 dari SELATAN GAGAL (stills f1361/f1381) karena DUA sebab — (1) Goodyear (3,49)
// di luar frame kanan (sx 1,30, gate tak pernah mengeceknya); (2) gerobak Kenney 2,67x1,6x4,00 m
// (kotak oklusi A2 [0,35,0,8,0,7] SALAH — ukuran sejati dari GLB: half [1,33,0,80,2,00]) menelan
// ban (sinar ke ban lewat badan gerobak; ban 97% tertutup, tersisa 0,03 m). Kamera baru dari
// BARAT-DAYA (0,44.5) fov 56, look (3.8,49.0): G UTUH (x~0.69, 38% tinggi), Dunlop UTUH (x~0.43),
// ban tepi-barat TERLIHAT (x~0.17, lebar 24% frame), board2 jadi backdrop (x~0.44), roda depan
// mengintip (x~0.23). Gerobak MASIH 34% interval di tepi kiri (slab latar, BUKAN selipan kecil) —
// GRID 15 SUDUT (selatan/barat-daya/barat/barat-laut/tinggi/jauh, solve-a3b) membuktikan TIDAK ADA
// sudut yang membersihkan gerobak ke ≤20%: ban (5.6,48.6) ada DI DALAM footprint gerobak (muka barat
// bak x=5,53, hanya 0,07 m timur ban) — gerobak tak bisa keluar frame selama ban di frame.
// FALLBACK (tugas R3): minta B4 GESER gerobak (lihat PROGRES-A3.md §BUTUH-B4) — kamera ini interim
// terbaik; S9b v1-A2 dari UTARA TETAP DIBATALKAN (board2 menutupi Dunlop+ban dari utara).) ->
// S9c CU WAJAH Dunlop (f1390 "KEMUDIAN / DARI TANGAN JOHN BOYD DUNLOP": wajah 26% frame) ->
// S9d CU VULKANISASI (f1445 "DUNLOP / 1888": api + karet meleleh di kompor, DARI BARAT-DAYA —
// A3 R3: kamera SE lama (4.9,50.6) menaruh cakram (anchor baru B4 (2.95,52.2)) di tepi kanan frame
// (x 0,94, lebar 69%, setengah terpotong); kamera baru (1.0,49.0) fov 36 menaruh api (x~0.48) +
// cakram (x~0.52) di TENGAH frame, keduanya UTUH, api 38% lebar, meja kerja + Goodyear di luar
// frame. Cerobong TEPAT di atas tengah cakram (dx 0,01) tapi di BELAKANG cakram (dasarnya tertutup
// tepi atas cakram) — BUKAN menusuk; VERIFIKASI DI STILLS f1471, fallback kamera barat (0.5,50.5).) ->
// S9e DIAGRAM-AS-WORLD (f1507 "TAPI TANPA KARET GOODYEAR...": papan BELERANG+PANAS+LENTUR
// sebagai subjek, 90% lebar frame, TANPA tokoh menutupi teks).
const S9a = (f: number) => dolly([5.2, D0 + 2.6, 38.0], [3.2, D0 + 1.4, 49], pushK(f, 1322, 0.002), { fov: 48 }); // A4 R5 rev2: (3.5,39.5) bikin FG lantern OUT (-0.79) — gate FG hard FAIL. Lantern (5.42,42.46) + rack (5.6,49.9) + tepi-barat ban SEMUA butuh kamera timur (cx>=~5) dari selatan; dari timur, cakram roda-barat gerobak menutupi tepi ban (oTy 100% di cx 5.5/lebar 0.5 — dgn lebar gate 1.0 jadi 68%/vis 0.32). Kompromi: (5.2,38.0) look 3.2 — lantern 0.04 IN (gate f1325), rack 0.07 IN, tepi-ban 0.15 dgn oTy CLEAR, G UTUH 0.53, D UTUH 0.24, CART 16% (minimum dgn lantern+rack IN — gerobak TIDAK BISA 0% selama rack IN dari selatan: roda-barat selalu ~2 derajat di barat rack; 33% R4 -> 16%). Dolly 1.5 m selatan di jalan yg sama (z 39.5 -> 38.0).
const S9b = (f: number) => dolly([0.5, D0 + 2.0, 43.5], [4.2, D0 + 1.3, 49.0], pushK(f, 1345, 0.0012), { fov: 60 }); // A4 R5: pos (0,44.5) -> (0.5,43.5), look 3.8 -> 4.2, fov 56 -> 60 — SELURUH BAN DI FRAME: W(5.15) 0.27 / E(6.05) 0.13 / peak 0.20, G UTUH 0.42, Dunlop UTUH 0.49, CART 0%, lebar ban 22%. Goodyear S9b pindah (4.1,48.3) + press ke sidewall (5.05,D0+0.78,48.32) — lihat cast.ts. Gap tangan-blob 0.067 sx (batas rig stand(); grid 385 kombinasi: tak ada yang lolos gate + tangan-di-blob — lihat PROGRES-A4.md).
const S9c = (f: number) => dolly([4.0, D0 + 1.75, 47.0], [4.6, D0 + 1.55, 49.5], pushK(f, 1390, 0.002), { fov: 32 }); // A2: CU wajah Dunlop (26% frame)
const S9d = (f: number) => dolly([1.0, D0 + 1.9, 49.0], [3.1, D0 + 1.2, 52.4], pushK(f, 1445, 0.002), { fov: 36 });
const S9e = (f: number) => dolly([0.8, D0 + 1.7, 47.8], [0.8, D0 + 1.45, 53.2], pushK(f, 1507, 0.0015), { fov: 44 });
// shot 10 (twist): high wide from town toward the grove, gardens/trees + yard -> glide in (f 1660) to a medium on the group of four
const S10a = (f: number) => dolly([150, D0 + 12, 40], [180, D0 + 1, 70], pushK(f, 1573, 0.0016), { fov: 44 });
const S10b = (f: number) => dolly([166, D0 + 3.8, 56.5], [179.5, D0 + 1.6, 69.5], pushK(f, 1660, 0.002), { fov: 42 });
// A2 S10c PAYOFF (f1693 "SEMUANYA"): medium Goodyear + Helper MENGANGKAT BAN PAYOFF DUNIA B2
// (175.2,71.2) dari BARAT-DAYA — ban di tengah frame (~37% lebar), G di barat ban, Helper di timur
// ban; f1/f4 keluar frame (cutaway 2 orang). G + Helper pindah ke sisi ban di cut ini (cast.ts,
// t>=56.44); di S10a/S10b keduanya tetap di posisi v2.
const S10c = (f: number) => dolly([172.4, D0 + 3.0, 67.4], [175.2, D0 + 1.15, 71.2], pushK(f, 1693, 0.002), { fov: 52 }); // R7a: kamera naik (2.4->3.0) + 0,4 m utara + look 1.3->1.15 — sudut muka ban 24,3°->37,5° (3D, bersama yaw ban +0,30 di world.ts) + foreground-share 12,3%->8,9% (solve-r7a.mjs); Gmid 0,79 / HELPmid 0,26 (framing praktis sama); widthFrac 35,3% (gate 40% — kandidat (173,2,67,4) DITOLAK: 40,7%).

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 41, dur: 31, s: S1b },
  ],
  2: [
    { f: 257, s: S2a },
    { f: 380, cut: true, s: S2b }, // cut on "dingin"
  ],
  3: [
    { f: 436, s: S3a },
    { f: 548, dur: 25, s: S3b },
    { f: 602, cut: true, s: S3c }, // cut on "bangkrut"
  ],
  4: [
    { f: 724, s: S4a },
    { f: 757, cut: true, s: S4b }, // A2: cut on "SEPOTONG" — pouring CU (was: glide f770 stove CU)
  ],
  5: [
    { f: 805, s: S5a },
    { f: 814, cut: true, s: S5c }, // cluster cut 1: low angle (drop, 9 f)
    { f: 824, cut: true, s: S5d }, // cluster cut 2: CU flame (60 f)
    { f: 884, cut: true, s: S5b }, // cut as the lump falls ("jatuh" f 805)
  ],
  6: [
    { f: 936, s: S6a },
    { f: 984, cut: true, s: S6b }, // cut on "lentur"
  ],
  7: [
    { f: 1062, s: S7a },
    { f: 1153, cut: true, s: S7b }, // cut on "vulkanisasi"
    { f: 1162, cut: true, s: S7c }, // cluster cut 1: CU lifted rubber (9 f)
    { f: 1171, cut: true, s: S7d }, // cluster cut 2: medium (2 f before shot 8)
  ],
  8: [
    { f: 1173, s: S8a },
    { f: 1259, cut: true, s: S8b }, // cut on "Tapi ingat"
  ],
  9: [
    { f: 1322, s: S9a },
    { f: 1345, cut: true, s: S9b }, // A3 R3: cut on "BAN ANGIN" — CU tangan menekan ban dari BARAT-DAYA (A2 selatan GAGAL: G di luar frame + gerobak menelan ban)
    { f: 1390, cut: true, s: S9c }, // A2: cut on "KEMUDIAN" — CU wajah Dunlop (26% frame)
    { f: 1445, cut: true, s: S9d }, // A3 R3: cut on "DUNLOP" — CU vulkanisasi dari BARAT-DAYA (A2 tenggara: cakram di tepi frame)
    { f: 1507, cut: true, s: S9e }, // A2: cut on "TAPI" — diagram-as-world (tanpa karet Goodyear...)
  ],
  10: [
    { f: 1573, s: S10a },
    { f: 1660, dur: 24, s: S10b }, // glide in to the group of four (no cut)
    { f: 1693, cut: true, s: S10c }, // A2: cut on "SEMUANYA" — payoff medium: angkat ban
  ],
};

// impact kicks: the image offset flips sign every frame, decays to 0 in 7 f; they start on the first frame
// at/after the event. One kick: the lump hits the hot stove (26.98 s, f 809).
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
  { f: 41, dur: 31, cInf: 14, focus: eyesAt(180, 70) },
  { f: 257, cInf: 0 }, // yard aerial (establishing)
  { f: 380, cInf: 14, focus: eyesAt(-1.5, 50) }, // cold CU: Goodyear + stiff rubber
  { f: 436, cInf: 0 }, // workbench wide
  { f: 548, dur: 25, cInf: 10, focus: eyesAt(-2.3, 51.8) }, // mixing
  { f: 602, cInf: 14, focus: eyesAt(-1.45, 51.8) }, // family medium-wide on "bangkrut" (A2: was -1.2)
  { f: 724, cInf: 0 }, // stove wide
  { f: 757, cInf: 12, focus: () => [2.9, D0 + 1.3, 51.9] }, // A2 pouring CU: tuangan
  { f: 770, dur: 13, cInf: 12, focus: () => [3.2, D0 + 1.2, 52.5] }, // stove CU (kept: same focus area as S4b)
  { f: 805, cInf: 12, focus: () => [3.2, D0 + 1.3, 52.5] }, // drop CU
  { f: 814, cInf: 10, focus: eyesAt(2.2, 51) }, // cluster low angle: Goodyear
  { f: 824, cInf: 12, focus: () => [3.2, D0 + 1.2, 52.5] }, // cluster CU flame
  { f: 884, cInf: 14, focus: () => [3.2, D0 + 1.2, 52.5] },
  { f: 936, cInf: 10, focus: eyesAt(2.2, 51) }, // stretching MS
  { f: 984, cInf: 14, focus: () => [2.2, D0 + 1.35, 51] }, // hands ECU: stretched rubber
  { f: 1062, cInf: 0 }, // vulkanisasi wide
  { f: 1153, cInf: 12, focus: eyesAt(-1.5, 50) }, // Goodyear lifts the rubber
  { f: 1162, cInf: 14, focus: () => [-1.46, D0 + 1.20, 49.9] }, // cluster CU: lifted rubber strip — A3 R3: pusat strip BARU (tangan Goodyear, kartu 0.7 di (-1.46,D0+1.20,49.9)); A2/B2 lama (-1.5,D0+2.15,50) di atas kepala
  { f: 1171, cInf: 12, focus: eyesAt(-1.5, 50) }, // cluster medium: Goodyear again
  { f: 1173, cInf: 10, focus: eyesAt(3.5, 48.6) }, // Goodyear + cart wheel MS (look S8a)
  { f: 1259, cInf: 12, focus: () => [6.5, D0 + 1.0, 47.5] }, // wheel CU
  { f: 1322, cInf: 10, focus: eyesAt(3.8, 49) }, // Dunlop MS: Goodyear + Dunlop
  { f: 1345, cInf: 12, focus: eyesAt(4.6, 49.5) }, // A2 CU tangan menekan ban: Dunlop
  { f: 1390, cInf: 14, focus: eyesAt(4.6, 49.5) }, // A2 CU wajah Dunlop
  { f: 1445, cInf: 12, focus: () => [3.2, D0 + 1.2, 52.5] }, // A2 CU vulkanisasi: api + karet meleleh
  { f: 1507, cInf: 10, focus: () => [0.8, D0 + 1.5, 53.2] }, // A2 diagram-as-world: papan vulkanisasi
  { f: 1573, cInf: 0 }, // twist wide
  { f: 1660, dur: 24, cInf: 10, focus: eyesAt(179.5, 69.5) }, // glide-in medium: group of four
  { f: 1693, cInf: 12, focus: () => [175.2, D0 + 1.0, 71.2] }, // A2 payoff medium: ban payoff dunia B2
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

/** near framing objects: solved with v2-work/proj-a.mjs --solve (screen edge + distance -> world).
 *  pos.y = D0 (ground); s = target height in metres (kitClone scale, cf. world.ts lantern 2.8 m).
 *  a/b = the camera key range they frame (world.ts shows them only inside [a,b) AND their own shot). */
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [
  { a: 0, b: 41, kit: "plant_bush", pos: [174.35, D0, 61.92], s: 1.0 }, // S1a right edge (solve f20 sx .88 sy .82 d 2.5 m)
  { a: 1153, b: 1162, kit: "lantern", pos: [0.59, D0, 42.41], s: 2.8 }, // S7b left edge (solve f1155 sx .10 sy .82 d 4 m; square south edge)
  { a: 1322, b: 1345, kit: "lantern", pos: [5.42, D0, 42.46], s: 2.8 }, // S9a left edge (solve f1325 sx .10 sy .82 d 3 m; east street-lamp row)
  { a: 1660, b: 1693, kit: "plant_bush", pos: [172.85, D0, 65.37], s: 1.0 }, // S10b right edge (solve f1700 sx .88 sy .82 d 10 m; grove bush) — b 1693: S10c (f1693+) pakai kamera lain, semak di belakang lensa
];
