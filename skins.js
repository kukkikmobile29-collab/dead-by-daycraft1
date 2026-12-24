// Minecraft skins: reading a file, keeping them on this device, and passing them around in a room.
// A skin is known by a short key: b0..b3 are the four that come with the game, u... are made from the picture itself.
'use strict';
const SKIN = {
  all: new Map(), mine: [], want: new Map(), db: null, // key -> { key, slim, url, face, t }
  async addBase(i, slim, src) { const im = await loadImg(src), c = this.canvas(64); c.g.drawImage(im, 0, 0); this.all.set('b' + i, { key: 'b' + i, slim, face: this.head(c.c), t: tex2D(c.c) }); },
  get(key) { return this.all.get(key) || null; }, has(key) { return this.all.has(key); }, ok: (k) => typeof k === 'string' && /^(b[0-3]|u[0-9a-z]{6,16}[sw])$/.test(k),
  model(key) { const s = this.get(key); return M[s && s.slim ? 'slim' : 'wide']; },
  canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; return { c, g }; },
  head(c) { const n = c.width / 64, o = this.canvas(Math.max(32, 8 * n)); o.g.drawImage(c, 8 * n, 8 * n, 8 * n, 8 * n, 0, 0, o.c.width, o.c.width); o.g.drawImage(c, 40 * n, 8 * n, 8 * n, 8 * n, 0, 0, o.c.width, o.c.width); return o.c.toDataURL(); },
  // ---- one picture in, one clean square skin out
  clean(im, slim) {
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height; if (!w || w % 64 || (w & (w - 1)) || w > 2048 || (h !== w && h * 2 !== w)) throw new Error('size');
    const N = Math.min(512, w), k = N / 64, { c, g } = this.canvas(N); if (N < w) g.imageSmoothingEnabled = true; g.drawImage(im, 0, 0, N, h / w * N);
    let d = g.getImageData(0, 0, N, N), p = d.data; const at = (x, y) => (y * N + x) * 4, each = (R, f) => { for (const [x, y, a, b] of R) for (let j = y * k; j < (y + b) * k; j++) for (let i = x * k; i < (x + a) * k; i++) f(at(i, j)); };
    const OVER = h === w ? [[32, 0, 32, 16], [0, 32, 56, 16], [0, 48, 16, 16], [48, 48, 16, 16]] : [[32, 0, 32, 16]]; let clear = false; each(OVER, (i) => { if (p[i + 3] < 250) clear = true; });
    if (!clear) { const q = [p[0], p[1], p[2]]; each([[0, 0, 64, 64]], (i) => { if (Math.abs(p[i] - q[0]) + Math.abs(p[i + 1] - q[1]) + Math.abs(p[i + 2] - q[2]) < 24) p[i + 3] = 0; }); } // saved without transparency: the background colour is the empty part
    if (slim === undefined) { let empty = true; if (h === w) each([[54, 20, 2, 12]], (i) => { if (p[i + 3] > 20) empty = false; }); slim = h === w && empty; }
    if (h !== w) { g.putImageData(d, 0, 0); for (const [x, y, a, b, X, Y] of [[4, 16, 4, 4, 20, 48], [8, 16, 4, 4, 24, 48], [0, 20, 4, 12, 24, 52], [4, 20, 4, 12, 20, 52], [8, 20, 4, 12, 16, 52], [12, 20, 4, 12, 28, 52], [44, 16, 4, 4, 36, 48], [48, 16, 4, 4, 40, 48], [40, 20, 4, 12, 40, 52], [44, 20, 4, 12, 36, 52], [48, 20, 4, 12, 32, 52], [52, 20, 4, 12, 44, 52]]) { g.save(); g.translate((X + a) * k, Y * k); g.scale(-1, 1); g.drawImage(c, x * k, y * k, a * k, b * k, 0, 0, a * k, b * k); g.restore(); } d = g.getImageData(0, 0, N, N); p = d.data; } // old half-height skins have one arm and one leg
    const A_ = slim ? 3 : 4, limb = (x, y, a) => [[x + 4, y, a * 2, 4], [x, y + 4, 8 + a * 2, 12]], BASE = [[8, 0, 16, 8], [0, 8, 32, 8], [20, 16, 16, 4], [16, 20, 24, 12], ...limb(40, 16, A_), ...limb(32, 48, A_), ...limb(0, 16, 4), ...limb(16, 48, 4)];
    let hole = 0, body = 0; each(BASE, (i) => { body++; if (p[i + 3] < 128) hole++; }); if (hole > body * .6) throw new Error('size');
    each(BASE, (i) => { if (p[i + 3] < 255) { if (p[i + 3] < 128) p[i] = p[i + 1] = p[i + 2] = 34; p[i + 3] = 255; } }); // the body itself is always solid, so nobody can play as an invisible person
    g.putImageData(d, 0, 0); return { c, slim: !!slim };
  },
  pack(c) { const a = c.toDataURL('image/png'), L = [a]; for (const q of [1, .95, .85]) { const b = c.toDataURL('image/webp', q); if (b.startsWith('data:image/webp')) L.push(b); } const s = L.slice(0, 2).sort((x, y) => x.length - y.length)[0]; return s.length < 640000 ? s : L.slice(2).find((x) => x.length < 640000) || L[L.length - 1]; },
  hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return ((b >>> 0) * 2097152 + (a >>> 11)).toString(36).slice(0, 14); },
  put(c, slim, url, key) { const n = c.width, t = tex2D(c, true, n > 64); if (n > 64) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, Math.log2(n / 64)); const s = { key: key || 'u' + this.hash(url) + (slim ? 's' : 'w'), slim, url, face: this.head(c), t }; const old = this.all.get(s.key); if (old) { gl.deleteTexture(t); return old; } this.all.set(s.key, s); return s; },
  // ---- skins of this player
  async load(file) {
    if (!file || file.size > 8e6) throw new Error('size'); const u = URL.createObjectURL(file); let im; try { im = await loadImg(u); } catch (e) { throw new Error('pic'); } finally { URL.revokeObjectURL(u); }
    const { c, slim } = this.clean(im), s = this.put(c, slim, this.pack(c)); this.keep(s); return s;
  },
  async arms(s, slim) { if (s.slim === slim) return s; const { c } = this.clean(await loadImg(s.url), slim), n = this.put(c, slim, this.pack(c)), i = this.mine.indexOf(s); this.mine = this.mine.filter((q) => q !== n); if (i >= 0) this.mine[this.mine.indexOf(s)] = n; this.drop(s); this.save(n); return n; },
  keep(s) { if (this.mine.includes(s)) return; this.mine.push(s); while (this.mine.length > 12) this.drop(this.mine[0]); this.save(s); },
  drop(s) { this.mine = this.mine.filter((q) => q !== s); this.tx((o) => o.delete(s.key)); },
  save(s) { this.tx((o) => o.put({ key: s.key, slim: s.slim, url: s.url, at: Date.now() })); },
  tx(f) { if (this.db) try { f(this.db.transaction('skins', 'readwrite').objectStore('skins')); } catch (e) {} },
  async restore() { // from this browser's storage; without it the skins last until the page closes
    try { this.db = await new Promise((ok, no) => { const r = indexedDB.open('dbd-daycraft', 1); r.onupgradeneeded = () => r.result.createObjectStore('skins', { keyPath: 'key' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(new Error('db')); setTimeout(() => no(new Error('db')), 2500); });
      const L = await new Promise((ok) => { const r = this.db.transaction('skins').objectStore('skins').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok([]); }); L.sort((a, b) => a.at - b.at); for (const q of L) try { const { c } = this.clean(await loadImg(q.url), q.slim); this.mine.push(this.put(c, q.slim, q.url, q.key)); } catch (e) {} } catch (e) {}
  },
  // ---- skins of the others in a room, sent in small pieces
  valid: (u) => typeof u === 'string' && u.length < 700000 && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(u),
  need(key, c) { if (!this.ok(key) || this.has(key) || !PREF.others) return; const w = this.want.get(key), now = performance.now(); if (w && now - w.at < 15000) return; if (this.want.size > 12) this.want.clear(); this.want.set(key, { at: now, n: 0, p: [] }); NET.raw(c, { t: 'sq', key }); },
  async piece(d) { // returns the skin once the last piece is in
    const w = this.want.get(d.key); if (!w || !(d.n > 0 && d.n <= 64) || !(d.i >= 0 && d.i < d.n) || typeof d.d !== 'string' || d.d.length > 12000 || w.p[d.i] !== undefined) return null; w.at = performance.now(); w.p[d.i] = d.d; if (++w.n < d.n) return null; this.want.delete(d.key); const u = w.p.join(''), slim = d.key.endsWith('s'); if (!this.valid(u)) return null;
    try { const { c } = this.clean(await loadImg(u), slim), s = this.put(c, slim, u, d.key); if (this.all.size > 60) for (const [k, q] of this.all) if (q !== s && k[0] === 'u' && !this.mine.includes(q) && !used(k)) { gl.deleteTexture(q.t); this.all.delete(k); break; } return s; } catch (e) { return null; }
  },
  send(c, key) { const s = this.get(key); if (!s || !s.url || !c) return; c.sk = c.sk || new Set(); if (c.sk.has(key)) return; c.sk.add(key); const n = Math.ceil(s.url.length / 12000); let i = 0; const go = () => { if (!c.open || i >= n) { c.sk.delete(key); return; } if (!(c.dataChannel && c.dataChannel.bufferedAmount > 90000)) { NET.raw(c, { t: 'sp', key, i, n, d: s.url.slice(i * 12000, ++i * 12000) }); } setTimeout(go, state === 'play' ? 60 : 20); }; go(); },
};
