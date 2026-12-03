// The whole place as one three.js scene: sky, river, banks, town, the chain bridge (deck, rails, hangers, chains,
// backstays, anchors, bunting, flags) deformed every frame from the story physics, the park swing, smoke, clouds
// and the cast. update(id, f, camera) poses everything for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, Strand, boxGeo, V, lam, buildTown, house, flagTex, Kit, Ray, kitClone } from "./build";
import { beam, bed, rep, ctex, planksHD, beamHD, benchHD, stoneHD, cobbleHD, grassHD, furrowHD, chainHD, waterNear, waterFar, cloudHD, brick, leafVarHD, strawHD, chimneyBrick, hotPlateTex, tireFaceHD, fieldPatchHD, sulfurHD } from "./paint";
import { Pen, fxSign, fxApothecary } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, SIGN_AT, SU_SWING } from "./cast";
import { FPS, D0, SHOTS, PARK, FIELD, GATE, ANCHOR, SNAP, camAt, bridgeState, deckY, dropW, shapeZ, snapEnd, front, BridgeState, V3, smooth, FOREGROUND, ShotDef } from "./story";

// ---------------- assets ----------------
const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree_cone", "tree-high-round", "tree", "plant_bushLarge", "plant_bushDetailed",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass", "lily_large", "lantern", "cart", "stall-red",
  "stall-green", "stall-bench", "banner-red", "banner-green", "windmill", "canoe"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

// ---------------- bridge geometry constants ----------------
const NZ = 121; // deck samples every 0.5 m from z = -30 to 30
const ZS = Array.from({ length: NZ }, (_, j) => -30 + j * 0.5);
const POSTS = Array.from({ length: 41 }, (_, k) => -30 + k * 1.5);
const HANG = Array.from({ length: 35 }, (_, k) => -25.5 + k * 1.5);
const CZ = Array.from({ length: 73 }, (_, k) => -27 + k * 0.75);
const FLAGS = Array.from({ length: 47 }, (_, k) => -25.3 + k * 1.1);
const catY = (z: number) => 8.5 + 8.1 * (z / 27) ** 2; // lowest link 2.5 m over the planks, clear of the faces
export const chainY = (z: number, b: BridgeState) => {
  const intact = catY(z) + b.bounce * shapeZ(z) * 0.85, k = b.drop * dropW(z);
  return intact + (deckY(z, b) + 0.3 - intact) * k;
};
export const BOLT: V3 = [ANCHOR[0], ANCHOR[1] + 0.24, ANCHOR[2]];
const TOP = 16.6;

const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};
/** sun disc (solid, soft rim) and the flat golden halo (lighting.md 6 / depth.md 6.4: r50 13-26 % of the frame width) */
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** v2: SUN_SHOT dihapus — semua shot "day", matahari SATU arah (LIGHTS.day az 75, el 32) di semua
 *  shot; shotSun() hanya memakai ShotDef sunAz/sunEl bila ada, lalu preset light. */
/** B2 §8: stove steam, not smog. The old texture was 4 solid mid-grey blobs (#8f8d96/#a3a1aa) on a Lambert
 *  material at opacity up to 0.85 — in every street frame it read as huge dark-grey translucent "awan gelap"
 *  lobes in front of the houses and even in front of the white clouds (f451/f601/f1156/f1321/f1381/f1441).
 *  The real clouds (cloudHD, day palette) render bright white in the same frames (f241, f1156 top) — the dark
 *  blobs were this smoke, drifting 18 m west across the whole street. Now: soft radial-gradient steam puffs
 *  in near-white warm tones; the material is MeshBasicMaterial (unlit, renders its own colour) at low opacity,
 *  smaller, and drifting only 8 m so it stays over the stove. */
const smokeTex = () => ctex("smoke", 256, 256, (g) => {
  for (const [x, y, r] of [[90, 150, 60], [150, 120, 70], [170, 165, 55], [120, 100, 50]] as const) {
    const gr = g.createRadialGradient(x, y, r * 0.1, x, y, r);
    gr.addColorStop(0, "rgba(245,242,234,0.85)"); gr.addColorStop(0.7, "rgba(240,236,228,0.4)"); gr.addColorStop(1, "rgba(245,242,234,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
});

/** every lens position of the film looking at its subject: centre, sides and top of frame (houses there are left out) */
const sightLines = (): Ray[] => {
  const out: Ray[] = [];
  for (const s of SHOTS) for (let f = s.a - 8; f < s.b + 8; f += 2) {
    const c = camAt(s.id, Math.max(0, f)), o = V(...c.pos), look = V(...c.look);
    const fw = look.clone().sub(o), len = fw.length();
    fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
    const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.4]])
      out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len, core: sx === 0 && sy === 0 });
  }
  return out;
};

type Mats = Record<string, THREE.Material>;

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private swing: Actor;
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden" | "night", THREE.Texture[]>;
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private deckTop: THREE.BufferGeometry; private deckSide: THREE.BufferGeometry;
  private posts: THREE.InstancedMesh; private hangers: THREE.InstancedMesh; private ribs: THREE.InstancedMesh; private bunting: THREE.InstancedMesh;
  private rails: Strand[] = []; private chains: Strand[] = []; private stays: Strand[] = [];
  private boltA: THREE.Mesh; private boltB: THREE.Mesh; private eye: THREE.Mesh;
  private flags: THREE.Mesh[] = [];
  private smoke: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; top: V3; k: number }[] = []; // B2 §8: Basic (was Lambert)
  private clouds: THREE.Mesh[] = [];
  private sign = new THREE.Group();
  private fieldBushes: THREE.Object3D[] = [];
  private sprouts: THREE.Object3D[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root, M: Mats = {};
    // ---- B4 (R3 grove) helpers — defined up here because the tree loops they dress live in the
    // field-dressing section below (before the B3 helpers). leafVarMat is RELOCATED from its B3
    // definition (was line ~813, used only by variedTree) so both sites share one definition.
    // R5 §8 #1b — ROOT CAUSE sisi-bawah abu-biru (dihitung dari lights.ts + shade.ts, firsthand f61/f241):
    // day lift (0.05,0.06,0.11) BIRU dan ditambah DATAR ke semua sisi gelap; untuk albedo hijau gelap
    // (#42582c) suku alb x shadeCol x skyK hanya ~(0.013,0.023,0.009) — lift 2-5x LEBIH BESAR, jadi
    // B>G>R = abu-biru. Emissive B5 #1d3010 @0.4 hanya menambah ~(0.004,0.012,0.002): 5-10x terlalu
    // lemah untuk menutup lift itu. Perbaikan (tanpa sentuh lights.ts/shade.ts/build.ts): material
    // daun dibangun langsung via twoTone(..., liftK=0) — lift biru HILANG TOTAL pada daun — + lantai
    // emissive hijau #2e5c17 @0.55, sehingga sisi gelap = hijau gelap (sRGB ~(0.2,0.35,0.15)), bukan
    // abu-biru. Sisi terang tidak berubah (sunTerm=1 mematikan lift juga di sana). Risiko: kanopi
    // malam ikut membawa lantai emissive ini (bukan hitam-biru) — cek frame malam bila ada.
    const leafVarMats = [0, 1, 2].map((v) => twoTone(new THREE.MeshLambertMaterial({ map: leafVarHD(v), emissive: "#2e5c17", emissiveIntensity: 0.55 }), 0));
    const leafVarMat = (v: number) => leafVarMats[((v % 3) + 3) % 3];
    const leafRimMat = twoTone(new THREE.MeshLambertMaterial({ color: "#4a6b2f", emissive: "#2a4517", emissiveIntensity: 0.6 }), 0); // R5: liftK=0 juga — backing B4/bukan massa gelap lagi, melainkan hijau (dipakai dressTree baris jauh)
    const unitLobe = new THREE.SphereGeometry(1, 14, 10);
    const hh2 = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    /** R4 (was B4): break the identical-lollipop silhouette — 3 lobes SPREAD WIDE (one high, one
     *  far out on each side) so the dressed kit tree is not one ball, and the rim backing sits
     *  behind ONLY the largest lobe (B4 put a near-black backing behind EVERY lobe, which is what
     *  turned each dressed tree into a dark mass from S1). The backing is now the green leafRimR4. */
    const dressTree = (o: THREE.Object3D, h: number, seed: number, cone = false) => {
      const v = Math.floor(seed) % 3;
      const spots: [number, number, number, number][] = cone
        ? [[0.13, 0.56, 0.05, 0.1]]
        : [[0.34, 0.74, 0.08, 0.15], [-0.3, 0.62, -0.06, 0.14], [0.02, 0.88, -0.02, 0.11]];
      for (let i = 0; i < spots.length; i++) {
        const [dx, dy, dz, rr] = spots[i];
        const jx = (hh2(seed + i * 3) - 0.5) * 0.08, jz = (hh2(seed + i * 7) - 0.5) * 0.08;
        if (i === 0) { // rim backing ONLY on the largest lobe, smaller + greener than B4
          const back = new THREE.Mesh(unitLobe, leafRimMat);
          back.position.set((dx - 0.02) * h + jx * h, (dy - 0.01) * h, (dz - 0.02) * h + jz * h);
          back.scale.set(rr * h * 1.0, rr * h * 0.92, rr * h * 0.98);
          back.castShadow = true; o.add(back);
        }
        const lobe = new THREE.Mesh(unitLobe, leafVarMat(v));
        lobe.position.set(dx * h + jx * h, dy * h, dz * h + jz * h);
        lobe.scale.set(rr * h, rr * h * 0.88, rr * h * 0.95);
        lobe.castShadow = true; lobe.receiveShadow = true; o.add(lobe);
      }
    };
    const barkMatB3 = lam("barkB3", () => ({ color: "#8f5d3b" }));
    // ---- R5 §8 #1a — groveTree: the FUNDAMENTAL rebuild. B4 (rim) + B5 (2-cluster layout) hit a
    // ceiling on 5-big-lobe geometry (strict 0.55% -> 0.56% over two rounds): big smooth balls have
    // almost no internal edges, and the kit canopy behind them is one blue-grey mass. Every hero
    // tree is now built ENTIRELY from custom parts (NO kit clone behind it, so no blue-lifted kit
    // canopy can show through): trunk + 3 visible branches + 12-15 SMALL lobes (r 0.05-0.11h) in
    // 3 CLUSTERS, with REAL SKY GAPS between clusters AND between lobes (the gaps show sky, not a
    // backing ball — there is NO rim backing anywhere in this builder). 3 forms by seed (round /
    // tall / cone) x 3 leaf hues = no two hero trees alike; height varies dramatically per tree
    // (h x 0.65-1.35). Positions (x,z) are UNCHANGED from the kit trees they replace, so BG
    // landmarks + sightlines do not move. Lobes use leafVarMat (R5: liftK=0 + green emissive).
    // Defined up here (like dressTree) because the field-dressing loops below call it before the
    // grove section runs. WARNING (R5 TDZ, run 47028993830 gagal): groveTree memanggil dj() di
    // baris pertamanya — `dj` HARUS sudah terinisialisasi saat call pertama (:379), BUKAN hanya
    // "di-resolve saat call". const dj di-hoist ke atas blok coneRow; JANGAN pindahkan ke bawah call site.
    const groveTree = (x: number, z: number, h0: number, v: number, wide: number, seed: number, y = D0) => {
      const h = h0 * (0.65 + 0.7 * dj(seed + 1)); // dramatic height variation: 0.65-1.35x
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * h, 0.04 * h, 0.5 * h, 8), barkMatB3);
      trunk.position.y = 0.25 * h; trunk.castShadow = true; g.add(trunk);
      const form = ((seed % 3) + 3) % 3; // 0 round (side clusters), 1 tall (stacked tiers), 2 cone (stacked, shrinking)
      const clusters: [number, number, number][] = form === 0
        ? [[-0.3, 0.66, 0.02], [0.3, 0.62, -0.02], [0, 0.88, 0]]
        : form === 1
          ? [[-0.06, 0.52, 0], [0.05, 0.7, 0.02], [-0.02, 0.9, -0.02]]
          : [[0, 0.56, 0], [0, 0.72, 0], [0, 0.88, 0]];
      const spreads = form === 0 ? [0.16, 0.16, 0.12] : form === 1 ? [0.1, 0.1, 0.08] : [0.2, 0.14, 0.08];
      for (const [cx, cy, cz] of clusters) { // visible branches: trunk top -> each cluster centre
        const br = new THREE.Mesh(beamBetween(V(0, 0.46 * h, 0), V(cx * h, cy * h, cz * h), 0.028 * h), barkMatB3);
        br.castShadow = true; g.add(br);
      }
      for (let ci = 0; ci < 3; ci++) {
        const [cx, cy, cz] = clusters[ci], sp = spreads[ci];
        const n = 4 + ((seed + ci) % 2); // 4-5 lobes per cluster -> 12-15 per tree
        for (let k = 0; k < n; k++) {
          const a = dj(seed * 7 + ci * 13 + k * 3) * Math.PI * 2;
          const off = sp * (0.3 + 0.7 * dj(seed * 3 + ci + k * 11));
          const rr = (0.05 + 0.06 * dj(seed * 11 + ci * 5 + k * 7)) * h; // small lobes: 0.05-0.11h
          const lobe = new THREE.Mesh(unitLobe, leafVarMat(v));
          lobe.position.set((cx + Math.cos(a) * off) * h * wide, (cy + (dj(seed + ci * 7 + k) - 0.5) * 0.08) * h, (cz + Math.sin(a) * off) * h * wide * 0.95);
          lobe.scale.set(rr, rr * 0.88, rr * 0.95);
          lobe.castShadow = true; lobe.receiveShadow = true; g.add(lobe);
        }
      }
      g.position.set(x, y, z); g.rotation.y = dj(seed) * 6; R.add(g);
    };
    // R5 §8 #1b (bushes): kit VEG bushes share the blue-lift leafMat — the foreground bush in
    // f1686 is half grey-blue. dressBush adds 4 small GREEN (liftK=0) lobes on the kit bush so
    // its visible surface is mostly the fixed material. Call sites = the kit bushes' own spots.
    const dressBush = (x: number, z: number, v: number, seed: number) => {
      for (let k = 0; k < 4; k++) {
        const a = dj(seed * 5 + k * 3) * Math.PI * 2, rr = 0.22 + dj(seed + k * 7) * 0.13;
        const lobe = new THREE.Mesh(unitLobe, leafVarMat(v));
        lobe.position.set(x + Math.cos(a) * 0.3, D0 + 0.35 + dj(seed * 3 + k) * 0.4, z + Math.sin(a) * 0.3);
        lobe.scale.set(rr, rr * 0.85, rr * 0.9);
        lobe.castShadow = true; lobe.receiveShadow = true; R.add(lobe);
      }
    };
    // ---- sky + light ----
    // sky: 5 colour stops by elevation (textures.md 5.2 #5 + depth.md 2/6.5), written as tone-map-inverted linear values
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          // R5 (was R4 x0.45): the 5 stops are close blues and STILL read as one flat blue across
          // the S1 sky band (el ~5-30 deg) in R4 f61/f241 — the stops only span ~15% lightness.
          // Steepen HARD with the stops themselves (palette-relative, so day/golden/night all keep
          // their own colours): low elevations toward the pale horizon stop (x0.8), high toward the
          // deep zenith stop (x0.75). The S1 band now runs pale horizon -> mid blue -> deep blue
          // across the frame, not one blue. Night keeps its own dark stops (steeper dark gradient).
          c = mix(c, c0, (1.0 - smoothstep(0.0, e.y, el)) * 0.8);
          c = mix(c, c4, smoothstep(e.y, e.w, el) * 0.75);
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)), night: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.night.cloud)) };
    // 9 far ring clouds (bridge) + 5 nearer ones so the field/garden/square skies actually show cumulus
    // instead of empty blue — the near ones sit east/south, in the field cameras' view. v2: the near ones
    // are SMALLER (width 140-160, was 190-240) and +20 m higher — the v1 giants read as a huge blue
    // blob in the final frame. B2 §8: near ones SMALLER again (120-140) and +15 m higher, material colour
    // 1.1 -> 1.25 (brighter whites) — belt-and-braces after the stills check. DIAGNOSIS (firsthand, f1156):
    // the "awan gelap" in the street frames was NOT these clouds — the day clouds render bright white in the
    // same frames (f241, f1156 top) and the dark lobes sit IN FRONT of facades and in front of a white cloud,
    // i.e. nearby translucent planes: the stove smoke (see smokeTex). The smoke is fixed at its source; the
    // clouds are only brightened/shrunk so no cloud can ever read dark. [azimuth rad, distance m, height m, width m]
    const CLOUDS: [number, number, number, number][] = [
      ...Array.from({ length: 9 }, (_, i) => [(i / 9) * Math.PI * 2 + 0.3, 620 + (i % 3) * 60, 120 + (i % 4) * 38, 130 + (i % 4) * 30] as [number, number, number, number]),
      [0.15, 560, 215, 130], [0.5, 520, 235, 140], [0.85, 520, 195, 120], [1.57, 600, 225, 130], [2.6, 560, 215, 130],
      // B3 §8: 4 FAR clouds in the grove cameras' NE/N sky, at graded heights (150-200 m at 650-720 m
      // distance = 12-19 deg elevation, inside the frame top — nearer/higher clouds sit ABOVE the frame,
      // which is why the old near ring barely showed). Widths 100-150 m so they read as layered cumulus,
      // not one flat blue field + 1 white blob. Street cameras looking north see the same layering.
      [0.45, 680, 150, 150], [0.75, 720, 200, 120], [1.1, 650, 170, 100], [1.45, 700, 140, 130],
      // R8-2 (W8A, L 3 Des 13:43 "kurang jreng"): 2 LOW clouds over the ending field —
      // the 18 existing clouds sit 120-235 m up (12-19 deg elevation) = ABOVE the S10c
      // frame top (the camera looks ~20 deg down, frame top ~+6 deg), which is why
      // f1701's sky is empty blue. These two at 33-40 m height over the grove read as
      // white cumulus IN the S10c sky band (probe: C1 sx 0.54-0.95, C2 sx 0.16-0.48,
      // sy 0-0.12) and peek through the trees in S1/S10a/S10b. Width 100 (not 120):
      // C2 at 120 spanned sx 0.50-0.88 in S10b, too dominant.
      // R9 (W9B): C1/C2 LOWERED into the S10c sky band + SMALLER — the R8 pair sat at 33-40 m
      // (sy 0.01-0.03, half above frame, C2 behind the warm canopies); probe-r9b9/r9b10:
      // C1 centre sx 0.51 sy 0.07 spans sx 0.19-0.80 sy -0.04..0.18, C2 centre sx 0.39 sy 0.05
      // spans sx 0.21-0.57 sy -0.02..0.11 (higher, smaller, left of C1 — a cluster, not one band).
      // Both clear of the hill dome (azimuth 0.70, d 420-500: hillY -1 there).
      [0.70, 420, 8, 80], [0.70, 500, 16, 60],
    ];
    for (let i = 0; i < CLOUDS.length; i++) {
      const [a, d, y, w] = CLOUDS[i];
      // R9 (W9B): the two low ending clouds (last two entries) get the brighter 1.35
      // multiplier so they read as thick white cumulus; the far ring keeps 1.18 (R4:
      // brighter washes out the cloudHD shade/mid contrast).
      const cm = i >= CLOUDS.length - 2 ? 1.35 : 1.18;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(cm, cm, cm), transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, y, Math.sin(a) * d); m.scale.set(w, w / 1.7, 1); // R4: was w/2 + colour 1.25 — the clouds read as flat wide white bands; a taller plane (puffier cumulus) + a dimmer multiplier so the shade/mid contrast in cloudHD is not washed out. See also cloudHD (paint.ts).
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- ground, river, quays (static batch) ----
    const b = new Batch();
    // HD painted textures (textures.md 5.1/5.2); every material is two-tone via lam() (shade.ts)
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
    M.wall = lam("wallHD", () => ({ map: stoneHD("wallHD", ["#c9bcaa", "#bfb19f", "#d1c5b4", "#b8aa97"], "#958776") }));
    M.cope = lam("copeHD", () => ({ map: stoneHD("copeHD", ["#e6dccd", "#ddd3c3", "#ece4d6", "#d6cbba"], "#aea293") }));
    M.tower = lam("towerHD", () => ({ map: stoneHD("towerHD") }));
    // iron: a coloured dark (navy, L* 16-22 in shade, never black) with one soft metal highlight (lighting.md 9.3)
    M.iron = twoTone(new THREE.MeshPhongMaterial({ color: "#3d414c", specular: "#8a8a8a", shininess: 60 }), 0.15);
    M.steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7d8088", specular: "#b0b0b0", shininess: 45 }), 0.15); // bolts + eyes
    M.wood = lam("wood", () => ({ map: beam() }));
    M.bed = lam("bed", () => ({ map: bed() }));
    M.sand = lam("sand", () => ({ color: "#e2c992" }));
    for (const s of [-1, 1]) {
      const zn = s * 30, zf = s * 900;
      b.add(s < 0 ? quadUp(-900, 900, zf, zn, 450, 217.5) : quadUp(-900, 900, zn, zf, 450, 217.5), M.grass);
      b.add(s < 0 ? quadUp(-160, 160, -36.5, -30, 80, 1.625, 0.012) : quadUp(-160, 160, 30, 36.5, 80, 1.625, 0.012), M.cobble);
      b.add(s < 0 ? quadUp(-6, 6, -170, -36.5, 3, 33.375, 0.012) : quadUp(-6, 6, 36.5, 170, 3, 33.375, 0.012), M.cobble);
      // embankment wall facing the river, parapet with a gap for the bridge
      b.add(s < 0 ? wallQuad(-900, 900, -30, 1) : wallQuad(900, -900, 30, -1), M.wall);
      for (const [x0, x1] of [[-600, -4.6], [4.6, 600]]) b.add(boxGeo(V(x0, D0, s < 0 ? -30.5 : 30), V(x1, D0 + 0.75, s < 0 ? -30 : 30.5), 2), M.cope);
      b.add(boxGeo(V(-600, D0 - 0.05, s < 0 ? -30.6 : 29.4), V(600, D0 + 0.02, s < 0 ? -29.4 : 30.6), 2), M.cope);
    }
    b.add(quadUp(-900, 900, -30, 30, 225, 7.5, -0.6 - D0), M.bed);
    // towers: twin stone columns on plinths, lintel, cornice, pyramid caps, iron saddles; flag poles
    for (const zc of [-27, 27]) {
      for (const xc of [-3.35, 3.35]) {
        b.add(boxGeo(V(xc - 0.7, -0.6, zc - 0.8), V(xc + 0.7, 15.6, zc + 0.8), 2), M.tower);
        b.add(boxGeo(V(xc - 0.95, -0.6, zc - 1.05), V(xc + 0.95, 1.1, zc + 1.05), 2), M.tower);
        // string course nearly flush (1 cm): an 8 cm ledge top aliased into a lit dashed line in the low golden sun (f1350)
        b.add(boxGeo(V(xc - 0.71, D0 + 3.0, zc - 0.81), V(xc + 0.71, D0 + 3.45, zc + 0.81), 2), M.cope);
        const cap = new THREE.ConeGeometry(0.98, 1.5, 4); cap.rotateY(Math.PI / 4);
        b.add(cap, M.tower, new THREE.Matrix4().makeTranslation(xc, 17.9 + 0.75, zc));
      }
      b.add(boxGeo(V(-4.05, 15.6, zc - 0.8), V(4.05, 17.4, zc + 0.8), 2, true), M.tower);
      b.add(boxGeo(V(-4.3, 17.4, zc - 1.0), V(4.3, 17.9, zc + 1.0), 2, true), M.cope);
      for (const x of [-2.7, 2.7]) b.add(boxGeo(V(x - 0.22, 16.25, zc - 0.92), V(x + 0.22, 16.95, zc + 0.92), 0, true), M.iron);
      b.add(boxGeo(V(-0.07, 17.9, zc - 0.07), V(0.07, 21.4, zc + 0.07)), M.wood);
      // anchorages on the bank behind each tower
      for (const x of [-2.7, 2.7]) {
        const za = Math.sign(zc) * 37;
        b.add(boxGeo(V(x - 1.0, D0 - 0.4, za - 1.3), V(x + 1.0, D0 + 0.5, za + 1.3), 2), M.cope);
        b.add(boxGeo(V(x - 0.45, D0 + 0.5, za - 0.6), V(x + 0.45, D0 + 0.58, za + 0.6)), M.iron);
        for (const s of [-1, 1]) b.add(boxGeo(V(x + s * 0.15 - 0.045, D0 + 0.58, za - 0.22), V(x + s * 0.15 + 0.045, D0 + 1.02, za + 0.22)), M.iron);
        if (!(x < 0 && za < 0)) {
          const bolt = new THREE.CylinderGeometry(0.075, 0.075, 0.62, 10); bolt.rotateZ(Math.PI / 2);
          b.add(bolt, M.steel, new THREE.Matrix4().makeTranslation(x, D0 + 0.86, za));
          const eye = new THREE.TorusGeometry(0.17, 0.05, 8, 18); eye.rotateY(Math.PI / 2);
          b.add(eye, M.steel, new THREE.Matrix4().makeTranslation(x, D0 + 0.86, za));
        }
      }
    }
    // park swing set (frame only; the swing itself is a sprite hanging from the bar at PARK, travelling in x):
    // top bar along z, one A-frame at each end (legs spread in x, wide enough that the arc stays inside both A's
    // on screen), the seat midway between them
    // (A's at z +-2.2 with legs +-3.0: the near A is close enough to the lens that the parent and the arc stay inside it)
    for (const zz of [-2.2, 2.2]) for (const s of [-1, 1])
      b.add(beamBetween(V(PARK[0], D0 + 3.0, PARK[2] + zz), V(PARK[0] + s * 3.0, D0, PARK[2] + zz), 0.15), M.wood);
    b.add(beamBetween(V(PARK[0], D0 + 3.0, PARK[2] - 2.35), V(PARK[0], D0 + 3.0, PARK[2] + 2.35), 0.17), M.wood);
    const sandG = new THREE.CircleGeometry(3.4, 32); sandG.rotateX(-Math.PI / 2);
    b.add(sandG, M.sand, new THREE.Matrix4().makeTranslation(PARK[0], D0 + 0.012, PARK[2]));
    b.build(R);
    buildTown(R, kit, sightLines());

    // ---- potato field east of town (Kentang Parmentier): furrow strips + potato bushes in rows,
    // cypress row behind, PARIS sign at the gate; garden patch for the nobles' feast; sprouts near the
    // square houses (visible only in shot 10, the twist). Bushes hide in shot 9 (the field is looted empty).
    const fb = new Batch();
    // plowed soil with real clod/ridge texture (furrowHD: #bb935f crowns, #3b2d27 grooves) — was flat #6b4a2f
    const Mfur = lam("furrowHD", () => ({ map: furrowHD() }));
    for (let i = 0; i < 12; i++) {
      const x = FIELD[0] - 24 + i * 4.5;
      // flat quads, NOT boxes: a box's vertical side faces away from the low golden sun and renders as a
      // blue-violet stripe along every furrow (v1 frame 120; still visible with 0.04-high boxes). The ridge
      // profile lives in the texture now. +0.012 m sits above the ground but below the blob shadows (0.018).
      fb.add(quadUp(x - 1.25, x + 1.25, 48, 92, 1.25, 22, 0.012), Mfur);
    }
    fb.build(R);
    const jit = (i: number, j: number) => ((((i * 37 + j * 17) % 10) / 10) - 0.5) * 0.6;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) {
      const o = kitClone(kit, "plant_bush", 0.55);
      if (!o) continue;
      o.position.set(FIELD[0] - 24 + i * 4.5 + jit(i, j), D0 + 0.1, 52 + j * 5);
      o.rotation.y = (i * 7 + j * 3) % 6;
      this.fieldBushes.push(o); R.add(o);
    }
    // R5 FIX (TDZ — run R5 47028993830 gagal: "Cannot access 'dj' before initialization"):
    // `dj` HARUS didefinisikan SEBELUM pemanggilan groveTree pertama (:379) — groveTree memanggil
    // dj() di baris pertamanya, dan const dj dulu berdiri di :382 (SETELAH call pertama).
    const dj = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    // R5: kit tree_cone -> groveTree (cone form): the stacked-disc kit cones read as blue-grey
    // pancakes in S1 (f61 left edge). Same positions/heights, no kit clone behind.
    const coneRow: [number, number][] = [[152, 94], [164, 94], [176, 94], [188, 94], [200, 94], [144, 46], [208, 46]];
    coneRow.forEach(([x, z], i) => groveTree(x, z, 6, i % 3, 0.9, 3 * i + 2)); // seed%3==2 -> cone form; trees, not potato plants: they stay in shot 9
    // R9 (W9B) ENDING(c): the furrow strips read as ONE flat brown plane in f1701 (furrowHD
    // is paint.ts, CLOSED) — break it from world.ts with soil clods + mini tufts along the
    // furrows z 76-84, x 170-200. All <=0.12 m, clear of bed B (z 76-77.5, x 179-181) and
    // bed C (x 177-182, z 80.5-83.5, skipped below) and of the R8-2 foreground (z 70-71).
    for (let k = 0; k < 20; k++) {
      const cx = 170 + dj(k * 3 + 1) * 30, cz = 76 + dj(k * 7 + 2) * 8;
      if (cx > 177 && cx < 182 && cz > 80.5 && cz < 83.5) continue; // bed C
      const cl = new THREE.Mesh(new THREE.SphereGeometry(0.06 + dj(k * 11) * 0.04, 8, 6),
        lam("furClod" + k, () => ({ color: k % 2 ? "#3a2c1e" : "#5a4028" })));
      cl.position.set(cx, D0 + 0.03, cz); cl.scale.y = 0.55; cl.castShadow = true; cl.receiveShadow = true; R.add(cl);
    }
    for (const [tx, tz] of [[172, 77], [176, 79], [186, 78], [190, 80], [194, 77], [198, 82], [184, 83.5], [196, 84]] as const) {
      const tf = kitClone(kit, "grass", 0.3);
      if (tf) { tf.position.set(tx as number, D0, tz as number); tf.rotation.y = dj((tx as number) + (tz as number)) * 6; R.add(tf); }
    }
    // ---- field dressing (realism pass, Dec 2026): the 27 s frame was empty flat green + lollipops. Deterministic
    // jitter so every render matches. Hedgerow trees/bushes stay in shot 9 (only the potato bushes are looted).
    // (const dj di-hoist ke atas blok coneRow — R5 FIX TDZ; JANGAN kembalikan ke sini, render akan crash.)
    // cypress row along the field's east edge (frames the S6 wide) — B3: height spread widened
    // (5-7.5 -> 5-9.5) + narrow x/z scale so no two cypresses share a silhouette.
    // R5: cypress row -> groveTree (cone form, same positions/heights): kit cones read blue-grey
    // in S1's right edge (f61). Narrow wide 0.85 keeps the cypress silhouette.
    for (let k = 0; k < 6; k++) groveTree(214 + dj(k + 9) * 2, 50 + k * 8, 5 + dj(k + 40) * 4.5, k % 3, 0.85, 3 * k + 2);
    // oak variety cluster north of the field (breaks the identical-lollipop row) — B3: the v2 row
    // was STILL lollipop-identical because kitClone's VEG seed is (name, height): same name + same
    // round height = the SAME lobe layout, only yawed. Now every tree gets a NON-ROUND height
    // (new seed = new lobe layout) + a per-tree width (wide/flat vs tall/narrow canopy).
    // R5: oak variety cluster -> groveTree (same positions/heights/widths, no kit clone behind):
    // the v2 row was still lollipop-identical + blue-grey in S1's background.
    // R9 (W9B) ENDING(b): height/width spread widened — the six oaks were near-identical
    // lollipops in f1701 (tops sy -0.06..0.06). Now (196,108) is the TALL one (real h 11.2,
    // top above frame — a tree, not a ball), (210,102) the SHORT one (real h 5.4, fully in
    // frame sy 0.04-0.11), (228,106) taller (real h 10.0, out of f1701). Probe-r9b9.
    for (const [x, z, h, wide, seed] of [[140, 104, 8.2, 1.15, 601], [156, 108, 9.4, 0.9, 602],
      [172, 104, 7.1, 1.25, 603], [196, 108, 11.5, 1.4, 604], [210, 102, 6.0, 0.8, 605],
      [228, 106, 12.0, 0.95, 606]] as const) groveTree(x as number, z as number, h as number, (seed as number) % 3, wide as number, seed as number);
    // R9 (W9B) ENDING(b): under-bushes at the oak cluster's feet — the lollipop read comes
    // from balls floating on bare trunks; bushes + dressBush ground them. Clear of the
    // coneRow (188,94)/(200,94) by >=4 m and of the oaks by >=7 m.
    for (const [x, z, v, seed] of [[192, 96, 0, 9601], [200, 98, 1, 9602], [208, 95, 2, 9603]] as const) {
      const ub = kitClone(kit, "plant_bushLarge", 1.4 + dj(seed as number) * 0.4);
      if (ub) { ub.position.set(x as number, D0, z as number); ub.rotation.y = dj(x as number + z as number) * 6; R.add(ub); }
      dressBush(x as number, z as number, v as number, seed as number);
    }
    // dense dark treeline closing the east + north horizons (Aisne photo: a solid dark tree wall at the horizon,
    // not empty pale hills) — cypress + oak alternating, tall — B3: heights 8/9+dj*3 -> 7.3/9.2+dj*4
    // + per-tree width so the wall is ragged, not a picket fence.
    for (let k = 0; k < 11; k++) {
      const o = kitClone(kit, k % 2 ? "tree_oak" : "tree_cone", (k % 2 ? 7.3 : 9.2) + dj(k + 100) * 4);
      if (!o) continue;
      o.position.set(250 + dj(k + 100) * 8, D0, 58 + k * 7); o.rotation.y = dj(k + 55) * 6;
      const w = 0.85 + dj(k + 7) * 0.4; o.scale.set(w, 1, w); R.add(o);
      dressTree(o, (k % 2 ? 7.3 : 9.2) + dj(k + 100) * 4, k + 100, k % 2 === 0); // B4: ragged wall, not a picket fence
    }
    // R5: north row -> groveTree (cone form, same positions/heights).
    for (let k = 0; k < 5; k++) groveTree(155 + k * 11, 122 + dj(k + 77) * 3, 8 + dj(k + 200) * 2, k % 3, 0.9, 3 * k + 2);
    // hedgerow bushes along the fence + field corners
    for (const [nm, x, z, h] of [["plant_bushDetailed", 147, 52, 1.3], ["plant_bushLarge", 147, 70, 1.5], ["plant_bush", 147, 88, 1.2],
      ["plant_bushDetailed", 212, 50, 1.4], ["plant_bushLarge", 212, 92, 1.6], ["plant_bush", 148, 98, 1.3], ["plant_bushDetailed", 206, 100, 1.2]] as const) {
      const o = kitClone(kit, nm as string, h as number);
      if (!o) continue;
      o.position.set(x as number, D0, z as number); o.rotation.y = dj(x as number + z as number) * 6; R.add(o);
    }
    // wooden fence along the field's west + south edges (ref-kentang-490): posts every ~3.25 m, two rails
    {
      const fence = new Batch();
      const post = (x: number, z: number) => fence.add(boxGeo(V(x - 0.06, D0, z - 0.06), V(x + 0.06, D0 + 1.1, z + 0.06), 1), M.wood);
      for (let z = 48; z <= 94; z += 3.25) {
        post(149.5, z);
        if (z + 3.25 <= 94.01) for (const [y0, y1] of [[0.55, 0.67], [0.9, 1.02]] as const)
          fence.add(boxGeo(V(149.45, D0 + y0, z), V(149.55, D0 + y1, z + 3.25), 1), M.wood);
      }
      for (let x = 150; x <= 208; x += 3.25) {
        post(x, 47.5);
        if (x + 3.25 <= 208.01) for (const [y0, y1] of [[0.55, 0.67], [0.9, 1.02]] as const)
          fence.add(boxGeo(V(x, D0 + y0, 47.45), V(x + 3.25, D0 + y1, 47.55), 1), M.wood);
      }
      fence.build(R);
    }
    // farmhouse with a red roof far south-east (~11 deg off the S10 wide axis: visible at the frame edge,
    // clear of the sampled sight lines so house() keeps it)
    {
      const fhb = new Batch();
      house(fhb, 254, 143, -Math.PI / 2, 9, 8, 7, 0);
      fhb.build(R);
    }
    // nobles' garden patch at the field's west edge (shot 4): hedges + flowers
    for (const [x, z] of [[156, 54], [164, 54]] as const) {
      const o = kitClone(kit, "hedge", 0.9);
      if (!o) continue;
      o.position.set(x, D0, z); R.add(o);
    }
    for (const [nm, x, z] of [["flower_redA", 158, 58], ["flower_yellowA", 161, 59], ["flower_purpleA", 163, 57.5], ["flower_redA", 159.5, 60]] as const) {
      const o = kitClone(kit, nm as string, 0.5);
      if (!o) continue;
      o.position.set(x as number, D0, z as number); R.add(o);
    }
    // sprouted gardens near the square houses (shot 10 only)
    for (const [x, z] of [[-8, 46], [8, 47], [-12, 52], [12, 50], [6, 54], [-6, 55]] as const) {
      const o = kitClone(kit, "plant_bush", 0.45);
      if (!o) continue;
      o.position.set(x, D0, z); o.visible = false; this.sprouts.push(o); R.add(o);
    }
    // PARIS sign at the field gate (faces west, toward town)
    const parisTex = ctex("parisSign", 700, 300, (g) => {
      g.fillStyle = "#8a5a3a"; g.fillRect(0, 0, 700, 300);
      g.fillStyle = "#f6ecd2"; g.fillRect(14, 14, 672, 272);
      g.fillStyle = "#2e2a36"; g.font = "bold 100px serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("GOODYEAR", 350, 158);
    });
    const parisBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.73),
      new THREE.MeshBasicMaterial({ map: parisTex, color: 0xe6e6e6 }));
    parisBoard.layers.set(NOINK);
    parisBoard.position.set(GATE[0], D0 + 1.9, GATE[2]); parisBoard.rotation.y = -Math.PI / 2;
    const parisBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.79, 1.76), M.wood);
    parisBack.position.set(GATE[0] + 0.04, D0 + 1.9, GATE[2]);
    const parisPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12), M.wood);
    parisPost.position.set(GATE[0], D0 + 1.15, GATE[2]);
    R.add(parisBoard, parisBack, parisPost);
    // apothecary (mortar) sign in the square, on posts at the street side (faces -z, toward street cameras)
    const apothBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.04),
      new THREE.MeshBasicMaterial({ map: ctex("apothecary", 700, 520, (g) => fxApothecary(new Pen(g))), alphaTest: 0.5, color: 0xe6e6e6 }));
    apothBoard.layers.set(NOINK);
    apothBoard.position.set(-4.5, D0 + 2.1, 52);
    apothBoard.rotation.y = Math.PI;
    const apothBack = new THREE.Mesh(new THREE.BoxGeometry(1.46, 1.1, 0.06), M.wood);
    apothBack.position.set(-4.5, D0 + 2.1, 52.04);
    for (const s of [-1, 1]) {
      const pp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), M.wood);
      pp.position.set(-4.5 + s * 0.52, D0 + 1.1, 52); R.add(pp);
    }
    R.add(apothBoard, apothBack);
    // wooden cupboard in the square (the child's cookie jar sits on top, shot 8) — west edge of the street, under the apothecary sign
    const cup = new THREE.Mesh(boxGeo(V(-5.2, D0, 52.6), V(-4.0, D0 + 1.8, 53.1), 2), M.wood);
    cup.castShadow = true; cup.receiveShadow = true; R.add(cup);

    // ---- Goodyear's workshop (karet-ban): stove, sulfur piles, raw rubber lumps, workbench, cart ----
    // stove v2 (pusat TETAP 3.2, D0, 52.5; api fx cast.ts di (3.2, D0+1.0, 52.5)): the v1 black
    // monolith is gone — a brick stove: stone slab base, brick body (brick() texture, warm),
    // WARM iron door (#4a4038, never black) with steel hinges + brass knob, slim chimney at the
    // back (smoke origin (3.2, D0+2.5, 52.5) still sits just over its cap), glowing fire slab
    // on the front half of the top (colour > 1 so the bloom pass catches it), kettle on the back
    // half, tongs + hammer leaning on the sides, sulfur sack beside it.
    // R7-merge: sulfur texture (W3 sulfurHD) instead of one flat yellow — sack top + lumps.
    const Msulfur = lam("sulfur", () => ({ map: sulfurHD() }));
    const Mrubber = lam("rubber", () => ({ color: "#41301e" })); // B3: was #372a1e (B2, ex #2e2620) — warmed
    // again so grove lumps read as brown rubber, not black holes, from the high S10 angles.
    // B4 §8 R3 #7: the old Mfire slab (flat colour 2.2,1.1,0.25) rendered as a PALE-YELLOW BOARD
    // on the stove top (f751/f781/f1471) — now a dark hot-iron plate: glowing orange cracks + embers
    // on near-black iron (hotPlateTex), colour multiplier kept >1 so the cracks still bloom.
    const Mfire = new THREE.MeshBasicMaterial({ map: hotPlateTex(), color: new THREE.Color(1.6, 1.05, 0.6) });
    const MstoveBrick = lam("stoveBrick", () => ({ map: brick() }));
    // B4 §8 R3 #8: the chimney was a flat dark-grey MdoorIron box — a black monolith in f751/f781/f1471.
    // Now real brick courses at pipe scale (chimneyBrick: 6 courses, 2 bricks/course) + iron bands.
    const Mchimney = lam("chimneyBrick", () => ({ map: chimneyBrick() }));
    const MdoorIron = lam("doorIron", () => ({ color: "#4a4038" }));
    const Mbrass = lam("brass", () => ({ color: "#c9a227" }));
    const Msack = lam("sack", () => ({ color: "#c9b18a" }));
    const Mleather = lam("leather", () => ({ color: "#3a2a1e" }));
    const stoveSlab = new THREE.Mesh(boxGeo(V(2.65, D0, 51.95), V(3.75, D0 + 0.12, 53.05), 2), M.cope);
    const stoveBody = new THREE.Mesh(boxGeo(V(2.75, D0 + 0.12, 52.05), V(3.65, D0 + 0.95, 52.95), 1), MstoveBrick);
    const stoveRim = new THREE.Mesh(boxGeo(V(2.72, D0 + 0.95, 52.02), V(3.68, D0 + 1.0, 52.98), 0), MdoorIron);
    const stoveTop = new THREE.Mesh(boxGeo(V(2.82, D0 + 1.0, 52.12), V(3.42, D0 + 1.05, 52.52), 0), Mfire);
    const stovePipe = new THREE.Mesh(boxGeo(V(3.12, D0 + 0.95, 52.55), V(3.28, D0 + 2.45, 52.71), 0), Mchimney);
    const stoveCap = new THREE.Mesh(boxGeo(V(3.08, D0 + 2.45, 52.51), V(3.32, D0 + 2.52, 52.75), 0), M.steel);
    // warm iron door on the street (-z) face, proud of the brickwork, with hinges + brass knob + vent slit
    const stoveDoor = new THREE.Mesh(boxGeo(V(3.0, D0 + 0.28, 51.99), V(3.4, D0 + 0.72, 52.06), 0), MdoorIron);
    const stoveVent = new THREE.Mesh(boxGeo(V(3.08, D0 + 0.62, 51.97), V(3.32, D0 + 0.66, 52.0), 0), M.iron);
    for (const m of [stoveSlab, stoveBody, stoveRim, stoveTop, stovePipe, stoveCap, stoveDoor, stoveVent]) { m.castShadow = true; m.receiveShadow = true; R.add(m); }
    // B4 §8 R3 #8: 3 iron bands around the chimney (0.22 m square, proud of the 0.16 m pipe) —
    // the rings break the pipe into readable segments + sell "chimney", not "dark slab".
    for (const by of [D0 + 1.34, D0 + 1.74, D0 + 2.14]) {
      const band = new THREE.Mesh(boxGeo(V(3.09, by - 0.02, 52.52), V(3.31, by + 0.02, 52.74), 0), M.iron);
      band.castShadow = true; R.add(band);
    }
    for (const y0 of [0.32, 0.58]) {
      const hinge = new THREE.Mesh(boxGeo(V(2.98, D0 + y0, 51.97), V(3.04, D0 + y0 + 0.1, 52.02), 0), M.steel);
      hinge.castShadow = true; R.add(hinge);
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), Mbrass);
    knob.position.set(3.34, D0 + 0.5, 51.96); knob.castShadow = true; R.add(knob);
    // kettle on the back half of the top (beside the chimney, clear of the fire slab + fx fire)
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.2, 14), M.steel);
    kettle.position.set(2.95, D0 + 1.1, 52.72); kettle.castShadow = true; R.add(kettle);
    const kettleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 14), MdoorIron);
    kettleLid.position.set(2.95, D0 + 1.21, 52.72); kettleLid.castShadow = true; R.add(kettleLid);
    const kettleKnob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), Mbrass);
    kettleKnob.position.set(2.95, D0 + 1.24, 52.72); R.add(kettleKnob);
    const spout = new THREE.Mesh(beamBetween(V(2.95, D0 + 1.12, 52.6), V(2.95, D0 + 1.22, 52.5), 0.05), M.steel);
    spout.castShadow = true; R.add(spout);
    // tongs (two thin steel bars crossed) leaning on the east face; hammer leaning on the west face
    for (const [a, b] of [[V(3.95, D0, 52.9), V(3.68, D0 + 1.05, 52.75)], [V(3.98, D0, 52.75), V(3.68, D0 + 1.05, 52.9)]] as const) {
      const tong = new THREE.Mesh(beamBetween(a, b, 0.03), M.steel);
      tong.castShadow = true; R.add(tong);
    }
    const hammerHandle = new THREE.Mesh(beamBetween(V(2.45, D0, 52.9), V(2.72, D0 + 0.95, 52.6), 0.04), M.wood);
    hammerHandle.castShadow = true; R.add(hammerHandle);
    const hammerHead = new THREE.Mesh(boxGeo(V(2.64, D0 + 0.9, 52.52), V(2.8, D0 + 1.0, 52.68), 0), M.steel);
    hammerHead.castShadow = true; R.add(hammerHead);
    // sulfur sack beside the stove (cloth sack + yellow sulfur mound on top); the loose sulfur
    // piles at (4.6,51.0) / (4.95,52.1) stay where they are
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), Msack);
    sack.position.set(4.35, D0 + 0.22, 52.75); sack.scale.y = 0.8; sack.castShadow = true; sack.receiveShadow = true; R.add(sack);
    const sackTop = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), Msulfur);
    sackTop.position.set(4.35, D0 + 0.44, 52.75); sackTop.scale.y = 0.5; sackTop.castShadow = true; R.add(sackTop);
    // B2 §8: cinch ring on the sulfur sack (cloth read: a tied sack, not a plain beige mound) — torus r 0.23
    // sits proud of the sack's cross-section (r 0.224 at this height), rope colour matches the coil.
    const sackCinch = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.025, 6, 18), lam("sackRope", () => ({ color: "#b99a6a" })));
    sackCinch.rotation.x = Math.PI / 2; sackCinch.position.set(4.35, D0 + 0.38, 52.75); R.add(sackCinch);
    // sulfur piles (yellow) + raw rubber lumps: B2 §8 — the grove rubber lumps were near-black flat
    // pancakes (scale.y 0.45, r up to 0.7) that read as dark holes next to the melt puddle (f61/f241/f1701).
    // Now taller mounds (scale.y 0.7), smaller, non-uniform squash + yaw so no two read as the same ellipse.
    const lump = (x: number, z: number, r: number, mat: THREE.Material, tall = false) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
      const sy = tall ? 0.7 : 0.45;
      m.position.set(x, D0 + r * sy * 0.55, z);
      m.scale.set(0.9 + dj(x * 3 + z) * 0.25, sy, 0.85 + dj(x + z * 5) * 0.2);
      m.rotation.y = dj(x * 7 + z * 3) * 3;
      m.castShadow = true; m.receiveShadow = true; R.add(m);
    };
    lump(4.6, 51.0, 0.5, Msulfur); lump(4.95, 52.1, 0.38, Msulfur); lump(1.2, 53.6, 0.42, Msulfur);
    // R7d-b: heap karet ladang — dome tunggal TINGGI (scale.y 0,7) terbaca sebagai
    // JAMUR di f61 (kubah halus + sisi teduh seperti batang). Karet mentah
    // sesungguhnya = tumpukan gumpalan: 3 lobus gepeng tumpang-tindih + 2 bongkah
    // sobek di sisi, tanpa satu pun kubah halus, tanpa batang. Posisi + ukuran
    // SAMA dengan lump() yang diganti (landmark proj-a "rubber-grove" tetap).
    // R8-4 (W8A): the R7d-b rework changed the WRONG object — the f61/f241 mushroom
    // is the WOODPILE's west end + fence post 182.25, not this lump (probe
    // solve-r8a.mjs). This lump is flattened anyway (top D0+0.34 -> D0+0.22, lobes
    // widened +-0.55 -> +-0.85, +2 low side lobes) so it can never read cap+stem.
    const groveLump = (x: number, z: number, r: number) => {
      const g = new THREE.Group();
      const lobes: [number, number, number, number, number][] = [
        [0, 0, 0, 1.0, 0.32], [0.85, 0.05, 0.2, 0.55, 0.24], [-0.82, 0.04, -0.25, 0.52, 0.22],
        [0.35, 0.08, -0.35, 0.3, 0.18], [-0.35, 0.07, 0.38, 0.28, 0.16],
        [1.15, 0.02, 0.05, 0.3, 0.14], [-1.12, 0.02, -0.05, 0.28, 0.13],
      ];
      for (const [ox, oy, oz, lr, sy] of lobes) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r * lr, 14, 10), Mrubber);
        m.position.set(x + ox * r, D0 + r * sy * 0.55 + oy * r, z + oz * r);
        m.scale.set(1, sy, 0.88 + dj(x * 3 + z + ox * 17) * 0.2);
        m.rotation.y = dj(x * 7 + z * 3 + ox * 31) * 3;
        m.castShadow = true; m.receiveShadow = true; g.add(m);
      }
      R.add(g);
    };
    // B3: grove lumps shrunk (0.55/0.5/0.42 -> 0.48/0.44/0.38) — from S10b each read as a black
    // ellipse ~12% wide; smaller + warmer Mrubber = rubber mound, not hole.
    // R4 §8 #4: the two NEAR lumps sat 2-3.5 m from the S1b lens (the camera dollies (176,62.5)->
    // (177,64.6)): (178,68) spans ~31% of the frame width at f61 and ~55% at f241 (its centre at
    // the right edge), a smooth Mrubber sphere whose lit/shade split reads as a brown/blue-grey
    // two-tone blob in the bottom-right corner. MOVED to the mid-field NE of the group (12-15 m
    // from the S1b lens, ~13% wide — ordinary rubber mounds, no longer foreground blobs).
    // (182,72) stays: 11 m away, ~15% wide, a mound by the group. (184.5,79.5) + (189.5,74.5)
    // are clear of the sightline tufts/flowers at (183,78)/(187,73)/(187,73.5) and the fence (74.2).
    groveLump(184.5, 79.5, 0.48);
    groveLump(182, 72, 0.44);
    groveLump(189.5, 74.5, 0.38);
    lump(1.5, 53.8, 0.45, Mrubber); lump(5.2, 50.5, 0.4, Mrubber);
    // B3: wobbly melt puddle = wet-soil rim (larger flat blob, warm brown, y +0.015) + small warm
    // translucent melt blob (y +0.025) + one gloss streak (y +0.04). B2's single blob (r 0.58-0.74,
    // 1.2-1.5 m wide) still spans ~45% of the S1b frame width: vertical-video hfov is only ~28 deg,
    // so a 1.3 m puddle 5.7 m from the S1b lens is a giant dark ellipse (f241, stills pre-B2, showed
    // the same failure at 2.2 m). Three small splatters (r 0.2-0.3) read as spilled melt, never a hole.
    const puddle = (x: number, z: number, r: number, seed: number, col = "#5a4028") => {
      const blob = (rr: number, dy: number, mat: THREE.Material) => {
        const sh = new THREE.Shape();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2, q = rr * (0.82 + dj(i * 17 + seed) * 0.36);
          const px = Math.cos(a) * q, py = Math.sin(a) * q * 0.8;
          if (i) sh.lineTo(px, py); else sh.moveTo(px, py);
        }
        sh.closePath();
        const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), mat);
        m.rotation.x = -Math.PI / 2; m.position.set(x, D0 + dy, z); m.receiveShadow = true; R.add(m);
      };
      blob(r * 1.35, 0.015, new THREE.MeshLambertMaterial({ color: "#6b4a2f", transparent: true, opacity: 0.9 }));
      blob(r, 0.025, new THREE.MeshPhongMaterial({ color: col, shininess: 120, specular: "#c9a86a", transparent: true, opacity: 0.88 }));
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.9, 0.07),
        new THREE.MeshBasicMaterial({ color: "#d9b078", transparent: true, opacity: 0.55, depthWrite: false }));
      streak.rotation.x = -Math.PI / 2; streak.rotation.z = dj(seed) * 3; streak.position.set(x, D0 + 0.04, z); R.add(streak);
    };
    // melted glossy puddles under the grove trees (the hook: raw rubber melts in the heat).
    // Positions VERIFIED with v2-work/proj-a.mjs math (B3): pudB (180.6,71.0) is centre-bottom in
    // S1a/S1b/S10a/S10b; pudA (182.2,69.6) + pudC (183,70.8) sit at the S1 left edge (sx 0.06-0.18)
    // and drop out of S1b — small enough (r 0.2-0.3, ~13% of S1b width max) to never dominate.
    puddle(182.2, 69.6, 0.3, 3); puddle(180.6, 71.0, 0.24, 11); puddle(183, 70.8, 0.2, 23);
    // workbench (market stall bench reads as a mixing bench) + cart (its wheel stands in for the tire, shot 9)
    // B4 §8 R3 #1: the stall-bench clone at (-3.5, 51.5) is DELETED here — the Kenney GLB is one mesh /
    // one material with degenerate UVs (u constant 0.59375) = one flat mauve texel forever. Its replacement
    // is buildBench() below (after the Mbench materials): same footprint 1.15 x 4.17 m, top D0+0.98.
    // R4 §8 #8 (A3 fallback, PROVEN necessary — grid 15 sudut: no camera got the cart <=20% while
    // the tyre was in frame): cart SOUTH to (6.5, 44.9) — bed z 42.97-46.97, north face 1.6 m south
    // of the Dunlop tyre (5.6,48.6), so from the S9b SW camera the tyre shows LABEL+HUB+PEAK and
    // the rubber-press card reads as a patch (no longer a sliver behind the bed wall), and the whole
    // cart is OUT of the S9b frame. North is impossible (swallows the rack), east is the house
    // (facade x=6), west puts the bed between the SW cameras and the subjects, rotating 90 deg
    // swallows the lantern (5.5,46) + banner (5.95,46). The fxWheel card (cast.ts, (6.5,47.5))
    // does NOT move — it stays the S8a/S8b wheel subject, 0.5 m north of the bed's north face.
    // R5 §8 #4 (B6 probe, proj-a.mjs copies in /tmp, cz 43.5-47.5): 44.9 is the ONLY all-gates-pass
    // position — south cz<=44.5 FAILS the f1200 S8a cart gate (OUT x=-0.04, required) and does NOT
    // shrink the S9a sliver (box interval 32-33% at EVERY cz); north cz>=45.5 FAILS 2-4 gates
    // (wheel f1320/f1325 OCCLUDED 100% by the bed) and the S9b slab returns (29% at 47.5). The
    // S9a sliver is a CAMERA framing matter (A4), not a cart move. Cart STAYS at (6.5, D0, 44.9).
    // f1320 wheel visible stays 0.34 m (margin 0.04 m — see PROGRES-B6.md).
    const cart = kitClone(kit, "cart", 1.6);
    if (cart) { cart.position.set(6.5, D0, 44.9); R.add(cart); }

    // ---- v2 street dressing (karet-ban): diagram board, TUTUP sign, Dunlop tire + rack, street/field props, bicycle ----
    // helpers: barrel (wood cylinder + 2 dark iron hoops) and crate (planksHD box + wood lid)
    const barrel = (x: number, z: number, r = 0.32, h = 0.85) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, h, 14), M.wood);
      body.position.set(x, D0 + h / 2, z); body.castShadow = true; body.receiveShadow = true; R.add(body);
      for (const fy of [0.25, 0.75]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.005, 0.02, 6, 20), M.iron);
        ring.rotation.x = Math.PI / 2; ring.position.set(x, D0 + h * fy, z); R.add(ring);
      }
    };
    // B2 §8: crates + worktable now use benchHD (warm honey, high-contrast grain) instead of planksHD —
    // planksHD collapsed to flat mauve-grey in the shade branch (f451/f601). Per-plank variants below.
    const Mcrate = lam("crate", () => ({ map: benchHD() }));
    // per-plank bench variants: same canvas, different v-bands + tints, so the 5 table planks differ
    const benchTexB = rep(benchHD(), 1, 1); benchTexB.offset.set(0, 0.33);
    const benchTexC = rep(benchHD(), 1, 1); benchTexC.offset.set(0, 0.66);
    const MbenchA = lam("benchA", () => ({ map: benchHD() }));
    const MbenchB = lam("benchB", () => ({ map: benchTexB, color: "#ecd8b0" }));
    const MbenchC = lam("benchC", () => ({ map: benchTexC, color: "#f7e8c8" }));
    // B4 §8 R3 #1: bench planks run along Z (the bench is 4.17 m long in z) — benchHD grain runs
    // along canvas-x, so the top planks need the texture ROTATED 90° or the grain would run across
    // the plank. Aprons/legs keep the unrotated materials (their long faces already run along the grain).
    const benchTexZA = rep(benchHD(), 1, 1); benchTexZA.rotation = Math.PI / 2; benchTexZA.center.set(0.5, 0.5);
    const benchTexZB = rep(benchHD(), 1, 1); benchTexZB.offset.set(0, 0.33); benchTexZB.rotation = Math.PI / 2; benchTexZB.center.set(0.5, 0.5);
    const benchTexZC = rep(benchHD(), 1, 1); benchTexZC.offset.set(0, 0.66); benchTexZC.rotation = Math.PI / 2; benchTexZC.center.set(0.5, 0.5);
    const MbenchZA = lam("benchZA", () => ({ map: benchTexZA }));
    const MbenchZB = lam("benchZB", () => ({ map: benchTexZB, color: "#ecd8b0" }));
    const MbenchZC = lam("benchZC", () => ({ map: benchTexZC, color: "#f7e8c8" }));
    /** B4: BUILT long bench replacing the Kenney stall-bench GLB (see note at the deleted clone).
     *  Footprint 1.15 (x) x 4.17 (z) m, top D0+0.98 (GLB top was D0+1.00 — characters standing
     *  behind it stay occluded to the waist exactly as staged; fx on top (rubber-bench D0+1.05,
     *  sulfur-bench D0+1.0, coin-count D0+1.1) still sit just above the top). Top = 6 real planks
     *  along z (rotated benchHD, 3 tint/v-band variants, 8 mm gaps, ±3 mm jitter) over a dark
     *  under-board; long + end aprons; 6 legs; lower shelf. Same helper for the field bench. */
    const buildBench = (cx: number, cz: number) => {
      const topMats = [MbenchZA, MbenchZB, MbenchZC, MbenchZB, MbenchZA, MbenchZC];
      const under = new THREE.Mesh(boxGeo(V(cx - 0.56, D0 + 0.9, cz - 2.06), V(cx + 0.56, D0 + 0.92, cz + 2.06), 0), MdoorIron);
      under.castShadow = true; under.receiveShadow = true; R.add(under);
      for (let i = 0; i < 6; i++) {
        const x0 = cx - 0.56 + i * 0.188, y1 = D0 + 0.98 + (i % 2 ? 0.003 : -0.002);
        const plank = new THREE.Mesh(boxGeo(V(x0, D0 + 0.92, cz - 2.08), V(x0 + 0.18, y1, cz + 2.08), 1), topMats[i]);
        plank.castShadow = true; plank.receiveShadow = true; R.add(plank);
      }
      const apW = new THREE.Mesh(boxGeo(V(cx - 0.56, D0 + 0.55, cz - 2.0), V(cx - 0.5, D0 + 0.92, cz + 2.0), 1), MbenchB);
      const apE = new THREE.Mesh(boxGeo(V(cx + 0.5, D0 + 0.55, cz - 2.0), V(cx + 0.56, D0 + 0.92, cz + 2.0), 1), MbenchA);
      for (const ap of [apW, apE]) { ap.castShadow = true; R.add(ap); }
      for (const sz of [-1, 1]) {
        const ap = new THREE.Mesh(boxGeo(V(cx - 0.5, D0 + 0.55, cz + sz * 2.05 - 0.03), V(cx + 0.5, D0 + 0.92, cz + sz * 2.05 + 0.03), 1), MbenchC);
        ap.castShadow = true; R.add(ap);
      }
      for (const [lx, lz] of [[-0.48, -1.85], [0.48, -1.85], [-0.48, 0], [0.48, 0], [-0.48, 1.85], [0.48, 1.85]] as const) {
        const leg = new THREE.Mesh(boxGeo(V(cx + lx - 0.045, D0, cz + lz - 0.045), V(cx + lx + 0.045, D0 + 0.92, cz + lz + 0.045), 0), M.wood);
        leg.castShadow = true; R.add(leg);
      }
      const shelf = new THREE.Mesh(boxGeo(V(cx - 0.48, D0 + 0.25, cz - 1.85), V(cx + 0.48, D0 + 0.29, cz + 1.85), 1), M.wood);
      shelf.castShadow = true; R.add(shelf);
    };
    buildBench(-3.5, 51.5); // street bench (was the stall-bench GLB) — same position/footprint
    const crate = (x: number, z: number, s = 0.7) => {
      const c = new THREE.Mesh(boxGeo(V(x - s / 2, D0, z - s / 2), V(x + s / 2, D0 + s, z + s / 2), 2), Mcrate);
      c.castShadow = true; c.receiveShadow = true; R.add(c);
      const lid = new THREE.Mesh(boxGeo(V(x - s / 2 - 0.02, D0 + s, z - s / 2 - 0.02), V(x + s / 2 + 0.02, D0 + s + 0.06, z + s / 2 + 0.02), 2), M.wood);
      lid.castShadow = true; R.add(lid);
    };
    // B2 §8: lantern dressing — the Kenney lantern reads as a flat pale-lavender pillar (f1156/f1321/f1381:
    // two-tone shade on plain geometry). Two dark iron bands + a brass finial + a base ring break the flat
    // shaft; positions/scale untouched (A2 relies on the foreground lanterns). Local coords: the GLB is
    // 0.22 wide x 1.56 tall, centred on its base; children inherit the clone's scale.
    const detailLantern = (o: THREE.Object3D) => {
      for (const [by, br] of [[0.45, 0.135], [0.95, 0.13]] as const) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(br, 0.02, 6, 18), M.iron);
        band.rotation.x = Math.PI / 2; band.position.set(0, by, 0); o.add(band);
      }
      // R8-6 (W8A): the 2 thin bands were sub-pixel at 4 m (f1156: flat pale-lavender
      // pillar, ~8% wide, full height). 4 vertical dark ribs (visible lines down the
      // shaft) + one WIDE ochre collar + a warm lit lamp head (amber, unlit material
      // so it always glows) break the flat shaft. Children of the clone, same pattern.
      for (const ra of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.85, 0.028), M.iron);
        rib.position.set(Math.sin(ra) * 0.13, 0.85, Math.cos(ra) * 0.13); o.add(rib);
      }
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 6, 18),
        lam("lanternCollar", () => ({ color: "#b4551e" })));
      collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.7, 0); o.add(collar);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8),
        new THREE.MeshBasicMaterial({ color: "#ffd27a" }));
      glow.position.set(0, 1.45, 0); o.add(glow);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), Mbrass);
      finial.position.set(0, 1.6, 0); o.add(finial);
      const base = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 18), M.iron);
      base.rotation.x = Math.PI / 2; base.position.set(0, 0.06, 0); o.add(base);
    };
    // B2 §8: banner folds — the Kenney banner cloth is one flat colour (f1381: big flat teal rectangle).
    // Three thin vertical fold ribs + a cream hem bar, as children of the clone (same scale/rotation).
    // Local coords: cloth 0.05 thick (x) x 0.84 tall (y) x 0.50 wide (z); ribs protrude both faces.
    const detailBanner = (o: THREE.Object3D, ribCol: string) => {
      const Mrib = lam("bannerRib_" + ribCol, () => ({ color: ribCol }));
      for (const rz of [-0.15, 0, 0.15]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.025), Mrib);
        rib.position.set(0, 0.42, rz); o.add(rib);
      }
      const hem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.52), lam("bannerHem", () => ({ color: "#f6ecd2" })));
      hem.position.set(0, 0.05, 0); o.add(hem);
    };
    // ---- vulcanisation diagram board (0.8, D0, 53.2), faces -z toward the shot-7 cameras (S7a wide:
    // ~3 deg off-axis, dead centre; S7b CU does not see it — the reveal beat is the wide). 2.2 x 1.4 m
    // on two posts, top at D0+2.2; behind the shot-7 characters (x -2.6..0.3, z 50-51.3), never in front.
    // Cream board like parisSign, three big panels with labels readable from 6 m (letters ~0.13 m tall).
    const vulcanTex = ctex("vulcanBoard", 1100, 700, (g) => {
      g.fillStyle = "#f6ecd2"; g.fillRect(0, 0, 1100, 700);
      g.strokeStyle = "#2e2a36"; g.lineWidth = 10; g.strokeRect(8, 8, 1084, 684);
      g.lineWidth = 4; g.strokeRect(22, 22, 1056, 656);
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(367, 22); g.lineTo(367, 678); g.moveTo(733, 22); g.lineTo(733, 678); g.stroke();
      // panel 1 BELERANG: yellow sulfur mound
      g.fillStyle = "#e8c832"; g.beginPath(); g.ellipse(183, 330, 115, 72, 0, Math.PI, 0); g.fill();
      g.fillStyle = "#f2d95c"; g.beginPath(); g.ellipse(150, 300, 55, 42, 0, Math.PI, 0); g.fill();
      g.fillStyle = "#c9a227";
      for (const [x, y, r] of [[130, 290, 9], [200, 275, 11], [240, 305, 8], [175, 255, 7], [215, 315, 6]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      // panel 2 PANAS: layered flame
      const flame = (col: string, s: number) => {
        g.fillStyle = col; g.beginPath();
        g.moveTo(550, 180); g.bezierCurveTo(550 + 95 * s, 260, 550 + 70 * s, 330, 550 + 55 * s, 380);
        g.bezierCurveTo(550 + 30 * s, 420, 550 - 30 * s, 420, 550 - 55 * s, 380);
        g.bezierCurveTo(550 - 70 * s, 330, 550 - 95 * s, 260, 550, 180); g.fill();
      };
      flame("#e8641f", 1); flame("#f28c1e", 0.68); flame("#ffd23e", 0.38);
      // panel 3 LENTUR: curved flexible rubber strip (green + black arc)
      g.lineCap = "round";
      g.strokeStyle = "#2e8a4f"; g.lineWidth = 46; g.beginPath(); g.arc(916, 520, 150, -2.6, -0.5); g.stroke();
      g.strokeStyle = "#2e2620"; g.lineWidth = 14; g.beginPath(); g.arc(916, 520, 150, -2.45, -0.65); g.stroke();
      // arrows between panels (BELERANG -> PANAS -> LENTUR)
      g.fillStyle = "#2e2a36"; g.font = "bold 88px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("→", 367, 300); g.fillText("→", 733, 300);
      // big dark labels
      g.fillStyle = "#2e2a36"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "bold 58px sans-serif"; g.fillText("BELERANG", 183, 570);
      g.font = "bold 64px sans-serif"; g.fillText("PANAS", 550, 570);
      g.font = "bold 64px sans-serif"; g.fillText("LENTUR", 916, 570);
    });
    const vulcanBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4),
      new THREE.MeshBasicMaterial({ map: vulcanTex, color: 0xe6e6e6 }));
    vulcanBoard.layers.set(NOINK);
    vulcanBoard.position.set(0.8, D0 + 1.5, 53.2); vulcanBoard.rotation.y = Math.PI;
    const vulcanBack = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.46, 0.06), M.wood);
    vulcanBack.position.set(0.8, D0 + 1.5, 53.24);
    R.add(vulcanBoard, vulcanBack);
    // B3 (permintaan A2, PROGRES-A2.md): tiang v2 di x -0.05/1.65 berdiri DI DALAM rentang papan
    // (x -0.3..1.9) dan 0,06 m DI DEPAN muka papan — menutupi huruf label di tepi. Tiang kini di
    // x -0.35/1.95, tepat di luar tepi papan (papan 2,2 m, tiang tetap menopang dari belakang tepi).
    for (const px of [-0.35, 1.95]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), M.wood);
      post.position.set(px, D0 + 1.1, 53.2); post.castShadow = true; R.add(post);
    }
    // ---- second diagram board, twist zone (B2 §8 #7): a smaller copy (1.5 x 0.95 m) of the vulcanisation
    // board at (4.7, D0, 49.7), facing -z (south, toward the S9 cameras) — the backdrop for A2's twist
    // re-stage (tangan-menekan CU / vulkanisasi CU on the tire + bike). It stands BEHIND the bike (0.7 m)
    // and the Dunlop tire, framing them; it covers NO contracted subject (stove at x 3.2 and main board at
    // x 0.8 are west of it; the rack tires at x 5.6 are east of its edge). A2 may ask to move it — the
    // coordinate is recorded in PROGRES-B2.md; do not move it without A2.
    {
      const board2 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95),
        new THREE.MeshBasicMaterial({ map: vulcanTex, color: 0xe6e6e6 }));
      board2.layers.set(NOINK);
      board2.position.set(4.7, D0 + 1.15, 49.7); board2.rotation.set(0.06, Math.PI, 0);
      const back2 = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.01, 0.06), M.wood);
      back2.position.set(4.7, D0 + 1.15, 49.74);
      R.add(board2, back2);
      // R7-merge (handoff W2): poles were INSIDE the board span (3.95..5.45), covering the
      // edge letters ("ERANG" B / "LENT" R) — same fix as the main board (B3): poles just
      // OUTSIDE the edges, still supporting from behind.
      for (const px of [3.90, 5.50]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), M.wood);
        post.position.set(px, D0 + 0.8, 49.7); post.castShadow = true; R.add(post);
      }
    }
    // ---- TUTUP sign (shot 3, beat "5 tahun bangkrut — menutup toko"): 0.8 x 0.5 m board leaning
    // beside the workbench at (-5.2, D0, 51.7), face turned toward the shot-3 cameras (SW).
    // B3 (permintaan A2, PROGRES-A2.md): v2 di (-4.35, 51.7) TUTUP tertutup bangku dari S3a —
    // hanya 0,16 m terlihat di f450; geser 0,85 m ke barat supaya papan utuh di luar bangku.
    // Goodyear di bangku (-3.5, 51.5) kini 1,7 m di timur papan dan tidak pernah tertutup papan.
    const tutupTex = ctex("tutupSign", 800, 500, (g) => {
      g.fillStyle = "#8a5a3a"; g.fillRect(0, 0, 800, 500);
      g.fillStyle = "#f6ecd2"; g.fillRect(14, 14, 772, 472);
      g.fillStyle = "#2e2a36"; g.font = "bold 170px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("TUTUP", 400, 240);
      g.fillRect(180, 360, 440, 8);
      g.font = "bold 54px sans-serif";
      g.fillText("— GOODYEAR —", 400, 425);
    });
    const tutup = new THREE.Group();
    const tutupBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5),
      new THREE.MeshBasicMaterial({ map: tutupTex, color: 0xe6e6e6 }));
    tutupBoard.layers.set(NOINK);
    const tutupBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.05), M.wood);
    tutupBack.position.set(0, 0, 0.035);
    tutup.add(tutupBoard, tutupBack);
    tutup.position.set(-5.2, D0 + 0.3, 51.7);
    tutup.rotation.set(-0.18, Math.PI + 0.2, 0);
    tutup.traverse((o) => { o.castShadow = true; });
    R.add(tutup);
    // ---- Dunlop tire (5.6, D0, 48.6), leaning ~15 deg toward the street cameras, face turned
    // slightly east (toward the shot-9 cameras at x 7.5-8.5). NOTE on size: the brief's torus
    // (R 0.5 + tube 0.18) would be 1.36 m across, breaking the 1.0 m / 40%-of-frame contract,
    // so R 0.34 + tube 0.16 -> 1.00 m outer diameter. Warm dark rubber (#2e2620, never pure
    // black), steel hub + brass cap, 24 tread blocks, dark inner disc so the hole does not
    // read see-through, and a white DUNLOP sidewall label (readable from 7 m in the shot-9 wide).
    const Mtread = lam("tread", () => ({ color: "#3a2f26" }));
    // R9 (W9B) TWIST(d)/ENDING(e): the 24 identical dark blocks read as a flat grey-blue
    // ring — alternate a warm mid-brown + enlarge, so the tread reads as tread (both tires).
    const MtreadB = lam("treadB", () => ({ color: "#6b4a2f" }));
    const MtireInner = lam("tireInner", () => ({ color: "#241c14" }));
    const dunlopTex = ctex("dunlopLabel", 512, 128, (g) => {
      g.clearRect(0, 0, 512, 128);
      g.font = "bold 84px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 8; g.strokeStyle = "rgba(20,16,12,0.9)"; g.strokeText("DUNLOP", 256, 66);
      g.fillStyle = "#f5efe0"; g.fillText("DUNLOP", 256, 66);
    });
    // B2 §8: one Dunlop builder for BOTH tires (street + grove payoff). BUG FIX: the old label plane sat on
    // the tire's south face (local z -0.175) but its front face pointed NORTH (no rotation) — single-sided,
    // so from the S9 cameras the DUNLOP text was invisible (f1321: dark tire, no label). The label now has
    // rotation.y = PI so its front faces local -z (south, toward the cameras) — same pattern as the diagram
    // board, whose text reads correctly in f1156.
    const buildDunlopTire = () => {
      const tire = new THREE.Group();
      tire.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.16, 12, 36), Mrubber));
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const tb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.28), i % 2 ? MtreadB : Mtread);
        tb.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0); tb.rotation.z = a - Math.PI / 2;
        tire.add(tb);
      }
      const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 20); hubGeo.rotateX(Math.PI / 2);
      tire.add(new THREE.Mesh(hubGeo, M.steel));
      const capGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12); capGeo.rotateX(Math.PI / 2);
      tire.add(new THREE.Mesh(capGeo, Mbrass));
      const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), MtireInner);
      innerDisc.position.z = -0.05; innerDisc.rotation.y = Math.PI;
      tire.add(innerDisc);
      // R7-merge: tireFaceHD disc (W3 paint.ts) — textured tire face (tread ring + sidewall
      // ribs + DUNLOP arc + 1888 + PNEUMATIC + hub 6 bolts) at z -0.17, just in front of the
      // torus face (-0.16) and behind the label plane (-0.175), so the flat dark disc reads
      // as a detailed face on BOTH tires (street + grove). Basic material like the label/boards
      // (keeps the texture's baked shading + colours vivid); NOINK like the label.
      const faceDisc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48),
        new THREE.MeshBasicMaterial({ map: tireFaceHD() }));
      faceDisc.layers.set(NOINK);
      faceDisc.position.z = -0.17; faceDisc.rotation.y = Math.PI;
      tire.add(faceDisc);
      const dunlopLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155),
        new THREE.MeshBasicMaterial({ map: dunlopTex, transparent: true, alphaTest: 0.35, color: 0xffffff }));
      dunlopLabel.layers.set(NOINK);
      dunlopLabel.position.set(0, 0.3, -0.175); dunlopLabel.rotation.y = Math.PI; // face local -z (south)
      tire.add(dunlopLabel);
      tire.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      return tire;
    };
    const tire = buildDunlopTire();
    tire.position.set(5.6, D0 + 0.48, 48.6);
    tire.rotation.set(-0.26, -0.3, 0);
    R.add(tire);
    // ---- S10 payoff tire (§8 #4, B2): a second Dunlop in the grove at (175.2, D0, 71.2), leaning ~15 deg
    // toward the S10b cameras (south-west), label facing them (group yaw PI/4 turns local -z to SW).
    // It stands at the group's west-rear — visible in S10a/S10b behind/beside the four, never covering a
    // character (nearest: f1 at (176.5, 68), 3.4 m away). A2 frames S10b; move only with A2 + note here.
    const groveTire = buildDunlopTire();
    groveTire.position.set(175.2, D0 + 0.48, 71.2);
    // R7a: yaw PI/4 -> PI/4+0,30 (3/4 view — sudut muka 24,3°->37,5° 3D bersama
    // kamera S10c baru; label DUNLOP tetap terbaca, cos 37,5° = 0,79). Tapak kini
    // membungkus di sisi dekat, bukan cakram datar menghadap lensa.
    groveTire.rotation.set(-0.26, Math.PI / 4 + 0.3, 0);
    // R7a: detail MUKA ban — HANYA di groveTire (builder dipakai bersama ban
    // jalanan; W3 yang buat tireFaceHD di paint.ts). Rusuk radial sidewall +
    // cincin + baut hub + "1888" di bawah hub: memecah cakram gelap datar
    // (innerDisc #241c14) jadi permukaan bertekstur. Semua anak groveTire,
    // jadi ikut yaw/tilt. z: permukaan torus di r 0,24 ada di z -0,125 — rusuk
    // di z -0,14 (tertanam 0,015, menonjol 0,025); "1888" di z -0,13.
    {
      const MribA = lam("tireRibA", () => ({ color: "#6b4a2f" }));
      const MribB = lam("tireRibB", () => ({ color: "#4a3220" }));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.02), i % 2 ? MribB : MribA);
        rib.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, -0.14);
        rib.rotation.z = a - Math.PI / 2;
        rib.castShadow = true; groveTire.add(rib);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 6, 32), MribA);
      ring.position.z = -0.135; groveTire.add(ring);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), M.steel);
        bolt.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, -0.07);
        groveTire.add(bolt);
      }
      const y1888Tex = ctex("tire1888", 256, 64, (g) => {
        g.clearRect(0, 0, 256, 64);
        g.font = "bold 44px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.lineWidth = 6; g.strokeStyle = "rgba(20,16,12,0.9)"; g.strokeText("1888", 128, 34);
        g.fillStyle = "#d9c078"; g.fillText("1888", 128, 34);
      });
      const y1888 = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.075),
        new THREE.MeshBasicMaterial({ map: y1888Tex, transparent: true, alphaTest: 0.35 }));
      y1888.layers.set(NOINK);
      y1888.position.set(0, -0.22, -0.13); y1888.rotation.y = Math.PI; // muka local -z, sama seperti label DUNLOP
      groveTire.add(y1888);
    }
    R.add(groveTire);
    // ---- tire rack, east wall (freestanding at x=5.6 — the house facade plane is x=6, so the
    // brief's x=6.6 would sit INSIDE the house solid and be invisible). 2 posts + 2 rails +
    // 3 small tires (outer R 0.35): background for shot 8a (centred behind the cart, ~2.5 deg
    // off-axis); just outside the right edge in S8b, out of frame in S9a.
    for (const pz of [49.9, 51.1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), M.wood);
      post.position.set(5.6, D0 + 0.85, pz); post.castShadow = true; R.add(post);
    }
    for (const ry of [0.55, 1.25]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1.6), M.wood);
      rail.position.set(5.6, D0 + ry, 50.5); rail.castShadow = true; R.add(rail);
    }
    for (const [tx, ty, tz] of [[5.6, D0 + 0.55, 50.15], [5.6, D0 + 0.55, 50.85], [5.6, D0 + 1.25, 50.5]] as const) {
      const st = new THREE.Group();
      st.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.13, 10, 28), Mrubber));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const tb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.18), Mtread);
        tb.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0); tb.rotation.z = a - Math.PI / 2;
        st.add(tb);
      }
      const shGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12); shGeo.rotateX(Math.PI / 2);
      st.add(new THREE.Mesh(shGeo, M.steel));
      st.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; } });
      st.position.set(tx, ty, tz);
      R.add(st);
    }
    // ---- street props (edges only, x +/-5.2..5.8, z 44..56, height <= 1.5 m except lamps/banners):
    // the middle of the street (x -4..4, z 44..48) stays EMPTY — it is every shot 2-9 sightline.
    // Verified against the v1 CAMS: no prop here covers a character or a subject; the east
    // lantern at (5.5, 46) sits ~10 deg off-axis in S9a (right-edge foreground, intended) and
    // just outside the S8b edge; the east banner is at x=5.95, h=1.6 (at x=5.4 it would block
    // the S8b ray, which passes x=5.14 at z=46; at h=1.6 the S9a ray at y=D0+2.0 passes over it).
    barrel(4.9, 44.8, 0.32, 0.9); barrel(5.5, 52.5, 0.3, 0.8); barrel(-5.5, 53.5, 0.32, 0.9); // R4 §8 #8: the east street-mouth barrel was (5.5,44.8) — the moved cart's west face (x=5.53) would swallow its east third. Moved 0.6 m west: clear of the bed by 0.31 m, still the street-mouth east barrel; S9a rays to Dunlop pass over it (0.9 m tall) and it sits beside the cobble puddle (4.4,44.6), not on it.
    crate(5.5, 53.8, 0.7); crate(-5.5, 49.5, 0.7);
    for (const [lx, lz] of [[5.5, 46], [-5.5, 46], [5.5, 54], [-5.5, 54]] as const) {
      const lan = kitClone(kit, "lantern", 2.8); // Kenney lantern is 1.56 m natural; 2.8 m = tall street lamp
      if (lan) { lan.position.set(lx, D0, lz); detailLantern(lan); R.add(lan); } // B2 §8: bands + finial + base
    }
    for (const [bn, bx, ribCol] of [["banner-red", -5.4, "#7a2a24"], ["banner-green", 5.95, "#1e6b4f"]] as const) {
      const ban = kitClone(kit, bn as string, 1.6); // natural 0.84 m tall -> 1.6 m tall, ~0.95 m wide
      if (ban) {
        ban.position.set(bx as number, D0, 46); ban.rotation.y = Math.PI / 2; // cloth face toward the street cameras (-z)
        ban.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && Array.isArray(m.material)) m.material.forEach((mm) => { mm.side = THREE.DoubleSide; }); else if (m.isMesh) (m.material as THREE.Material).side = THREE.DoubleSide; });
        detailBanner(ban, ribCol as string); // B2 §8: fold ribs + hem — the flat teal/green field is broken up
        R.add(ban);
      }
    }
    for (const [sn, sx] of [["stall-red", -5], ["stall-green", 5]] as const) {
      const stall = kitClone(kit, sn as string, 1.4); // low stall, 1.4 m tall, at the street edge
      if (stall) { stall.position.set(sx as number, D0, 55); stall.rotation.y = Math.PI; R.add(stall); }
    }
    // ---- field props (shot 1 + 10): fill the empty gate corner at GATE (150, D0, 48)
    barrel(151.5, 49.8, 0.32, 0.9); barrel(152.8, 47.6, 0.3, 0.8); crate(151.8, 46.6, 0.7);
    {
      const flan = kitClone(kit, "lantern", 1.8);
      if (flan) { flan.position.set(150.8, D0, 49.6); detailLantern(flan); R.add(flan); } // B2 §8: bands + finial
      buildBench(154.5, 50.5); // B4: field bench — same built bench as the street one (was stall-bench GLB)
    }
    // ---- grove density (B2 §8 #8): hook60/s1-240/ending1700 edge 3.5-5.2% (below the H1 6% bar) and the
    // hill + sky read as a flat ~35% field in S10. Low tufts/flowers/bushes NEAR the S1/S10 group (never
    // on a character, never taller than 0.6 m within 2 m of one) + trees/bushes ON the north hill's south
    // face (hill [140, 380, sx 240, sy 64, sz 140] in build.ts; hillY() repeats its sphere formula so each
    // tree sits on the slope, not floating or buried). The street centre (x -4..4, z 44-48) is untouched.
    // ---- R8-2/R8-6 helpers (W8A): warm autumn tree, sunflower, flower bed, picnic
    // blanket, bright sand. All placements probe-verified against v2-work/proj-a.mjs
    // camera math before editing (see v2-work/PROGRES-R8A.md for screen positions).
    const warmMats = ["#c65a1e", "#d2691e", "#b83a1e", "#e08a2e"].map((c, i) =>
      lam("warmLeaf" + i, () => ({ color: c })));
    // warmTree: autumn tree with orange/red/gold lobes (leafVarHD is greens only).
    // hC = canopy-centre height above y; trunk 0.6*hC.
    // R9 (W9B): 7 tight lobes (r 0.8-1.3 m within 1 m of the trunk, flat colours) read as
    // giant pink-orange BALLOONS in f1701 — NOT the warm colour (L: warm autumn trees are
    // allowed if they read as trees), the smooth tight BALL shape. Now 11 lobes, wider
    // spread (off up to 1.4*hC/4), varied size/height (0.75-1.25*hC), 2 low satellites,
    // 2 GREEN lobes among the warm ones + 3 visible branches, so the canopy reads as a
    // layered tree with sky gaps. Probe-r9b9: canopy band f1701 tops sy -0.04..0.00,
    // bottoms sy 0.13-0.14. Same helper feeds the hill peak trees (R8-6).
    const warmTree = (x: number, z: number, hC: number, seed: number, y = D0) => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, hC * 0.6, 8), barkMatB3);
      trunk.position.y = hC * 0.3; trunk.castShadow = true; g.add(trunk);
      for (let k = 0; k < 11; k++) {
        const a = dj(seed * 7 + k * 3) * Math.PI * 2;
        const low = k >= 9; // 2 low satellite lobes, wide + low — break the ball silhouette
        const off = (0.5 + dj(seed * 3 + k * 11) * 0.9) * (hC / 4) * (low ? 1.35 : 1);
        const rr = (0.55 + dj(seed * 11 + k * 7) * 0.6) * (hC / 4);
        const hF = low ? 0.65 : (0.75 + dj(seed + k) * 0.5);
        const mat = (k === 2 || k === 7) ? leafVarMat((seed + k) % 3) : warmMats[(seed + k) % 4];
        const lobe = new THREE.Mesh(unitLobe, mat);
        lobe.position.set(Math.cos(a) * off, hC * hF, Math.sin(a) * off);
        lobe.scale.set(rr, rr * 0.85, rr * 0.9);
        lobe.castShadow = true; lobe.receiveShadow = true; g.add(lobe);
        if (k === 0 || k === 4 || k === 8) { // visible branch: trunk top -> lobe
          const br = new THREE.Mesh(beamBetween(V(0, hC * 0.55, 0), V(Math.cos(a) * off * 0.85, hC * hF, Math.sin(a) * off * 0.85), 0.025 * hC + 0.01), barkMatB3);
          br.castShadow = true; g.add(br);
        }
      }
      g.position.set(x, y, z); g.rotation.y = dj(seed) * 6; R.add(g);
    };
    // sunflower: tall thin stem + big yellow flattened head (r 0.25) + brown centre
    // on top — reads from above (S10c) and from the side (S1); heads y D0+1.05-1.25
    // clear the fence top (1.1 m) so they show OVER it in S10c/S1.
    const sunflower = (x: number, z: number, h: number, seed: number) => {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, h, 6),
        lam("sunStem", () => ({ color: "#3e6b2a" })));
      stem.position.y = h / 2; stem.castShadow = true; g.add(stem);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8),
        lam("sunHead", () => ({ color: "#f2c230" })));
      head.position.y = h + 0.05; head.scale.y = 0.45; head.castShadow = true; g.add(head);
      const centre = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8),
        lam("sunCentre", () => ({ color: "#5a3a1e" })));
      centre.position.y = h + 0.12; centre.scale.y = 0.5; g.add(centre);
      g.position.set(x, D0, z); g.rotation.y = dj(seed) * 6; R.add(g);
    };
    // stemFlower (R9 W9B): a flower that READS as a flower — visible green stem + a blossom
    // of small coloured SPHERES around a yellow centre. Replaces the kit flower_*A cups,
    // whose faceted cones read as BOXES (L's circles: TWIST(g), ENDING(f), the cream box at
    // the grove-tire base (174.9,70.8)). ci = petal colour index (0 red, 1 yellow, 2 blue, 3 white, 4 purple).
    const stemFlower = (x: number, z: number, ci: number, seed: number) => {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.3, 6),
        lam("stemGreen", () => ({ color: "#3e6b2a" })));
      stem.position.y = 0.15; stem.castShadow = true; g.add(stem);
      const petal = lam("stemPetal" + (ci % 5), () => ({ color: ["#d4202a", "#f2c230", "#2a5fd0", "#f5f0dc", "#8a3ec9"][ci % 5] }));
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), petal);
        p.position.set(Math.cos(a) * 0.09, 0.32, Math.sin(a) * 0.09);
        p.scale.y = 0.7; p.castShadow = true; g.add(p);
      }
      const centre = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6),
        lam("stemCentre", () => ({ color: "#f2c230" })));
      centre.position.y = 0.33; centre.scale.y = 0.7; g.add(centre);
      g.position.set(x, D0, z); g.rotation.y = dj(seed) * 6; R.add(g);
    };
    // flowerBed: dense 3D flower blobs (r 0.12-0.2) in red/yellow/blue/white/purple
    // on a fieldPatchHD base — big enough to move colorful (kit flowers at scale 0.5
    // are ~0.3 m and sub-read at 10-20 m). Blobs 0.12-0.24 m above the base.
    const bedCols = ["#d4202a", "#f2c230", "#2a5fd0", "#f5f0dc", "#8a3ec9"].map((c, i) =>
      lam("bedFlower" + i, () => ({ color: c })));
    const flowerBed = (cx: number, cz: number, w: number, d: number, n: number, seed: number, y0 = D0 + 0.06) => {
      const r0 = Math.max(w, d) / 2;
      const base = new THREE.Mesh(new THREE.CircleGeometry(r0, 16),
        lam("bedBase" + seed, () => ({ map: fieldPatchHD(3) })));
      base.rotation.x = -Math.PI / 2; base.scale.set(w / (2 * r0), d / (2 * r0), 1);
      base.position.set(cx, y0, cz); base.receiveShadow = true; R.add(base);
      for (let k = 0; k < n; k++) {
        const a = dj(seed * 7 + k * 3) * Math.PI * 2, rr = dj(seed * 3 + k * 11);
        const bx = cx + Math.cos(a) * rr * w * 0.45, bz = cz + Math.sin(a) * rr * d * 0.45;
        const r = 0.12 + dj(seed * 11 + k * 7) * 0.08;
        const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), bedCols[(seed + k) % 5]);
        b.position.set(bx, y0 + 0.12 + dj(seed + k) * 0.12, bz);
        b.scale.y = 0.8; b.castShadow = true; b.receiveShadow = true; R.add(b);
      }
    };
    // sandTex: bright cream sand with multicolour flecks (red/yellow/blue/white) —
    // the pale foreground that lifts lum_mean; flecks add hue variety, not just white.
    const sandTex = ctex("brightSand", 256, 256, (g) => {
      g.fillStyle = "#e8dcb8"; g.fillRect(0, 0, 256, 256);
      const flecks = ["#d4202a", "#f2c230", "#2a5fd0", "#ffffff", "#c9a45a", "#8a6a3a"];
      // R9 (W9B) ENDING(f): flecks were 1-3.5 px (1-3 cm) — sub-read at 10 m, the sand
      // read as a flat tan disc. Flecks now 2-6 px + 40 pale stones 4-8 px, so the sand
      // reads as sand (1 px = 0.78 cm on the 1 m disc).
      for (let i = 0; i < 420; i++) {
        g.fillStyle = flecks[i % 6];
        g.beginPath(); g.arc(dj(i * 3) * 256, dj(i * 7) * 256, 2 + dj(i * 11) * 4, 0, 7); g.fill();
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = i % 2 ? "#f5f0dc" : "#d9cba6";
        g.beginPath(); g.arc(dj(i * 13 + 5) * 256, dj(i * 17 + 3) * 256, 4 + dj(i * 19) * 4, 0, 7); g.fill();
      }
    });
    const sandDisc = (cx: number, cz: number, r: number) => {
      const s = new THREE.Mesh(new THREE.CircleGeometry(r, 20),
        new THREE.MeshLambertMaterial({ map: sandTex }));
      s.rotation.x = -Math.PI / 2; s.position.set(cx, D0 + 0.08, cz); s.receiveShadow = true; R.add(s);
    };
    // picnicBlanket: flat striped blanket (red/cream/yellow/blue) at y+0.10 — above
    // the sand disc (+0.08) so the layers never z-fight; flat so it never occludes.
    const blanketTex = ctex("picnicBlanket", 256, 160, (g) => {
      const cols = ["#d4202a", "#f5f0dc", "#f2c230", "#2a5fd0", "#f5f0dc"];
      for (let i = 0; i < 5; i++) { g.fillStyle = cols[i]; g.fillRect(i * 52, 0, 52, 160); }
      g.fillStyle = "#ffffff"; g.fillRect(0, 74, 256, 12);
    });
    const picnicBlanket = (cx: number, cz: number, w: number, d: number) => {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
        new THREE.MeshLambertMaterial({ map: blanketTex }));
      b.rotation.x = -Math.PI / 2; b.position.set(cx, D0 + 0.1, cz); b.receiveShadow = true; R.add(b);
    };
    const hillY = (x: number, z: number) => {
      const dx = (x - 140) / 240, dz = (z - 380) / 140, q = 1 - dx * dx - dz * dz;
      return q <= 0.05 ? -1 : (D0 - 2) + 64 * Math.sqrt(q);
    };
    for (const [nm, x, z, s] of [["grass_large", 172, 64, 1.1], ["grass", 176, 66, 1.0], ["grass_large", 184, 66, 1.0],
      ["grass", 188, 64, 1.2], ["grass_large", 170, 74, 1.0], ["grass", 186, 76, 1.1], ["grass_large", 174, 78, 1.2],
      ["grass", 190, 72, 1.0]] as const) {
      const tuft = kitClone(kit, nm as string, s as number);
      if (tuft) { tuft.position.set(x as number, D0, z as number); tuft.rotation.y = dj(x as number + z as number) * 6; R.add(tuft); }
    }
    for (const [fn, fx, fz] of [["flower_redA", 173, 65], ["flower_yellowA", 183, 65.5], ["flower_purpleA", 187, 73],
      ["flower_redA", 171, 71], ["flower_yellowA", 189, 69], ["flower_purpleA", 178, 75.5]] as const) {
      const fl = kitClone(kit, fn as string, 0.5);
      if (fl) { fl.position.set(fx as number, D0, fz as number); R.add(fl); }
    }
    for (const [nm, x, z, h] of [["plant_bushDetailed", 168, 72, 1.4], ["plant_bushLarge", 192, 70, 1.5],
      ["plant_bush", 180, 80, 1.3]] as const) {
      const bush = kitClone(kit, nm as string, h as number);
      if (bush) { bush.position.set(x as number, D0, z as number); bush.rotation.y = dj(x as number) * 6; R.add(bush); }
    }
    // trees + bushes on the north hill face (background of S1/S10): y from hillY(), never below D0
    // R5: hill-face trees -> groveTree TALL (h 13-17 m: at 200 m + ~55% fog, the old 9-11 m kit
    // trees were sub-reading specks). Same positions, y from hillY() so they sit ON the slope.
    for (const [x, z, h, seed] of [[95, 258, 13, 701], [150, 250, 16, 702], [205, 255, 15, 703],
      [255, 262, 17, 704], [60, 268, 14, 705]] as const) {
      const y = hillY(x as number, z as number);
      if (y < D0) continue;
      groveTree(x as number, z as number, h as number, (seed as number) % 3, 1.0, seed as number, y);
    }
    // R8-6 (W8A): 4 green + 2 warm trees ON the [140,380] hill's south FACE
    // (z 285-340) — the 5 existing trees sit on its FOOT (z 250-268) and only
    // (60,268) is in the S7b frame, so the dome face stays bare. Positions
    // probe-verified in S7b f1156 (sx 0.04-0.88, canopy sy 0.21-0.32).
    for (const [x, z, h, seed] of [[0, 300, 15, 911], [60, 330, 16, 912],
      [80, 300, 14, 913], [60, 285, 15, 914]] as const) {
      const y = hillY(x as number, z as number);
      if (y < D0) continue;
      groveTree(x as number, z as number, h as number, (seed as number) % 3, 1.0, seed as number, y);
    }
    warmTree(-40, 300, 10, 916, hillY(-40, 300));
    warmTree(40, 310, 10, 917, hillY(40, 310));
    for (const [nm, x, z, h] of [["plant_bushDetailed", 120, 252, 1.5], ["plant_bushLarge", 180, 246, 1.6],
      ["plant_bush", 225, 258, 1.4]] as const) {
      const y = hillY(x as number, z as number);
      if (y < D0) continue;
      const hb = kitClone(kit, nm as string, h as number);
      if (hb) { hb.position.set(x as number, y, z as number); hb.rotation.y = dj(x as number) * 6; R.add(hb); }
    }
    // ---- B3 §8 — grove density round 2 (L 3 Des 07:25 "masih kurang detail dan warnanya terutama
    // yang di kebun itu" + 07:32 "samakan dengan 8 video referensi"). ALL positions below were VERIFIED
    // against v2-work/proj-a.mjs camera math (B3, /tmp/b3-proj2.mjs): S1's vertical-video hfov is only
    // ~28 deg, so the S1 corridor is a narrow strip along the camera->group sightline — near-group props
    // can ONLY live on its east (left) edge or directly behind the group to the NE; the S10b corridor is
    // wider (17 m) but still NE-bound; hill trees at x 150-220 are INVISIBLE from every grove camera
    // (B2's slope trees only show at x >= ~240) — the visible hill is its SE foot/flank (x 235-290).
    // Helpers: haystack (strawHD cone + rope bands), woodpile (3-2-1 log pyramid, cut ends face SW =
    // all grove cameras), basket (wicker + amber rubber lumps), groveTree (R5: trunk + branches +
    // 12-15 small lobes, 3 forms x 3 hues — replaces variedTree). NOTE: groveTree/dressBush now
    // live at the top of the constructor (next to dressTree — the field-dressing loops below call
    // them before this section runs, so they must be initialised first). NOTE: leafVarMat now
    // lives at the top of the constructor (B4 relocation — the B3 definition here is removed).
    const haystack = (x: number, z: number, h: number) => {
      const g = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(h * 0.55, h, 14), lam("hay", () => ({ map: strawHD() })));
      cone.position.y = h / 2; cone.castShadow = true; cone.receiveShadow = true; g.add(cone);
      for (const [ry, rr] of [[0.35, 0.36], [0.62, 0.22]] as const) { // rope bands, ON the cone surface
        const band = new THREE.Mesh(new THREE.TorusGeometry(h * rr, 0.03, 6, 18), lam("hayRope", () => ({ color: "#a8873f" })));
        band.rotation.x = Math.PI / 2; band.position.y = h * ry; g.add(band);
      }
      g.position.set(x, D0, z); g.rotation.y = dj(x + z) * 6; R.add(g);
    };
    const woodpile = (x: number, z: number, yaw: number) => {
      const g = new THREE.Group();
      const bark = lam("logBark", () => ({ color: "#7a5230" }));
      const cut = lam("logCut", () => ({ color: "#c9a06a" }));
      // [dz, y, dx]: 3 logs bottom, 2 mid — R8-4: the TOP log is REMOVED. Its pale
      // cut-end disc (sx ~0.55 in f61) + the fence post 182.25 directly behind it
      // read as a mushroom cap + stem; without the top row the pile's top (sy 0.582)
      // hides behind the lower fence rail and the west end clears the post by ~0.05 sx.
      const rows: [number, number, number][] = [[-0.3, 0.14, 0.06], [0, 0.14, -0.08], [0.3, 0.14, 0.04],
        [-0.15, 0.38, -0.05], [0.15, 0.38, 0.07]];
      for (const [dz, y, dx] of rows) {
        const geo = new THREE.CylinderGeometry(0.14, 0.14, 1.4, 10); geo.rotateZ(Math.PI / 2);
        const log = new THREE.Mesh(geo, bark);
        log.position.set(dx, y, dz); log.castShadow = true; log.receiveShadow = true; g.add(log);
        const end = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), cut);
        end.position.set(dx - 0.71, y, dz); end.rotation.y = -Math.PI / 2; g.add(end);
      }
      g.position.set(x, D0, z); g.rotation.y = yaw; R.add(g);
    };
    const basket = (x: number, z: number) => {
      const g = new THREE.Group();
      const wicker = lam("wicker", () => ({ map: beam() }));
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.45, 12), wicker);
      body.position.y = 0.225; body.castShadow = true; body.receiveShadow = true; g.add(body);
      for (const [ry, rr] of [[0.12, 0.29], [0.33, 0.325]] as const) { // weave bands, on the body surface
        const band = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.02, 6, 18), lam("wickerBand", () => ({ color: "#7a5230" })));
        band.rotation.x = Math.PI / 2; band.position.y = ry; g.add(band);
      }
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 18), lam("wickerBand", () => ({ color: "#7a5230" })));
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.45; g.add(rim);
      for (const [lx, lz] of [[-0.1, 0.05], [0.12, -0.06]] as const) { // amber rubber lumps inside
        const lm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), Mrubber);
        lm.position.set(lx, 0.48, lz); lm.scale.y = 0.7; lm.castShadow = true; g.add(lm);
      }
      g.position.set(x, D0, z); g.rotation.y = dj(x + z) * 6; R.add(g);
    };
    // props near the group — S1 left edge / behind-group NE strip (see header): basket at Helper's
    // feet-left (181.2,69.3: S1 sx 0.13-0.30 all frames, S10b 0.36, S10a 0.44; low 0.45 m so it dresses
    // the foreground without ever reaching a face); fence run z 74.2 behind the group (S1 0.24-0.90,
    // S10b 0.52-0.82); haystack E (185.5,72.8: S1a left edge + S10a/b background); haystack W (169,64.5:
    // S10a foreground-left only); woodpile (183.8,74.8: dead-centre background S1, OUT of
    // S10c — R8-4: shifted +0.8 m east + top log removed, so its west end no longer
    // aligns with fence post 182.25 to read as a mushroom cap+stem in f61/f241);
    // crate + barrel east (188.5,71.5 / 189.8,72.3: S10a/b left edge only — S1-blind by design).
    basket(181.2, 69.3);
    haystack(185.5, 72.8, 1.7); haystack(169, 64.5, 1.6);
    woodpile(183.8, 74.8, 0.15);
    {
      const fence = new Batch();
      for (let x = 178.5; x <= 186.01; x += 1.875) fence.add(boxGeo(V(x - 0.06, D0, 74.14), V(x + 0.06, D0 + 1.1, 74.26), 1), M.wood);
      for (const [y0, y1] of [[0.55, 0.67], [0.9, 1.02]] as const)
        fence.add(boxGeo(V(178.5, D0 + y0, 74.14), V(186, D0 + y1, 74.26), 1), M.wood);
      fence.build(R);
    }
    crate(188.5, 71.5, 0.7); barrel(189.8, 72.3, 0.3, 0.8);
    // grove tree row 2 (mid-background x 184-214, z 86-99): A/D/E in S1a+S1b+S10a+S10b+S10c,
    // B at the S1 left edge, C/F S10-only. Non-round heights (new VEG seeds) + widths.
    // R5: grove tree row 2 (mid-background x 184-214, z 86-99) -> groveTree, same positions/heights/
    // widths. These are the big balls dominating f61/f241/f1701 — now 12-15 small lobes each with
    // real sky gaps + green shade sides.
    for (const [x, z, h, wide, seed] of [[188, 88, 9.5, 1.15, 801], [198, 86, 7.2, 0.9, 802],
      [208, 90, 11.2, 1.2, 803], [192, 96, 6.5, 1.0, 804], [204, 97, 8.4, 1.25, 805],
      [214, 88, 12.3, 0.85, 806], [184, 92, 10.5, 0.85, 807]] as const)
      groveTree(x as number, z as number, h as number, (seed as number) % 3, wide as number, seed as number);
    // hero trees (leafVarHD canopies, 3 hues) interleaved with the v2 oak cluster (z 102-108):
    // (200,103) deep olive, (214,109) yellow-green, (232,100) warm gold-olive — all in S1/S10 frames.
    groveTree(200, 103, 11.2, 0, 1.15, 501);
    groveTree(214, 109, 9.1, 1, 0.95, 502);
    groveTree(232, 100, 12.4, 2, 1.1, 503);
    // hill SE flank + foot (the ONLY hill band the grove cameras see — slope trees at x 150-220 are
    // out of every S1/S10 frame; verified): slope trees via hillY(), foot trees/bushes at D0 where the
    // hill formula is out of range (hillOrGround). Also visible as the hill band in S8b (f1259).
    const hillOrGround = (x: number, z: number) => { const y = hillY(x, z); return y < D0 ? D0 : y; };
    // R5: hill SE flank + foot -> groveTree TALL (h 14-16 m, y = hillOrGround): the only hill band
    // the grove cameras see — the old 9-11 m kit trees were invisible at 200 m + fog.
    for (const [x, z, h, seed] of [[240, 262, 15, 901], [235, 260, 16, 902]] as const)
      groveTree(x as number, z as number, h as number, (seed as number) % 3, 1.0, seed as number, hillOrGround(x as number, z as number));
    for (const [x, z, h, seed] of [[250, 248, 14, 903], [270, 262, 15, 904],
      [285, 255, 14, 905], [260, 250, 16, 906]] as const)
      groveTree(x as number, z as number, h as number, (seed as number) % 3, 1.0, seed as number, hillOrGround(x as number, z as number));
    for (const [nm, x, z, h] of [["plant_bushDetailed", 245, 262, 1.5], ["plant_bushLarge", 265, 252, 1.4],
      ["plant_bush", 275, 258, 1.6]] as const) {
      const hb = kitClone(kit, nm as string, h as number);
      if (hb) { hb.position.set(x as number, hillOrGround(x as number, z as number), z as number); hb.rotation.y = dj(x as number) * 6; R.add(hb); }
    }
    // B4 §8 R3 #2c — HILL FLANK hard edges: rimmed boulders (dark backing crescent SW-down + pale
    // main rock, squashed) on the SE flank the grove cameras see, and a fence run up the flank
    // (posts at hillOrGround, 2 rails between consecutive posts via beamBetween). These sit ON the
    // hill band (x 242-282, z 252-258) — the only hill strip visible from S1/S10.
    {
      const rimRock = (x: number, z: number, r: number) => {
        const gy = hillOrGround(x, z) + 0.6 * r;
        const back = new THREE.Mesh(new THREE.SphereGeometry(r * 1.14, 12, 8), lam("rimRockDark", () => ({ color: "#3a332a" })));
        back.position.set(x - 0.08 * r, gy - 0.03 * r, z - 0.08 * r); back.scale.y = 0.75; back.castShadow = true; R.add(back);
        const rock = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), lam("rimRock", () => ({ color: "#8a8378" })));
        rock.position.set(x, gy, z); rock.scale.y = 0.78; rock.castShadow = true; R.add(rock);
      };
      rimRock(248, 258, 0.9); rimRock(262, 252, 1.2); rimRock(278, 258, 0.7); rimRock(190, 82, 0.5); rimRock(196, 74, 0.4);
      // R5 §8 #1e — BIG boulders (r 2-3 m): the B4 rocks (0.7-1.2 m) are ~5 px at 200 m + fog.
      // These read as boulders from the grove/street cameras (~25-35 px). Same rimRock builder.
      rimRock(250, 256, 2.2); rimRock(268, 254, 2.8); rimRock(282, 256, 2.0); rimRock(150, 252, 2.4);
      const fposts: [number, number][] = [[242, 256], [252, 254], [262, 252], [272, 254], [282, 256]];
      for (const [px, pz] of fposts) {
        const gy = hillOrGround(px, pz);
        const post = new THREE.Mesh(boxGeo(V(px - 0.06, gy, pz - 0.06), V(px + 0.06, gy + 1.0, pz + 0.06), 0), M.wood);
        post.castShadow = true; R.add(post);
      }
      for (let i = 0; i < fposts.length - 1; i++) {
        const [x1, z1] = fposts[i], [x2, z2] = fposts[i + 1];
        const g1 = hillOrGround(x1, z1), g2 = hillOrGround(x2, z2);
        const a1 = new THREE.Vector3(x1, g1 + 0.5, z1), b1 = new THREE.Vector3(x2, g2 + 0.5, z2);
        const a2 = new THREE.Vector3(x1, g1 + 0.85, z1), b2 = new THREE.Vector3(x2, g2 + 0.85, z2);
        for (const [ra, rb] of [[a1, b1], [a2, b2]] as const) {
          const rail = new THREE.Mesh(beamBetween(ra, rb, 0.06), M.wood);
          rail.castShadow = true; R.add(rail);
        }
      }
    }
    // R5 §8 #1e — hedgerow LINE along the hill foot (x 235-290, z ~246): a fence of 1 m posts is
    // invisible at 200 m; a continuous dark-green hedge band (~1.5 m tall, ~55 m long) reads as a
    // LINE across the pale slope from every grove/street camera. y from hillOrGround so the band
    // follows the foot contour (the foot itself is at D0 — the slope rises north of z~250).
    {
      const hedgeMat = lam("hillHedgeR5", () => ({ color: "#33502a" }));
      for (let x = 235; x <= 290; x += 2.2) {
        const z = 246 + dj(x * 3) * 3, gy = hillOrGround(x, z);
        const seg = new THREE.Mesh(boxGeo(V(x - 1.3, gy - 0.1, z - 0.5), V(x + 1.3, gy + 1.4 + dj(x * 7) * 0.4, z + 0.5), 0), hedgeMat);
        seg.castShadow = true; seg.receiveShadow = true; R.add(seg);
      }
    }
    // extra tufts/flowers/bush along the S1 sightline extension NE of the group (the only ground
    // strip S1 actually sees past the characters): tufts (182,73)/(184,75)/(186,76.5)/(183,78) +
    // (179,75.5)/(187,73.5); flowers (181.5,74)/(185,77)/(185.5,74.5); bush (190,78).
    for (const [nm, x, z, s] of [["grass_large", 182, 73, 1.1], ["grass", 184, 75, 1.0], ["grass_large", 186, 76.5, 1.2],
      ["grass", 183, 78, 1.0], ["grass", 179, 75.5, 1.0], ["grass_large", 187, 73.5, 1.1]] as const) {
      const tuft = kitClone(kit, nm as string, s as number);
      if (tuft) { tuft.position.set(x as number, D0, z as number); tuft.rotation.y = dj(x as number + z as number) * 6; R.add(tuft); }
    }
    // R9 (W9B): kit cups -> stemFlower (kit cones read as boxes; see stemFlower note).
    for (const [ci, fx, fz] of [[0, 181.5, 74], [1, 185, 77], [4, 185.5, 74.5]] as const)
      stemFlower(fx as number, fz as number, ci as number, (fx as number) * 10 + (fz as number));
    {
      const gb = kitClone(kit, "plant_bushLarge", 1.4);
      if (gb) { gb.position.set(190, D0, 78); gb.rotation.y = dj(190) * 6; R.add(gb); }
    }
    // R4 §8 #3 — MID-FIELD patches (the ground between the fence z 74.2 and the trees z 86+ still
    // reads as ONE flat light-green plane in R3 f61/f241/f1701: the grassHD texture tiles every 4 m,
    // so its blotches are sub-metre and invisible from 30-50 m, and the 0.55 m potato bushes are
    // too small + too uniform to break it). Object-scale patches (2-4 m, varied greens/browns/ochre)
    // + larger tufts/flowers/bushes in the same strip — all flat/low (<=1.2 m) so nothing can
    // occlude the group or the trees. All NE of the group (the S1/S10 sightline corridor's
    // behind-group strip). Patches sit at y +0.03 (above the furrow strips' +0.012, no z-fight).
    // R7-merge: flat colour -> fieldPatchHD texture (W3). Palette lives in paint.ts now.
    for (let i = 0; i < 10; i++) {
      const px = 174 + dj(i * 13 + 5) * 36, pz = 78 + dj(i * 29 + 11) * 8;
      const pr = 1.6 + dj(i * 7 + 3) * 1.6;
      const pm = new THREE.Mesh(new THREE.CircleGeometry(pr, 12), lam("fieldPatch" + i, () => ({ map: fieldPatchHD(i % 4) })));
      pm.rotation.x = -Math.PI / 2; pm.rotation.z = dj(i * 11 + 7) * 6;
      pm.scale.set(1 + dj(i * 3 + 1) * 0.5, 0.7 + dj(i * 5 + 2) * 0.5, 1);
      pm.position.set(px, D0 + 0.03, pz); pm.receiveShadow = true; R.add(pm);
    }
    // R5 §8 #1d — BIG NEAR patches (B5's z 78-86 patches were too far/small to read from S1:
    // f1686's mid-field is still one flat pale-green plane). 8 patches, r 2.5-4.5 m (5-9 m
    // across), at z 62-80 — the S1/S10 corridor's near/mid strip, CLOSE to the cameras — with
    // STRONG colour contrast (dark chocolate vs pale lime vs ochre). y D0+0.045 (above B5's
    // +0.03, so overlaps resolve cleanly, no z-fight). Positions avoid the characters (179,70 /
    // 181.6,70.6), the melt puddles (180.6,71 / 182.2,69.6 / 183,70.8) and the rubber lumps
    // (182,72 / 184.5,79.5 / 189.5,74.5). Flat — nothing can occlude a subject.
    // R7-merge: flat colour -> fieldPatchHD texture (W3). Palette lives in paint.ts now.
    for (const [px, pz, pr, ci] of [[173, 73, 3.5, 0], [182, 64, 3.0, 3], [190, 70, 3.0, 2], [196, 76, 4.5, 0],
      [168, 74, 3.5, 2], [206, 68, 3.5, 1], [186, 78, 4.0, 0], [176, 80, 3.0, 1]] as const) {
      const pm = new THREE.Mesh(new THREE.CircleGeometry(pr as number, 14), lam("fieldPatchR5_" + (ci as number) + "_" + (px as number), () => ({ map: fieldPatchHD(ci as number) })));
      pm.rotation.x = -Math.PI / 2; pm.rotation.z = dj((px as number) * 3 + (pz as number)) * 6;
      pm.scale.set(1.15, 0.8, 1);
      pm.position.set(px as number, D0 + 0.045, pz as number); pm.receiveShadow = true; R.add(pm);
    }
    // R5 §8 #1d — big tufts + bushes in the same near strip (scale 1.7-2.0, not the 1.0-1.2
    // of B2/B5): vertical accents the S1 cameras actually resolve at 10-20 m.
    // R6a — (174,68,1.9) PINDAH ke (188,68,1.2): 1,80 m dari lensa S10c (172,5, D0+2,4, 67,0),
    // tepat di garis lensa->ban (175,2, D0+0,48, 71,2) — bilahnya menutupi ban payoff di f1700-1702
    // (regresi kritis R5; R4 f1701 ban terbaca sempurna). Baru: 15,5 m dari lensa S10c, di LUAR
    // frame S10c (kanan) + di LUAR frame S1b; di S1a tetap aksen kanan 14,3 m (peran B6 terjaga,
    // 10-20 m) + di S10b mid-ground 24 m. (198,72) 1,7 + (210,76) 2,0 DIAUDIT: di luar frame
    // S10c (kanan, 26/38,6 m), jauh dari semua lensa — TIDAK diubah.
    for (const [nm, x, z, s] of [["grass_large", 188, 68, 1.2], ["grass_large", 198, 72, 1.7], ["grass", 210, 76, 2.0]] as const) {
      const tuft = kitClone(kit, nm as string, s as number);
      if (tuft) { tuft.position.set(x as number, D0, z as number); tuft.rotation.y = dj(x as number + z as number) * 6; R.add(tuft); }
    }
    // ---- R7a: S10c foreground + mid-field HUE VARIATION ("jreng", L 11:36) ----
    // "Jreng" = BANYAK hue jenuh yang kontras, bukan satu warna jenuh merata
    // (R6: sat 0,41 > ref 0,25 — itu bidang cokelat/hijau datar yang jenuh
    // merata). Jadi patch cokelat foreground + ladang hijau dipecah dengan
    // DISK DATAR multi-hue (cokelat tua/muda + oker + karat + jerami + hijau
    // kuning), BUKAN speckle satu warna. Aturan jarak lensa S10c BARU
    // (172,4, D0+3,0, 67,4): TIDAK ADA objek 3D dalam 2,5 m lensa (pelajaran
    // tuft R5) — kerikil/tuft/ridge hanya di posisi yang jaraknya >=2,5 m;
    // disk datar (y +0,06, tinggi NOL) boleh di mana saja, termasuk koridor.
    // Semua posisi dihitung terhadap koridor lensa->ban (pusat x(z) =
    // 172,4+2,8*(z-67,4)/3,8) + sinar ke kaki tokoh (di z 70,4 sinar kaki
    // ada di y D0+0,63 — tuft 0,45 m lolos 0,18 m).
    {
      // R7-merge: discs SHRUNK (r 0.4-0.7 -> 0.22-0.39) + TEXTURED (fieldPatchHD) — the R7a
      // discs were flat hue fields themselves (each 8-12% of frame, one hue) and DROVE
      // colorful DOWN 56.4->53.5. Small + textured reads as speckle, not new flat fields.
      const fgDiscs: [number, number, number, number][] = [
        [171.5, 68.0, 0.30, 1], [173.0, 68.2, 0.25, 3], [174.8, 68.0, 0.33, 0],
        [176.5, 68.3, 0.28, 6], [172.2, 69.2, 0.28, 4], [174.0, 69.4, 0.39, 5],
        [175.8, 69.2, 0.25, 7], [177.2, 69.8, 0.30, 9], [171.8, 70.2, 0.33, 8],
        [173.6, 70.4, 0.28, 2], [176.8, 70.6, 0.28, 10], [171.2, 69.8, 0.22, 11],
        [175.0, 70.0, 0.22, 1], [173.2, 67.8, 0.22, 3],
      ];
      for (const [px, pz, pr, ci] of fgDiscs) {
        const pm = new THREE.Mesh(new THREE.CircleGeometry(pr, 12),
          lam("fgHue" + px + "_" + pz, () => ({ map: fieldPatchHD(ci % 4) })));
        pm.rotation.x = -Math.PI / 2; pm.rotation.z = dj(px * 3 + pz) * 6;
        pm.position.set(px, D0 + 0.06, pz); pm.receiveShadow = true; R.add(pm);
      }
      // 10 pebbles (gepeng, tinggi <=0,06 m) — semua >=2,5 m dari lensa S10c
      const pebCols = ["#8a8578", "#6b4a2f", "#a08a58"];
      for (const [px, pz, pr, ci] of [[170.0, 68.2, 0.09, 0], [170.4, 69.4, 0.07, 1],
        [177.6, 68.4, 0.08, 2], [177.2, 69.2, 0.1, 0], [171.4, 70.0, 0.08, 1],
        [173.0, 70.2, 0.06, 2], [174.6, 70.4, 0.09, 0], [176.4, 70.3, 0.07, 1],
        [170.8, 70.5, 0.06, 2], [177.8, 70.0, 0.09, 0]] as const) {
        const pb = new THREE.Mesh(new THREE.SphereGeometry(pr as number, 8, 6),
          lam("fgPeb" + (px as number) + "_" + (pz as number), () => ({ color: pebCols[(ci as number) % 3] })));
        pb.position.set(px as number, D0 + 0.02, pz as number);
        pb.scale.y = 0.55; pb.rotation.y = dj((px as number) * 7 + (pz as number)) * 3;
        pb.castShadow = true; pb.receiveShadow = true; R.add(pb);
      }
      // 4 soil ridges (kotak datar 0,03 m — alur tanah, bukan bidang) — >=2,0 m dari lensa
      for (const [rx, rz, rl, rr] of [[172.0, 69.6, 0.7, 0.4], [175.2, 68.6, 0.9, -0.3],
        [173.8, 69.8, 0.6, 0.9], [176.2, 70.0, 0.8, 0.2]] as const) {
        const rg = new THREE.Mesh(new THREE.BoxGeometry(rl as number, 0.03, 0.05),
          lam("fgRidge" + (rx as number), () => ({ color: "#3b2d27" })));
        rg.position.set(rx as number, D0 + 0.015, rz as number);
        rg.rotation.y = rr as number; rg.receiveShadow = true; R.add(rg);
      }
      // 6 mini tufts (kit grass skala 0,35-0,45 — TINGGI MAKS 0,45 m, bukan 1,7-2,0
      // seperti tuft R5 yang menelan ban) — >=2,5 m dari lensa + >=1,0 m dari
      // sumbu koridor sightline
      for (const [nm, x, z, s] of [["grass", 170.0, 68.8, 0.4], ["grass_large", 177.8, 68.6, 0.35],
        ["grass", 171.2, 70.3, 0.45], ["grass_large", 177.4, 70.4, 0.4],
        ["grass", 170.6, 69.8, 0.35], ["grass_large", 176.9, 69.9, 0.35]] as const) {
        const tuft = kitClone(kit, nm as string, s as number);
        if (tuft) { tuft.position.set(x as number, D0, z as number); tuft.rotation.y = dj(x as number + z as number) * 6; R.add(tuft); }
      }
      // 4 mid-field hue patches (z 73-78, DI BELAKANG grup — ladang hijau datar
      // di latar S10c) + 3 bunga aksen hangat. y D0+0,06 (lapis di atas patch R5).
      // R7-merge: flat colour -> fieldPatchHD texture (W3), like the fg discs above.
      for (const [px, pz, pr, ci] of [[178, 74, 1.8, 0], [188, 73, 1.6, 1],
        [181, 77.5, 2.0, 2], [194, 77, 1.5, 3]] as const) {
        const pm = new THREE.Mesh(new THREE.CircleGeometry(pr as number, 14),
          lam("mfHue" + (px as number) + "_" + (pz as number), () => ({ map: fieldPatchHD((ci as number) % 4) })));
        pm.rotation.x = -Math.PI / 2; pm.rotation.z = dj((px as number) * 3 + (pz as number)) * 6;
        pm.scale.set(1.15, 0.8, 1);
        pm.position.set(px as number, D0 + 0.06, pz as number); pm.receiveShadow = true; R.add(pm);
      }
      // R9 (W9B): kit cups -> stemFlower (kit cones read as boxes; see stemFlower note).
      for (const [ci, fx, fz] of [[0, 176.5, 74.5], [1, 180.5, 75.5],
        [4, 184.5, 76]] as const)
        stemFlower(fx as number, fz as number, ci as number, (fx as number) * 10 + (fz as number));
      // ---- R8-2 (W8A, L 3 Des 13:43 "kurang jreng"): hue + brightness, NOT saturation
      // (f1701 sat 0.392 = referensi 0.395; yang kalah colorful 44.6 vs 93 + lum 108 vs 147).
      // Semua posisi terverifikasi proyeksi (solve-r8a2/3/4.mjs) — lihat PROGRES-R8A.md.
      // Bed A: strip rendah z 74.3-75.0 (UNDER-RAIL dari S10c/S1 — pagar z 74.2 menutup
      // z 75-77 untuk objek rendah; hanya kepala >1.1 m yang lewat di atasnya).
      // JAUH dari zona crowd W8B (x 175.5-177.5, z 72.8-74) — bed A di x 178.5-181.5.
      flowerBed(180, 74.65, 3.0, 0.7, 22, 51);
      // Bed B: sunflowers TINGGI (kepala y+1.05-1.25, OVER-TOP pagar) di z 76-77.5.
      { sunflower(179, 76, 1.15, 61); sunflower(181, 77, 1.25, 62); sunflower(180, 76.5, 1.05, 63); }
      // Bed C: strip jauh z 80-84 (OVER-TOP dari S10c, IN di S10a).
      flowerBed(179.5, 82, 5.0, 3.0, 26, 52);
      // Foreground S10c (wedge x 173.5-176, z 69.8-71 — tanah z<69.5 jatuh di bawah
      // frame S10c): selimut piknik garis + pasir terang + rumpun bunga 3D di bawah ban.
      // Semua DATAR (<=0.10 m) kecuali bunga 0.3 m — sinar ke ban/kaki tokoh lewat
      // >=0.17 m di atasnya; selimut 0.35 m dari kaki G + 0.3 m dari ban (flat).
      picnicBlanket(175.0, 70.35, 1.6, 1.1);
      sandDisc(176.0, 70.7, 1.0);
      // R9 (W9B): kit cups -> stemFlower. The (174.9,70.8) yellow one is the CREAM BOX at
      // the grove-tire base in f1701 — now a yellow blossom on a visible green stem, not a
      // cream box stuck on the tire (probe: kit flower_yellowA (174.9,70.8) -> S10c sx 0.50
      // sy 0.70, exactly at the tire base sx 0.50 sy 0.69).
      for (const [ci, fx, fz] of [[0, 173.6, 70.5], [1, 174.9, 70.8],
        [4, 173.8, 71.0], [0, 175.6, 70.9]] as const)
        stemFlower(fx as number, fz as number, ci as number, (fx as number) * 10 + (fz as number));
      // Pohon hangat PENDEK (kanopi y D0+3.5-4.5 — kanopi pohon row-2 yang tinggi
      // keluar dari frame atas S10c; yang pendek ini masuk: sx 0.06-0.40, sy 0.06-0.07).
      warmTree(186, 84, 4.0, 921); warmTree(190, 86, 4.0, 922); warmTree(196, 88, 4.0, 923);
      // R9-5 (W9B) s10b1685 (lum_std 30.8 / P5-P95 90 — paling datar): ONE cheap world-side
      // bright accent in the S10b foreground — a bright sand patch + 3 stemFlowers at
      // (174-176, 64-66). Probe-r9b10 grid: f1685 sx 0.20-0.75, sy 0.70-0.80 (lower frame);
      // probe-r9b11: all four points are OUT of f61 (sx 1.43-4.71) — no S1 interference;
      // behind the S10c camera (z<67.4) — no ending interference. W9A's global lift is
      // already in the tree; this is a LOCAL accent only, final judgement by stills-r9.
      sandDisc(175, 65, 0.9);
      stemFlower(174.2, 64.2, 0, 1742); stemFlower(175.8, 64.8, 1, 1758); stemFlower(175, 66.2, 4, 1750);
    }
    // R6a AUDIT (tidak diubah): (170,78) 1,8 — di luar frame S10c (kiri, 11,3 m dari lensa),
    // di luar S1a/S1b; di S10b hanya ujung kiri frame f1660 (tepi ~0,9 m, surut selama glide),
    // 21,9 m dari lensa — BUKAN pelanggaran foreground (aturan: >1 m dalam 3 m lensa).
    // (212,72) 1,8 — jauh timur, di luar S1a, tepi-kanan-jauh S10b (44 m). Keduanya dibiarkan.
    for (const [x, z, v, seed] of [[170, 78, 1, 11], [212, 72, 2, 12]] as const) {
      const gb = kitClone(kit, "plant_bushLarge", 1.8);
      if (gb) { gb.position.set(x as number, D0, z as number); gb.rotation.y = dj(x as number) * 6; R.add(gb); }
      dressBush(x as number, z as number, v as number, seed as number);
    }
    // R5 §8 #1b — dress the S1-visible kit bushes green (their kit leafMat is blue-lifted).
    for (const [x, z, v] of [[168, 72, 0], [192, 70, 1], [180, 80, 2], [190, 78, 0], [172, 83, 1], [204, 86, 2],
      [147, 52, 0], [147, 70, 1], [147, 88, 2], [212, 50, 0], [212, 92, 1], [148, 98, 2], [206, 100, 0]] as const)
      dressBush(x as number, z as number, v as number, (x as number) + (z as number));
    // R9 (W9B) ENDING(d): the left-edge potato bushes (x 156-160, z 72-82) read as flat green
    // blobs in f1701 — dress them green like the R5 S1 bushes (same technique, new spots).
    for (const [x, z, v] of [[156, 72, 0], [160.5, 77, 1], [156, 82, 2]] as const)
      dressBush(x as number, z as number, v as number, (x as number) + (z as number));
    for (const [nm, x, z, s] of [["grass_large", 176, 80, 1.3], ["grass", 192, 81, 1.1], ["grass_large", 200, 79, 1.2],
      ["grass", 208, 83, 1.0], ["grass_large", 178, 84, 1.2], ["grass", 196, 85, 1.0], ["grass_large", 212, 80, 1.1]] as const) {
      const tuft = kitClone(kit, nm as string, s as number);
      if (tuft) { tuft.position.set(x as number, D0, z as number); tuft.rotation.y = dj(x as number + z as number) * 6; R.add(tuft); }
    }
    for (const [fn, fx, fz] of [["flower_yellowA", 174, 82], ["flower_redA", 198, 84], ["flower_purpleA", 206, 78.5],
      ["flower_yellowA", 188, 85], ["flower_redA", 210, 84.5]] as const) {
      const fl = kitClone(kit, fn as string, 0.5);
      if (fl) { fl.position.set(fx as number, D0, fz as number); R.add(fl); }
    }
    for (const [nm, x, z, s] of [["plant_bushDetailed", 172, 83, 1.1], ["plant_bush", 204, 86, 1.0]] as const) {
      const bb = kitClone(kit, nm as string, s as number);
      if (bb) { bb.position.set(x as number, D0, z as number); bb.rotation.y = dj(x as number + z as number) * 6; R.add(bb); }
    }
    // ---- B3 street foreground (S9a f1322: bottom ~40% empty cobbles). S9a's hfov is ~28 deg too:
    // only the EAST edge + centre-east (z 43.8-46.8) is in frame — west-side props are out of S9a AND
    // S8b, so all fill goes east: weeds at the cobble edge, pebble clusters, one small cobble puddle
    // (same wobbly-puddle language as the grove, r 0.28). All <= 0.65 m tall / flat: ground texture,
    // never an obstacle in front of a character (subjects stand at z 48.6-52.5, 2+ m beyond).
    for (const [nm, x, z, s] of [["grass", 5.3, 44.5, 0.6], ["grass_large", 4.9, 45.8, 0.65],
      ["grass", 5.35, 43.8, 0.55], ["grass_large", 5.0, 46.8, 0.6]] as const) {
      const weed = kitClone(kit, nm as string, s as number);
      if (weed) { weed.position.set(x as number, D0, z as number); weed.rotation.y = dj(x as number + z as number) * 6; R.add(weed); }
    }
    {
      const Mpeb = ["#9a938a", "#7d766c", "#b0a89c", "#8a8378"].map((c, i) => lam("pebble" + i, () => ({ color: c })));
      const pebbleCluster = (x: number, z: number, seed: number) => {
        for (let i = 0; i < 4; i++) {
          const r = 0.06 + dj(seed + i * 5) * 0.06;
          const p = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), Mpeb[(seed + i) % 4]);
          p.position.set(x + (dj(seed + i * 11) - 0.5) * 0.5, D0 + r * 0.4, z + (dj(seed + i * 13) - 0.5) * 0.5);
          p.scale.y = 0.5; p.castShadow = true; p.receiveShadow = true; R.add(p);
        }
      };
      pebbleCluster(4.6, 44.0, 61); pebbleCluster(5.1, 45.2, 73); pebbleCluster(4.3, 46.0, 87);
    }
    // ---- R9 (W9B) TWIST(a) tower ivy + TWIST(b) facade planters + TWIST(c) road scatter ----
    // (a) IVY on the church tower's south face (build.ts:631-632, z=51.6, CLOSED — the flat
    // grey stone reads as a blank wall; the stoneHD fix belongs to paint.ts). Ivy lobes
    // flattened against the face (z=51.5) + red rose dots. Probe-r9b9: f1321 sx 0.05-0.12,
    // sy 0.26-0.45 (f1361: out of frame — ivy is an f1321 fix).
    const ivySpots: [number, number, number][] = [[22.5, 1.2, 0.35], [23.2, 2.0, 0.45], [24.0, 1.5, 0.3], [24.8, 2.6, 0.4],
      [23.6, 3.4, 0.45], [24.9, 4.2, 0.35], [23.0, 4.6, 0.4], [25.3, 5.2, 0.3], [24.2, 5.8, 0.35]];
    for (let k = 0; k < ivySpots.length; k++) {
      const [ix, iy, ir] = ivySpots[k];
      const iv = new THREE.Mesh(unitLobe, leafVarMat(k % 3));
      iv.position.set(ix, D0 + iy, 51.5);
      iv.scale.set(ir, ir * 0.9, ir * 0.35);
      iv.castShadow = true; iv.receiveShadow = true; R.add(iv);
    }
    for (const [rx, ry] of [[23.2, 2.0], [24.8, 2.6], [23.6, 3.4], [24.9, 4.2], [24.2, 5.8]] as const) {
      const rose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6),
        lam("ivyRose", () => ({ color: "#d4202a" })));
      rose.position.set(rx as number, D0 + (ry as number), 51.42); rose.castShadow = true; R.add(rose);
    }
    // (b) PLANTER BOXES along the east street edge (x=5.55, on the x=6 facade line — NOTE
    // R6b: the east house #1 itself was culled by the S8b sight-line solver, so these read
    // as freestanding street-edge planters, not wall boxes; clear of the tire (5.6,48.6)
    // and the rack (5.6,49.9/51.1)). Probe-r9b9: (5.55,47.3) f1321 (0.14,0.62);
    // (5.55,52.3) f1321 (0.92,0.58) + f1361 (0.61,0.56); (5.55,53.8) f1361 (0.71,0.54).
    for (const pz of [47.3, 52.3, 53.8] as const) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.7), M.wood);
      box.position.set(5.55, D0 + 0.125, pz); box.castShadow = true; box.receiveShadow = true; R.add(box);
      for (let k = 0; k < 4; k++) {
        const fb = new THREE.Mesh(new THREE.SphereGeometry(0.07 + dj(pz * 10 + k * 7) * 0.03, 8, 6),
          lam("planterFlower" + (k % 5), () => ({ color: ["#d4202a", "#f2c230", "#2a5fd0", "#f5f0dc", "#8a3ec9"][k % 5] })));
        fb.position.set(5.55, D0 + 0.3 + dj(pz + k) * 0.08, pz - 0.24 + k * 0.16);
        fb.scale.y = 0.8; fb.castShadow = true; R.add(fb);
      }
    }
    // (c) ROAD SCATTER on the dark cobble band behind the crates/bike (probe-r9b11 grid:
    // the visible road in f1321+f1361 is x 3-6, z 48-52; z 54+ is out of both frames).
    // Flat discs (fieldPatchHD) + cracks + pebbles, all <=0.06 m — ground texture, never
    // an occluder (the S9a/S9b rays to the subjects' feet pass >=0.5 m above them).
    for (const [dx, dz, dr, dv] of [[3.4, 49.6, 0.45, 3], [2.8, 49.2, 0.45, 0], [3.6, 49.8, 0.4, 2],
      [4.6, 51.2, 0.5, 0], [5.4, 52.2, 0.5, 2]] as const) {
      const rd = new THREE.Mesh(new THREE.CircleGeometry(dr as number, 12),
        lam("r9road" + (dx as number) + "_" + (dz as number), () => ({ map: fieldPatchHD(dv as number) })));
      rd.rotation.x = -Math.PI / 2; rd.rotation.z = dj((dx as number) * 3 + (dz as number)) * 6;
      rd.position.set(dx as number, D0 + 0.02, dz as number); rd.receiveShadow = true; R.add(rd);
    }
    for (const [rx, rz, rl, rr] of [[3.0, 50.5, 0.7, 0.5], [4.8, 50.8, 0.6, -0.7], [5.0, 52.8, 0.5, 1.2]] as const) {
      const rc = new THREE.Mesh(new THREE.BoxGeometry(rl as number, 0.02, 0.025),
        lam("r9roadCrack" + (rx as number), () => ({ color: "#2e2620" })));
      rc.position.set(rx as number, D0 + 0.025, rz as number);
      rc.rotation.y = rr as number; rc.receiveShadow = true; R.add(rc);
    }
    for (const [px, pz, pr] of [[3.1, 50.2, 0.07], [4.3, 50.6, 0.06], [5.1, 51.6, 0.08], [4.0, 52.4, 0.06]] as const) {
      const pb = new THREE.Mesh(new THREE.SphereGeometry(pr as number, 8, 6),
        lam("r9roadPeb" + (px as number) + "_" + (pz as number), () => ({ color: "#8a8578" })));
      pb.position.set(px as number, D0 + 0.02, pz as number);
      pb.scale.y = 0.55; pb.rotation.y = dj((px as number) * 7 + (pz as number)) * 3;
      pb.castShadow = true; pb.receiveShadow = true; R.add(pb);
    }
    puddle(4.4, 44.6, 0.28, 41, "#3a2c1c"); // cobble puddle, S9a bottom-centre
    // ---- primitive bicycle (shot 9, beat "Dunlop memasang ban ke sepeda"): built from primitives
    // at (4.6, D0, 49.0) — 0.4 m west of the brief's (5.0, 49.0) so the front wheel clears the
    // Dunlop tire (5.6, 48.6) and the cart's west edge (~5.54). Side profile faces the street
    // cameras (-z): two 0.64 m wheels (R 0.32 + tube 0.05), thin-tube diamond frame, saddle,
    // handlebar with the crossbar running along z (grips point toward -z / the camera).
    // Total ~1.54 m long, ~0.97 m tall — readable as a bicycle from the 7 m shot-9 wide.
    // From S9a (8.5, 43) the camera->Goodyear (3, 49) ray is at x=3.0 at z=49; the bike spans
    // x 3.83..5.37, so it stands BESIDE Goodyear (0.83 m clear), never covering him. Dunlop
    // (worker A) stands between the bike and the tire.
    {
      const bike = new THREE.Group();
      const tube = (a: THREE.Vector3, b: THREE.Vector3, th: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(beamBetween(a, b, th), mat);
        m.castShadow = true; bike.add(m);
      };
      const Mtread = lam("treadR4", () => ({ color: "#5a4028" })); // warm brown tread blocks (read against the dark tire)
      for (const wx of [-0.45, 0.45]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 10, 28), Mrubber);
        wheel.position.set(wx, 0.32, 0); wheel.castShadow = true; bike.add(wheel);
        const hubGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10); hubGeo.rotateX(Math.PI / 2);
        const hub = new THREE.Mesh(hubGeo, M.steel); hub.position.set(wx, 0.32, 0); bike.add(hub);
        // R4 §8 #9 (LOW): the wheels were plain dark tori — from S4a the front wheel fills ~30% of
        // the bottom-left as a detail-less ring. Spokes + steel rim + tread blocks, all in the wheel
        // plane (so they read from the S/SW street cameras exactly as the torus does). The bike's
        // position/size are UNCHANGED, so S9a/S9b framing is untouched.
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 8, 28), M.steel);
        rim.position.set(wx, 0.32, 0); bike.add(rim);
        for (let s = 0; s < 8; s++) { // R9 (W9B): 6 -> 8 spokes, thicker — the thin 6 read as a bare ring
          const a = (s / 8) * Math.PI * 2;
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, 0.01), M.steel);
          spoke.position.set(wx + 0.15 * Math.sin(a), 0.32 + 0.15 * Math.cos(a), 0);
          spoke.rotation.z = -a; bike.add(spoke);
        }
        for (let s = 0; s < 10; s++) { // tread blocks around the outer circumference, slightly proud
          const a = (s / 10) * Math.PI * 2;
          const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.07), Mtread);
          tb.position.set(wx + 0.375 * Math.sin(a), 0.32 + 0.375 * Math.cos(a), 0);
          tb.rotation.z = -a; tb.castShadow = true; bike.add(tb);
        }
      }
      // diamond frame: rear hub / front hub -> bottom bracket -> seat top / head tube -> hubs
      // R9 (W9B) TWIST(d): the thin dark-iron tubes were unreadable — saturated red frame
      // (red/blue is period-plausible) + thicker tubes. Seat post + stem stay steel.
      const MframeRed = lam("bikeFrameRed", () => ({ color: "#a33327" }));
      tube(V(-0.45, 0.32, 0), V(-0.02, 0.3, 0), 0.06, MframeRed); // chain stay
      tube(V(0.45, 0.32, 0), V(-0.02, 0.3, 0), 0.06, MframeRed); // down tube (lower run)
      tube(V(-0.02, 0.3, 0), V(-0.22, 0.82, 0), 0.06, MframeRed); // seat tube
      tube(V(-0.22, 0.82, 0), V(0.34, 0.8, 0), 0.06, MframeRed); // top tube
      tube(V(0.34, 0.8, 0), V(0.45, 0.32, 0), 0.055, MframeRed); // fork
      tube(V(-0.22, 0.82, 0), V(-0.45, 0.32, 0), 0.05, MframeRed); // seat stay
      tube(V(0.32, 0.86, 0), V(0.38, 0.66, 0), 0.075, MframeRed); // head tube
      tube(V(-0.22, 0.82, 0), V(-0.24, 0.92, 0), 0.04, M.steel); // seat post
      tube(V(0.34, 0.8, 0), V(0.38, 0.94, 0), 0.04, M.steel); // stem
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.13), Mleather);
      saddle.position.set(-0.24, 0.94, 0); saddle.castShadow = true; bike.add(saddle);
      const barGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.5, 8); barGeo.rotateX(Math.PI / 2);
      const handlebar = new THREE.Mesh(barGeo, MdoorIron);
      handlebar.position.set(0.38, 0.94, 0); handlebar.castShadow = true; bike.add(handlebar);
      for (const gz of [-0.22, 0.22]) {
        const gripGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.13, 8); gripGeo.rotateX(Math.PI / 2);
        const grip = new THREE.Mesh(gripGeo, Mrubber); grip.position.set(0.38, 0.94, gz); bike.add(grip);
      }
      bike.position.set(4.6, D0, 49.0);
      bike.rotation.y = -0.12;
      R.add(bike);
    }

    // ---- BRIEF 3 (densitas 3-8x, target lap_var/edge/warna referensi Timeless; Kentang v3 HANYA
    // patokan palet, BUKAN tekstur): tiap zona jalan punya KLASTER PROP KHAS sendiri supaya tiap
    // arah pandang kamera melihat konten berbeda — bukan prop yang sama di mana-mana:
    //   z 44-48: mulut jalan — tong + lentera + spanduk (cluster gerbang) + gulungan tali
    //   z 48-52: bengkel — bangku + TUTUP + belerang (shot 3) / meja kerja + karet (shot 6) /
    //            ban + sepeda + rak (shot 9) / papan toko BENGKEL
    //   z 52-56: kompor + diagram (shot 4/5/7) / peti + tong + tangga + papan toko BELERANG
    // Plus: TULISAN di mana-mana (stensil peti/tong/karung/ban/meja, 2 papan toko) — tiap bidang
    // warna datar harus punya detail terlihat.
    // stencil label: dark word with a cream halo, stuck on a south-facing surface (yaw = PI)
    const stencil = (key: string, word: string) => ctex(key, 512, 128, (g) => {
      g.clearRect(0, 0, 512, 128);
      g.font = "bold 72px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 10; g.strokeStyle = "rgba(246,236,210,0.95)"; g.strokeText(word, 256, 66);
      g.fillStyle = "#2e2a36"; g.fillText(word, 256, 66);
    });
    // B2 §8: yaw param (default PI = face -z). The "KARET MENTAH" stencil moves to the table's west apron
    // with yaw -PI/2; every other stencil keeps its old south-facing behaviour.
    const stencilPlane = (word: string, x: number, y: number, z: number, w: number, h: number, yaw = Math.PI) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: stencil("stencil_" + word.replace(/ /g, "_"), word), transparent: true, alphaTest: 0.35 }));
      m.layers.set(NOINK); m.position.set(x, y, z); m.rotation.y = yaw; R.add(m);
    };
    stencilPlane("KARET", 5.5, D0 + 0.35, 53.44, 0.55, 0.14); // east crate, south face
    stencilPlane("KARET", -5.5, D0 + 0.35, 49.14, 0.55, 0.14); // west crate, south face
    stencilPlane("KARET", 151.8, D0 + 0.35, 46.24, 0.55, 0.14); // field crate, south face
    stencilPlane("BELERANG", 5.5, D0 + 0.45, 52.19, 0.36, 0.1); // east sulfur barrel
    stencilPlane("BELERANG", -5.5, D0 + 0.45, 53.18, 0.36, 0.1); // west sulfur barrel
    stencilPlane("KARET", 5.5, D0 + 0.45, 44.47, 0.36, 0.1); // street-mouth barrel
    stencilPlane("BELERANG", 4.35, D0 + 0.3, 52.46, 0.4, 0.11); // sulfur sack, south face
    stencilPlane("KARET", 5.6, D0 + 1.25, 50.36, 0.34, 0.09); // upper rack tire, south face
    // ---- blade shop signs jutting from the east wall (face -z, toward the street cameras):
    // "BENGKEL" (z 49.8, shot-8/9 background) and "BELERANG" (z 53.2, shot-8 background).
    // West-wall signs are skipped — no shot-2/3/7 camera ever frames the west wall (verified:
    // the west wall sits >17 deg off-axis in S2a/S3a/S7a).
    const bladeSign = (word: string, z: number, y: number = D0 + 2.1) => {
      const tex = ctex("blade_" + word, 700, 460, (g) => {
        g.fillStyle = "#8a5a3a"; g.fillRect(0, 0, 700, 460);
        g.fillStyle = "#f6ecd2"; g.fillRect(12, 12, 676, 436);
        g.fillStyle = "#2e2a36"; g.font = "bold 120px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(word, 350, 230);
      });
      const grp = new THREE.Group();
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.64, 0.06), M.wood);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6),
        new THREE.MeshBasicMaterial({ map: tex, color: 0xe6e6e6 }));
      face.layers.set(NOINK); face.position.z = -0.035; face.rotation.y = Math.PI;
      // arm is LOCAL to the group (group sits at x=5.55, y=y): from the sign's top edge to the wall at x=6.0
      const arm = new THREE.Mesh(boxGeo(V(0, 0.33, -0.025), V(0.45, 0.38, 0.025), 0), M.iron);
      grp.add(core, face, arm);
      grp.position.set(5.55, y, z);
      grp.traverse((o) => { o.castShadow = true; });
      R.add(grp);
    };
    bladeSign("BENGKEL", 49.8);
    // R7-merge (handoff W2): BELERANG sign was 52% covered by Dunlop's hat in f1391 at y D0+2.1 —
    // raised +0.6 m (W2 solver range D0+2.6-2.85); Dunlop stays at x 4.6. Verify in R7 still f1391.
    bladeSign("BELERANG", 53.2, D0 + 2.7);
    // ---- stretching worktable (shot 6 cluster): low planks table at (1.2, D0, 50.2) with rubber
    // strips + a sulfur mound on top. B2 §8 REBUILD: the old top was ONE flat slab in planksHD — in the
    // shade branch it rendered as a single mauve field (S3a f451 ~35% of frame, S3c f601 ~50%, violating
    // the >25% flat-field ban). Now the top is 5 REAL planks (benchHD, 3 tint/v-band variants, 8 mm gaps
    // over a dark under-board, +-3 mm height jitter) + real aprons — geometry + strong grain, so it reads
    // as wood in either lighting branch. Position UNCHANGED (1.2, 50.2). The "KARET MENTAH" stencil moves
    // from the south apron to the WEST apron: on the south face it collided with the "JATUH" caption in
    // S5c (f815, 9 frames); the west face is invisible to S5c and faces the S6a camera instead.
    // It is the foreground layer of the S4a/S7a/S2a wides (bottom edge, below the stove/diagram sightlines)
    // and only its east corner peeks into the bottom edge of S6a — it never covers Goodyear (2.2, 51).
    {
      const under = new THREE.Mesh(boxGeo(V(0.62, D0 + 0.7, 49.82), V(1.78, D0 + 0.72, 50.58), 0), MdoorIron);
      under.castShadow = true; under.receiveShadow = true; R.add(under);
      const benchMats = [MbenchA, MbenchB, MbenchC, MbenchB, MbenchA];
      for (let i = 0; i < 5; i++) {
        const z0 = 49.8 + i * 0.16, y1 = D0 + 0.78 + (i % 2 ? 0.003 : -0.002);
        const plank = new THREE.Mesh(boxGeo(V(0.6, D0 + 0.72, z0), V(1.8, y1, z0 + 0.152), 1), benchMats[i]);
        plank.castShadow = true; plank.receiveShadow = true; R.add(plank);
      }
      // aprons (front skirts) under the top: south + west, bench wood
      const apronS = new THREE.Mesh(boxGeo(V(0.6, D0 + 0.55, 49.8), V(1.8, D0 + 0.72, 49.86), 1), MbenchA);
      apronS.castShadow = true; R.add(apronS);
      const apronW = new THREE.Mesh(boxGeo(V(0.6, D0 + 0.55, 49.8), V(0.66, D0 + 0.72, 50.6), 1), MbenchB);
      apronW.castShadow = true; R.add(apronW);
      for (const [lx, lz] of [[0.7, 49.9], [1.7, 49.9], [0.7, 50.5], [1.7, 50.5]] as const) {
        const leg = new THREE.Mesh(boxGeo(V(lx - 0.04, D0, lz - 0.04), V(lx + 0.04, D0 + 0.72, lz + 0.04), 0), M.wood);
        leg.castShadow = true; R.add(leg);
      }
      const shelf = new THREE.Mesh(boxGeo(V(0.7, D0 + 0.25, 49.9), V(1.7, D0 + 0.29, 50.5), 0), M.wood);
      shelf.castShadow = true; R.add(shelf);
      for (const [sx, sz, yaw] of [[0.95, 50.05, 0.2], [1.25, 50.2, -0.15], [1.45, 50.35, 0.05]] as const) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.12), Mrubber);
        strip.position.set(sx, D0 + 0.8, sz); strip.rotation.y = yaw; strip.castShadow = true; R.add(strip);
      }
      const topSulfur = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), Msulfur);
      topSulfur.position.set(1.0, D0 + 0.82, 50.4); topSulfur.scale.y = 0.5; topSulfur.castShadow = true; R.add(topSulfur);
      // B4 §8 R3 #10: was (0.585, D0+0.635, 50.2), 0.7x0.15 — in the 9-frame S5c dolly push the stencil
      // drifted into the "JATUH" caption (caption zone: sx -0.35..0.35, sy -0.50..-0.75). Now at the
      // NORTH end of the west apron, lower + smaller (0.5x0.13): S5c projection sx 0.74, sy -0.50 —
      // clear of the caption by ~0.4 sx, fully inside the frame, still on the west face (S6a sees it).
      stencilPlane("KARET MENTAH", 0.585, D0 + 0.58, 50.35, 0.5, 0.13, -Math.PI / 2);
    }
    // ---- ladder leaning on the east wall (5.7, 54.5), 2.3 m tall: vertical texture in the
    // z 52-56 east cluster, background of S8a (~9 deg off-axis); out of S7a/S9a.
    for (const rz of [54.3, 54.75]) {
      const rail = new THREE.Mesh(beamBetween(V(5.45, D0, rz), V(5.92, D0 + 2.3, rz), 0.06), M.wood);
      rail.castShadow = true; R.add(rail);
    }
    for (const ry of [0.35, 0.8, 1.25, 1.7, 2.15]) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.45), M.wood);
      rung.position.set(5.45 + (ry / 2.3) * 0.47, D0 + ry, 54.52); rung.castShadow = true; R.add(rung);
    }
    // ---- bucket + broom at the west wall (z 52-56 cluster, S2a far-left edge only — the west
    // wall is out of S3a/S7a, so this is cheap edge density for the long S2a crane shot)
    {
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.3, 12), M.wood);
      bucket.position.set(-5.3, D0 + 0.15, 54.2); bucket.castShadow = true; R.add(bucket);
      const bring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.015, 6, 16), M.iron);
      bring.rotation.x = Math.PI / 2; bring.position.set(-5.3, D0 + 0.26, 54.2); R.add(bring);
      const broomStick = new THREE.Mesh(beamBetween(V(-5.35, D0 + 0.2, 54.35), V(-5.8, D0 + 1.4, 54.15), 0.035), M.wood);
      broomStick.castShadow = true; R.add(broomStick);
      const broomHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.05), M.wood);
      broomHead.position.set(-5.35, D0 + 0.12, 54.35); broomHead.rotation.z = 0.3; broomHead.castShadow = true; R.add(broomHead);
    }
    // ---- flower pops (Kenney flowers, 0.5 m): east at the rack base (S8a background colour)
    // and west at (-5.3, 53.0) for the S2a far-left edge
    for (const [fn, fx, fz] of [["flower_redA", 5.7, 51.9], ["flower_yellowA", 5.5, 52.1], ["flower_purpleA", 5.75, 51.6],
      ["flower_redA", -5.3, 53.0], ["flower_yellowA", -5.15, 53.3]] as const) {
      const fl = kitClone(kit, fn as string, 0.5);
      if (fl) { fl.position.set(fx as number, D0, fz as number); R.add(fl); }
    }
    // ---- rope coil (z 44-48 east cluster, shot-9 foreground): R7d-a — B4 §8 R3 #9
    // (4 cincin pipih BERTUMPUK + ekor) MASIH terbaca sebagai TUMPUKAN BAN di
    // f1361/f1381 R6: cincin-cincin konsentris yang ditumpuk vertikal = siluet
    // tumpukan ban, apa pun warnanya. Coil tali yang terbaca = SPIRAL DATAR
    // (seperti selang tergulung di dek): cincin-cincin konsentris BERBARING di
    // tanah + 2 lilitan lepas + ekor menjalar — TIDAK ADA tumpukan vertikal
    // sama sekali. Pusat + footprint SAMA (4.9, 48.2, r ~0,35); tinggi total
    // 0,06 m (dulu 0,34 m) — tidak mungkin lagi dikira ban, tidak menghalangi
    // apa pun (sinar S9b ke ban lewat 0,4 m di atasnya).
    {
      const Mrope = lam("rope", () => ({ color: "#b99a6a" }));
      const MropeDark = lam("ropeDark", () => ({ color: "#8a6f45" }));
      const MropeLight = lam("ropeLight", () => ({ color: "#c9a86a" }));
      const mats = [MropeLight, Mrope, MropeDark, Mrope];
      const radii = [0.32, 0.25, 0.18, 0.11];
      for (let i = 0; i < radii.length; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radii[i], 0.032, 8, 32), mats[i]);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(4.9, D0 + 0.032 + i * 0.008, 48.2);
        ring.castShadow = true; ring.receiveShadow = true; R.add(ring);
      }
      // 2 loose wraps: arcs slightly off-centre (lilitan yang tidak rapi = tali, bukan ban)
      for (const [rr, aa, ox, oz] of [[0.29, 2.2, 0.03, -0.02], [0.21, 1.8, -0.03, 0.03]] as const) {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(rr as number, 0.03, 8, 20, aa as number), MropeDark);
        arc.rotation.x = Math.PI / 2; arc.rotation.z = dj((rr as number) * 40) * 6;
        arc.position.set(4.9 + (ox as number), D0 + 0.07, 48.2 + (oz as number));
        arc.castShadow = true; R.add(arc);
      }
      // tail: rope snaking east along the ground (2 segments, slight bend) + frayed end
      const tailSeg = (x0: number, z0: number, x1: number, z1: number) => {
        const a = V(x0, D0 + 0.03, z0), b = V(x1, D0 + 0.03, z1);
        const seg = new THREE.Mesh(beamBetween(a, b, 0.03), Mrope);
        seg.castShadow = true; R.add(seg);
      };
      tailSeg(5.2, 48.3, 5.55, 48.15);
      tailSeg(5.55, 48.15, 5.8, 48.35);
      const fray = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), MropeLight);
      fray.position.set(5.82, D0 + 0.035, 48.36); fray.scale.set(1.4, 0.6, 1); R.add(fray);
    }

    // ---- R7d-c: S8b/S9b cobble foreground — jalan batu di setengah bawah frame
    // (~40-45%) terbaca KOSONG walau cobbleHD bertekstur: teksturnya mengulang
    // tiap ~1 m, jadi dari 5-8 m ia menyatu jadi beige datar. Dipecah dengan
    // VARIASI DATAR (disk tanah/lumut/oker) + RETAK (kotak tipis gelap) +
    // KERIKIL (gepeng <=0,06 m) + 2 prop kecil DI TEPI. Aturan: jalan tengah
    // (x -4..4, z 44-48) adalah sightline SEMUA shot 2-9 — TIDAK ADA objek
    // tegak di sana; semua scatter di sini DATAR (<=0,06 m) kecuali 2 prop
    // tepi (x +/-5,3, di zona prop jalan). Genangan jalanan (4,4,44,6) r0,28
    // dihindari (jarak >=0,6 m). Sinar ke kaki tokoh (z 48,6+) lewat >=0,5 m
    // di atas scatter ini — tidak ada oklusi.
    {
      const cobCols = ["#5f7038", "#6b4a2f", "#a08a58", "#8a8578", "#7a5230", "#937a4a"];
      const cobDiscs: [number, number, number, number][] = [
        [-2.5, 44.8, 0.45, 0], [-0.5, 45.2, 0.5, 1], [1.8, 44.6, 0.4, 2],
        [3.2, 45.4, 0.55, 3], [-3.4, 46.2, 0.5, 4], [0.6, 46.4, 0.45, 5],
        [2.6, 46.6, 0.5, 0], [-1.6, 46.8, 0.4, 1], [4.0, 46.0, 0.45, 2],
        [-0.8, 44.5, 0.35, 3],
      ];
      for (const [px, pz, pr, ci] of cobDiscs) {
        // R9-4 (W9B): ALL 10 discs get fieldPatchHD texture — the flat tan/olive discs read
        // as a plain tan ELLIPSE in S8b f1321 (discs (0.6,46.4)+(1.8,44.6), sx 0.08-0.55,
        // sy 0.88-1.0) and a tan BLOB in S9b f1361 (discs (4.0,46.0)+(3.2,45.4), left edge).
        // R8-5 proved the treatment on the (2.6,46.6) disc (v3 grass, PASSED); the other
        // discs get the matching variant (soil v0 / dry v2) instead of flat colour.
        // cobCols is kept for the pebbles below.
        const cobVar = [3, 0, 2, 0, 0, 2][ci];
        const pm = new THREE.Mesh(new THREE.CircleGeometry(pr, 12),
          lam("cobTex" + px + "_" + pz, () => ({ map: fieldPatchHD(cobVar) })));
        pm.rotation.x = -Math.PI / 2; pm.rotation.z = dj(px * 3 + pz) * 6;
        pm.position.set(px, D0 + 0.02, pz); pm.receiveShadow = true; R.add(pm);
      }
      // R8-5: flower + tuft cluster ON the (2.6,46.6) disc — 3 stemFlowers + 2 grass
      // tufts, all <=0.36 m. NOTE: this is an exception to the R7d-c "no upright object
      // in the street centre" rule, by the R8-5 brief itself — the clearance is what
      // the rule protects: S9b ray to the subjects' feet (z 48.6) passes D0+0.78 over
      // z 46.6, S9a ray D0+0.71 — the 0.36 m cluster clears by >=0.35 m, verified by
      // projection (solve-r8a3.mjs §5). Confirm in the R8 stills (S8b/S9a/S9b).
      // R9 (W9B): kit cups -> stemFlower (kit cones read as boxes; see stemFlower note).
      for (const [ci, fx, fz] of [[0, 2.4, 46.4], [1, 2.8, 46.8],
        [4, 2.6, 46.3]] as const)
        stemFlower(fx as number, fz as number, ci as number, (fx as number) * 10 + (fz as number));
      for (const [nm, x, z, s] of [["grass", 2.45, 46.7, 0.3], ["grass_large", 2.75, 46.45, 0.3]] as const) {
        const tuft = kitClone(kit, nm as string, s as number);
        if (tuft) { tuft.position.set(x as number, D0, z as number); tuft.rotation.y = dj(x as number + z as number) * 6; R.add(tuft); }
      }
      for (const [rx, rz, rl, rr] of [[-2.0, 45.6, 0.8, 0.5], [0.2, 45.8, 0.6, -0.4],
        [2.2, 45.0, 0.7, 1.1], [-3.0, 45.2, 0.6, 0.2], [1.2, 46.2, 0.9, -0.9],
        [3.6, 46.4, 0.5, 0.7], [-1.0, 46.0, 0.7, 1.4], [0.0, 44.9, 0.5, -0.2]] as const) {
        const cr = new THREE.Mesh(new THREE.BoxGeometry(rl as number, 0.02, 0.025),
          lam("cobCrack" + (rx as number), () => ({ color: "#2e2620" })));
        cr.position.set(rx as number, D0 + 0.025, rz as number);
        cr.rotation.y = rr as number; cr.receiveShadow = true; R.add(cr);
      }
      for (const [px, pz, pr, ci] of [[-2.8, 45.4, 0.08, 0], [-1.2, 45.0, 0.06, 1],
        [0.9, 45.6, 0.09, 2], [2.9, 44.9, 0.07, 0], [-3.6, 46.6, 0.08, 1],
        [1.5, 46.8, 0.06, 2], [3.9, 45.8, 0.09, 0], [-0.2, 46.6, 0.07, 1],
        [2.0, 46.2, 0.06, 2], [-2.2, 46.4, 0.08, 0], [0.4, 44.7, 0.06, 1],
        [3.3, 45.9, 0.07, 2]] as const) {
        const pb = new THREE.Mesh(new THREE.SphereGeometry(pr as number, 8, 6),
          lam("cobPeb" + (px as number) + "_" + (pz as number), () => ({ color: cobCols[(ci as number) % 6] })));
        pb.position.set(px as number, D0 + 0.02, pz as number);
        pb.scale.y = 0.55; pb.rotation.y = dj((px as number) * 7 + (pz as number)) * 3;
        pb.castShadow = true; pb.receiveShadow = true; R.add(pb);
      }
      // 2 prop kecil DI TEPI (zona prop x +/-5,2..5,8): tumpukan jerami mini di
      // mulut jalan timur + papan patah gepeng di tepi barat — keduanya rendah
      // (<=0,30 m) + di luar sinar ke subjek. Jerami (5,3,45,1) r0,18: HANYA
      // bersentuhan dengan tong (4,9,44,8) — TIDAK menembus bak gerobak
      // (muka barat x=5,53; jerami maks x 5,48). S9a: jerami 0,1 m dari sumbu
      // kamera, 7 m jauhnya = prop foreground bawah-tengah, bukan oklusi;
      // S8b/S9b: keduanya di tepi/out frame.
      const strawPile = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 10),
        lam("cobStraw", () => ({ map: strawHD() })));
      strawPile.position.set(5.3, D0 + 0.15, 45.1); strawPile.castShadow = true; R.add(strawPile);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.12), M.wood);
      plank.position.set(-5.2, D0 + 0.02, 45.3); plank.rotation.y = 0.7;
      plank.castShadow = true; plank.receiveShadow = true; R.add(plank);
    }

    // water: its own mesh so the ripples can drift
    // river: depression-angle gradient + sparse marks (textures.md 5.2 #4), sun visibility captured for the bridge shadow
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 },
    };
    const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff });
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    waterM.customProgramCacheKey = () => "river1";
    const wm = new THREE.Mesh(quadUp(-900, 900, -30, 30, 1, 1, -D0), waterM);
    wm.receiveShadow = true;
    R.add(wm);

    // ---- bridge (dynamic) ----
    this.deckTop = new THREE.BufferGeometry();
    this.deckTop.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NZ * 2 * 3), 3));
    this.deckTop.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(NZ * 2 * 3), 3));
    this.deckTop.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(ZS.flatMap((z) => [0, z / 2, 2.5, z / 2])), 2));
    const ti: number[] = [];
    for (let j = 0; j < NZ - 1; j++) { const a = j * 2, c = j * 2 + 1, d = (j + 1) * 2, e = (j + 1) * 2 + 1; ti.push(a, d, e, a, e, c); }
    this.deckTop.setIndex(ti);
    this.deckSide = new THREE.BufferGeometry();
    this.deckSide.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NZ * 6 * 3), 3));
    const sn: number[] = [], su: number[] = [], si: number[] = [];
    ZS.forEach((z) => { sn.push(-1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, -1, 0, 0, -1, 0); su.push(z / 3, 0, z / 3, 0.3, z / 3, 0, z / 3, 0.3, z / 3, 0, z / 3, 1.2); });
    for (let j = 0; j < NZ - 1; j++) {
      const A = (k: number) => j * 6 + k, B = (k: number) => (j + 1) * 6 + k;
      si.push(A(0), A(1), B(1), A(0), B(1), B(0), A(2), B(2), B(3), A(2), B(3), A(3), A(4), A(5), B(5), A(4), B(5), B(4));
    }
    this.deckSide.setAttribute("normal", new THREE.Float32BufferAttribute(sn, 3));
    this.deckSide.setAttribute("uv", new THREE.Float32BufferAttribute(su, 2));
    this.deckSide.setIndex(si);
    const deckM = lam("planksHD", () => ({ map: planksHD() })), sideM = lam("deckSide", () => ({ map: beamHD() }));
    for (const mm of [deckM, sideM]) if (mm.map) { mm.map.anisotropy = 16; mm.map.needsUpdate = true; }
    for (const [g, m] of [[this.deckTop, deckM], [this.deckSide, sideM]] as const) {
      const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; R.add(mesh);
    }
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const im = new THREE.InstancedMesh(g, m, n); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; R.add(im); return im;
    };
    this.posts = inst(new THREE.BoxGeometry(0.11, 1.12, 0.11).translate(0, 0.56, 0), M.wood, POSTS.length * 2);
    this.ribs = inst(new THREE.BoxGeometry(5.7, 0.26, 0.24), M.wood, POSTS.length);
    const chainM = twoTone(lam("chainHD", () => ({ map: rep(chainHD(), 1, 1), side: THREE.DoubleSide })) as THREE.MeshLambertMaterial, 0.15);
    chainM.color.set("#8c847c"); // dark iron: darker, warm-greyed multiplier on the painted links
    this.hangers = inst(new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, 0.5, 0), M.iron, HANG.length * 2);
    const pen = new THREE.BufferGeometry();
    pen.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.17, 0, 0, 0.17, 0, -0.42, 0], 3));
    pen.computeVertexNormals();
    this.bunting = inst(pen, lam("pennant", () => ({ side: THREE.DoubleSide })), FLAGS.length * 2);
    const cols = ["#d23b3b", "#f3d35a", "#3f6fb5", "#f7f1e1", "#2f8a4f"].map((c) => new THREE.Color(c));
    for (let i = 0; i < FLAGS.length * 2; i++) this.bunting.setColorAt(i, cols[i % 5]);
    for (const [w, h] of [[0.1, 0.1], [0.07, 0.07], [0.1, 0.1], [0.07, 0.07]]) { const s = new Strand(NZ, w, h, M.wood, 3); this.rails.push(s); R.add(s.mesh); }
    for (let i = 0; i < 2; i++) { const s = new Strand(CZ.length, 0.14, 0.3, chainM, 2); this.chains.push(s); R.add(s.mesh); }
    for (let i = 0; i < 4; i++) { const s = new Strand(18, 0.14, 0.3, chainM, 2); this.stays.push(s); R.add(s.mesh); }
    const half = new THREE.CylinderGeometry(0.075, 0.075, 0.31, 10); half.rotateZ(Math.PI / 2);
    this.boltA = new THREE.Mesh(half, M.steel); this.boltB = new THREE.Mesh(half, M.steel);
    const eyeG = new THREE.TorusGeometry(0.17, 0.05, 8, 18); eyeG.rotateY(Math.PI / 2);
    this.eye = new THREE.Mesh(eyeG, M.steel);
    for (const m of [this.boltA, this.boltB, this.eye]) { m.castShadow = true; R.add(m); }
    const flagM = lam("flagM", () => ({ map: flagTex(), side: THREE.DoubleSide }));
    for (const zc of [-27, 27]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0, 12, 1), flagM);
      f.position.set(0, 20.75, zc); f.castShadow = true; f.frustumCulled = false;
      this.flags.push(f); R.add(f);
    }
    // chimney smoke (karet-ban: the third source is the stove pipe)
    const smokeT = smokeTex();
    for (const [top, n] of [[[-22, D0 + 30.6, -77], 7], [[-80, D0 + 24.6, 93], 6], [[3.2, D0 + 2.5, 52.5], 5]] as const)
      for (let k = 0; k < n; k++) {
        // B2 §8: MeshBasicMaterial (unlit, renders its own near-white colour) instead of Lambert — the old
      // Lambert grey at 0.85 opacity was the dark "cloud" in every street frame. The smoke stays thin steam.
      const mat = new THREE.MeshBasicMaterial({ map: smokeT, transparent: true, depthWrite: false });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.layers.set(NOINK);
        this.smoke.push({ m, mat, top: top as unknown as V3, k: k / n }); R.add(m);
      }
    // the new rule's sign (shots 14-15)
    // unlit painted face: lit by the side sun it went grey-blue and the pictogram could not be read
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.04), new THREE.MeshBasicMaterial({ map: ctex("sign", 700, 520, (g) => fxSign(new Pen(g))), alphaTest: 0.5, color: 0xe6e6e6 }));
    board.layers.set(NOINK);
    board.position.set(SIGN_AT[0], D0 + 1.62, SIGN_AT[2] - 0.04); board.rotation.y = Math.PI;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.46, 1.1, 0.06), M.wood); back.position.set(SIGN_AT[0], D0 + 1.62, SIGN_AT[2] + 0.0);
    this.sign.add(board, back);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.15, 0.12), M.wood); p.position.set(SIGN_AT[0] + s * 0.52, D0 + 1.07, SIGN_AT[2] + 0.07); this.sign.add(p); }
    this.sign.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    R.add(this.sign);
    this.swing = new Actor(R, swingGeo);
    // the CAM agent's near framing objects: built once, never passed through the sight-line filter, toggled per frame
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      if (fg.kit === "lantern") detailLantern(o); // B2 §8: bands + finial + base on the foreground lanterns too
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  /** camera-relative sun, frozen per shot: the shot's mean view direction turned by az toward screen right, lifted by el */
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const ss = s as ShotDef & { sunAz?: number; sunEl?: number };
    const az = THREE.MathUtils.degToRad(ss.sunAz ?? L.az), el = THREE.MathUtils.degToRad(ss.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az); // screen right = (-fz, fx)
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), b = bridgeState(id, t), L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK); // sky, clouds, smoke and sun sprites live on the no-ink layer but are still rendered
    // ---- light rig (lighting.md 9.4): camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30); // el 7: 2 m cards throw ~16 m shadows, houses much longer
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0; // not used by the two-tone shading
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog (colour = horizon colour, linear fogNear -> fogFar), sun disc + halo, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.visible = s.light !== "night";
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    // ---- river colours (on-screen targets, tone-map-inverted) ----
    const W = this.WU, wc = K.water;
    untone(wc.near, W.wNearC.value); untone(wc.mid, W.wMidC.value); untone(wc.far, W.wFarC.value);
    untone(wc.crest, W.wCrest.value); untone(wc.trough, W.wTrough.value); untone(wc.glint, W.wGlint.value);
    W.wShade.value.set(...wc.shade); W.wTime.value = t;
    // ---- foreground framing objects: inside their frames AND their own shot (so a crossfade layer never shows them) ----
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;
    // ---- bridge ----
    this.poseBridge(b, t, tau, id);
    this.sign.visible = id >= 14;
    // potato field: bushes vanish in shot 9 (looted empty), sprouts appear only in shot 10 (the twist)
    for (const o of this.fieldBushes) o.visible = id !== 9;
    for (const o of this.sprouts) o.visible = id === 10;
    for (const sm of this.smoke) {
      const u = (t * 0.11 + sm.k) % 1, sz = 2 + u * 5; // B2 §8: smaller (was 3+9u, max 12 m)
      sm.m.position.set(sm.top[0] - u * 8, sm.top[1] + u * 10 + u * u * 3, sm.top[2] + u * 3); // drift 8 m west (was 18)
      sm.m.scale.set(sz, sz, 1); sm.m.quaternion.copy(cam.quaternion);
      sm.mat.opacity = 0.32 * (1 - u) ** 1.2; // thin steam (was 0.85 smog)
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, b, { pos: cam.position, right });
    // (karet-ban: no bridge snap/splash/creak — the stove heat burst lives in cast.ts stage(), shot 5)
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (p.geo !== "swing" && !this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = p.geo === "swing" ? this.swing : this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint); // legacy emissive card until the CHAR agent's cardShade lands
      a.mesh.castShadow = p.geo === "swing" ? true : L.actorShadow; // day: soft contact blobs instead (CHAR agent)
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    if (!used.includes(this.swing)) this.swing.mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    return focus;
  }

  private poseBridge(b: BridgeState, t: number, tau: number, id: number) {
    const dy = ZS.map((z) => deckY(z, b));
    const top = this.deckTop.attributes.position.array as Float32Array, tn = this.deckTop.attributes.normal.array as Float32Array;
    const side = this.deckSide.attributes.position.array as Float32Array;
    for (let j = 0; j < NZ; j++) {
      const z = ZS[j], y = dy[j], slope = (dy[Math.min(NZ - 1, j + 1)] - dy[Math.max(0, j - 1)]) / ((Math.min(NZ - 1, j + 1) - Math.max(0, j - 1)) * 0.5);
      const nl = Math.hypot(1, slope);
      top.set([-2.5, y, z, 2.5, y, z], j * 6);
      tn.set([0, 1 / nl, -slope / nl, 0, 1 / nl, -slope / nl], j * 6);
      side.set([-2.5, y, z, -2.5, y - 0.45, z, 2.5, y, z, 2.5, y - 0.45, z, -2.5, y - 0.45, z, 2.5, y - 0.45, z], j * 18);
    }
    this.deckTop.attributes.position.needsUpdate = true; this.deckTop.attributes.normal.needsUpdate = true;
    this.deckSide.attributes.position.needsUpdate = true;
    const q = new THREE.Quaternion(), one = V(1, 1, 1), pos = V(0, 0, 0), scl = V(1, 1, 1);
    POSTS.forEach((z, k) => {
      const y = deckY(z, b);
      for (const [i, x] of [[0, -2.42], [1, 2.42]] as const) this.posts.setMatrixAt(k * 2 + i, this.m4.compose(pos.set(x, y, z), q, one));
      this.ribs.setMatrixAt(k, this.m4.compose(pos.set(0, y - 0.58, z), q, one));
    });
    this.posts.instanceMatrix.needsUpdate = true; this.ribs.instanceMatrix.needsUpdate = true;
    [[-2.42, 1.08], [-2.42, 0.6], [2.42, 1.08], [2.42, 0.6]].forEach(([x, h], i) => this.rails[i].set(ZS.map((z, j) => V(x, dy[j] + h, z))));
    [-2.7, 2.7].forEach((x, i) => this.chains[i].set(CZ.map((z) => V(x, chainY(z, b), z))));
    HANG.forEach((z, k) => {
      const base = deckY(z, b), up = Math.max(0.01, chainY(z, b) - base);
      for (const [i, x] of [[0, -2.62], [1, 2.62]] as const) this.hangers.setMatrixAt(k * 2 + i, this.m4.compose(pos.set(x, base, z), q, scl.set(1, up, 1)));
    });
    this.hangers.instanceMatrix.needsUpdate = true;
    // no pennants where the intact chain hangs below 3.3 m over the planks (mid-span): from the side cameras they
    // cover the shakos. Decided on the intact catenary so none pop in or out while the chain falls.
    FLAGS.forEach((z, k) => {
      const s = catY(z) - D0 > 3.3 ? 1 : 0;
      for (const [i, x] of [[0, -2.78], [1, 2.78]] as const) this.bunting.setMatrixAt(k * 2 + i, this.m4.compose(pos.set(x, chainY(z, b) - 0.1, z), q, scl.set(s, s, s)));
    });
    this.bunting.instanceMatrix.needsUpdate = true;
    // backstays: far pair intact; near pair drapes over the wall when the end drops; near-left one snaps first
    const sag = (a: THREE.Vector3, e: THREE.Vector3, n: number, dip: number) =>
      Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return a.clone().lerp(e, u).add(V(0, -dip * 4 * u * (1 - u), 0)); });
    const drape = (a: THREE.Vector3, x: number, e: THREE.Vector3, n: number) => {
      const w = V(x, D0 + 0.12, -30.1), h = Math.floor(n / 2);
      return Array.from({ length: n }, (_, i) => {
        if (i < h) { const u = i / h; return V(a.x + (w.x - a.x) * u, a.y + (w.y - a.y) * u * u, a.z + (w.z - a.z) * u); }
        const u = (i - h) / (n - 1 - h);
        return V(w.x + (e.x - w.x) * u, D0 + 0.12 + (e.y - D0 - 0.12) * u ** 3, w.z + (e.z - w.z) * u);
      });
    };
    const blend = (a: THREE.Vector3[], c: THREE.Vector3[], k: number) => a.map((p, i) => p.clone().lerp(c[i], k));
    const n = 18, kd = smooth(b.drop);
    this.stays[2].set(sag(V(-2.7, TOP, 27), V(-2.7, D0 + 0.86, 37), n, 0.5));
    this.stays[3].set(sag(V(2.7, TOP, 27), V(2.7, D0 + 0.86, 37), n, 0.5));
    const endR = V(2.7, D0 + 0.86, -37);
    this.stays[1].set(blend(sag(V(2.7, TOP, -27), endR, n, 0.5), drape(V(2.7, chainY(-27, b), -27), 2.7, endR, n), kd));
    const jerk = id === 8 && b.snap === 0 ? 0.06 * b.bounce : 0; // the bolt jerks with every footfall before it goes
    const e = V(...snapEnd(b.snap)).add(V(0, 0.24 + 0.4 * jerk, jerk));
    const whip = sag(V(-2.7, TOP, -27), e, n, b.snap > 0 ? 0.25 + 0.6 * Math.sin(Math.min(1, b.snap) * Math.PI) : 0.5);
    const fallenEnd = e.clone().lerp(V(-3.3, D0 + 0.12, -33.2), kd);
    this.stays[0].set(blend(whip, drape(V(-2.7, chainY(-27, b), -27), -2.9, fallenEnd, n), kd));
    this.eye.position.copy(b.drop > 0 ? fallenEnd : e);
    // the bolt: whole until it snaps, then two halves fly off and land on the bank
    const ts = id === 15 || b.snap === 0 ? -1 : Math.max(0, (id >= 9 ? 9 : tau - SNAP));
    if (ts < 0) {
      this.boltA.position.set(BOLT[0] - 0.155, BOLT[1] + 0.4 * jerk, BOLT[2] + jerk); this.boltB.position.set(BOLT[0] + 0.155, BOLT[1] + 0.4 * jerk, BOLT[2] + jerk);
      this.boltA.rotation.set(0, 0, 0); this.boltB.rotation.set(0, 0, 0);
      this.eye.position.copy(e);
    } else {
      for (const [m, vx, vy, vz, sp] of [[this.boltA, -2.4, 4.4, 1.1, 17], [this.boltB, 2.1, 3.7, -0.9, -14]] as const) {
        const tl = Math.min(ts, (vy + Math.sqrt(vy * vy + 2 * 9.8 * (BOLT[1] - D0 - 0.08))) / 9.8);
        m.position.set(BOLT[0] + vx * tl + (vx > 0 ? 0.155 : -0.155), BOLT[1] + vy * tl - 4.9 * tl * tl, BOLT[2] + vz * tl);
        m.rotation.set(sp * tl * 0.4, sp * tl, 0);
      }
    }
    // tower flags waving
    for (const fl of this.flags) {
      const p = fl.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const u = (i % 13) / 12, y = i < 13 ? 0.5 : -0.5;
        p.setXYZ(i, -u * 1.7, y + 0.05 * u * Math.sin(t * 4 - u * 3), 0.24 * u * Math.sin(t * 5.5 - u * 5 + fl.position.z));
      }
      p.needsUpdate = true;
    }
  }
}

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));       // depression angle of the view ray
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);         // 1 at the horizon .. 0 at 24 deg down
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.35 * wTime, 0.0);           // slow river along +x
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;`;

const swingGeo = (() => { const g = new THREE.PlaneGeometry(700 * SU_SWING, 2300 * SU_SWING); g.translate(0, -(1150 - 20) * SU_SWING, 0); return g; })();
/** horizontal quad facing up at height D0 + dy covering x0..x1, z0..z1 (z0 < z1) */
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
/** embankment wall from the river bed to the bank top at z, facing +z (dir 1) or -z (dir -1) */
function wallQuad(x0: number, x1: number, z: number, dir: number) {
  const g = new THREE.BufferGeometry(), y0 = -0.6, y1 = D0;
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 0, dir]).flat(), 3));
  const u = Math.abs(x1 - x0) / 4, v = (y1 - y0) / 4;
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
