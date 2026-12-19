'use strict';
/* Bit Raptor · title: the title card, and the opening's picture of the eclipse. The wordmark is painted in the player ship's material and the Shadow Core behind it in the Dark Prince's,
   so both follow every palette and detail style. The still parts are baked once per look, like the sprites. */
const TitleCard = (() => {
const SUBHEAD = 'SHADOW CORE';
const CORE = { x: 160, y: 62, r: 46, reach: 24, frames: 24, fps: 9 };
const BAND = [34, 108]; // top and bottom edge of the strip behind the wordmark; the core breaks out of it on both sides
const MARK = { x: 25, y: 43, sx: 1.16, sy: 1.15, cap: 28, tail: 47 }; // where the wordmark sits, how far its glyphs are stretched, and their heights

/* ---------- the wordmark: each glyph is [width, solid shapes, cut-out shapes], drawn 28 tall. An R's leg runs on below the line as a talon. ---------- */
const R_GLYPH = [26,
  [[[0, 0], [19, 0], [24, 5], [24, 13], [19, 18], [8, 18], [8, 28], [0, 28]], [[9, 16], [18, 16], [24, 24], [25, 33], [21, 41], [13, 47], [16, 38], [16, 30], [13, 24]]],
  [[[8, 6], [15, 6], [16, 7], [16, 11], [15, 12], [8, 12]]]];
const GLYPHS = {
  B: [24, [[[0, 0], [19, 0], [24, 5], [24, 11], [21, 14], [24, 17], [24, 23], [19, 28], [0, 28]]],
    [[[8, 6], [15, 6], [16, 7], [16, 10], [15, 11], [8, 11]], [[8, 17], [15, 17], [16, 18], [16, 21], [15, 22], [8, 22]]]],
  I: [8, [[[0, 0], [8, 0], [8, 28], [0, 28]]], []],
  T: [24, [[[0, 0], [24, 0], [21, 7], [16, 7], [16, 28], [8, 28], [8, 7], [3, 7]]], []],
  R: R_GLYPH,
  A: [26, [[[9, 0], [17, 0], [26, 28], [18, 28], [16, 21], [10, 21], [8, 28], [0, 28]]], [[[13, 5], [16, 15], [10, 15]]]],
  P: [24, [[[0, 0], [19, 0], [24, 5], [24, 14], [19, 19], [8, 19], [8, 28], [0, 28]]], [[[8, 6], [15, 6], [16, 7], [16, 12], [15, 13], [8, 13]]]],
  O: [24, [[[5, 0], [19, 0], [24, 5], [24, 23], [19, 28], [5, 28], [0, 23], [0, 5]]], [[[9, 6], [15, 6], [16, 7], [16, 21], [15, 22], [9, 22], [8, 21], [8, 7]]]],
};
const PLATE = [128, 82, 156, 19]; // x, y, width, height of the dark plate under RAPTOR that carries the subhead; the talons overlap its ends
const PAD = 4; // room around the baked wordmark for its outline and depth
const FACE = (() => {
  const s = 'BIT RAPTOR', { sx, sy, tail } = MARK, at = []; let w = 0;
  for (const ch of s) { if (ch === ' ') { w += 11; continue; } at.push([w, GLYPHS[ch]]); w += GLYPHS[ch][0] + 2; }
  const W = Math.ceil((w - 2) * sx) + PAD * 2, H = Math.ceil(tail * sy) + PAD * 2, on = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i - PAD + 0.5) / sx, y = (j - PAD + 0.5) / sy;
    if (at.some(([gx, g]) => g[1].some(p => inPoly(x - gx, y, p)) && !g[2].some(p => inPoly(x - gx, y, p)))) on[j * W + i] = 1;
  }
  return { W, H, has: (i, j) => i >= 0 && j >= 0 && i < W && j < H && on[j * W + i] === 1 };
})();
/* steel: light at the top, darkening to a horizon line, then light again. A talon runs from dark to a bright tip. */
function steel(i, j) {
  if (!FACE.has(i, j - 1)) return 4;
  const f = (j - PAD) / (MARK.cap * MARK.sy), odd = (i + j) & 1;
  if (f >= 1) { const k = (f - 1) / (MARK.tail / MARK.cap - 1); return k < 0.3 ? 2 : k < 0.45 ? 2 + odd : k < 0.75 ? 3 : 4; }
  if (!FACE.has(i, j + 1)) return 1;
  return f < 0.2 ? 4 : f < 0.28 ? 3 + odd : f < 0.42 ? 3 : f < 0.5 ? 2 + odd : f < 0.56 ? 1 : f < 0.7 ? 2 : f < 0.78 ? 2 + odd : 3;
}

const shade = (c, i, j) => Array.isArray(c) ? c[(i + j) & 1] : c;
const isLight = U => luma(U.bg) > 0.5;
/* the core's own colour where it reads against the look's background, and the plain text colour where it does not */
const legible = (c, U) => Math.abs(luma(pick(c)) - luma(U.bg)) > 0.3 ? pick(c) : U.fg;

function bakeMark(T) {
  const U = T.ui, steelMat = T.mats.player, coreMat = T.mats.ogre, { W, H, has } = FACE, [c, x] = mk(W, H);
  const solid = (i, j) => has(i, j) || has(i, j - 1) || has(i, j - 2) || has(i, j - 3); // the face and the depth under it
  const near = (i, j, r) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (solid(i + a, j + b)) return true; return false; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const col = has(i, j) ? shade(steelMat[steel(i, j)], i, j) : solid(i, j) ? shade(coreMat[2], i, j) : near(i, j, 1) ? shade(steelMat[0], i, j) : near(i, j, 2) ? U.bg : null;
    if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); }
  }
  return c;
}
/* a still of the wordmark's face alone, to clip the glint to */
const FACE_MASK = (() => { const [c, x] = mk(FACE.W, FACE.H); x.fillStyle = '#ffffff'; for (let j = 0; j < FACE.H; j++) for (let i = 0; i < FACE.W; i++) if (FACE.has(i, j)) x.fillRect(i, j, 1, 1); return c; })();

/* the small type: the subhead on its plate, and the chapter under BIT on a patch of the band, so nothing behind either one shows through */
function bakeType(T, chapter) {
  const U = T.ui, [c, x] = mk(VW, VH), hi = legible(T.mats.ogre[4], U), lo = legible(T.mats.ogre[3], U), edge = pick(T.mats.ogre[2]);
  const [px, py, pw, ph] = PLATE, cells = [...SUBHEAD].map(ch => ch === ' ' ? 4 : 6), wide = cells.reduce((a, b) => a + b, -1) * 2;
  x.fillStyle = U.bg; x.fillRect(px, py - 1, pw, ph + 2); x.fillStyle = edge; x.fillRect(px, py, pw, 1); x.fillRect(px, py + ph - 1, pw, 1);
  let tx = 211 - (wide >> 1);
  [...SUBHEAD].forEach((ch, n) => {
    const g = FONT_BIG.rows[ch];
    if (g) for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (g[j][i] === '#') { x.fillStyle = j < 4 ? hi : lo; x.fillRect(tx + i * 2, py + 3 + j * 2, 2, 2); }
    tx += cells[n] * 2;
  });
  chapter.split(': ').forEach((s, i) => { x.fillStyle = U.bg; x.fillRect(MARK.x, 84 + i * 9, tinyW(s) + 2, 8); drawTiny(x, s, MARK.x + 1, 85 + i * 9, i ? U.fg : U.dim); });
  return c;
}

/* the Shadow Core: an eclipsed disc with a ragged corona and broken rings turning inside it. The frames loop. */
function bakeCore(T, f) {
  const { r: R, reach, frames } = CORE, M = T.mats.ogre, U = T.ui, half = R + reach, size = half * 2, [c, x] = mk(size, size);
  const ph = f / frames * Math.PI * 2, turn = f / frames * Math.PI / 3, disc = luma(pick(M[0])) < luma(U.bg) ? pick(M[0]) : U.bg;
  const ramp = isLight(U) ? [M[0], M[1], M[2], M[3]] : [M[4], M[3], M[2], M[1]];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const dx = i + 0.5 - half, dy = j + 0.5 - half, d = Math.hypot(dx, dy); if (d > half) continue;
    const a = Math.atan2(dy, dx); let col = null;
    if (d <= R) {
      const seg = (n, o) => mod(a + o, Math.PI * 2 / n) / (Math.PI * 2 / n);
      col = disc;
      if (d > R - 1.6) col = shade(isLight(U) ? M[3] : M[4], i, j);
      else if (d > R - 7 && d < R - 4.5 && seg(6, turn) < 0.7) col = shade(M[2], i, j);
      else if (d > R - 12 && d < R - 10.5 && seg(12, -turn) < 0.5) col = shade(M[1], i, j);
    } else {
      const ca = dx / d, sa = dy / d;
      const n = vnoise(ca * 5 + 20 + Math.cos(ph), sa * 5 + 20 + Math.sin(ph), 7) * 0.6 + vnoise(ca * 12 + 40 + Math.sin(ph) * 1.5, sa * 12 + 40 + Math.cos(ph) * 1.5, 9) * 0.4;
      const v = (d - R) / (4 + (reach - 4) * n * n * 1.9);
      if (v < 0.16) col = shade(ramp[0], i, j);
      else if (v < 0.4) col = shade(ramp[1], i, j);
      else if (v < 0.7) col = shade(ramp[2], i, j);
      else if (v < 1 && ((i + j) & 1)) col = shade(ramp[3], i, j);
    }
    if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); }
  }
  return c;
}

/* loose bits of the world being drawn into the core: [start angle, seconds to fall in, head start, how far out it begins] */
const BITS = (() => { const r = rng32(77), out = []; for (let i = 0; i < 26; i++) out.push([r() * Math.PI * 2, 3 + r() * 4, r(), 46 + r() * 70]); return out; })();
function drawBits(ctx, T, t) {
  const M = T.mats.ogre, cols = isLight(T.ui) ? [M[2], M[1], M[0]] : [M[2], M[3], M[4]];
  for (const [a0, per, off, far] of BITS) {
    const p = (t / per + off) % 1, d = CORE.r + far * (1 - p * p), a = a0 + p * p * 1.3, s = p < 0.75 ? 2 : 1;
    ctx.fillStyle = pick(cols[p < 0.4 ? 0 : p < 0.75 ? 1 : 2]); ctx.fillRect(Math.round(CORE.x + Math.cos(a) * d), Math.round(CORE.y + Math.sin(a) * d * 0.8), s, s);
  }
}
/* a glint that crosses the wordmark every few seconds */
let shine = null;
function drawGlint(ctx, T, t) {
  const p = (t % 5.5) / 0.9; if (p > 1) return;
  if (!shine) shine = mk(FACE.W, FACE.H);
  const [c, x] = shine, gx = -40 + p * (FACE.W + 60);
  x.globalCompositeOperation = 'copy'; x.drawImage(FACE_MASK, 0, 0); x.globalCompositeOperation = 'source-in';
  x.fillStyle = pick(T.mats.player[4]); x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx + 14, 0); x.lineTo(gx - 6, FACE.H); x.lineTo(gx - 20, FACE.H); x.fill();
  ctx.drawImage(c, MARK.x - PAD, MARK.y - PAD);
}

/* ---------- the opening's picture: the sun over the Fields of Vega ---------- */
const SUN_R = 42, GLOW = 70, LAND = 124; // the sun is a little smaller than the core, so the core hides all of it; LAND is the height of the horizon
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function bakeSun(T) {
  const M = T.mats.coin, [c, x] = mk(GLOW * 2, GLOW * 2);
  for (let j = 0; j < GLOW * 2; j++) for (let i = 0; i < GLOW * 2; i++) {
    const d = Math.hypot(i + 0.5 - GLOW, j + 0.5 - GLOW), lit = 0.6 * (1 - (d - SUN_R) / (GLOW - SUN_R));
    const col = d < SUN_R - 5 ? M[4] : d < SUN_R ? M[3] : d < GLOW && lit * 16 > BAYER[(j & 3) * 4 + (i & 3)] ? M[2] : null;
    if (col) { x.fillStyle = shade(col, i, j); x.fillRect(i, j, 1, 1); }
  }
  return c;
}
/* the core before it lights up: a plain dark disc with a thin edge */
function bakeDisc(T) {
  const M = T.mats.ogre, U = T.ui, R = CORE.r, [c, x] = mk(R * 2, R * 2), dark = luma(pick(M[0])) < luma(U.bg) ? pick(M[0]) : U.bg;
  for (let j = 0; j < R * 2; j++) for (let i = 0; i < R * 2; i++) { const d = Math.hypot(i + 0.5 - R, j + 0.5 - R); if (d < R) { x.fillStyle = d > R - 1.3 ? pick(M[2]) : dark; x.fillRect(i, j, 1, 1); } }
  return c;
}
function bakeLand(T) {
  const U = T.ui, [c, x] = mk(VW, VH - LAND);
  for (let i = 0; i < VW; i++) { const y = Math.round(vnoise(i * 0.022, 3, 5) * 11 + vnoise(i * 0.11, 9, 6) * 3); x.fillStyle = U.panel; x.fillRect(i, y, 1, VH); x.fillStyle = U.line; x.fillRect(i, y, 1, 1); }
  return c;
}

const baked = new Map();
function bakedFor(T) { let B = baked.get(T.id); if (!B) { B = { mark: bakeMark(T), type: {}, core: [] }; baked.set(T.id, B); } return B; }
function coreFrame(B, T, t) { const f = Math.floor(t * CORE.fps) % CORE.frames; return B.core[f] || (B.core[f] = bakeCore(T, f)); }
/* k is how far the core has slid over the sun, 0 to 1. shipY is the height of the Raptor, which climbs from behind the hills; leave it out for no ship. */
function eclipse(ctx, T, t, k, shipY) {
  const U = T.ui, B = bakedFor(T), half = CORE.r + CORE.reach; if (!B.sun) Object.assign(B, { sun: bakeSun(T), disc: bakeDisc(T), land: bakeLand(T) });
  ctx.fillStyle = U.bg; ctx.fillRect(0, 0, VW, VH);
  if (k < 1) {
    ctx.drawImage(B.sun, CORE.x - GLOW, CORE.y - GLOW);
    ctx.drawImage(B.disc, Math.round(CORE.x - CORE.r + (1 - k) * 150), Math.round(CORE.y - CORE.r - (1 - k) * 70));
  } else { drawBits(ctx, T, t); ctx.drawImage(coreFrame(B, T, t), CORE.x - half, CORE.y - half); }
  if (shipY != null) { const im = getArt(T).spr.player; ctx.drawImage(im, CORE.x - im.width, Math.round(shipY) - im.height, im.width * 2, im.height * 2); }
  ctx.drawImage(B.land, 0, LAND);
}
/* chapter is the small label under BIT, such as 'CHAPTER ONE: STATIC DAWN' */
function draw(ctx, T, t, chapter) {
  const U = T.ui, B = bakedFor(T), half = CORE.r + CORE.reach, core = coreFrame(B, T, t), type = B.type[chapter] || (B.type[chapter] = bakeType(T, chapter));
  ctx.fillStyle = U.bg; ctx.fillRect(0, BAND[0], VW, BAND[1] - BAND[0]);
  ctx.fillStyle = U.line; ctx.fillRect(0, BAND[0], VW, 1); ctx.fillRect(0, BAND[1] - 1, VW, 1);
  drawBits(ctx, T, t);
  ctx.drawImage(core, CORE.x - half, CORE.y - half);
  ctx.drawImage(type, 0, 0);
  ctx.drawImage(B.mark, MARK.x - PAD, MARK.y - PAD);
  drawGlint(ctx, T, t);
}
return { draw, eclipse };
})();
