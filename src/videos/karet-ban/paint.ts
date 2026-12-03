// Hand-painted look textures drawn on canvases (cached): grass, cobbles, stone courses, deck planks, water,
// river bed, roof tiles, bricks, plaster facades with windows/doors/timber frames, iron chain links.
import * as THREE from "three";

export const rng = (seed: number) => {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
};
const cache = new Map<string, THREE.CanvasTexture>();
export const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void) => {
  let t = cache.get(key);
  if (!t) {
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    draw(cv.getContext("2d")!, rng(key.length * 131 + key.charCodeAt(0)));
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    cache.set(key, t);
  }
  return t;
};
/** clone with its own repeat */
export const rep = (t: THREE.Texture, x: number, y: number) => {
  const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c;
};
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length) % a.length];
const INKL = "rgba(40,30,40,0.85)";
const _jc = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
/** per-tile colour jitter in sRGB HSL: lightness x(1 +- dv), hue +- dh degrees, saturation x(1 +- ds) -> css hex.
 *  (MAT pass: reviewer saw tiled brick / cobbles / blocks; about +-10 % per tile breaks the repetition) */
export const jit = (r: () => number, hex: string, dv = 0.1, dh = 5, ds = 0.15) => {
  _jc.set(hex).getHSL(_hsl);
  const k = (a: number) => 1 + (r() * 2 - 1) * a;
  _jc.setHSL((_hsl.h + ((r() * 2 - 1) * dh) / 360 + 1) % 1, Math.min(1, _hsl.s * k(ds)), Math.min(0.97, _hsl.l * k(dv)));
  return "#" + _jc.getHexString();
};

export const grass = () => ctex("grass", 512, 512, (g, r) => {
  g.fillStyle = "#79b950"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) { g.fillStyle = pick(r, ["rgba(96,160,60,.35)", "rgba(140,205,95,.3)"]); g.beginPath(); g.ellipse(r() * 512, r() * 512, 30 + r() * 60, 18 + r() * 30, r() * 3, 0, 7); g.fill(); }
  g.lineCap = "round";
  for (let i = 0; i < 2600; i++) {
    const x = r() * 512, y = r() * 512, l = 5 + r() * 8;
    g.strokeStyle = pick(r, ["#5f9c3d", "#8fcc5f", "#6aa844", "#9ad46a"]); g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - l); g.stroke();
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = pick(r, ["#fff7d0", "#ffe066", "#ffb3c8"]); g.beginPath(); g.arc(r() * 512, r() * 512, 3, 0, 7); g.fill(); }
});

export const cobble = () => ctex("cobble", 512, 512, (g, r) => {
  g.fillStyle = "#8f7b5c"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const cx = x * 32 + 16 + (y % 2) * 16 + (r() - 0.5) * 6, cy = y * 32 + 16 + (r() - 0.5) * 6;
    g.fillStyle = pick(r, ["#cbb68f", "#bfa982", "#d6c39c", "#b49f79"]);
    g.strokeStyle = "rgba(70,55,40,.8)"; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(cx % 512, cy, 13 + r() * 2, 12 + r() * 2, r(), 0, 7); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.ellipse((cx % 512) - 4, cy - 4, 5, 3, 0, 0, 7); g.fill();
  }
});

export const stone = (key = "stone", cols = ["#cbbfa6", "#bdb197", "#d4c8ae", "#b3a88f"]) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = "#5d5446"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    let x = row % 2 ? -60 : 0;
    while (x < 512) {
      const w = 90 + r() * 70;
      g.fillStyle = pick(r, cols);
      g.fillRect(x + 3, row * 64 + 3, w - 6, 58);
      g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 3, row * 64 + 3, w - 6, 8);
      g.fillStyle = "rgba(0,0,0,.08)"; for (let k = 0; k < 6; k++) g.fillRect(x + 6 + r() * (w - 16), row * 64 + 10 + r() * 44, 4, 3);
      x += w;
    }
  }
});

export const planks = () => ctex("planks", 512, 512, (g, r) => {
  for (let i = 0; i < 16; i++) {
    g.fillStyle = pick(r, ["#c68a52", "#b97c46", "#d39a5f", "#bf8550"]);
    g.fillRect(0, i * 32, 512, 32);
    g.strokeStyle = "rgba(120,70,35,.35)"; g.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const y = i * 32 + 6 + r() * 20; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + 4, 340, y - 4, 512, y + (r() - 0.5) * 4); g.stroke(); }
    g.fillStyle = "#4a2f1c"; g.fillRect(0, i * 32, 512, 3);
    const cut = r() * 512; g.fillRect(cut, i * 32, 3, 32);
    g.fillStyle = "#3b2618"; for (const x of [20, 492]) { g.beginPath(); g.arc(x, i * 32 + 16, 2.5, 0, 7); g.fill(); }
  }
});

export const beam = () => ctex("beam", 256, 256, (g, r) => {
  // B2 §8: grain diperkuat (alpha .16 -> .30, 22 -> 30 garis + 8 garis terang) — beam() lama terlalu
  // pucat sehingga kayu M.wood nyaris datar; M.wood TERVERIFIKASI memakai beam() (tekstur kayu), BUKAN stoneHD.
  g.fillStyle = "#b07a42"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(85,48,20,.38)"; g.lineWidth = 2.5;
  for (let i = 0; i < 36; i++) { const y = r() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(90, y + 5, 170, y - 5, 256, y); g.stroke(); }
  g.strokeStyle = "rgba(255,225,180,.32)"; g.lineWidth = 2;
  for (let i = 0; i < 8; i++) { const y = r() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(90, y - 4, 170, y + 4, 256, y); g.stroke(); }
  for (let i = 0; i < 3; i++) { // R7d-paint (e): knots — the flat brown beam band behind Dunlop's hat
    // (f1391, ~8% of frame) has no internal mark at all; a knot ring breaks it at any distance.
    const kx = 30 + r() * 196, ky = 30 + r() * 196;
    g.strokeStyle = "rgba(70,32,10,0.5)"; g.lineWidth = 2;
    g.beginPath(); g.ellipse(kx, ky, 10, 6, 0, 0, TAU); g.stroke();
    g.fillStyle = "rgba(150,88,38,0.3)"; g.beginPath(); g.ellipse(kx, ky, 5, 3, 0, 0, TAU); g.fill();
  }
});

export const water = () => ctex("water", 512, 512, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#3d92da"); gr.addColorStop(0.5, "#3487d0"); gr.addColorStop(1, "#3d92da");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.lineCap = "round";
  for (let i = 0; i < 90; i++) {
    const x = r() * 512, y = r() * 512, l = 30 + r() * 70;
    g.strokeStyle = pick(r, ["rgba(140,205,245,.55)", "rgba(110,185,240,.5)", "rgba(220,245,255,.55)"]); g.lineWidth = 3 + r() * 3;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 6, x + l, y); g.stroke();
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(r() * 512, r() * 512, 6 + r() * 8, 2); }
});

export const bed = () => ctex("bed", 512, 512, (g, r) => {
  g.fillStyle = "#a88f62"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { g.fillStyle = pick(r, ["#8f7a52", "#bca37a", "#9c8a66", "#7d6c4c"]); g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 9, 3 + r() * 6, r() * 3, 0, 7); g.fill(); }
});

export const roof = (col: string) => ctex("roof" + col, 512, 512, (g, r) => {
  g.fillStyle = "#3b2a2a"; g.fillRect(0, 0, 512, 512);
  const base = new THREE.Color(col);
  for (let row = 0; row < 16; row++) for (let i = -1; i < 9; i++) {
    const x = i * 64 + (row % 2) * 32, y = row * 32, c = base.clone().offsetHSL(0, 0, (r() - 0.5) * 0.08);
    g.fillStyle = `#${c.getHexString()}`; g.strokeStyle = INKL; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 62, y); g.lineTo(x + 62, y + 22); g.quadraticCurveTo(x + 32, y + 36, x + 2, y + 22); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 6, y + 3, 50, 5);
  }
});

/** MAT round 3: brick colour with strong per-brick value variation (lightness +-24 %), plus ~1 in 8 dark clinker
 *  and ~1 in 10 pale, sun-bleached bricks, so a wall reads as hand-laid bricks rather than a flat red print */
const brickCol = (r: () => number) => {
  const c = jit(r, pick(r, ["#c0583a", "#b44f35", "#c8643f", "#a94a33", "#cf6e45", "#b9603f"]), 0.24, 6, 0.15), u = r();
  return u < 0.12 ? dim(c, 0.68) : u > 0.9 ? dim(c, 1.22) : c;
};
/** scale the HSL lightness of a hex colour */
const dim = (hex: string, k: number) => {
  _jc.set(hex).getHSL(_hsl);
  _jc.setHSL(_hsl.h, _hsl.s, Math.min(0.92, _hsl.l * k));
  return "#" + _jc.getHexString();
};
export const brick = () => ctex("brick", 512, 512, (g, r) => {
  g.fillStyle = "#e6d3b3"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) for (let i = 0; i < 8; i++) {
    const c = brickCol(r);
    const x = i * 64 + (row % 2) * 32 + 2, y = row * 32 + 2;
    for (const ox of [0, -512]) { // seamless in x
      g.fillStyle = c; g.fillRect(x + ox, y, 60, 28);
      g.fillStyle = "rgba(255,235,210,0.16)"; g.fillRect(x + ox + 2, y, 56, 3); // light top lip
      g.fillStyle = "rgba(70,30,20,0.14)"; g.fillRect(x + ox + 2, y + 25, 56, 3);
    }
  }
  for (let i = 0; i < 9; i++) { // sparse soot / weathering blotches
    const x = r() * 512, y = r() * 512, rad = 30 + r() * 70;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      g.save(); g.translate(x + ox, y + oy); g.scale(1.3, 1);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
      gr.addColorStop(0, "rgba(70,45,35,0.13)"); gr.addColorStop(1, "rgba(70,45,35,0)");
      g.fillStyle = gr; g.fillRect(-rad, -rad, 2 * rad, 2 * rad); g.restore();
    }
  }
});

export const chainTex = () => ctex("chain", 128, 512, (g) => {
  g.fillStyle = "#2c2f36"; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 8; i++) {
    g.strokeStyle = "#565c66"; g.lineWidth = 14;
    g.beginPath(); g.ellipse(64, i * 64 + 32, 34, 26, 0, 0, 7); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 4;
    g.beginPath(); g.ellipse(64, i * 64 + 32, 34, 26, 0, 3.6, 5.4); g.stroke();
  }
});

/** plaster/brick facade, w x h metres at 48 px/m: floors of shuttered windows, optional door + timber frame */
export const facade = (key: string, wm: number, hm: number, o: { wall: string; shutter: string; door?: boolean; timber?: boolean; brick?: boolean }) =>
  ctex("fac" + key, Math.round(wm * 48), Math.round(hm * 48), (g, r) => {
    const W = Math.round(wm * 48), H = Math.round(hm * 48);
    if (o.brick) { g.fillStyle = g.createPattern(brick().image as HTMLCanvasElement, "repeat")!; g.fillRect(0, 0, W, H); }
    else {
      g.fillStyle = o.wall; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},.05)`; g.beginPath(); g.ellipse(r() * W, r() * H, 20 + r() * 40, 10 + r() * 20, 0, 0, 7); g.fill(); }
    }
    const floors = Math.max(1, Math.floor(hm / 2.8));
    if (o.timber) {
      g.fillStyle = "#5b3a24";
      g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H); g.fillRect(0, 0, W, 10);
      for (let fl = 1; fl < floors; fl++) g.fillRect(0, H - fl * 2.8 * 48 - 5, W, 10);
    }
    g.fillStyle = "rgba(60,45,40,.35)"; g.fillRect(0, H - 22, W, 22);
    const nWin = Math.max(1, Math.floor(wm / 2.2));
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < nWin; i++) {
      const cx = ((i + 0.5) * W) / nWin, by = H - fl * 2.8 * 48 - 0.9 * 48;
      if (o.door && fl === 0 && i === Math.floor(nWin / 2)) {
        const dw = 1.1 * 48, dh = 2.1 * 48;
        g.fillStyle = "#7a4a2c"; g.strokeStyle = INKL; g.lineWidth = 3;
        g.beginPath(); g.moveTo(cx - dw / 2, H); g.lineTo(cx - dw / 2, H - dh + dw / 2); g.arc(cx, H - dh + dw / 2, dw / 2, Math.PI, 0); g.lineTo(cx + dw / 2, H); g.fill(); g.stroke();
        g.fillStyle = "#e8c45a"; g.beginPath(); g.arc(cx + dw / 3, H - dh / 2, 3.5, 0, 7); g.fill();
        continue;
      }
      const ww = 0.9 * 48, wh = 1.3 * 48, x0 = cx - ww / 2, y0 = by - wh;
      g.fillStyle = o.shutter; g.strokeStyle = INKL; g.lineWidth = 2.5;
      for (const sx of [x0 - ww / 2 - 2, x0 + ww + 2]) { g.fillRect(sx, y0, ww / 2, wh); g.strokeRect(sx, y0, ww / 2, wh); }
      g.fillStyle = "#f4efe2"; g.fillRect(x0 - 4, y0 - 4, ww + 8, wh + 8);
      const gg = g.createLinearGradient(x0, y0, x0 + ww, y0 + wh); gg.addColorStop(0, "#8fd0f5"); gg.addColorStop(1, "#3f7fc0");
      g.fillStyle = gg; g.fillRect(x0, y0, ww, wh);
      g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.moveTo(x0 + 6, y0 + wh * 0.55); g.lineTo(x0 + ww * 0.55, y0 + 6); g.lineTo(x0 + ww * 0.75, y0 + 6); g.lineTo(x0 + 6, y0 + wh * 0.8); g.fill();
      g.fillStyle = "#f4efe2"; g.fillRect(cx - 2, y0, 4, wh); g.fillRect(x0, y0 + wh / 2 - 2, ww, 4);
      g.strokeRect(x0 - 4, y0 - 4, ww + 8, wh + 8);
      g.fillStyle = "#e6dccb"; g.fillRect(x0 - 8, by, ww + 16, 7); g.strokeRect(x0 - 8, by, ww + 16, 7);
    }
  });

// ---------------- HD painters (textures.md 5.1, from compare/textures/proto/paint_recipe.ts) ----------------
type R = () => number;
type G = CanvasRenderingContext2D;
const U = (r: R, a: number, b: number) => a + (b - a) * r();
const TAU = Math.PI * 2;

/** run fn at x and again one tile over when [x, x + w] crosses the left / right edge (seamless repeat in x) */
const wrapX = (W: number, x: number, w: number, fn: (x: number) => void) => {
  fn(x);
  if (x + w > W) fn(x - W);
  if (x < 0) fn(x + W);
};
/** same for a scattered mark of radius rad, in x and y */
const wrap2 = (W: number, H: number, x: number, y: number, rad: number, fn: (x: number, y: number) => void) => {
  for (const ox of [0, -W, W]) for (const oy of [0, -H, H]) {
    const X = x + ox, Y = y + oy;
    if (X + rad > 0 && X - rad < W && Y + rad > 0 && Y - rad < H) fn(X, Y);
  }
};
/** rounded-rectangle path */
const rr = (g: G, x: number, y: number, w: number, h: number, k: number) => {
  k = Math.max(0, Math.min(k, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k); g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k); g.arcTo(x, y, x + w, y, k);
  g.closePath();
};
/** soft elliptical blotch (radial gradient) stretched sx along x */
const blotch = (g: G, x: number, y: number, rad: number, sx: number, rgb: string, a: number) => {
  g.save(); g.translate(x, y); g.scale(sx, 1);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(-rad, -rad, rad * 2, rad * 2);
  g.restore();
};
/** long, soft wood-grain stroke along +x; random offsets drawn once so the wrapped copy matches */
const grain = (g: G, r: R, W: number, x: number, y: number, len: number, amp: number, lw: number, col: string) => {
  const n = Math.max(2, Math.round(len / 180));
  const dy = Array.from({ length: n + 1 }, () => (r() - 0.5) * 2 * amp);
  wrapX(W, x, len, (xx) => {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = "round";
    g.beginPath(); g.moveTo(xx, y + dy[0]);
    for (let i = 1; i <= n; i++) {
      const x1 = xx + (len * i) / n;
      g.quadraticCurveTo(x1 - len / n / 2, y + (dy[i - 1] + dy[i]) / 2 + (i % 2 ? 0.3 : -0.3) * amp, x1, y + dy[i]);
    }
    g.stroke();
  });
};
/** nail / bolt head with a small painted glint (ref: dark dots with a white catch-light) */
const nail = (g: G, x: number, y: number, rad: number, col = "#3a2212") => {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  g.fillStyle = "rgba(255,240,215,0.55)"; g.beginPath(); g.arc(x - rad * 0.32, y - rad * 0.32, rad * 0.36, 0, TAU); g.fill();
};

// ---------------------------------------------------------------------------------------------------------------
/** Deck top, transverse boards. 2048 px = 2 m x 2 m (1024 texels/m: the 0.5 m lens then magnifies ~5.8 px per
 *  texel, the same as the reference's closest deck shot, 10-90 % edge ramp ~4.8 px at 1080p).
 *  Canvas y runs along the bridge (z): 8 boards of 0.25 m = 256 px. world.ts deckTop uv -> [0, z / 2, 2.5, z / 2].
 *  Ref: board-to-board L* std 1.2-4.2 (ours 5-6), within-board 1.3-2.6, gaps ~4 % of the pitch (FWHM) dark brown
 *  #571e00-#6b2903 (dL* 40-48), sunlit lip +4..7 L*, shaded lip -3..-6 L*, nails + rare knots. */
export const planksHD = () => ctex("planksHD", 2048, 2048, (g, r) => {
  const S = 2048, B = 256, GAP = 12;
  // albedo: under the current day light sunlit boards must then measure L* 72-80 on screen (ref #f8bb60, #dea04b,
  // #e28c29, #ffab49). MAT round 3: the merged grade lifts deck chroma ~x1.4 and hue ~+10 deg (the #eaa45a set landed
  // as lemon #f1b333, C* 70, h 80), so these are ochre / tan albedos (Lab L 61-69, C* 31-35, h 64-70): on screen
  // ochre wood about C* 45, h 72-78
  const fills = ["#c99669", "#c18e64", "#d19f6e", "#bb8961", "#c69466", "#c79b6f"];
  for (let i = 0; i < 8; i++) {
    const y = i * B;
    g.save(); g.beginPath(); g.rect(0, y, S, B); g.clip();
    g.fillStyle = jit(r, pick(r, fills), 0.05, 3, 0.08); g.fillRect(0, y, S, B);
    for (let k = 0; k < 5; k++) { // broad tone drift along the board, +-2 L*
      const x = U(r, 0, S), rad = U(r, 120, 260), light = r() > 0.5;
      wrapX(S, x - rad * 3, rad * 6, (xx) => blotch(g, xx + rad * 3, y + B / 2, rad, 3, light ? "255,236,200" : "110,60,25", light ? 0.12 : 0.1));
    }
    for (let k = 0; k < 18; k++) { // grain: long, thin, clearly visible; never as dark or as wide as a seam
      const light = r() < 0.25;
      grain(g, r, S, U(r, 0, S), y + U(r, 16, B - 16), U(r, 500, 1600), U(r, 2, 8), U(r, 2, 4),
        light ? "rgba(255,232,195,0.2)" : "rgba(95,48,18,0.3)");
    }
    for (let k = 0; k < 4; k++) // a few longer figure lines (darker, still thinner than a seam)
      grain(g, r, S, U(r, 0, S), y + U(r, 30, B - 30), U(r, 900, 1900), U(r, 4, 10), 3.5, "rgba(70,32,10,0.4)");
    if (r() < 0.35) { // knot, about one board in three
      const kx = U(r, 120, S - 120), ky = y + U(r, 70, B - 70), rx = U(r, 14, 24), ry = rx * U(r, 0.45, 0.6);
      g.strokeStyle = "rgba(140,82,36,0.20)"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(kx, ky, rx * 2.3, ry * 1.9, 0, 0, TAU); g.stroke();
      g.fillStyle = "rgba(150,88,38,0.30)"; g.beginPath(); g.ellipse(kx, ky, rx, ry, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(105,55,22,0.55)"; g.lineWidth = 2.5; g.stroke();
    }
    for (let k = 0; k < 3; k++) blotch(g, U(r, 100, S - 100), y + U(r, 40, B - 40), U(r, 40, 110), 1.6, "120,70,30", 0.06); // wear
    // board edges: sunlit lip on one side, soft darkening on the other
    g.fillStyle = "rgba(255,238,200,0.35)"; g.fillRect(0, y + GAP / 2 + 1, S, 3);
    const sh = g.createLinearGradient(0, y + B - GAP / 2 - 18, 0, y + B - GAP / 2);
    sh.addColorStop(0, "rgba(80,35,10,0)"); sh.addColorStop(1, "rgba(80,35,10,0.24)");
    g.fillStyle = sh; g.fillRect(0, y + B - GAP / 2 - 18, S, 18);
    // one butt joint per board per tile (staggered), nailed both sides; joist nails every 1 m
    const jx = U(r, 90, S - 90);
    g.fillStyle = "#24110a"; g.fillRect(jx - 3, y, 7, B);
    g.fillStyle = "rgba(255,238,200,0.30)"; g.fillRect(jx + 4, y, 2, B);
    for (const nx of [jx - 24, jx + 24]) for (const f of [0.28, 0.72]) nail(g, nx, y + B * f, 5, "#22140c");
    for (const nx of [512, 1536]) for (const f of [0.3, 0.7]) nail(g, nx + U(r, -3, 3), y + B * f, 5, "#22140c");
    g.restore();
  }
  for (let i = 0; i <= 8; i++) { // seams last: 12 px near-black core + 3 px soft rim (~5 % of the pitch: survives mips)
    g.fillStyle = "rgba(40,18,8,0.6)"; g.fillRect(0, i * B - GAP / 2 - 3, S, GAP + 6);
    g.fillStyle = "#1c0c05"; g.fillRect(0, i * B - GAP / 2, S, GAP);
  }
});

/** Deck side beams / stringers: 1024 x 512 = 3 m along the beam x 1 m (matches the side uv: z / 3, height in m).
 *  Ours rendered #231001 (L* 7, reads as a black hole); ref timber in shade stays at L* 27-34 (#77331b, #632918). */
export const beamHD = () => ctex("beamHD", 1024, 512, (g, r) => {
  const W = 1024, H = 512, T = H / 7; // 0.143 m timbers
  for (let k = 0; k < 7; k++) {
    const y = k * T;
    g.save(); g.beginPath(); g.rect(0, y, W, T); g.clip();
    g.fillStyle = pick(r, ["#a8743f", "#9e6b39", "#b07a44"]); g.fillRect(0, y, W, T);
    for (let i = 0; i < 6; i++) {
      const light = r() < 0.3;
      grain(g, r, W, U(r, 0, W), y + U(r, 8, T - 8), U(r, 250, 700), U(r, 1.5, 4), U(r, 1.5, 3), light ? "rgba(255,232,190,0.12)" : "rgba(85,48,20,0.16)");
    }
    g.fillStyle = "rgba(255,235,195,0.30)"; g.fillRect(0, y + 3, W, 3);
    const sh = g.createLinearGradient(0, y + T - 12, 0, y + T);
    sh.addColorStop(0, "rgba(60,28,8,0)"); sh.addColorStop(1, "rgba(60,28,8,0.26)");
    g.fillStyle = sh; g.fillRect(0, y + T - 12, W, 12);
    const jx = U(r, 120, W - 120);
    g.fillStyle = "#4a2510"; g.fillRect(jx - 2, y, 4, T);
    for (const bx of [jx - 30, jx + 30]) nail(g, bx, y + T / 2, 7, "#2f2a2a");
    g.restore();
    g.fillStyle = "#4a2510"; g.fillRect(0, y - 1.5, W, 3); // seam between timbers
  }
});

/** Workbench / crate planks: ONE warm honey plank per tile (1024 x 256 = 1 m x 0.25 m), built for the
 *  shade branch of the two-tone shader — the old planksHD collapsed to flat mauve-grey in shade (S3a f451:
 *  ~35% of frame, S3c f601: ~50%) because its albedo range was narrow (+-5%) and its grain faint, so the
 *  day shade tint (0.30, 0.29, 0.36) washed it into one mauve field. This one keeps a WIDE value range
 *  (honey #d9a05e .. dark #6b3a14, grain alpha 0.35-0.5, dark seam edges) so shaded planks still read as
 *  wood, not a flat field. Grain runs the full width (wrapX: seamless in x); tone drift is vertical bands
 *  (y-uniform) so any v-slice — crate faces (v 0..0.35), plank tops (v 0..0.15) — still reads as wood.
 *  Use with rep() clones at v-offsets 0 / 0.33 / 0.66 for per-plank variation. */
export const benchHD = () => ctex("benchHD", 1024, 256, (g, r) => {
  const W = 1024, H = 256;
  g.fillStyle = "#c98f4e"; g.fillRect(0, 0, W, H);
  // broad tone drift: vertical bands (y-uniform) so every v-slice has light + dark wood
  for (let k = 0; k < 7; k++) {
    const x = U(r, 0, W), rad = U(r, 90, 220), light = r() > 0.5;
    wrapX(W, x - rad * 2, rad * 4, (xx) => blotch(g, xx + rad * 2, H / 2, rad, 2, light ? "232,178,110" : "140,90,40", light ? 0.28 : 0.26));
  }
  for (let k = 0; k < 22; k++) { // long dark grain, clearly visible — never as dark as a seam
    const light = r() < 0.22;
    grain(g, r, W, U(r, 0, W), U(r, 10, H - 10), U(r, 500, 1100), U(r, 2, 7), U(r, 2, 3.5),
      light ? "rgba(255,228,180,0.35)" : "rgba(96,50,16,0.5)");
  }
  for (let k = 0; k < 5; k++) // a few longer figure lines (darker, still thinner than a seam)
    grain(g, r, W, U(r, 0, W), U(r, 20, H - 20), U(r, 800, 1100), U(r, 3, 8), 3, "rgba(70,32,10,0.55)");
  for (let k = 0; k < 2; k++) { // R7d-paint (e): knots — the shaded bench TOP in f815/f451 reads as one
    // flat dark field because grain alone does not survive the shade branch; a knot is a compact
    // dark ring + pale centre that stays visible at any light.
    const kx = U(r, 120, W - 120), ky = U(r, 50, H - 50);
    g.strokeStyle = "rgba(105,55,22,0.55)"; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(kx, ky, 16, 9, 0, 0, TAU); g.stroke();
    g.fillStyle = "rgba(150,88,38,0.35)"; g.beginPath(); g.ellipse(kx, ky, 9, 5, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,232,195,0.3)"; g.beginPath(); g.ellipse(kx - 3, ky - 2, 3, 1.5, 0, 0, TAU); g.fill();
  }
  // saw marks: short diagonal ticks, sparse
  g.strokeStyle = "rgba(90,50,18,0.28)"; g.lineWidth = 2;
  for (let k = 0; k < 12; k++) {
    const x = U(r, 0, W), y = U(r, 20, H - 20);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y + 8); g.stroke();
  }
  // plank long edges: dark seam line top + bottom (reads even in the shade branch)
  g.fillStyle = "rgba(58,26,8,0.85)"; g.fillRect(0, 0, W, 5); g.fillRect(0, H - 5, W, 5);
  g.fillStyle = "rgba(255,232,195,0.4)"; g.fillRect(0, 5, W, 3);
});

/** Ashlar courses, 1024 px per tile: with boxGeo tile 2 (towers) courses are 0.25 m at 512 texels/m; with the 4 m
 *  quad tile (quay walls) 0.5 m blocks. Ref: blocks #c2b2a5 / #cdbdb0 (C* 5-12), mortar dL* -14..-20 and only
 *  2.8-3.6 px wide at 1080p (ours #503f26, 5.4 px, yellow C* 18), top bevel +5 L*, bottom -3 L*, 2-4 px speckles,
 *  hairline cracks. Joint = 7 px = 5.5 % of a course. */
/** MAT pass: warm palettes per key. The two-tone shade multiplies by a blue-violet (shade.ts), so the old neutral
 *  greys rendered lavender on every shaded tower / quay face; warm sandstone / cream albedos stay warm in shade. */
// MAT round 3: saturation -35 % (HSL) on every stone palette -> neutral warm grey / beige, not cream-pink
// R7-warna-jreng: towerHD BREAKS the round-3 rule on purpose — saturated brick red/ochre + pale mortar
// (mirror of the stove brick() recipe), because the S8b tower wall in f1320 is the single biggest grey
// field in the street shots (parent brief (a)). Revert = restore the old towerHD line below.
const STONE_PAL: Record<string, { cols: string[]; mortar: string }> = {
  stoneHD: { cols: ["#d6c4a8", "#cbb89c", "#decfb5", "#c2ae91", "#d0bea2"], mortar: "#a08e76" },
  towerHD: { cols: ["#b4502f", "#a8482a", "#c05a35", "#96401f", "#cf6a3a"], mortar: "#e8d3b4" },
  tstoneHD: { cols: ["#e2d5bc", "#d7c8ac", "#e9dec9", "#ccbca1"], mortar: "#a69881" },
  wallHD: { cols: ["#c3b198", "#b8a68b", "#cdbda3", "#af9c83", "#beac94"], mortar: "#887762" },
  copeHD: { cols: ["#e5d9c1", "#dbcdb5", "#ebe1ce", "#d3c4ac"], mortar: "#a99982" },
};
/** keys painted on a 2048 canvas shown at repeat 0.5: same block size and texel density, half as many repeats */
const STONE_BIG = new Set(["towerHD", "tstoneHD", "wallHD", "stoneHD"]);
export const stoneHD = (key = "stoneHD", cols = ["#ddd0bf", "#d3c5b3", "#e5d9c9", "#cabba8"], mortar = "#a39584") => {
  const pal = STONE_PAL[key];
  if (pal) { cols = pal.cols; mortar = pal.mortar; }
  // R7d-paint (a): the S8b tower wall (stoneHD "towerHD", M.tower) reads as ONE flat grey-lavender
  // field in f1320 (~40% of frame) — the twoTone day shade washes the warm cream into grey and the
  // old +-10% per-block jitter is invisible at 7-10 m. Tower (and, milder, every stone key): much
  // stronger per-block value/hue spread incl. dark clinker + pale blocks, DARKER mortar for joint
  // contrast, more + longer cracks, heavier grime. Other keys keep the same structure, only the
  // distribution widens — the direction is strictly more variation, never flatter.
  const tower = key === "towerHD";
  // R7-warna-jreng: towerHD IS now brick-red (palette above, mirror of the stove brick() recipe
  // that reads great in f1471) with PALE mortar — the pale joints are the contrast carrier, so the
  // tower mortar is NOT darkened. Every other stone key keeps its warm-grey mortar, darkened 0.85x.
  const mortarC = tower ? mortar : dim(mortar, 0.85);
  const S = STONE_BIG.has(key) ? 2048 : 1024;
  const t = ctex(key, S, S, (g, r) => {
    const RH = 128, J = 7;
    g.fillStyle = mortarC; g.fillRect(0, 0, S, S);
    for (let row = 0; row < S / RH; row++) {
      const y = row * RH, ws: number[] = [];
      let sum = 0;
      while (sum < S) { const w = U(r, 200, 360); ws.push(w); sum += w; }
      const k = S / sum; // stretch so every course closes exactly on the tile width
      let x = (row % 2) * 140 + U(r, 0, 60);
      for (const w0 of ws) {
        const w = w0 * k;
        let col = jit(r, pick(r, cols), tower ? 0.2 : 0.16, tower ? 8 : 6, 0.2);
        const oc = r(); // ~1 in 12 blocks much darker (clinker) or much paler (sun-bleached)
        if (oc < 0.07) col = dim(col, 0.58); else if (oc > 0.93) col = dim(col, 1.28);
        const dl = U(r, -1, 1);
        const sp = Array.from({ length: 16 }, () => [r(), r(), U(r, 1, 2.2), r() < 0.6 ? 1 : 0]);
        const crack = r() < (tower ? 0.34 : 0.24) ? Array.from({ length: 4 }, () => [r(), r()]) : null;
        wrapX(S, x % S, w, (xx) => {
          const X = xx + J / 2, Y = y + J / 2, BW = w - J, BH = RH - J;
          rr(g, X, Y, BW, BH, 5); g.fillStyle = col; g.fill();
          g.fillStyle = dl > 0 ? `rgba(255,252,245,${0.1 * dl})` : `rgba(70,55,45,${-0.09 * dl})`; g.fill();
          g.fillStyle = "rgba(255,252,245,0.22)"; g.fillRect(X + 3, Y, BW - 6, 6);        // top bevel
          g.fillStyle = "rgba(255,252,245,0.10)"; g.fillRect(X, Y + 4, 4, BH - 8);        // left bevel
          g.fillStyle = "rgba(70,55,45,0.14)"; g.fillRect(X + 3, Y + BH - 5, BW - 6, 5); // bottom shade
          for (const [u, v, s, dark] of sp) {
            g.fillStyle = dark ? "rgba(95,82,72,0.38)" : "rgba(255,255,255,0.35)";
            g.beginPath(); g.arc(X + 6 + u * (BW - 12), Y + 8 + v * (BH - 16), s, 0, TAU); g.fill();
          }
          if (crack) {
            g.strokeStyle = "rgba(110,90,70,0.5)"; g.lineWidth = 1.4; g.beginPath();
            crack.forEach(([u, v], i) => { const px = X + 10 + u * (BW - 20), py = Y + 10 + v * (BH - 20); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
            g.stroke();
          }
        });
        x += w;
      }
    }
    if (tower) { // 3 long jagged cracks running down several courses (tower only)
      for (let i = 0; i < 3; i++) {
        let x = U(r, 60, S - 60), y = U(r, 0, S * 0.4);
        g.strokeStyle = "rgba(88,70,52,0.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 7; s++) { x += U(r, -26, 26); y += U(r, 40, 90); g.lineTo(x, y); }
        g.stroke();
      }
    }
    // sparse grime: soft dirt patches across several blocks and a few rain streaks (break the tile repetition)
    const n = (S / 1024) ** 2;
    for (let i = 0; i < (tower ? 26 : 20) * n; i++) {
      const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 50, 170), dark = r() < 0.75;
      wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, dark ? "105,82,55" : "255,246,225", dark ? U(r, 0.09, 0.17) : 0.1));
    }
    for (let i = 0; i < 8 * n; i++) {
      const x = U(r, 0, S), y = U(r, 0, S * 0.8), w = U(r, 8, 26), h = U(r, 90, 300);
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, "rgba(95,75,52,0.16)"); gr.addColorStop(1, "rgba(95,75,52,0)");
      wrapX(S, x, w, (xx) => { g.fillStyle = gr; g.fillRect(xx, y, w, h); });
    }
    for (let i = 0; i < 160 * n; i++) { // pebble-size dark / light pits
      const x = U(r, 0, S), y = U(r, 0, S), s = U(r, 1.2, 3), d = r() < 0.65;
      g.fillStyle = d ? "rgba(90,70,50,0.32)" : "rgba(255,248,230,0.35)";
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
  });
  t.repeat.set(1024 / S, 1024 / S);
  return t;
};

/** Cobbled quay: granite setts in staggered courses, 1024 px = 4 m (256 texels/m; setts 0.19-0.28 x 0.167 m).
 *  Replaces the polka-dot ellipses (ours: regular grid, dark rims, L* std 20): low tone spread, sand-coloured
 *  joints, a soft top-left light and bottom-right shade per sett, no outline ring. */
export const cobbleHD = () => { const t = ctex("cobbleHD", 2048, 2048, (g, r) => {
  // MAT pass: 2048 px = 8 m shown at repeat 0.5 (same sett size, half the repeats), warm granite (neutral greys went
  // lavender in shade), +-10 % per-sett value / hue jitter, sparse dirt, pebbles in the joints
  // R7d-paint (b): the street foreground fills ~40-45% of f1320/f1361/f1156, and at that scale the old
  // +-10% jitter + soft per-sett gradient read as ONE warm-tan field (worse in the twoTone shade, where
  // the whole mid-street goes grey-blue). Stronger spread (+-18%), harder top-light / bottom-shade per
  // sett, bigger speckles, hairline cracks, damp/worn dark setts, pale sun-bleached setts, stains and
  // the odd moss dab in a joint — so the foreground reads as individual stones at any distance.
  const S = 2048, N = 48, CH = S / N, J = 5;
  // R7d-paint v2: joint base DARKENED (#867967 -> #5d5347) — the old mid-tone joint grid was
  // nearly the same luminance as the mid-tone saturated setts, so Sobel (grayscale L, T=120)
  // lost the sett boundaries (edge 21.2% -> 13.3% in the v1 recolour). Dark joints + a crisp
  // outline ring per sett restore the luminance edges while the saturated hues stay.
  g.fillStyle = "#5d5347"; g.fillRect(0, 0, S, S);
  // R7-warna-jreng (b): warm/cool CONTRAST per sett, not one beige — terracotta red-brown + cool slate
  // blue-grey + ochre yellow setts mixed with the warm granite, plus a deep-red and a golden accent
  // sett. pick() is uniform over this list: 4/13 granite, 3/13 terracotta, 2/13 slate, 2/13 ochre,
  // 2/13 saturated accent. Saturated albedos survive the blue-violet shade branch; beige does not.
  const cols = ["#c4b6a0", "#b8aa93", "#cdc1ab", "#b8ad9c",
    "#a85a38", "#96502f", "#b4623f", "#7d8894", "#6e7a88", "#c99a4a", "#d4a94f", "#8a3a24", "#d9a83a"];
  for (let row = 0; row < N; row++) {
    const y = row * CH, ws: number[] = [];
    let sum = 0;
    while (sum < S) { const w = U(r, 48, 72); ws.push(w); sum += w; }
    const k = S / sum;
    let x = U(r, 0, 60);
    for (const w0 of ws) {
      const w = w0 * k;
      let col = jit(r, pick(r, cols), 0.18, 8, 0.22);
      const oc = r(); // R7d-paint v2: bimodal luminance extremes WIDENED (1/12+1/16 -> 1/8+1/8,
      // 0.60/1.24 -> 0.55/1.35) — adjacent mid-tone setts had too little luminance contrast
      // for Sobel; near-black damp + near-white bleached setts restore it.
      if (oc < 0.12) col = dim(col, 0.55); else if (oc > 0.88) col = dim(col, 1.35);
      const dy = U(r, -1.5, 1.5), rad = U(r, 7, 12);
      const sp = Array.from({ length: 6 }, () => [r(), r(), r() < 0.5 ? 1 : 0]);
      const crack = r() < 0.18 ? Array.from({ length: 3 }, () => [r(), r()]) : null;
      wrapX(S, x % S, w, (xx) => {
        const X = xx + J / 2, Y = y + J / 2 + dy, W = w - J, H = CH - J;
        rr(g, X, Y, W, H, rad); g.fillStyle = col; g.fill();
        g.save(); rr(g, X, Y, W, H, rad); g.clip();
        const gr = g.createLinearGradient(X, Y, X + W * 0.6, Y + H);
        gr.addColorStop(0, "rgba(255,250,240,0.28)"); gr.addColorStop(0.5, "rgba(255,250,240,0)"); gr.addColorStop(1, "rgba(70,58,45,0.24)");
        g.fillStyle = gr; g.fillRect(X, Y, W, H);
        g.restore();
        // R7d-paint v2: crisp dark outline ring per sett (hard Sobel edge at every boundary —
        // the soft top-light gradient alone left sett edges blurred into the joint).
        rr(g, X, Y, W, H, rad); g.strokeStyle = "rgba(60,48,38,0.42)"; g.lineWidth = 1.6; g.stroke();
        for (const [u, v, d] of sp) {
          g.fillStyle = d ? "rgba(90,80,68,0.4)" : "rgba(255,255,255,0.35)";
          g.beginPath(); g.arc(X + 5 + u * (W - 10), Y + 5 + v * (H - 10), 2, 0, TAU); g.fill();
        }
        if (crack) { // hairline crack across the sett
          g.strokeStyle = "rgba(70,58,45,0.5)"; g.lineWidth = 1.4; g.beginPath();
          crack.forEach(([u, v], i) => { const px = X + 4 + u * (W - 8), py = Y + 4 + v * (H - 8); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
          g.stroke();
        }
      });
      x += w;
    }
  }
  for (let i = 0; i < 60; i++) { // damp / worn / sun-bleached patches
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 60, 220), d = r() < 0.7;
    wrap2(S, S, x, y, rad * 1.3, (xx, yy) => blotch(g, xx, yy, rad, 1.3, d ? "90,70,48" : "255,244,220", d ? U(r, 0.08, 0.15) : 0.12));
  }
  for (let i = 0; i < 340; i++) { // pebbles and grit dabs (ref: sparse cream pebble dabs), some dark
    const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 2, 5), d = r() < 0.4;
    wrap2(S, S, x, y, 8, (xx, yy) => {
      g.fillStyle = d ? "rgba(95,78,58,0.55)" : pick(r, ["rgba(245,232,205,0.8)", "rgba(230,214,185,0.8)"]);
      g.beginPath(); g.ellipse(xx, yy, rx, rx * 0.75, 0, 0, TAU); g.fill();
    });
  }
  for (let i = 0; i < 14; i++) { // moss dabs in the joints (green breaks the tan/grey field)
    // R7d-paint v2: 26 -> 14 dabs, lower alpha — moss was softening the dark joint grid.
    const x = U(r, 0, S), y = U(r, 0, S);
    wrap2(S, S, x, y, 10, (xx, yy) => {
      g.fillStyle = pick(r, ["rgba(96,128,58,0.42)", "rgba(74,104,44,0.38)", "rgba(120,150,70,0.32)"]);
      g.beginPath(); g.ellipse(xx, yy, U(r, 3, 7), U(r, 2, 4), 0, 0, TAU); g.fill();
    });
  }
});
t.repeat.set(0.5, 0.5);
return t; };

/** Roof tiles (or slates with slate = true), 1024 px = 4 m (256 texels/m; keep the 4 m roof uv), courses 0.25 m.
 *  No per-tile ink outline: ref tile joints are 3.3 px at 1080p and only dL* 10 (ours 9.4 px, dL* 15, INKL stroke);
 *  the course shadow carries the pattern. Canvas y runs down the slope (flip the course if v runs the other way). */
export const roofHD = (col: string, slate = false) => ctex("roofHD" + col, 1024, 1024, (g, r) => {
  const S = 1024, C = 64, TW = slate ? 52 : 77;
  g.fillStyle = col; g.fillRect(0, 0, S, S);
  for (let row = 0; row < S / C; row++) {
    const y = row * C, off = (row % 2) * TW / 2 + U(r, -6, 6);
    const n = Math.ceil(S / TW) + 1;
    for (let i = 0; i < n; i++) {
      const x = i * TW - off, tone = U(r, -1, 1);
      const fill = tone > 0 ? `rgba(255,240,225,${0.10 * tone})` : `rgba(60,25,20,${-0.10 * tone})`;
      wrapX(S, x, TW, (xx) => {
        g.fillStyle = fill; g.fillRect(xx, y, TW, C);
        const gr = g.createLinearGradient(xx, 0, xx + TW, 0); // rounded pan: light left, darker right
        gr.addColorStop(0, "rgba(255,240,225,0.12)"); gr.addColorStop(0.55, "rgba(255,240,225,0)"); gr.addColorStop(1, slate ? "rgba(20,25,35,0.10)" : "rgba(60,25,20,0.12)");
        g.fillStyle = gr; g.fillRect(xx, y, TW, C);
        g.fillStyle = slate ? "rgba(20,25,35,0.25)" : "rgba(60,25,20,0.22)"; g.fillRect(xx, y, 2, C); // thin soft joint
      });
    }
    g.fillStyle = slate ? "rgba(220,230,245,0.18)" : "rgba(255,235,220,0.22)"; g.fillRect(0, y + C - 9, S, 3); // lower-lip light
    g.fillStyle = slate ? "rgba(15,20,30,0.32)" : "rgba(55,22,18,0.32)"; g.fillRect(0, y + C - 5, S, 5);        // course shadow
  }
  for (let i = 0; i < 18; i++) { // weathering
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 40, 120);
    wrap2(S, S, x, y, rad * 1.5, (xx, yy) => blotch(g, xx, yy, rad, 1.5, "70,60,40", 0.08));
  }
});

/** Grass bank: 1024 px = 4 m (256 texels/m). Photo-real French field palette (Aisne/Lichères, median-measured):
 *  olive-drab grass #8a9455 base, #6f7c4a dark / #9d976e pale blotches — NEVER lime/neon (#73b23d was the
 *  flat neon in the 27 s frame). Broad soft variation (autocorrelation ~40 px at 1080p, +-4 L*), sparse tufts
 *  and flowers, low fine noise. */
export const grassHD = () => ctex("grassHD", 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#8a9455"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 36; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 120, 320), light = r() > 0.5;
    wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, light ? "157,151,110" : "111,124,74", 0.5));
  }
  for (let i = 0; i < 10; i++) { // B3: bare-earth patches — the field is not one green (warm/cool per patch)
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 60, 140);
    wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, pick(r, ["138,106,74", "122,98,66", "150,120,84"]), 0.34));
  }
  g.lineWidth = 2; g.lineCap = "round"; g.lineJoin = "round";
  for (let i = 0; i < 2600; i++) { // tufts ~90 per m2 — B3: 1400 -> 2600, stronger alpha
    const x = U(r, 0, S), y = U(r, 0, S), h = U(r, 7, 16), lean = U(r, -3, 3), light = r() < 0.4;
    wrap2(S, S, x, y, 20, (xx, yy) => {
      g.strokeStyle = light ? "rgba(168,172,112,0.45)" : "rgba(90,105,55,0.55)";
      g.beginPath(); g.moveTo(xx - 3 + lean, yy - h); g.lineTo(xx, yy); g.lineTo(xx + 3 + lean, yy - h * 0.8); g.stroke();
    });
  }
  // B4 — dark grass blades (R3 grove 2e: "bilah hijau lebih gelap ber-outline"): 500 long dark
  // blades at higher alpha + line width, interleaved with the pale tufts — dark-on-light blade
  // pairs are the hard edges the strict Sobel metric counts.
  // R7d-paint (e): 500 -> 650 blades (the mid-field grass band in f1686/f1701 is still flat
  // light-green at 30-50 m; more dark blades = more hard edges per m2). Same palette.
  for (let i = 0; i < 650; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), h = U(r, 9, 19), lean = U(r, -4, 4);
    wrap2(S, S, x, y, 22, (xx, yy) => {
      g.strokeStyle = pick(r, ["rgba(58,94,38,0.62)", "rgba(46,80,30,0.6)", "rgba(70,106,44,0.55)"]);
      g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(xx - 2 + lean, yy - h); g.lineTo(xx, yy); g.lineTo(xx + 2 + lean, yy - h * 0.85); g.stroke();
    });
  }
  for (let i = 0; i < 12; i++) { // flowers ~0.75 per m2
    const x = U(r, 0, S), y = U(r, 0, S), c = pick(r, ["#f7f3e8", "#f4d24a", "#f3a9bb", "#f7f3e8"]);
    wrap2(S, S, x, y, 8, (xx, yy) => {
      g.fillStyle = c; g.beginPath(); g.arc(xx, yy, 3.5, 0, TAU); g.fill();
      g.fillStyle = "rgba(240,190,60,0.9)"; g.beginPath(); g.arc(xx, yy, 1.3, 0, TAU); g.fill();
    });
  }
});

/** Plowed furrow soil, 1024 px = 2 m x 2 m (boxGeo tile 2: one tile per 2 m). Canvas y runs along the furrow
 *  (world z): ridges run vertically, ~0.8 m apart (2.5 ridges per tile), each with a sunlit warm-tan crown
 *  (#bb935f, Aisne median) and a dark clodded groove (#3b2d27, Lichères median), plus clod speckles and straw.
 *  Replaces the flat #6b4a2f furrow boxes that read as brown paint in the 27 s frame. */
export const furrowHD = () => ctex("furrowHD", 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#8a5f3c"; g.fillRect(0, 0, S, S);
  // ridge profile across x: groove (dark) at band edges, crown (warm tan) at band centres; soft gradients
  const P = 410; // ridge wavelength in px (~0.8 m)
  for (let k = -1; k <= 2; k++) {
    const cx = k * P + P / 2;
    const gr = g.createLinearGradient(cx - P / 2, 0, cx + P / 2, 0);
    // kept low-contrast on purpose: under golden light the two-tone shade turns deep grooves blue-violet,
    // and a hard ridge/groove profile read as blue candy stripes (frame 100 v2)
    gr.addColorStop(0, "rgba(59,45,39,0.55)"); gr.addColorStop(0.28, "rgba(107,74,47,0.4)");
    gr.addColorStop(0.5, "rgba(187,147,95,0.62)"); gr.addColorStop(0.72, "rgba(107,74,47,0.4)");
    gr.addColorStop(1, "rgba(59,45,39,0.55)");
    g.fillStyle = gr;
    for (const ox of [-S, 0, S]) g.fillRect(cx - P / 2 + ox, 0, P, S);
  }
  // broad tone drift along each ridge (soil is never one brown)
  for (let i = 0; i < 10; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 90, 220), light = r() > 0.45;
    wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, light ? "187,147,95" : "59,45,39", light ? 0.22 : 0.28));
  }
  // B3: clods 340 -> 650, bigger (rx to 18) — clods carry the Sobel edges, not deeper grooves
  // (deep dark grooves go blue-violet in the day shade branch; mid-tone clods stay warm).
  // B4: ~40% of clods get a HARD DARK OUTLINE (the "batu alur" R3 fix: pale stones alone are
  // soft blobs; a dark ring + light top makes each stone a high-contrast edge pair) + 60 dark
  // stones mixed in (dark stone beside pale stone = the strongest local contrast in the furrow).
  for (let i = 0; i < 650; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 5, 18), ry = rx * U(r, 0.5, 0.8);
    const col = pick(r, ["#8a5f3c", "#6b4a2f", "#3b2d27", "#bb935f", "#a87b4e", "#77573a"]);
    const outlined = r() < 0.4;
    wrap2(S, S, x, y, rx + 4, (xx, yy) => {
      g.fillStyle = col; g.beginPath(); g.ellipse(xx, yy, rx, ry, U(r, -0.4, 0.4), 0, TAU); g.fill();
      if (outlined) { g.strokeStyle = "rgba(38,26,16,0.55)"; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = "rgba(235,205,160,0.15)"; g.beginPath(); g.ellipse(xx - rx * 0.25, yy - ry * 0.35, rx * 0.45, ry * 0.4, 0, 0, TAU); g.fill();
    });
  }
  for (let i = 0; i < 60; i++) { // B4: dark stones — near-black-brown, pale top lip, dark ring
    const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 3, 7), ry = rx * U(r, 0.6, 0.85);
    wrap2(S, S, x, y, rx + 4, (xx, yy) => {
      g.fillStyle = pick(r, ["#3a2c1e", "#4a3826", "#2e241a"]);
      g.beginPath(); g.ellipse(xx, yy, rx, ry, U(r, -0.4, 0.4), 0, TAU); g.fill();
      g.strokeStyle = "rgba(20,14,8,0.6)"; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = "rgba(235,205,160,0.3)"; g.beginPath(); g.ellipse(xx - rx * 0.2, yy - ry * 0.35, rx * 0.4, ry * 0.35, 0, 0, TAU); g.fill();
    });
  }
  for (let i = 0; i < 450; i++) { // fine grit
    g.fillStyle = pick(r, ["rgba(59,45,39,0.35)", "rgba(220,190,150,0.32)", "rgba(140,105,70,0.35)"]);
    g.beginPath(); g.arc(U(r, 0, S), U(r, 0, S), U(r, 0.8, 2.2), 0, TAU); g.fill();
  }
  for (let i = 0; i < 120; i++) { // B3: small pale stones in the soil (light dots = edge pops)
    const x = U(r, 0, S), y = U(r, 0, S);
    g.fillStyle = pick(r, ["rgba(210,195,170,0.75)", "rgba(150,135,110,0.7)", "rgba(230,215,190,0.7)"]);
    g.beginPath(); g.arc(x, y, U(r, 1.5, 3.5), 0, TAU); g.fill();
  }
  for (let i = 0; i < 44; i++) { // straw flecks
    const x = U(r, 0, S), y = U(r, 0, S), a = U(r, 0, Math.PI);
    g.strokeStyle = "rgba(201,176,120,0.7)"; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * U(r, 6, 14), y + Math.sin(a) * U(r, 6, 14)); g.stroke();
  }
});

/** Distant hill wash, 1024 px stretched over a whole hill sphere: very low-contrast olive blotches only
 *  (the sphere UV stretches one tile over 100+ m, so this is broad vegetation mottling, not detail). The
 *  hill material tints it with its own olive colour, so hills stop reading as flat pale-green domes. */
export const hillHD = () => ctex("hillHD", 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#c3cba6"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 48; i++) { // B3: 26 -> 48 blotches, stronger (alpha to 0.55) + warm field-patch tans
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 90, 260);
    const col = pick(r, ["138,149,85", "111,124,74", "157,151,110", "168,176,120", "122,138,80", "90,105,55", "181,154,94", "168,136,63"]);
    wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, col, U(r, 0.35, 0.6)));
  }
  for (let i = 0; i < 22; i++) { // faint field-stripes on the far slopes, like the photo's patchwork
    const y = U(r, 0, S), h = U(r, 18, 46);
    g.fillStyle = pick(r, ["rgba(111,124,74,0.28)", "rgba(157,151,110,0.28)", "rgba(140,120,80,0.26)"]);
    g.fillRect(0, y, S, h);
  }
  // B4 — hard-edge hill detail (R3 grove: the hill band read as one pale smooth mass in f1701/f1686).
  // The sphere UV stretches this tile over 100+ m, so marks must be BIG + high-contrast to survive:
  // dark-outlined boulders, fence lines with posts, and dark contour arcs (field boundaries).
  // R7d-paint (e): the hill in f651/f1156/f1686 is STILL one pale olive dome — the B4 boulders are
  // sub-pixel at 200 m + ~55% fog. Boulders ~1.6x bigger + 28 of them, stripes stronger, so the
  // slope carries visible structure instead of a flat wash. Same palette (grove numbers must not
  // move backwards — verify in re-stills R7).
  for (let i = 0; i < 28; i++) { // boulders: pale stone with a dark outline + lit top (edge pops at any distance)
    const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 22, 48), ry = rx * U(r, 0.55, 0.8);
    wrap2(S, S, x, y, rx + 6, (xx, yy) => {
      g.fillStyle = pick(r, ["#9a938a", "#8a8378", "#b0a89c", "#7d766c"]);
      g.beginPath(); g.ellipse(xx, yy, rx, ry, U(r, -0.3, 0.3), 0, TAU); g.fill();
      g.strokeStyle = "rgba(45,50,28,0.55)"; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = "rgba(255,250,235,0.28)";
      g.beginPath(); g.ellipse(xx - rx * 0.25, yy - ry * 0.35, rx * 0.45, ry * 0.4, 0, 0, TAU); g.fill();
    });
  }
  for (let i = 0; i < 3; i++) { // fence / hedgerow lines across the slope: dark rail + post ticks
    const y = U(r, 60, S - 60);
    g.strokeStyle = "rgba(58,48,30,0.5)"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, y); g.lineTo(S, y + U(r, -14, 14)); g.stroke();
    g.beginPath(); g.moveTo(0, y + 22); g.lineTo(S, y + 22 + U(r, -14, 14)); g.stroke();
    g.lineWidth = 2;
    for (let x = 20; x < S; x += 42 + U(r, -8, 8)) {
      g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 28); g.stroke();
    }
  }
  for (let i = 0; i < 9; i++) { // dark contour arcs — field-boundary curves on the slope
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 90, 260);
    g.strokeStyle = "rgba(70,80,40,0.42)"; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, rad, U(r, 0, 3), U(r, 3, 6.2)); g.stroke();
  }
});

/** Plaster / timber / brick facade at 96 px/m (2x the old 48, capped at 2048 px a side). Windows as in the ref:
 *  white trim with a thin dark line (no heavy ink), mid-tone blue-violet glass (never near-black), two diagonal
 *  glints, curtains in about a third, louvred shutters. Same options object as facade(). */
export const facadeHD = (key: string, wm: number, hm: number, o: { wall: string; shutter: string; door?: boolean; timber?: boolean; brick?: boolean }) => {
  const PX = Math.min(72, 2048 / Math.max(wm, hm)); // 72 px/m: half the GPU memory of 96 (textures.md 4)
  const W = Math.round(wm * PX), H = Math.round(hm * PX), m = (v: number) => v * PX;
  return ctex("facHD" + key, W, H, (g, r) => {
    if (o.brick) { // real-size bricks 0.25 x 0.085 m with light mortar (ref brick #cf5e30 / mortar #f6d9b1)
      g.fillStyle = "#e9d3b4"; g.fillRect(0, 0, W, H);
      const bw = m(0.25), bh = m(0.085);
      for (let y = 0, row = 0; y < H; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < W; x += bw) {
        g.fillStyle = brickCol(r);
        g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      }
      const n = Math.round((wm * hm) / 12) + 3;
      for (let i = 0; i < n; i++) blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.4, 1.4)), 1.4, "70,40,30", U(r, 0.06, 0.12)); // soot
    } else {
      g.fillStyle = o.wall; g.fillRect(0, 0, W, H);
      // R7d-paint (e) + R7-warna-jreng (c): the old plaster was 40+ near-invisible blotches (alpha
      // .05-.07) on one flat cream — in f451/f815/f1361/f1391/f1471 the wall between windows is the
      // biggest flat field in the street shots, and the shade branch turns the cream grey. Now:
      // MORE blotches at 2x alpha, SATURATED tint blotches (ochre / terracotta / sage / dusty blue)
      // that survive the blue-violet shade as visible colour, broad tone panels per wall section,
      // longer + darker hairline cracks, and dirt streaks under every sill.
      const TINTS = ["216,164,90", "198,110,60", "140,160,110", "110,140,180", "206,140,80"];
      const n = Math.round((wm * hm) / 2) + 10;
      for (let i = 0; i < n; i++) {
        const u = r();
        // R7d-paint v2: tint blotches 40% -> 55% of blotches, alpha 0.10-0.16 -> 0.14-0.22 —
        // v1 left facade-cream sat unchanged (0.325 -> 0.322); the cream wall still dominates.
        if (u < 0.55) blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.4, 1.5)), 1.5, pick(r, TINTS), U(r, 0.14, 0.22));
        else { const light = r() > 0.5; blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.4, 1.5)), 1.5, light ? "255,255,255" : "120,90,60", light ? 0.12 : 0.09); }
      }
      for (let i = 0; i < 5; i++) { // broad tone panels — one wall section reads warmer/cooler than the next
        blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.8, 1.6)), U(r, 1.8, 2.6), pick(r, TINTS), U(r, 0.07, 0.11));
      }
      for (let i = 0; i < 7; i++) { // hairline cracks
        let x = U(r, 0, W), y = U(r, 0, H * 0.8);
        g.strokeStyle = "rgba(120,100,80,0.5)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += m(U(r, -0.08, 0.08)); y += m(U(r, 0.04, 0.12)); g.lineTo(x, y); }
        g.stroke();
      }
    }
    const floors = Math.max(1, Math.floor(hm / 2.8));
    const nWin = Math.max(1, Math.floor(wm / 2.2));
    g.fillStyle = "rgba(70,55,45,0.28)"; g.fillRect(0, H - m(0.45), W, m(0.45)); // plinth
    g.fillStyle = "rgba(70,55,45,0.35)"; g.fillRect(0, H - m(0.45), W, 2);
    const timberBeam = (x: number, y: number, w: number, h: number) => {
      g.fillStyle = "#6e4a30"; g.fillRect(x, y, w, h);
      g.strokeStyle = "rgba(40,25,15,0.5)"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
      g.fillStyle = "rgba(255,230,200,0.22)"; g.fillRect(x + 2, y + 2, w - 4, 2);
    };
    if (o.timber) {
      const t = m(0.18);
      timberBeam(0, 0, t, H); timberBeam(W - t, 0, t, H); timberBeam(0, 0, W, t);
      for (let fl = 1; fl < floors; fl++) timberBeam(0, H - m(fl * 2.8) - t / 2, W, t);
      for (let i = 1; i < nWin; i++) timberBeam((i * W) / nWin - t / 2, 0, t, H - m(2.8)); // posts, upper floors
    }
    const door = (cx: number) => {
      const dw = m(1.1), dh = m(2.1);
      const path = (k: number) => {
        g.beginPath(); g.moveTo(cx - dw / 2 - k, H); g.lineTo(cx - dw / 2 - k, H - dh + dw / 2);
        g.arc(cx, H - dh + dw / 2, dw / 2 + k, Math.PI, 0); g.lineTo(cx + dw / 2 + k, H); g.closePath();
      };
      path(m(0.1)); g.fillStyle = "#e9e2d4"; g.fill(); g.strokeStyle = "rgba(60,45,40,0.6)"; g.lineWidth = 1.5; g.stroke();
      path(0); g.fillStyle = "#7a4a2c"; g.fill();
      g.save(); path(0); g.clip();
      for (let x = cx - dw / 2 + m(0.14); x < cx + dw / 2; x += m(0.14)) {
        g.fillStyle = "rgba(40,20,10,0.45)"; g.fillRect(x - 1, H - dh, 2, dh);
        g.fillStyle = "rgba(255,225,190,0.15)"; g.fillRect(x + 1, H - dh, 2, dh);
      }
      g.restore();
      path(0); g.strokeStyle = "rgba(40,25,15,0.7)"; g.lineWidth = 2; g.stroke();
      nail(g, cx + dw / 3, H - dh / 2, m(0.035), "#d9b04a");
    };
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < nWin; i++) {
      const cx = ((i + 0.5) * W) / nWin, by = H - m(fl * 2.8 + 0.9);
      if (o.door && fl === 0 && i === Math.floor(nWin / 2)) { door(cx); continue; }
      const ww = m(0.85), wh = m(1.25), x0 = cx - ww / 2, y0 = by - wh, tr = m(0.08), sw = m(0.45);
      for (const sx of [x0 - tr - sw - m(0.02), x0 + ww + tr + m(0.02)]) { // louvred shutters
        g.fillStyle = o.shutter; g.fillRect(sx, y0, sw, wh);
        const lw = Math.max(1.5, m(0.012));
        for (let ly = y0 + m(0.06); ly < y0 + wh - m(0.04); ly += m(0.06)) {
          g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(sx + m(0.04), ly, sw - m(0.08), lw);
          g.fillStyle = "rgba(255,255,255,0.2)"; g.fillRect(sx + m(0.04), ly + lw, sw - m(0.08), 1);
        }
        // R7-warna-jreng (c): shutter volume — light top edge fading to a darker foot, so the shutter
        // reads as a saturated coloured panel even on a shaded facade, not a flat grey board.
        const sg = g.createLinearGradient(0, y0, 0, y0 + wh);
        sg.addColorStop(0, "rgba(255,255,255,0.16)"); sg.addColorStop(0.5, "rgba(255,255,255,0)"); sg.addColorStop(1, "rgba(0,0,0,0.18)");
        g.fillStyle = sg; g.fillRect(sx, y0, sw, wh);
        g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = m(0.03); g.strokeRect(sx + m(0.015), y0 + m(0.015), sw - m(0.03), wh - m(0.03));
        g.strokeStyle = "rgba(40,30,40,0.55)"; g.lineWidth = 1.5; g.strokeRect(sx, y0, sw, wh);
      }
      g.fillStyle = "#f7f2e8"; g.fillRect(x0 - tr, y0 - tr, ww + 2 * tr, wh + 2 * tr); // trim
      const gl = g.createLinearGradient(0, y0, 0, y0 + wh);
      gl.addColorStop(0, "#8d9cdb"); gl.addColorStop(1, "#5761a8"); // ref glass #6670b0
      g.fillStyle = gl; g.fillRect(x0, y0, ww, wh);
      if (r() < 0.35) { // curtains from the top corners
        g.fillStyle = pick(r, ["#f5c4c8", "#f3e3c6", "#d7e6cf"]);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + ww * 0.42, y0); g.lineTo(x0, y0 + wh * 0.75); g.fill();
        g.beginPath(); g.moveTo(x0 + ww, y0); g.lineTo(x0 + ww * 0.58, y0); g.lineTo(x0 + ww, y0 + wh * 0.75); g.fill();
      }
      g.save(); g.beginPath(); g.rect(x0, y0, ww, wh); g.clip(); // two diagonal glints
      g.fillStyle = "rgba(255,255,255,0.5)";
      for (const [a, b] of [[0.3, m(0.07)], [0.58, m(0.035)]]) {
        g.save(); g.translate(x0 + ww * a, y0 + wh * 0.5); g.rotate(Math.PI / 4); g.fillRect(-b / 2, -wh, b, wh * 2); g.restore();
      }
      g.restore();
      g.fillStyle = "#f7f2e8"; g.fillRect(cx - m(0.02), y0, m(0.04), wh); g.fillRect(x0, y0 + wh * 0.45 - m(0.02), ww, m(0.04)); // mullions
      g.strokeStyle = "rgba(60,45,40,0.6)"; g.lineWidth = 1.5; g.strokeRect(x0 - tr, y0 - tr, ww + 2 * tr, wh + 2 * tr);
      g.strokeStyle = "rgba(60,45,40,0.45)"; g.strokeRect(x0, y0, ww, wh);
      g.fillStyle = "#ebe3d4"; g.fillRect(x0 - tr - m(0.06), by + tr, ww + 2 * tr + m(0.12), m(0.07)); // sill
      g.fillStyle = "rgba(60,45,40,0.35)"; g.fillRect(x0 - tr - m(0.06), by + tr + m(0.07), ww + 2 * tr + m(0.12), m(0.03));
      // R7d-paint (e): dirt streak under the sill (rain grime — breaks the flat wall between windows)
      const st = g.createLinearGradient(0, by + tr, 0, by + tr + m(0.55));
      st.addColorStop(0, `rgba(95,75,52,${U(r, 0.08, 0.13)})`); st.addColorStop(1, "rgba(95,75,52,0)");
      g.fillStyle = st; g.fillRect(x0 - tr, by + tr + m(0.07), ww + 2 * tr, m(0.55));
    }
  });
};

/** River marks as a DATA texture for the water shader (world.ts): R = crest, G = trough, B = glint; 1024 px = 8 m.
 *  Two instances: a sparse one for the near band and a dense one sampled at 40 m tiles for the far band, because the
 *  ref thins the marks out towards the camera (area far 1.5-5 %, mid 0-1.6 %, near 0-0.9 %; ours 4-12 % everywhere).
 *  Ref marks: 12-30 px wide at 1080p (p90 36-97), 3-6 px tall, aspect 3-6, crest +8..+13 L* with a trough
 *  -8..-9 L* right under it, thin glint lines 1-3 x 30-100 px. The marks are short, deep, randomly turned arcs
 *  (isotropic on average): foreshortening alone then makes horizontal dashes on screen from ANY heading (aspect
 *  1 / sin(grazing) = 3.4 at 17 deg, 5.8 at 10 deg); ours drew 30-100 px strokes along u, which turn into dots /
 *  vertical streaks when the camera looks along the river. In reel-kit set colorSpace = THREE.NoColorSpace. */
export const waterMarks = (key: string, nCrest: number, nGlint: number) => ctex("waterMarks" + key, 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#000"; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = "lighter"; // channels add independently
  g.lineCap = "round";
  for (let i = 0; i < nCrest; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), w = U(r, 18, 44), sag = w * U(r, 0.3, 0.45), lw = U(r, 3, 5), a = U(r, 0, Math.PI);
    wrap2(S, S, x, y, w, (xx, yy) => {
      g.save(); g.translate(xx, yy); g.rotate(a);
      const arc = (dy: number, col: string, k: number) => {
        g.strokeStyle = col; g.lineWidth = lw * k;
        g.beginPath(); g.moveTo(-w / 2, dy); g.quadraticCurveTo(0, dy - sag * 2, w / 2, dy); g.stroke();
      };
      arc(0, "rgb(255,0,0)", 1);          // crest
      arc(lw * 1.5, "rgb(0,255,0)", 0.9); // trough right under it
      g.restore();
    });
  }
  for (let i = 0; i < nGlint; i++) { // glints: long thin straight lines
    const x = U(r, 0, S), y = U(r, 0, S), len = U(r, 40, 140), lw = U(r, 1.2, 2.4), a = U(r, 0, Math.PI);
    wrap2(S, S, x, y, len, (xx, yy) => {
      g.save(); g.translate(xx, yy); g.rotate(a); g.strokeStyle = "rgb(0,0,255)"; g.lineWidth = lw;
      g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke(); g.restore();
    });
  }
  g.globalCompositeOperation = "source-over";
});
export const waterNear = () => waterMarks("near", 28, 5);  // ~0.3 % crest area
export const waterFar = () => waterMarks("far", 220, 30);  // ~2.5 % crest + glints, at 40 m tiles

/** Cloud sprite, 1024 x 512, three painted tones and a flat soft bottom, no outline.
 *  Ref cumulus: lit crown #f1f6fc-#fbfafd (L* 96-98, warm in haze #faedd7), mid #dadae9-#e5edf9, lavender-blue
 *  underside #b6c1f2 / #c7cedf / #d1d4e1 (L* 79-86) mostly in the bottom third, edge ramp 8-20 px at 1080p
 *  (median ~10), no dark rim in 9 of 11 clouds. Ours: one flat tone (#f0f0f0 = 83 % of the cloud), 4-5 px edge.
 *  Golden: use CLOUD_GOLD instead of multiplying the white sprite by #ffd6b8 (a tint cannot make the cool belly). */
export const CLOUD_DAY = { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" };
export const CLOUD_GOLD = { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" };
export const cloudHD = (seed: number, pal = CLOUD_DAY) => ctex(`cloudHD_${pal.lit}_${seed}`, 1024, 512, (g) => {
  const r = rng(seed * 7919 + 17); // own seed: ctex keys of equal length would otherwise share shapes
  const W = 1024, H = 512, base = 400;
  const n = 12 + Math.floor(r() * 5), lobes: { x: number; y: number; r: number }[] = []; // B3: 8-11 -> 12-16 lobes
  for (let i = 0; i < n; i++) { // main row, biggest in the middle
    const t = (i + 0.5) / n, rad = (60 + 110 * Math.sin(Math.PI * t) ** 0.8) * U(r, 0.75, 1.15);
    lobes.push({ x: 150 + t * 724 + U(r, -30, 30), y: base - rad * U(r, 0.35, 0.65), r: rad });
  }
  for (let i = 0; i < Math.floor(n * 0.8); i++) { // crown — B3: 0.6n -> 0.8n
    const t = U(r, 0.25, 0.75), rad = U(r, 60, 110);
    lobes.push({ x: 150 + t * 724, y: base - 150 - rad * U(r, 0.3, 0.7), r: rad });
  }
  const layer = (dx: number, dy: number, k: number, col: string, blur: number) => {
    g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = col; g.beginPath();
    for (const l of lobes) { const x = l.x + dx * l.r, y = l.y + dy * l.r; g.moveTo(x + l.r * k, y); g.arc(x, y, l.r * k, 0, TAU); }
    g.fill(); g.restore();
  };
  // R4: the B4 dark bottom rim + the flat 24 px bottom cut are what make the clouds read as
  // hard-edged white blobs (R3 f61/f241). The rim layer is REMOVED (it drew a hard dark line under
  // every cloud) and the bottom mask is a LONG soft fade (160 px) so the underside dissolves
  // instead of cutting flat. R5: the silhouette is LIGHTENED (dim 0.82 -> 0.70) so the shaded
  // underside reads as visible blue-grey shadow, not a black mass; the mid band sits closer to
  // the silhouette (dy -0.12 -> -0.08) so the shadow band is wider; the bottom fade is SHORTER
  // (base-70 -> base+40) so the shadowed underside stays visible instead of dissolving early.
  layer(0, 0, 1.0, dim(pal.shade, 0.70), 6); // silhouette in a visible blue-grey underside tone
  layer(-0.04, -0.08, 0.9, pal.mid, 8);   // mid band
  layer(-0.1, -0.26, 0.72, pal.lit, 10);  // sunlit crown, offset up-left
  layer(-0.14, -0.34, 0.5, pal.lit, 4);   // B3: bright cores — crisp internal edges, cloud reads graded not flat
  layer(-0.1, -0.3, 0.68, pal.lit, 2);    // B4: crisp sunlit top rim (thin, low blur = hard upper edge)
  // R7d-paint (c): INTERNAL VOLUME — the old sprite is 4 smooth blurred layers, so in f61/f651/f1156
  // every cloud reads as one flat white blob with a hard bottom. Added (purely additive: all draws
  // below run AFTER the existing layers, so the old lobes are byte-identical): (1) mini-lobe puffs
  // in the crown — small crisp bright bumps that break the smooth outline from inside; (2) belly
  // shadow crescents — dark blue-grey arcs along the lower third, the shaded underside modelled as
  // separate curved shadows instead of one flat belly tone; (3) mid-tone puffs inside the body for
  // tonal steps between lit crown and shaded belly. Palettes/seed API unchanged.
  g.save();
  for (let i = 0; i < 26; i++) { // mini-lobe puffs, crown + upper body
    const x = 150 + U(r, 0.08, 0.92) * 724, y = base - U(r, 90, 260), rad = U(r, 16, 42);
    g.fillStyle = r() < 0.7 ? pal.lit : pal.mid;
    g.filter = "blur(2px)";
    g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  g.filter = "blur(4px)";
  for (let i = 0; i < 6; i++) { // mid-tone puffs inside the body
    const x = 150 + U(r, 0.15, 0.85) * 724, y = base - U(r, 40, 170), rad = U(r, 40, 90);
    g.fillStyle = pal.mid;
    g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  for (let i = 0; i < 4; i++) { // belly shadow crescents — curved shade, not a flat rim
    const cx = 200 + U(r, 0, 620), cy = base - U(r, 10, 60), rad = U(r, 70, 150);
    g.strokeStyle = dim(pal.shade, 0.82); g.globalAlpha = 0.3; g.lineWidth = U(r, 10, 18); g.lineCap = "round";
    g.beginPath(); g.arc(cx, cy, rad, Math.PI * U(r, 0.05, 0.25), Math.PI * U(r, 0.75, 0.95)); g.stroke();
  }
  g.restore(); g.filter = "none"; g.globalAlpha = 1;
  g.globalCompositeOperation = "destination-in"; // long soft bottom fade (was a flat 24 px cut)
  const m = g.createLinearGradient(0, base - 70, 0, base + 40);
  m.addColorStop(0, "rgba(0,0,0,1)"); m.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = m; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
});

/** B3 — varied canopy paint for the hero grove trees (world.ts variedTree): same vertical-gradient +
 *  arc-dab language as build.ts leafTex (style-consistent), but STRONGER dabs (70 arcs, alpha 0.3) and
 *  three distinct hues so no two hero canopies match: 0 deep olive, 1 yellow-green, 2 warm gold-olive
 *  (warm/cool variation per surface, not one global saturation). 256x128 = equal px/m on a unit sphere. */
export const leafVarHD = (v: number) => {
  // R5 §8 #1b — bases brightened ~1 step/channel: the shade side was reading blue-grey because
  // the bases were dark enough that the twoTone shade branch (lift 0.05/0.06/0.11, BLUE) dominated
  // the albedo. (World side: leafVarMat is now twoTone(...,0) + green emissive — this canvas does
  // the rest.) Belly arcs 14 -> 20 (readable dark-green bottom, not a blue wash), crown arcs
  // 12 -> 16 (unmistakably green lit crown), knots 14 -> 18 (more internal edge per lobe).
  const P = [
    { base: "#5c7a40", top: "#76904f", bot: "#4a6332" },
    { base: "#879e5d", top: "#9db370", bot: "#6f8247" },
    { base: "#94944e", top: "#ada464", bot: "#7a7a3a" },
  ][v % 3];
  return ctex("leafVarHD" + v, 256, 128, (g, r) => {
    const base = new THREE.Color(P.base), top = new THREE.Color(P.top), bot = new THREE.Color(P.bot);
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, "#" + top.getHexString()); gr.addColorStop(0.42, "#" + base.getHexString()); gr.addColorStop(1, "#" + bot.getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    for (let k = 0; k < 70; k++) {
      const x = r() * 256, y = 10 + r() * 108, rad = 5 + r() * 9, light = y < 64 ? r() < 0.7 : r() < 0.25;
      for (const ox of [-256, 0, 256]) {
        g.strokeStyle = light ? "rgba(225,255,170,0.38)" : "rgba(20,70,30,0.38)"; g.lineWidth = 2.5; g.lineCap = "round";
        g.beginPath(); g.arc(x + ox, y + rad * 0.6, rad, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      }
    }
    // B4 — hard edges INSIDE the canopy (R3 grove: strict edges need high-contrast dark/light
    // pairs, not just mid-tone dabs): dark outline arcs along the shaded belly + bright rim arcs
    // along the sunlit crown, both thicker + stronger alpha than the soft dabs above.
    for (let k = 0; k < 20; k++) {
      const x = r() * 256, y = 68 + r() * 52, rad = 6 + r() * 10;
      for (const ox of [-256, 0, 256]) {
        g.strokeStyle = "rgba(14,48,18,0.6)"; g.lineWidth = 4; g.lineCap = "round";
        g.beginPath(); g.arc(x + ox, y + rad * 0.6, rad, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      }
    }
    for (let k = 0; k < 16; k++) {
      const x = r() * 256, y = 6 + r() * 44, rad = 5 + r() * 9;
      for (const ox of [-256, 0, 256]) {
        g.strokeStyle = "rgba(240,255,185,0.55)"; g.lineWidth = 3; g.lineCap = "round";
        g.beginPath(); g.arc(x + ox, y + rad * 0.6, rad, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      }
    }
    for (let k = 0; k < 18; k++) { // darker leaf-cluster knots (canopy reads clumped, not one smooth ball)
      const x = r() * 256, y = 20 + r() * 90, rad = 6 + r() * 10;
      g.fillStyle = "rgba(30,60,25,0.3)";
      g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
      g.strokeStyle = "rgba(18,45,20,0.4)"; g.lineWidth = 1.5; g.stroke();
    }
  });
};

/** B3 — haystack straw: golden vertical strokes (cone v-axis = height, so strokes run apex-to-base),
 *  3 straw tones + a few dark flecks. Plain-colour hay reads as a flat yellow blob (the defect). */
export const strawHD = () => ctex("strawHD", 256, 256, (g, r) => {
  g.fillStyle = "#d9b45e"; g.fillRect(0, 0, 256, 256);
  g.lineCap = "round";
  for (let i = 0; i < 170; i++) {
    const x = r() * 256, y = r() * 256, len = 20 + r() * 60;
    g.strokeStyle = pick(r, ["rgba(185,143,58,0.55)", "rgba(232,204,125,0.55)", "rgba(168,127,46,0.5)", "rgba(240,220,150,0.4)"]);
    g.lineWidth = 1.5 + r() * 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + len); g.stroke();
  }
  for (let i = 0; i < 26; i++) { // dark flecks / shadowed straw
    g.fillStyle = "rgba(120,85,30,0.3)";
    g.beginPath(); g.ellipse(r() * 256, r() * 256, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, TAU); g.fill();
  }
});

/** Chain strand: 4 faces side by side (Strand uv: u = k / 4 around the tube), 1024 px = 2 m along (512 texels/m).
 *  Ref iron: blue-grey with a painted matcap-like bright band (#e3d5c6-#e8e7df, ~25-30 % of the area), mids
 *  #586076 / #8790a6, darks #282f41 (L* 19). Ours renders #040d16 / #050b1b (L* 3-5). */
export const chainHD = () => ctex("chainHD", 256, 1024, (g) => {
  // MAT pass: slate blue-grey (was saturated navy #262c3e / #5f6880). Only a fallback now: build.ts Strand builds
  // real link geometry for the chain material (lam("chainHD")), this map is used if anything else asks for it.
  const F = 64, P = 128; // face width, link pitch 0.25 m
  g.fillStyle = "#4a5160"; g.fillRect(0, 0, 256, 1024);
  for (let f = 0; f < 4; f++) {
    const cx = f * F + F / 2;
    for (let i = 0; i < 1024 / P; i++) {
      const cy = i * P + P / 2;
      if (i % 2 === 0) { // face-on link
        g.lineWidth = 15; g.strokeStyle = "#8a93a3"; g.beginPath(); g.ellipse(cx, cy, 22, 58, 0, 0, TAU); g.stroke();
        g.lineWidth = 2.5; g.strokeStyle = "#3a404d";
        for (const d of [-7.5, 7.5]) { g.beginPath(); g.ellipse(cx, cy, 22 + d, 58 + d, 0, 0, TAU); g.stroke(); }
        g.lineWidth = 5; g.strokeStyle = "#e4e6ea"; g.beginPath(); g.ellipse(cx, cy, 22, 58, 0, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
        g.fillStyle = "#fbfaf4"; g.beginPath(); g.arc(cx - 15, cy - 40, 2.5, 0, TAU); g.fill();
      } else { // edge-on link
        rr(g, cx - 8, cy - 62, 16, 124, 8); g.fillStyle = "#7d8696"; g.fill();
        g.strokeStyle = "#3a404d"; g.lineWidth = 2.5; g.stroke();
        g.fillStyle = "#d9dce3"; g.fillRect(cx - 5, cy - 52, 3, 104);
      }
    }
  }
});


/** B4 — chimney brick, 128 x 512 for the stove pipe (0.16 m wide x 1.5 m tall, boxGeo tile 0 =
 *  whole texture per face): 6 courses, 2 bricks per course (~0.08 m bricks — right scale for a
 *  stove pipe), warm red-brown with per-brick jitter + pale mortar + light top lip + dark outline
 *  per brick, soot-blackened band at the top. Replaces the flat dark-grey MdoorIron pipe that read
 *  as a black monolith in f751/f781/f1471. */
export const chimneyBrick = () => ctex("chimneyBrick", 128, 512, (g, r) => {
  const W = 128, H = 512;
  g.fillStyle = "#d8cbb2"; g.fillRect(0, 0, W, H); // pale mortar
  const rows = 6, bh = H / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * bh, off = (row % 2) * 32;
    for (let i = -1; i < 3; i++) {
      const x = i * 64 - off;
      g.fillStyle = jit(r, pick(r, ["#b4502f", "#a8482a", "#bd5a35", "#9c4526", "#c06440"]), 0.16, 5, 0.12);
      g.fillRect(x + 2, y + 2, 60, bh - 4);
      g.fillStyle = "rgba(255,235,210,0.18)"; g.fillRect(x + 4, y + 2, 56, 3); // light top lip
      g.fillStyle = "rgba(70,30,20,0.16)"; g.fillRect(x + 4, y + bh - 5, 56, 3); // bottom shade
      g.strokeStyle = "rgba(60,35,25,0.5)"; g.lineWidth = 1.5; g.strokeRect(x + 2, y + 2, 60, bh - 4);
    }
  }
  for (let i = 0; i < 8; i++) { // soot blotches, denser toward the top
    const x = U(r, 0, W), y = U(r, 0, 150), rad = U(r, 12, 40);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(40,32,28,0.35)"); gr.addColorStop(1, "rgba(40,32,28,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
});

/** B4 — hot stove plate, 256 x 256 for the stoveTop slab (boxGeo tile 0 = whole texture on the
 *  top face): dark iron, NOT pale yellow — glowing orange cracks + ember dots + corner rivets.
 *  The old Mfire slab (flat colour 2.2,1.1,0.25) rendered as a pale-yellow board in f751/f781/f1471.
 *  Pair with MeshBasicMaterial colour (1.6,1.05,0.6) so the cracks stay hot enough to bloom. */
export const hotPlateTex = () => ctex("hotPlate", 256, 256, (g, r) => {
  const W = 256, H = 256;
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, "#3a3230"); gr.addColorStop(0.55, "#2c2624"); gr.addColorStop(1, "#241f1e");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { // brushed-iron streaks
    const y = r() * H;
    g.strokeStyle = pick(r, ["rgba(120,105,95,0.14)", "rgba(20,16,14,0.2)"]); g.lineWidth = 1.5 + r() * 2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + (r() - 0.5) * 10); g.stroke();
  }
  // glowing cracks: jagged orange polylines with a soft outer glow, 5 across the plate
  for (let k = 0; k < 5; k++) {
    let x = U(r, 20, W - 20), y = U(r, 20, 40);
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < 6; s++) { x += U(r, -26, 26); y += U(r, 22, 40); pts.push([x, y]); }
    for (const [lw, col] of [[9, "rgba(255,90,0,0.28)"], [4, "#ff7a1e"], [1.8, "#ffc46a"]] as const) {
      g.strokeStyle = col; g.lineWidth = lw; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); pts.forEach(([px, py], i) => { if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke();
    }
  }
  for (let i = 0; i < 12; i++) { // ember dots
    const x = U(r, 16, W - 16), y = U(r, 16, H - 16), rad = U(r, 4, 10);
    const eg = g.createRadialGradient(x, y, 0, x, y, rad);
    eg.addColorStop(0, "rgba(255,180,70,0.95)"); eg.addColorStop(0.6, "rgba(255,110,20,0.5)"); eg.addColorStop(1, "rgba(255,110,20,0)");
    g.fillStyle = eg; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  for (const [x, y] of [[18, 18], [W - 18, 18], [18, H - 18], [W - 18, H - 18]] as const) { // rivets
    g.fillStyle = "#17120f"; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,240,215,0.5)"; g.beginPath(); g.arc(x - 2, y - 2, 2, 0, TAU); g.fill();
  }
});

/* ================= R7d-paint — NEW exports (koordinator/W1 wiring, see PROGRES-R7D.md §6) ================ */

/** R7d-paint (d) — TIRE FACE, 1024x1024, for a full-face disc: CircleGeometry UV inscribes the disc
 *  in the [0,1] square, centre (512,512) = hub, texture radius 512 px = world 0.50 m (the Dunlop
 *  torus is R 0.34 + tube 0.16 = 0.50 m outer). Rings, in texture px (world m = px / 1024):
 *   - tread ring r 418-505 (0.41-0.49 m): 28 radial tread blocks, alternating warm rubber, light lip
 *     on the outer edge, dark grooves between blocks;
 *   - bead shadow r 400-418; sidewall r 250-400: dark rubber + 72 radial ribs + 2 raised rings;
 *   - lettering (cream #f5efe0, dark outline): "DUNLOP" on the BOTTOM arc, "1888" left, "PNEUMATIC"
 *     right — the TOP-CENTRE wedge is left CLEAR on purpose: the existing dunlopLabel plane
 *     (world.ts buildDunlopTire, y 0.3, z -0.175) already carries DUNLOP there; doubling the text
 *     would read as a misprint at its edges;
 *   - hub r 0-245 (steel + brushed streaks + 6 bolts + brass cap) — NOTE: on the CURRENT innerDisc
 *     (CircleGeometry 0.33, z -0.05) the 3D steel hub cylinder (r 0.16) covers the texture hub, so
 *     only the sidewall + lettering show; the texture hub appears when the face disc is larger.
 *  WIRING (world.ts, W1 — NOT done here, paint.ts only):
 *   (A) drop-in: `MtireInner = lam("tireInner", () => ({ map: tireFaceHD() }))` — zero geometry
 *       change; the disc then shows sidewall ribs + rings + bottom DUNLOP + side marks instead of
 *       flat #241c14 (the "cakram gelap datar" of f1701). The texture's outer tread ring is cropped
 *       by the 0.33 disc — harmless.
 *   (B) recommended for the ending (R7a ban 3/4): new `CircleGeometry(0.5, 48)` face disc at local
 *       z -0.17, rotation.y = PI, `map: tireFaceHD()`, added to buildDunlopTire() — the full face
 *       (tread ring + sidewall + lettering + hub) reads as one tyre face; the dunlopLabel plane
 *       (z -0.175) stays 5 mm in front of it, no z-fight. Verify in re-stills R7 f1701: the face
 *       must NOT hide the 3D tread blocks around the rim from the S10c angle.
 *  Reference for the look: Timeless wheel CU (banding-karet-2-roda.jpg, right panel) — black tyre,
 *  white ring + sidewall lettering, silver hub with GOLD nuts, saturated blue/red livery behind it.
 *  The tyre itself cannot supply the blue/red — those come from W1/W2 props around it. */
export const tireFaceHD = () => ctex("tireFaceHD", 1024, 1024, (g, r) => {
  const S = 1024, C = 512;
  g.fillStyle = "#17120d"; g.fillRect(0, 0, S, S);
  // soft volume shading: lighter upper-right, darker lower-left (the face reads modelled, not flat)
  let vg = g.createRadialGradient(C - 180, C - 200, 60, C - 180, C - 200, 620);
  vg.addColorStop(0, "rgba(255,240,220,0.10)"); vg.addColorStop(1, "rgba(255,240,220,0)");
  g.fillStyle = vg; g.fillRect(0, 0, S, S);
  vg = g.createRadialGradient(C + 200, C + 220, 60, C + 200, C + 220, 620);
  vg.addColorStop(0, "rgba(0,0,0,0.14)"); vg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = vg; g.fillRect(0, 0, S, S);
  // ---- tread ring: 28 radial blocks, r 418-505
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    g.save(); g.translate(C, C); g.rotate(a);
    g.fillStyle = i % 2 ? "#2e241a" : "#241c14";
    g.fillRect(-34, -505, 68, 87);
    g.fillStyle = "rgba(255,240,215,0.20)"; g.fillRect(-34, -505, 68, 5); // light outer lip
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(-34, -424, 68, 6);       // dark inner groove
    g.restore();
    // dark groove between blocks
    const ga = a + Math.PI / 28;
    g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(C + Math.cos(ga) * 420, C + Math.sin(ga) * 420);
    g.lineTo(C + Math.cos(ga) * 505, C + Math.sin(ga) * 505);
    g.stroke();
  }
  // ---- bead shadow ring r 400-418
  g.fillStyle = "#100c08"; g.beginPath(); g.arc(C, C, 418, 0, TAU); g.arc(C, C, 400, 0, TAU, true); g.fill();
  // ---- sidewall r 250-400: base + 72 radial ribs + 2 raised rings
  g.fillStyle = "#241d16"; g.beginPath(); g.arc(C, C, 400, 0, TAU); g.arc(C, C, 250, 0, TAU, true); g.fill();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    g.strokeStyle = i % 2 ? "rgba(255,240,220,0.06)" : "rgba(0,0,0,0.10)"; g.lineWidth = 3;
    g.beginPath();
    g.moveTo(C + Math.cos(a) * 256, C + Math.sin(a) * 256);
    g.lineTo(C + Math.cos(a) * 394, C + Math.sin(a) * 394);
    g.stroke();
  }
  for (const [rr, a] of [[392, 0.13], [262, 0.13]] as const) { // raised rings (light line + dark line below)
    g.strokeStyle = `rgba(255,245,230,${a})`; g.lineWidth = 6;
    g.beginPath(); g.arc(C, C, rr, 0, TAU); g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 3;
    g.beginPath(); g.arc(C, C, rr - 6, 0, TAU); g.stroke();
  }
  // ---- lettering (arc text: side marks tops point radially OUTWARD like a real sidewall;
  // the bottom DUNLOP tops point INWARD so it reads upright in the still — outward bottom
  // text is authentic tyre style but reads as upside-down lettering on screen).
  const arcText = (text: string, radius: number, a0: number, a1: number, font: string, inward = false) => {
    const n = text.length;
    g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * (n === 1 ? 0.5 : i / (n - 1)));
      const x = C + Math.cos(a) * radius, y = C + Math.sin(a) * radius;
      g.save(); g.translate(x, y); g.rotate(inward ? a - Math.PI / 2 : a + Math.PI / 2);
      g.lineWidth = 6; g.strokeStyle = "rgba(20,16,12,0.9)"; g.strokeText(text[i], 0, 0);
      g.fillStyle = "#f5efe0"; g.fillText(text[i], 0, 0);
      g.restore();
    }
  };
  // canvas angles: 0 = right, PI/2 = bottom. Bottom arc runs 135deg -> 45deg (left to right along the bottom).
  arcText("DUNLOP", 330, (135 * Math.PI) / 180, (45 * Math.PI) / 180, "bold 64px sans-serif", true);
  // 1888: sweep 210deg -> 150deg so "1" lands upper-left and it reads top-to-bottom like PNEUMATIC.
  arcText("1888", 330, (210 * Math.PI) / 180, (150 * Math.PI) / 180, "bold 44px sans-serif");
  arcText("PNEUMATIC", 330, (-30 * Math.PI) / 180, (30 * Math.PI) / 180, "bold 30px sans-serif");
  for (const a of [Math.PI * 0.25, Math.PI * 0.75] as const) { // small cream dots flanking the top wedge
    g.fillStyle = "#f5efe0"; g.beginPath();
    g.arc(C + Math.cos(a) * 330, C + Math.sin(a) * 330, 7, 0, TAU); g.fill();
  }
  // ---- scuffs on the sidewall
  for (let i = 0; i < 8; i++) {
    const a = U(r, 0, TAU), rad = U(r, 280, 380);
    g.strokeStyle = "rgba(235,220,195,0.07)"; g.lineWidth = U(r, 4, 9); g.lineCap = "round";
    g.beginPath(); g.arc(C, C, rad, a, a + U(r, 0.2, 0.5)); g.stroke();
  }
  // ---- hub r 0-245 (visible only on a face disc larger than the 3D hub, see header)
  g.fillStyle = "#7d838c"; g.beginPath(); g.arc(C, C, 245, 0, TAU); g.fill();
  for (let i = 0; i < 60; i++) { // brushed-steel streaks
    const a = U(r, 0, TAU);
    g.strokeStyle = i % 2 ? "rgba(255,255,255,0.08)" : "rgba(20,24,30,0.08)"; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(C + Math.cos(a) * 78, C + Math.sin(a) * 78);
    g.lineTo(C + Math.cos(a) * 240, C + Math.sin(a) * 240);
    g.stroke();
  }
  g.strokeStyle = "#3a3d42"; g.lineWidth = 10; g.beginPath(); g.arc(C, C, 238, 0, TAU); g.stroke();
  for (let i = 0; i < 6; i++) { // 6 bolts
    const a = (i / 6) * TAU, bx = C + Math.cos(a) * 150, by = C + Math.sin(a) * 150;
    g.fillStyle = "#2e3136"; g.beginPath(); g.arc(bx, by, 16, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,245,230,0.5)"; g.beginPath(); g.arc(bx - 5, by - 5, 4, 0, TAU); g.fill();
  }
  g.fillStyle = "#c9a227"; g.beginPath(); g.arc(C, C, 70, 0, TAU); g.fill(); // brass cap
  g.fillStyle = "rgba(255,240,200,0.5)"; g.beginPath(); g.arc(C - 18, C - 18, 16, 0, TAU); g.fill();
  g.fillStyle = "#8a6d1a"; g.beginPath(); g.arc(C, C, 12, 0, TAU); g.fill();
  g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 4; g.beginPath(); g.arc(C, C, 250, 0, TAU); g.stroke();
});

/** R7d-paint (e) — FIELD PATCH, 512x512, for the flat-colour field patches (world.ts B5/R5:
 *  CircleGeometry discs, `lam("fieldPatch...", () => ({ color }))`). CircleGeometry UV inscribes the
 *  disc in the square, so draw across the whole canvas; corners are never sampled. Variants match
 *  the world.ts colour lists: 0 dark chocolate soil #4a3220 (the ~25% flat brown trapezoid at the
 *  bottom-right of f1701), 1 pale lime grass #a8b878, 2 ochre #c9a45a, 3 mid green #6b7a3e.
 *  WIRING (world.ts, W1 — NOT done here): replace `lam("fieldPatchR5_" + ci + "_" + px,
 *  () => ({ color: nearPatchCols[ci % 4] }))` with `lam(..., () => ({ map: fieldPatchHD(ci) }))`,
 *  and the B5 `lam("fieldPatch" + i, () => ({ color: patchCols[i % 8] }))` with
 *  `fieldPatchHD(i % 4)`. Same geometry, same positions — only the flat colour becomes texture. */
export const fieldPatchHD = (v: number) => {
  const P = [
    { base: "#4a3220", clods: ["#3a2c1e", "#5a4028", "#6b4a2f", "#2e241a", "#8a6a44", "#241a10"], stone: "#bb935f", kind: "soil" },
    { base: "#a8b878", clods: ["#8a9455", "#6f7c4a", "#9d976e"], stone: "#f7f3e8", kind: "grass" },
    { base: "#c9a45a", clods: ["#a87b4e", "#8a5f3c", "#d9b45e"], stone: "#f2d95a", kind: "dry" },
    // R7d-paint v2: v3 clods widened (#3d4c22 dark + #93a45e pale) — the old clods sat within
    // ~5% luminance of the #6b7a3e base, so the grass patch measured edge 0.48% (near-flat).
    { base: "#6b7a3e", clods: ["#4a5c28", "#556b32", "#7d8a4a", "#3d4c22", "#93a45e"], stone: "#d9c9a0", kind: "grass" },
  ][((v % 4) + 4) % 4];
  return ctex("fieldPatchHD" + v, 512, 512, (g, r) => {
    const S = 512;
    g.fillStyle = P.base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) { // broad tone drift so the disc is never one flat tint
      const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 70, 170), light = r() > 0.5;
      wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, light ? "255,240,200" : "40,28,16", light ? 0.12 : 0.16));
    }
    if (P.kind === "soil" || P.kind === "dry") {
      for (let i = 0; i < 130; i++) { // soil clods, ~40% with a hard dark outline (the furrowHD recipe)
        const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 5, 16), ry = rx * U(r, 0.5, 0.8);
        wrap2(S, S, x, y, rx + 4, (xx, yy) => {
          g.fillStyle = pick(r, P.clods); g.beginPath(); g.ellipse(xx, yy, rx, ry, U(r, -0.4, 0.4), 0, TAU); g.fill();
          // R7d-paint v2: outline rate 0.40 -> 0.55, top highlight 0.15 -> 0.28 — v0 soil clods
          // were too close in luminance to the #4a3220 base (edge 1.92%).
          if (r() < 0.55) { g.strokeStyle = "rgba(38,26,16,0.55)"; g.lineWidth = 2; g.stroke(); }
          g.fillStyle = "rgba(235,205,160,0.28)"; g.beginPath(); g.ellipse(xx - rx * 0.25, yy - ry * 0.35, rx * 0.45, ry * 0.4, 0, 0, TAU); g.fill();
        });
      }
      for (let i = 0; i < 36; i++) { // pale stones
        g.fillStyle = pick(r, ["rgba(210,195,170,0.75)", "rgba(230,215,190,0.7)"]);
        g.beginPath(); g.arc(U(r, 0, S), U(r, 0, S), U(r, 1.5, 3.5), 0, TAU); g.fill();
      }
      for (let i = 0; i < 20; i++) { // straw flecks
        const x = U(r, 0, S), y = U(r, 0, S), a = U(r, 0, Math.PI);
        g.strokeStyle = "rgba(201,176,120,0.7)"; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * U(r, 6, 14), y + Math.sin(a) * U(r, 6, 14)); g.stroke();
      }
    } else { // grass variants: tufts + flowers + a few clods
      g.lineWidth = 2; g.lineCap = "round";
      for (let i = 0; i < 420; i++) {
        const x = U(r, 0, S), y = U(r, 0, S), h = U(r, 7, 16), lean = U(r, -3, 3), light = r() < 0.4;
        wrap2(S, S, x, y, 20, (xx, yy) => {
          // R7d-paint v2: tuft contrast up (light alpha 0.45 -> 0.60, dark 0.55 -> 0.65,
          // dark tuft (90,105,55) -> (58,72,30)) — v3 grass tufts were near-invisible on base.
          g.strokeStyle = light ? "rgba(190,196,130,0.60)" : "rgba(58,72,30,0.65)";
          g.beginPath(); g.moveTo(xx - 3 + lean, yy - h); g.lineTo(xx, yy); g.lineTo(xx + 3 + lean, yy - h * 0.8); g.stroke();
        });
      }
      for (let i = 0; i < 5; i++) {
        const x = U(r, 0, S), y = U(r, 0, S);
        g.fillStyle = pick(r, ["#f7f3e8", "#f4d24a", "#f3a9bb"]);
        g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill();
      }
      // R7d-paint v2: grass clods 40 -> 70, 30% with dark outline (v3 was the flattest patch).
      for (let i = 0; i < 70; i++) {
        const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 4, 10);
        g.fillStyle = pick(r, P.clods); g.beginPath(); g.ellipse(x, y, rx, rx * 0.6, 0, 0, TAU); g.fill();
        if (r() < 0.3) { g.strokeStyle = "rgba(46,56,22,0.5)"; g.lineWidth = 1.6; g.stroke(); }
      }
    }
    for (let i = 0; i < 200; i++) { // fine grit
      g.fillStyle = pick(r, ["rgba(59,45,39,0.35)", "rgba(220,190,150,0.32)"]);
      g.beginPath(); g.arc(U(r, 0, S), U(r, 0, S), U(r, 0.8, 2.2), 0, TAU); g.fill();
    }
  });
};

/** R7d-paint (e) — SULFUR LUMPS, 256x256, for the flat-colour sulfur lumps (world.ts Msulfur
 *  `lam("sulfur", () => ({ color: "#e8c832" }))` — the smooth yellow blobs in f1361/f1471/f815).
 *  Lumpy yellow: darker ochre lumps with outline + pale top, flecks. Sphere UV wraps in u, so lumps
 *  near the left/right edge are drawn twice via wrapX (no seam line on the lump spheres).
 *  WIRING (world.ts, W1 — NOT done here): `lam("sulfur", () => ({ map: sulfurHD() }))`. */
export const sulfurHD = () => ctex("sulfurHD", 256, 256, (g, r) => {
  const S = 256;
  g.fillStyle = "#e8c832"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 14, 34), ry = rx * U(r, 0.55, 0.8);
    const col = pick(r, ["#d9b41e", "#f2d95a", "#c9a41c", "#e8c832"]);
    wrapX(S, x, rx + 4, (xx) => {
      g.fillStyle = col; g.beginPath(); g.ellipse(xx, y, rx, ry, U(r, -0.3, 0.3), 0, TAU); g.fill();
      g.strokeStyle = "rgba(120,90,10,0.35)"; g.lineWidth = 2; g.stroke();
      g.fillStyle = "rgba(255,246,180,0.35)";
      g.beginPath(); g.ellipse(xx - rx * 0.25, y - ry * 0.35, rx * 0.45, ry * 0.4, 0, 0, TAU); g.fill();
    });
  }
  for (let i = 0; i < 12; i++) { // dark flecks / shadowed crumbs
    g.fillStyle = "rgba(120,90,10,0.3)";
    g.beginPath(); g.ellipse(U(r, 0, S), U(r, 0, S), 2 + r() * 4, 1.5 + r() * 3, r() * 3, 0, TAU); g.fill();
  }
  for (let i = 0; i < 8; i++) { // pale crystalline highlights
    g.fillStyle = "rgba(255,250,200,0.5)";
    g.beginPath(); g.arc(U(r, 0, S), U(r, 0, S), U(r, 2, 4), 0, TAU); g.fill();
  }
});
