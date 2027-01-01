// His face in the cut scene: the same one he always has, only the brows, the lids and the eyes move, in the same size of dots it was drawn with.
'use strict';
const FACE = {
  W: 64, H: 36, K: 4, Y: 1040, key: '', b: null, t: null, raw: null,
  // v: brow in, brow out (dots down +), brow nearer, lid down (1 = shut), lower lid up, look (dots to his side), pupil (1 normal, less = small), burn, crease, one: how much more the scarred side shuts
  N: { bi: 0, bo: 0, bx: 0, lid: 0, low: 0, look: 0, pu: 1, hot: 0, cr: 0, one: 0 },
  paint(B, v) {
    const W = 64, H = 36, O = new Uint8ClampedArray(B), at = (x, y) => (y * W + x) * 4, get = (x, y) => { const i = at(x, y); return [B[i], B[i + 1], B[i + 2]]; }, put = (x, y, c, a = 1) => { if (x < 0 || x >= W || y < 0 || y >= 27) return; const i = at(x, y); for (let j = 0; j < 3; j++) O[i + j] = O[i + j] * (1 - a) + c[j] * a; };
    const sk = (x, y, k = 1) => { const n = ((x * 7 + y * 13) % 5 - 2) * 1.1, s = (68 + (y > 23 ? (y - 23) * 11 : 0) + n) * k; return [s + 2, s - 1, s]; }, INK = [7, 5, 9], R = Math.round;
    for (const s of [0, 1]) { // his right eye is on the left of the picture
      const X = (u) => s ? 59 - u : u, U0 = 9, U1 = 24, shut = clamp(v.lid + (s ? 0 : v.one), 0, 1), wide = Math.max(0, -v.lid - (s ? 0 : 0)), I = [], P = [];
      // take out what moves
      for (let u = U0; u < U1; u++) for (let y = 10; y < 16; y++) { const c = get(X(u), y); if (c[0] + c[1] + c[2] < 130 && (u > 10 || y > 10)) put(X(u), y, sk(X(u), y, y > 13 ? .96 : 1)); }
      for (let u = 11; u < 23; u++) for (let y = 18; y < 23; y++) I.push([u, y, get(X(u), y)]);
      // the eye: white of it, then the iris moved and resized, then the lids over it
      const top = 18 - R(wide * 2), mid = s ? 17.5 : 17, dx = (s ? -1 : 1) * R(v.look), pu = clamp(v.pu, .4, 1.3), odd = dx || pu < .97 || wide > .2;
      if (odd) for (let u = 12; u < 23; u++) for (let y = top; y < 23; y++) { const e = Math.abs(u - 17) / 5.5, f = Math.abs(y - (top + 22) / 2) / ((23 - top) / 2); if (e * e + f * f * .55 > 1.25) { if (y < 18) continue; put(X(u), y, sk(X(u), y, .9)); continue; } const k = 1 - e * .42 - (y === top ? .25 : 0), w = clamp(wide * 1.4 + (pu < 1 ? .3 : 0), 0, 1); put(X(u), y, [(64 + w * 74) * k, (20 + w * 104) * k, (30 + w * 100) * k]); }
      for (let u = 12; u < 23; u++) for (let y = top; y < 23; y++) { const q = R(mid + (u - dx - mid) / pu), r = R(20 + (y - 20) / Math.max(pu, .75)); if (q < 13 || q > 20 || r < 18 || r > 21) continue; const c = get(X(q), r); if (!(c[0] > c[1] * 1.5 + 12 || c[0] > 180 || q > 15 && q < 19 && r < 21)) continue; if (odd && (q < 14 || q > 19) && r === 18) continue; const k = 1 + v.hot * .5; put(X(u), y, [c[0] * k + v.hot * 30, c[1] * k + v.hot * 12, c[2] * k + v.hot * 12]); }
      // upper lid: the lash line comes down, skin behind it; lower where he frowns
      for (let u = 8; u < 25; u++) { const in_ = clamp((u - 12) / 11, 0, 1), d = shut > 0 ? R(shut * 4.6 * (.86 + .14 * Math.sin(in_ * Math.PI))) : -R(wide * 2 * (1 - Math.abs(in_ - .5) * .7)), L = [16, 17].map((y) => get(X(u), y)), lash = (c) => c[0] + c[1] + c[2] < 110; if (!d) continue; if (u < 10) continue;
        for (const y of [16, 17]) if (lash(L[y - 16])) put(X(u), y, d > 0 ? sk(X(u), y, .84) : y + d < 16 || 1 ? O.slice(at(X(u), 18 + d), at(X(u), 18 + d) + 3) : L[0]); if (d > 0 && u > 10 && u < 24) for (let y = 18; y < 16 + d; y++) put(X(u), y, sk(X(u), y, .80)); if (u > 9 && u < 24) for (const y of [0, 1]) if (lash(L[y])) put(X(u), 16 + y + d, INK); }
      // lower lid up
      const lo = R(v.low * 2); if (lo && shut < .8) for (let u = 11; u < 23; u++) { for (let y = 23 - lo + 1; y <= 23; y++) put(X(u), y, sk(X(u), y, .9)); if (u > 11 && u < 22) put(X(u), 23 - lo, INK); } if (shut >= .8) for (let u = 11; u < 23; u++) for (let y = 22; y < 24; y++) put(X(u), y, sk(X(u), y, .92));
      // brow: three dots thick inside, one outside
      const nx = R(v.bx); for (let u = 9; u < 24; u++) { const k = (u - 9) / 14, y = R(10 + k * 1.9 + v.bo * (1 - k) + v.bi * k * k), th = k > .62 ? 2 : k > .2 ? 2 : 1; for (let j = 0; j < th; j++) put(X(u + nx), y + j, INK); if (k > .9) put(X(u + nx), y + 2, INK, .8); }
      // creases: between the brows and under the eye
      if (v.cr > .05) { for (let y = 12; y < 17; y++) put(X(26 + (y > 14 ? 1 : 0)), y, [22, 18, 22], v.cr * .8); for (let u = 13; u < 21; u++) put(X(u), 25, [34, 29, 33], v.cr * .55); put(X(24), 20, [30, 26, 30], v.cr * .7); put(X(25), 21, [30, 26, 30], v.cr * .7); }
    }
    return O;
  },
  // onto the model: only the dots that differ are written over the picture
  show(tex, v) {
    const k = Object.values(v).map((q) => Math.round(q * 8)).join(); if (tex !== this.t) { this.off(); this.t = tex; this.raw = this.read(tex); this.b = new Uint8Array(this.W * this.H * 4); for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.b.set(this.raw.subarray(((y * 4 + 2) * 256 + x * 4 + 2) * 4, ((y * 4 + 2) * 256 + x * 4 + 2) * 4 + 4), (y * this.W + x) * 4); }
    if (k === this.key) return; this.key = k; const O = this.paint(this.b, v), R = this.raw.slice(), B = this.b; for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) { const i = (y * this.W + x) * 4; if (O[i] === B[i] && O[i + 1] === B[i + 1] && O[i + 2] === B[i + 2]) continue; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const o = ((y * 4 + b) * 256 + x * 4 + a) * 4; R[o] = O[i]; R[o + 1] = O[i + 1]; R[o + 2] = O[i + 2]; } } this.put(R);
  },
  read(tex) { const f = gl.createFramebuffer(), old = gl.getParameter(gl.FRAMEBUFFER_BINDING), d = new Uint8Array(256 * 144 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.readPixels(0, this.Y, 256, 144, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, old); gl.deleteFramebuffer(f); return d; },
  put(d) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.Y, 256, 144, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); },
  off() { if (this.t && this.key) this.put(this.raw); this.t = null; this.key = ''; },
};
