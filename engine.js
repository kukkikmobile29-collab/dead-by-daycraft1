// Rendering, world data, collision and sound. All positions use map array coordinates: 1 unit = 1 block, ground top at y = 2.
'use strict';
const A = window.ASSETS, VQ = ((document.currentScript && document.currentScript.src) || '').split('?')[1] || '';
const bytes = (s) => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
// ---- unpacking: files are delta coded, split into byte planes and gzipped (see pack.py)
function inflate(s) { // for browsers without DecompressionStream
  let p = 10, bit = 0, nb = 0; const n = s[s.length - 4] | s[s.length - 3] << 8 | s[s.length - 2] << 16 | s[s.length - 1] << 24, o = new Uint8Array(n); let w = 0;
  const get = (k) => { while (nb < k) { bit |= s[p++] << nb; nb += 8; } const v = bit & ((1 << k) - 1); bit >>>= k; nb -= k; return v; };
  const tree = (L) => { const c = new Uint16Array(16), of = new Uint16Array(16), y = new Uint16Array(L.length); for (const l of L) c[l]++; c[0] = 0; for (let i = 1; i < 16; i++) of[i] = of[i - 1] + c[i - 1]; L.forEach((l, i) => { if (l) y[of[l]++] = i; }); return { c, y }; };
  const sym = (t) => { let c = 0, f = 0, x = 0; for (let l = 1; l < 16; l++) { c |= get(1); const k = t.c[l]; if (c - k < f) return t.y[x + c - f]; x += k; f = f + k << 1; c <<= 1; } return 0; };
  const LB_ = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  for (let last = 0; !last;) { last = get(1); const ty = get(2); if (!ty) { bit = nb = 0; const l = s[p] | s[p + 1] << 8; p += 4; o.set(s.subarray(p, p + l), w); p += l; w += l; continue; } let a, b;
    if (ty === 1) { a = tree([...Array(288)].map((_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); b = tree(Array(30).fill(5)); } else { const hl = get(5) + 257, hd = get(5) + 1, hc = get(4) + 4, cl = Array(19).fill(0); for (let i = 0; i < hc; i++) cl[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = get(3); const ct = tree(cl), L = []; while (L.length < hl + hd) { const v = sym(ct); if (v < 16) L.push(v); else { const q = v === 16 ? L[L.length - 1] : 0; let r = v === 16 ? 3 + get(2) : v === 17 ? 3 + get(3) : 11 + get(7); while (r--) L.push(q); } } a = tree(L.slice(0, hl)); b = tree(L.slice(hl)); }
    for (;;) { const v = sym(a); if (v < 256) o[w++] = v; else if (v === 256) break; else { let l = LB_[v - 257] + get(LE[v - 257]); const q = sym(b), dd = DB[q] + get(q < 4 ? 0 : (q >> 1) - 1); while (l--) { o[w] = o[w - dd]; w++; } } } }
  return o;
}
const unzip = async (s) => { const b = bytes(s); if (typeof DecompressionStream !== 'undefined') try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); } catch (e) {} return inflate(b); };
async function unpackModel(d) { // back to what Model wants: v, i and one Int16Array per clip
  if (d.V) return d; const b = await unzip(d.z); let p = 0; const plane = (n, c, k) => { const N = n * c, o = new Int16Array(N); for (let j = 0; j < c; j++) { let v = 0; for (let i = 0; i < n; i++) { const q = j * n + i, u = b[p + q] | b[p + N + q] << 8; v = v + ((u >>> 1) ^ -(u & 1)) << 16 >> 16; o[i * c + j] = v * k; } } p += N * 2; return o; };
  d.V = plane(d.nv, 8, 1); d.I = plane(d.ni, 3, 1); d.C = {}; for (const k in d.an) d.C[k] = plane(d.an[k][0], d.bones.length * 12, 2); d.z = null; return d;
}
function faceSkin(d, player) { // box faces came in with left and right swapped inside every face: put the corners back, so hair and sleeves meet at the edges
  const v = d.V, sw = (a, b, k) => { const t = v[a * 8 + k]; v[a * 8 + k] = v[b * 8 + k]; v[b * 8 + k] = t; };
  for (let i = 0; i + 3 < d.nv; i += 4) { sw(i, i + 1, 4); sw(i + 2, i + 3, 4); const n = new Int8Array(v.buffer, v.byteOffset + i * 16 + 12, 3); if (player && n[1] < -90) { sw(i, i + 3, 5); sw(i + 1, i + 2, 5); } } return d;
}
const $ = (id) => document.getElementById(id), show = (e, v) => e.classList.toggle('hide', !v);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('dbdc-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('dbdc-' + k, JSON.stringify(v)); } catch (e) {} } };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// ------------------------------------------------------------------ world
// One map is in memory at a time; loadMap in main.js fills these.
const NX = 176, NZ = 180; let NY = 1, N3 = NX * NZ, W = null, D = null; // W: tiles, block types, fog. D: where the generators, pallets and so on stand
const unrle = (b) => { const o = new Uint8Array(N3); let p = 0, i = 0; while (i < b.length) { const v = b[i++]; let n = b[i++]; if (n & 128) n = (n & 127) | (b[i++] << 7); o.fill(v, p, p + n); p += n; } return o; };
let V, AX, LB, LS, T = [], KIND = new Uint8Array(1);
async function decodeMap(m) {
  const [zv, za] = await Promise.all([unzip(m.zv), unzip(m.za)]); NY = m.ny; N3 = NX * NY * NZ; V = unrle(zv); AX = unrle(za); LB = new Uint8Array(N3); LS = new Uint8Array(N3); boxCache.clear(); D = m.D; m.fog.forEach((v, i) => { FOG[i] = v; }); [FOG0, FOG1] = m.far || [14, 66];
  T = m.types.map(([name, k, side, top, glow, em]) => ({ name, k, side, top, glow, em, wall: name.endsWith('_wall'), bars: name === 'iron_bars', ladder: name === 'ladder', trap: name.endsWith('trapdoor'), ghost: name.startsWith('dbd:ghost') })); KIND = new Uint8Array(T.map((t) => t.k)); W = { tiles: m.tiles, corn: m.corn };
}
const vi = (x, y, z) => (y * NZ + z) * NX + x;
const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < NX && y < NY && z < NZ;
const full = (x, y, z) => { if (!inside(x, y, z)) return false; const v = V[vi(x, y, z)]; return v > 0 && KIND[v] === 0; };

function floodLight() {
  const run = (L, q) => {
    const D = [1, -1, NX, -NX, NX * NZ, -NX * NZ];
    for (let h = 0; h < q.length; h++) {
      const i = q[h], e = L[i] - 1; if (e <= 0) continue;
      const x = i % NX, z = ((i / NX) | 0) % NZ, y = (i / (NX * NZ)) | 0;
      for (let d = 0; d < 6; d++) {
        if ((d === 0 && x === NX - 1) || (d === 1 && x === 0) || (d === 2 && z === NZ - 1) || (d === 3 && z === 0) || (d === 4 && y === NY - 1) || (d === 5 && y === 0)) continue;
        const j = i + D[d]; if (L[j] >= e || (V[j] && KIND[V[j]] === 0)) continue;
        L[j] = e; q.push(j);
      }
    }
  };
  let q = [];
  for (let i = 0; i < N3; i++) if (V[i] && T[V[i]].em) { LB[i] = T[V[i]].em; q.push(i); }
  if (typeof XM !== 'undefined') for (const [x, y, z, m] of XM.glow) if (inside(x, y, z)) { const i = vi(x, y, z); if (!full(x, y, z) && LB[i] < m) { LB[i] = m; q.push(i); } }
  run(LB, q); q = [];
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) for (let y = NY - 1; y >= 0; y--) {
    const i = vi(x, y, z), k = KIND[V[i]]; if (V[i] && k <= 3) break;
    LS[i] = 15;
  }
  // only borders of the open-sky volume can spread sideways
  for (let y = 0; y < NY; y++) for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) { const i = vi(x, y, z); if (LS[i] === 15 && (LS[i + 1] < 15 || LS[i - 1] < 15 || LS[i + NX] < 15 || LS[i - NX] < 15)) q.push(i); }
  run(LS, q);
}
function spreadLamps(L) { // adds more lamps to block light that is already worked out
  const q = [], D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const [x, y, z, m] of L) if (inside(x, y, z) && !full(x, y, z)) { const i = vi(x, y, z); if (LB[i] < m) { LB[i] = m; q.push([x, y, z]); } }
  for (let h = 0; h < q.length; h++) { const [x, y, z] = q[h], e = LB[vi(x, y, z)] - 1; if (e <= 0) continue; for (const [a, b, c] of D) { const X = x + a, Y = y + b, Z = z + c; if (!inside(X, Y, Z) || full(X, Y, Z)) continue; const j = vi(X, Y, Z); if (LB[j] < e) { LB[j] = e; q.push([X, Y, Z]); } } }
}
const _l = [0, 0];
function lightAt(x, y, z) { // smooth block and sky light at a point, 0..15
  x -= .5; y -= .5; z -= .5; const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z), fx = x - bx, fy = y - by, fz = z - bz; let a = 0, b = 0, t = 0;
  for (let q = 0; q < 8; q++) {
    const X = bx + (q & 1), Y = by + (q >> 1 & 1), Z = bz + (q >> 2), w = (q & 1 ? fx : 1 - fx) * (q >> 1 & 1 ? fy : 1 - fy) * (q >> 2 ? fz : 1 - fz);
    if (w < .001 || !inside(X, Y, Z)) continue; const i = vi(X, Y, Z); if (V[i] && KIND[V[i]] === 0) continue; a += LB[i] * w; b += LS[i] * w; t += w;
  }
  if (t > .001) { a /= t; b /= t; } _l[0] = a; _l[1] = b; return _l;
}
function boxesOf(v, a, x, y, z, vis) { // block shapes in cell units; vis = for drawing, otherwise for collision
  const t = T[v], k = t.k;
  if (k === 0) return [[0, 0, 0, 1, 1, 1]];
  if (k === 1) return [[0, 0, 0, 1, .5, 1]];
  if (k === 2) return [[0, .5, 0, 1, 1, 1]];
  if (k === 3) { const u = a & 4, lo = u ? .5 : 0, h = u ? 0 : .5, d = a & 3; return [[0, lo, 0, 1, lo + .5, 1], d === 0 ? [.5, h, 0, 1, h + .5, 1] : d === 1 ? [0, h, 0, .5, h + .5, 1] : d === 2 ? [0, h, .5, 1, h + .5, 1] : [0, h, 0, 1, h + .5, .5]]; }
  if (k === 4 || t.bars) {
    const c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => { if (!inside(x + dx, y, z + dz)) return false; const w = V[vi(x + dx, y, z + dz)]; return w > 0 && (KIND[w] === 0 || KIND[w] === k); });
    const H = vis ? 1 : k === 4 ? 1.5 : 1, o = [], r = t.wall ? .25 : t.bars ? .0625 : .125; o.push([.5 - r, 0, .5 - r, .5 + r, H, .5 + r]);
    const hs = !vis ? [[0, H]] : t.wall ? [[0, .8125]] : t.bars ? [[0, 1]] : [[.375, .5625], [.75, .9375]], w = t.wall ? .1875 : t.bars ? .03125 : .0625;
    for (const [y0, y1] of hs) { if (c[0]) o.push([.5 + r, y0, .5 - w, 1, y1, .5 + w]); if (c[1]) o.push([0, y0, .5 - w, .5 - r, y1, .5 + w]); if (c[2]) o.push([.5 - w, y0, .5 + r, .5 + w, y1, 1]); if (c[3]) o.push([.5 - w, y0, 0, .5 + w, y1, .5 - r]); }
    return o;
  }
  if (k === 13 && !vis) return [[.12, 0, .12, .88, 1.5, .88]];
  if (k === 14) return vis ? [] : [[0, 0, 0, 1, .5, 1]]; // swamp water: you stand on the bottom, half a block down
  if (!vis) return [];
  if (k === 6) return [[0, 0, 0, 1, t.trap ? .1875 : .0625, 1]];
  return [];
}
const boxCache = new Map();
const solidBoxes = (x, y, z) => { if (!inside(x, y, z)) return NONE; const i = vi(x, y, z), v = V[i]; if (!v) return NONE; const k = KIND[v]; if (k === 0) return FULL; let b = boxCache.get(i); if (!b) { b = boxesOf(v, AX[i], x, y, z, false); boxCache.set(i, b); } return b; };
const NONE = [], FULL = [[0, 0, 0, 1, 1, 1]];
function solidAt(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); if (!inside(X, Y, Z)) return false; const v = V[vi(X, Y, Z)]; if (!v) return false; const k = KIND[v]; if (k === 0) return true; if (k > 3) return false; x -= X; y -= Y; z -= Z; return solidBoxes(X, Y, Z).some((b) => x >= b[0] && x < b[3] && y >= b[1] && y < b[4] && z >= b[2] && z < b[5]); }
function clearLine(x0, y0, z0, x1, y1, z1, step = .3) { const d = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.ceil(d / step)); for (let i = 1; i < n; i++) { const t = i / n; if (solidAt(lerp(x0, x1, t), lerp(y0, y1, t), lerp(z0, z1, t))) return false; } return true; }

// ---- walking: feet box half width R, steps up to .62
const R = .3, STEP = .62; const obstacles = []; // {x0,z0,x1,z1,y,h,on}
function groundAt(x, z, y) { // highest surface under the feet box that can be stepped on
  let g = -9; const x0 = x - R, x1 = x + R, z0 = z - R, z1 = z + R;
  for (let X = Math.floor(x0); X <= Math.floor(x1); X++) for (let Z = Math.floor(z0); Z <= Math.floor(z1); Z++) for (let Y = Math.floor(y + STEP); Y >= Math.max(0, Math.floor(y) - 5); Y--) {
    let hit = false; for (const b of solidBoxes(X, Y, Z)) { const t = Y + b[4]; if (t <= y + STEP + .001 && t > g && x1 > X + b[0] && x0 < X + b[3] && z1 > Z + b[2] && z0 < Z + b[5]) { g = t; hit = true; } } if (hit) break;
  }
  return g;
}
function bodyBlocked(x, z, g, h = 1.8) {
  const x0 = x - R, x1 = x + R, z0 = z - R, z1 = z + R, y0 = g + .02, y1 = g + h;
  for (let X = Math.floor(x0); X <= Math.floor(x1); X++) for (let Z = Math.floor(z0); Z <= Math.floor(z1); Z++) for (let Y = Math.floor(y0) - 1; Y <= Math.floor(y1); Y++) for (const b of solidBoxes(X, Y, Z)) if (x1 > X + b[0] && x0 < X + b[3] && z1 > Z + b[2] && z0 < Z + b[5] && y1 > Y + b[1] && y0 < Y + b[4]) return true;
  return false;
}
const hitObs = (o, x, z, y) => o.on && y < o.y + o.h && y > o.y - 1.8 && x + R > o.x0 && x - R < o.x1 && z + R > o.z0 && z - R < o.z1;
function tryStep(a, nx, nz) {
  if (nx < 8 || nz < 6 || nx > NX - 8 || nz > NZ - 5) return false;
  for (const o of obstacles) if (hitObs(o, nx, nz, a.y)) { if (!hitObs(o, a.x, a.z, a.y)) return false; const cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2; if (Math.hypot(nx - cx, nz - cz) < Math.hypot(a.x - cx, a.z - cz)) return false; }
  const g = groundAt(nx, nz, a.y); if (g < 0 || bodyBlocked(nx, nz, Math.max(g, a.y - .5 > g ? a.y : g))) return false;
  a.x = nx; a.z = nz; a.gy = g; return true;
}
function moveBody(a, dx, dz) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .2)); let ok = false; dx /= n; dz /= n; for (let i = 0; i < n; i++) { if (tryStep(a, a.x + dx, a.z + dz)) { ok = true; continue; } if (dx && tryStep(a, a.x + dx, a.z)) ok = true; if (dz && tryStep(a, a.x, a.z + dz)) ok = true; } return ok; }

// ------------------------------------------------------------------ GL
let gl, cv; let FOG0 = 14, FOG1 = 66; /* each map sets how far you can see */ const FOG = [.18, .102, .049], SKYL = .95, MS = .9375 / 16;
const TOD = { sk: [1, 1, 1], top: [.018, .02, .034], st: 1, sun: [0, 0, 0], sd: [.6, .18, .78], lz: [-1e4, 1e4, 1] }, TOD0 = JSON.stringify(TOD); // night unless the story says otherwise
const prog = {};
function mk(name, vs, fs) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(name + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } prog[name] = { p, u };
}
const LIGHT = `uniform vec3 skyk;vec3 lit(float b,float s){b/=15.;s/=15.;float lb=b/(4.-3.*b),sb=s/(4.-3.*s)*${SKYL.toFixed(2)};return min(vec3(1.),lb*vec3(1.12,.963,.739)+sb*vec3(.86,.92,1.06)*skyk+.05);}`;
const FOGF = `uniform vec3 fogc;uniform vec2 fogr;float fogk(float d){return clamp((d-fogr.x)/(fogr.y-fogr.x),0.,1.);}`;
function initGL(canvas) {
  cv = canvas; gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2');
  mk('world', `layout(location=0)in vec4 p;layout(location=1)in vec4 q;layout(location=2)in vec4 s;uniform mat4 vp;uniform vec3 eye,lz;uniform vec4 pl[4];uniform vec3 pc[4];out vec3 uv;out vec3 c;out float d;out vec2 wp;${LIGHT}
void main(){vec3 w=p.xyz/64.;float lk=w.z>lz.x&&w.z<lz.y?1.:lz.z;wp=w.xz;gl_Position=vp*vec4(w,1.);uv=vec3(q.xy/16.,p.w);vec3 l=lit(q.z/16.*lk,q.w/16.);for(int i=0;i<4;i++){float k=max(0.,1.-distance(w,pl[i].xyz)/max(pl[i].w,.01));l+=pc[i]*k*k;}c=s.y>.5?vec3(.12+.93*lk):min(l,vec3(1.35))*s.x;d=distance(w,eye);}`,
    `uniform sampler2DArray t;uniform float cut;uniform vec3 hole;in vec3 uv;in vec3 c;in float d;in vec2 wp;out vec4 o;${FOGF}void main(){vec4 x=texture(t,uv);if(x.a<cut||distance(wp,hole.xy)<hole.z)discard;o=vec4(mix(x.rgb*c,fogc,fogk(d)),1.);}`);
  mk('model', `layout(location=0)in vec4 p;layout(location=1)in vec2 q;layout(location=2)in vec4 n;uniform mat4 vp;uniform vec4 m[2];uniform vec4 B[114];uniform vec3 eye,kc,bc;uniform vec4 kl;out vec2 uv;out float sh;out float d;out float rim;out vec3 kk;
vec3 ry(vec3 v){return vec3(m[1].x*v.x+m[1].y*v.z,v.y,-m[1].y*v.x+m[1].x*v.z);}
void main(){int b=int(p.w)*3;vec4 v=vec4(p.xyz/256.,1.);vec3 w=ry(vec3(dot(B[b],v),dot(B[b+1],v),dot(B[b+2],v))*m[0].w)+m[0].xyz;vec3 k=ry(vec3(dot(B[b].xyz,n.xyz),dot(B[b+1].xyz,n.xyz),dot(B[b+2].xyz,n.xyz)));k/=length(k)+1e-5;
gl_Position=vp*vec4(w,1.);uv=q;sh=min(1.,.45+.6*(max(0.,dot(k,vec3(.162,.81,-.567)))+max(0.,dot(k,vec3(-.162,.81,.567)))));d=distance(w,eye);rim=pow(1.-abs(dot(k,normalize(eye-w))),3.);kk=vec3(0.);if(kl.w>0.){vec3 e=w-eye;e.y=length(e.xz)*.55;float q=max(0.,dot(k,normalize(e)));kk=kc*max(0.,dot(k,kl.xyz))+bc*q*q;sh*=.84;}}`,
    `uniform sampler2D t;uniform vec3 lt;uniform vec4 flat_;in vec2 uv;in float sh;in float d;in float rim;in vec3 kk;out vec4 o;${FOGF}void main(){if(flat_.r<0.){if(texture(t,uv).a<.5)discard;o=vec4(0.,0.,0.,flat_.a*(1.-fogk(d)));return;}if(flat_.a>0.){o=vec4(flat_.rgb*(.55+rim),flat_.a*(.45+.55*rim));return;}vec4 x=texture(t,uv);if(x.a<.5)discard;vec3 L=sh*lt+kk*min(1.,max(lt.r,max(lt.g,lt.b))*1.7);if(kk.b>0.){float m=max(L.r,max(L.g,L.b));if(m>.85)L*=(.85+(m-.85)*.35)/m;}o=vec4(mix(x.rgb*L+x.rgb*rim*.10,fogc,fogk(d)),1.);}`);
  mk('quad', `layout(location=0)in vec3 p;layout(location=1)in vec2 q;layout(location=2)in vec4 c;uniform mat4 vp;uniform vec3 eye;out vec2 uv;out vec4 k;out float d;void main(){gl_Position=vp*vec4(p,1.);uv=q;k=c;d=distance(p,eye);}`,
    `uniform sampler2D t;in vec2 uv;in vec4 k;in float d;out vec4 o;${FOGF}void main(){vec4 x=texture(t,uv);float a=x.a*k.a*(1.-fogk(d));o=vec4(x.rgb*k.rgb*a,k.r>1.001?0.:a);}`);
  mk('sky', `out vec2 s;void main(){s=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(s,.99999,1.);}`,
    `uniform vec3 f,r,u;uniform sampler2D mt;uniform vec3 fogc,top,sun,sd;uniform float st;in vec2 s;out vec4 o;void main(){vec3 d=normalize(f+r*s.x+u*s.y);float g=d.y<0.?1.:exp(-d.y*5.5);vec3 c=mix(top,fogc,g);if(sun.r>0.){float z=max(0.,dot(d,normalize(sd)));c+=sun*(pow(z,900.)*3.+pow(z,40.)*.35+pow(z,6.)*.16);}
if(d.y>.03&&st>0.){vec2 q=floor(d.xz/(abs(d.y)+.35)*130.);float h=fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);if(h>.996)c+=st*vec3(.42)*fract(h*913.)*min(1.,d.y*4.);}
vec3 m=normalize(vec3(.55,.5,-.6));float k=dot(d,m);if(k>.9&&st>.02){vec3 mr=normalize(vec3(m.z,0.,-m.x)),mu=cross(m,mr);vec2 e=vec2(dot(d,mr),dot(d,mu))/k/.12;if(abs(e.x)<1.&&abs(e.y)<1.){vec3 x=texture(mt,e*.5+.5).rgb;c+=x*.9*st;}c+=st*vec3(.10,.09,.08)*pow(max(0.,(k-.9)*10.),3.);}o=vec4(c,1.);}`);
}
const tex2D = (img, near = true, mip = false) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); return t; };
let tileTex, fxTex, fxSheet, moonTex; async function addFire(src) { if (!src || fxSheet.fire) return; fxSheet.fire = true; const im = await loadImg(src); for (let i = 0; i < 8; i++) fxSheet.x.drawImage(im, i * 16, 0, 16, 16, 384 + i * 64, 0, 64, 64); fxSheet.put(); }
async function loadTiles() {
  const N = W.tiles, [a, b] = await Promise.all([loadImg(N.rgb), loadImg(N.a)]), w = a.width, H = a.height, c = document.createElement('canvas'); c.width = w; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(a, 0, 0); const p = g.getImageData(0, 0, w, H).data; g.drawImage(b, 0, 0); const q = g.getImageData(0, 0, w, H).data, n = N.n, o = new Uint8Array(n * 4096);
  for (let i = 0; i < n; i++) { const ox = i % N.cols * 32, oy = (i / N.cols | 0) * 32; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const s = ((oy + y) * w + ox + x) * 4, d = (i * 1024 + y * 32 + x) * 4; o[d] = p[s]; o[d + 1] = p[s + 1]; o[d + 2] = p[s + 2]; o[d + 3] = q[s]; } }
  const X = (W.extra || []).concat(W.extra ? XM.frosted(o, n) : []); W.nt = n + X.length; if (tileTex) gl.deleteTexture(tileTex); tileTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tileTex); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 32, 32, W.nt, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 32, 32, n, gl.RGBA, gl.UNSIGNED_BYTE, o); X.forEach((t, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, n + i, 32, 32, 1, gl.RGBA, gl.UNSIGNED_BYTE, t)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
}
async function loadSheet() {
  // effect sheet: footprint, spark, smoke, white, glow, shadow
  const f = document.createElement('canvas'); f.width = 896; f.height = 64; const x = f.getContext('2d'); x.imageSmoothingEnabled = false; const [ft, sp, sm, mo, big] = await Promise.all([A.ui.dbd_footprint, A.ui.dbd_spark, A.ui.dbd_smoke_puff, A.ui.moon, FXPIC].map(loadImg));
  x.drawImage(ft, 0, 0, 64, 64); x.drawImage(sp, 64, 0, 64, 64); x.drawImage(sm, 128, 0, 64, 64, 128, 0, 64, 64); x.fillStyle = '#fff'; x.fillRect(192, 0, 64, 64);
  for (const [ox, a0] of [[288, 1], [352, .75]]) { const r = x.createRadialGradient(ox, 32, 0, ox, 32, 31); r.addColorStop(0, `rgba(255,255,255,${a0})`); r.addColorStop(.35, `rgba(255,255,255,${a0 * .45})`); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(ox - 32, 0, 64, 64); }
  fxSheet = { f, x, put() { gl.bindTexture(gl.TEXTURE_2D, fxTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 1536, 896, 512, 64, gl.RGBA, gl.UNSIGNED_BYTE, x.getImageData(0, 0, 512, 64)); gl.texSubImage2D(gl.TEXTURE_2D, 0, 1536, 960, 384, 64, gl.RGBA, gl.UNSIGNED_BYTE, x.getImageData(512, 0, 384, 64)); gl.generateMipmap(gl.TEXTURE_2D); } }; fxTex = tex2D(big, false, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); fxSheet.put(); moonTex = tex2D(mo);
}

// ---- world mesh, 16x16 chunks. Two index ranges: solid blocks, then see-through ones
const CH = 16, chunks = []; const AO = [.4, .62, .8, 1];
function meshChunk(cx, cz) {
  const eaves = [], full = (x, y, z) => { if (!inside(x, y, z)) return false; const v = V[vi(x, y, z)]; return v > 0 && KIND[v] === 0 && !T[v].ghost; }; // ghost: a decoration, drawn as a mesh
  const vb = [], ia = [], ib = []; let nv = 0, ty_ = 0; // ty_: block type in the upper byte, for shader packs
  const vert = (x, y, z, l, u, v, sh, gw, nx, ny, nz) => { const q = lightAt(x + nx * .5, y + ny * .5, z + nz * .5); vb.push(x * 64, y * 64, z * 64, l, u * 16 | (v * 16) << 8, (q[0] * 16 | 0) | (q[1] * 16 | 0) << 8, sh * 255 | 0 | (gw ? 65280 : 0), nx > 0 ? ty_ : nx < 0 ? 1 | ty_ : ny > 0 ? 2 | ty_ : ny < 0 ? 3 | ty_ : nz > 0 ? 4 | ty_ : nz < 0 ? 5 | ty_ : 6 | ty_); };
  const quad = (P, UV, l, sh, gw, n, two) => { for (let i = 0; i < 4; i++) vert(P[i][0], P[i][1], P[i][2], l, UV[i][0], UV[i][1], Array.isArray(sh) ? sh[i] : sh, gw, n[0], n[1], n[2]); const f = Array.isArray(sh) && sh[0] + sh[2] < sh[1] + sh[3]; const I = f ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]; const o = two ? ib : ia; for (const i of I) o.push(nv + i); nv += 4; };
  const FC = [[1, 0, 0, .6], [-1, 0, 0, .6], [0, 1, 0, 1], [0, -1, 0, .5], [0, 0, 1, .8], [0, 0, -1, .8]];
  const box = (X, Y, Z, b, t, an, two, isFull) => {
    const [x0, y0, z0, x1, y1, z1] = b;
    for (let f = 0; f < 6; f++) {
      const [nx, ny, nz, fs] = FC[f]; const edge = f === 0 ? x1 === 1 : f === 1 ? x0 === 0 : f === 2 ? y1 === 1 : f === 3 ? y0 === 0 : f === 4 ? z1 === 1 : z0 === 0;
      if (edge && (full(X + nx, Y + ny, Z + nz) || (f === 3 && Y <= 1) || !inside(X + nx, Y, Z + nz))) continue;
      let P, UV;
      if (f === 0) { P = [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]; UV = P.map((p) => [1 - p[2], 1 - p[1]]); } else if (f === 1) { P = [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]; UV = P.map((p) => [p[2], 1 - p[1]]); }
      else if (f === 2) { P = [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]; UV = P.map((p) => [p[0], p[2]]); } else if (f === 3) { P = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]; UV = P.map((p) => [p[0], p[2]]); }
      else if (f === 4) { P = [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]; UV = P.map((p) => [p[0], 1 - p[1]]); } else { P = [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]; UV = P.map((p) => [1 - p[0], 1 - p[1]]); }
      let cap = f === 2 || f === 3; const ax = isFull ? an & 3 : 0;
      if (ax === 1 || ax === 2) { cap = ax === 1 ? f < 2 : f > 3; if (!cap && (ax === 1 ? true : f < 2)) UV = UV.map(([u, v]) => [v, u]); }
      let sh = fs; if (isFull) sh = P.map((p) => { const s = [p[0] * 2 - 1, p[1] * 2 - 1, p[2] * 2 - 1], q = [nx, ny, nz], ks = [0, 1, 2].filter((k) => !q[k]), d1 = [...q], d2 = [...q], d3 = [...q]; d1[ks[0]] = s[ks[0]]; d2[ks[1]] = s[ks[1]]; d3[ks[0]] = s[ks[0]]; d3[ks[1]] = s[ks[1]]; const a = +full(X + d1[0], Y + d1[1], Z + d1[2]), c = +full(X + d2[0], Y + d2[1], Z + d2[2]), e = +full(X + d3[0], Y + d3[1], Z + d3[2]); return fs * AO[a && c ? 0 : 3 - a - c - e]; });
      const sn = f === 2 && y1 > .1 && XM.map && !t.xm ? XM.snowy(X, Y, Z, t) : -1; if (sn >= 0) UV = P.map((p) => [p[0], p[2]]); quad(P.map((p) => [X + p[0], Y + p[1], Z + p[2]]), UV, sn >= 0 ? sn : cap ? t.top : t.side, sh, sn >= 0 ? 0 : t.glow, [nx, ny, nz], two);
      if (f === 2 && sn < 0 && isFull && XM.map) { const th = XM.thin(X, Y, Z, t); if (th >= 0) quad(P.map((p) => [X + p[0], Y + p[1] + .012, Z + p[2]]), P.map((p) => [p[0], p[2]]), th, sh, 0, [nx, ny, nz], true); }
      if (f !== 2 && f !== 3 && edge && t.k < 4 && y1 > .4 && XM.map && Y > 1 && !t.xm && XM.roofed(X, Y, Z, t)) { const e = .012, m = XM.B, Q = P.map((p) => [X + p[0] + nx * e, Y + p[1], Z + p[2] + nz * e]), h = (q) => nx ? q[2] - Z : q[0] - X, s0 = Array.isArray(sh) ? Math.max(...sh) : sh, lamp = XM.lampAt(X, Y, Z, nx, nz); if (!XM.map.ny) quad(Q, Q.map((q) => [h(q), Math.min(1, Y + y1 - q[1])]), m.edge, s0, 0, [nx, ny, nz], true); if (lamp && (isFull || y0 === 0)) eaves.push([X, Y + y1, Z, nx, nz]); }
      else if (isFull && f !== 2 && f !== 3 && Y === 4 && XM.map && !XM.map.ny && !t.leafy && !t.xm && XM.rnd(X, Z, 50 + f) < .035 && inside(X + nx, Y, Z + nz) && !V[vi(X + nx, Y, Z + nz)] && LS[vi(X + nx, Y, Z + nz)] > 11) eaves.push([X, Y + .5, Z, nx, nz, 1]);
    }
  };
  for (let Y = 1; Y < NY; Y++) for (let Z = cz * CH; Z < Math.min(NZ, cz * CH + CH); Z++) for (let X = cx * CH; X < Math.min(NX, cx * CH + CH); X++) {
    const i = vi(X, Y, Z), v = V[i]; if (!v) continue; ty_ = v << 8; const t = T[v], an = AX[i], k = t.k; if (t.ghost) continue;
    if (k === 0) { box(X, Y, Z, FULL[0], t, an, false, true); continue; }
    if (k === 7 && t.name.includes('chain')) { // two narrow strips crossing in the very middle of the block; the second is half a link further on, so the links hook into each other
      const w = .0663, u = 3 / 16, at_ = (s, h, r) => { const a = s * w, b = s * w * r; return an === 1 ? [X + h, Y + .5 + a, Z + .5 + b] : an === 2 ? [X + .5 + a, Y + .5 + b, Z + h] : [X + .5 + a, Y + h, Z + .5 + b]; }, strip = (r, h0, h1, v0, v1) => quad([at_(-1, h0, r), at_(1, h0, r), at_(1, h1, r), at_(-1, h1, r)], [[0, v0], [u, v0], [u, v1], [0, v1]], t.side, 1, t.glow, [0, 0, 0], true);
      strip(1, 0, 1, 1, 0); strip(-1, 0, .5, .5, 0); strip(-1, .5, 1, 1, .5); continue; }
    if (k === 5 || k === 7) { let l = k === 5 && an && W.corn.length ? W.corn[an - 1] : t.side; if (XM.map && XM.fr.has(l) && LS[vi(X, Y, Z)] > 13) l = XM.fr.get(l); const e = .03, U = [[0, 1], [1, 1], [1, 0], [0, 0]]; for (const q of [[e, e, 1 - e, 1 - e], [e, 1 - e, 1 - e, e]]) quad([[X + q[0], Y, Z + q[1]], [X + q[2], Y, Z + q[3]], [X + q[2], Y + 1, Z + q[3]], [X + q[0], Y + 1, Z + q[1]]], U, l, 1, t.glow, [0, 0, 0], true); continue; }
    if (t.ladder) { const w = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => full(X + a, Y, Z + b)) || [0, 1], x = X + .5 + w[0] * .44, z = Z + .5 + w[1] * .44, a = w[1] ? .5 : 0, b = w[0] ? .5 : 0; quad([[x - a, Y, z - b], [x + a, Y, z + b], [x + a, Y + 1, z + b], [x - a, Y + 1, z - b]], [[0, 1], [1, 1], [1, 0], [0, 0]], t.side, .8, 0, [0, 0, 0], true); continue; }
    if (k === 9) { // a lantern: glass, lid, and when it hangs, the ring that reaches up to the chain or beam above it
      const hang = Y + 1 < NY && V[vi(X, Y + 1, Z)], y = Y + (hang ? 1 / 16 : 0), p = 1 / 16, side = (a, b, y0, y1, u0, u1, v0, v1) => { for (const [m, n] of [[[a, b], [b, b]], [[b, b], [b, a]], [[b, a], [a, a]], [[a, a], [a, b]]]) quad([[X + m[0], y0, Z + m[1]], [X + n[0], y0, Z + n[1]], [X + n[0], y1, Z + n[1]], [X + m[0], y1, Z + m[1]]], [[u0 * p, v1 * p], [u1 * p, v1 * p], [u1 * p, v0 * p], [u0 * p, v0 * p]], t.side, 1, 1, [0, 0, 0], true); }, lid = (a, b, h, u0, u1, v0, v1) => quad([[X + a, h, Z + b], [X + b, h, Z + b], [X + b, h, Z + a], [X + a, h, Z + a]], [[u0 * p, v1 * p], [u1 * p, v1 * p], [u1 * p, v0 * p], [u0 * p, v0 * p]], t.side, 1, 1, [0, 0, 0], true);
      side(5 * p, 11 * p, y, y + 7 * p, 0, 6, 2, 9); lid(5 * p, 11 * p, y + 7 * p, 0, 6, 9, 15); if (hang) lid(5 * p, 11 * p, y, 0, 6, 9, 15); side(6 * p, 10 * p, y + 7 * p, y + 9 * p, 1, 5, 0, 2); lid(6 * p, 10 * p, y + 9 * p, 1, 5, 10, 14);
      const w = .0663; for (const r of [1, -1]) quad([[X + .5 - w, y + 9 * p, Z + .5 - w * r], [X + .5 + w, y + 9 * p, Z + .5 + w * r], [X + .5 + w, hang ? Y + 1 : y + 11 * p, Z + .5 + w * r], [X + .5 - w, hang ? Y + 1 : y + 11 * p, Z + .5 - w * r]], [[11 * p, 5 * p], [14 * p, 5 * p], [14 * p, 1 * p], [11 * p, 1 * p]], t.side, 1, 0, [0, 0, 0], true); continue; }
    if (k === 14) { quad([[X, Y + .5, Z + 1], [X + 1, Y + .5, Z + 1], [X + 1, Y + .5, Z], [X, Y + .5, Z]], [[0, 1], [1, 1], [1, 0], [0, 0]], t.side, .62, 0, [0, 1, 0], false); if (PACK) quad([[X, Y + .94, Z + 1], [X + 1, Y + .94, Z + 1], [X + 1, Y + .94, Z], [X, Y + .94, Z]], [[0, 1], [1, 1], [1, 0], [0, 0]], t.top, 1, 0, [0, 1, 0], true); continue; }
    if (k === 10) { for (const [b, l] of [[[.06, 0, 0, .31, .25, 1], 0], [[.69, 0, 0, .94, .25, 1], 0], [[0, .19, .06, 1, .44, .31], 0], [[0, .19, .69, 1, .44, .94], 0], [[.31, 0, .02, .69, .07, .98], 1]]) box(X, Y, Z, b, l ? { ...t, side: t.top, glow: 1 } : { ...t, top: t.side, glow: 0 }, 0, false, false); continue; } // campfire logs; the flames are drawn every frame
    const two = t.bars; for (const b of boxesOf(v, an, X, Y, Z, true)) box(X, Y, Z, b, t, an, two, false);
  }
  const c = { cx, cz, x: cx * CH + 8, z: cz * CH + 8, n1: ia.length, n2: ib.length }; if (eaves.length) c.deco = XM.eaves(eaves, c.x, c.z); if (!nv) return c;
  const vd = new Int16Array(vb.length); for (let i = 0; i < vb.length; i++) vd[i] = vb[i]; const I = new (nv > 65535 ? Uint32Array : Uint16Array)(ia.length + ib.length); I.set(ia); I.set(ib, ia.length); c.it = nv > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; c.ib = I.BYTES_PER_ELEMENT;
  c.vao = gl.createVertexArray(); c.bufs = [gl.createBuffer(), gl.createBuffer()]; gl.bindVertexArray(c.vao); gl.bindBuffer(gl.ARRAY_BUFFER, c.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, vd, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 16, 12); gl.bindVertexArray(null); return c;
}
const dropChunk = (c) => { if (c && c.deco) { for (const m of [c.deco.a, c.deco.b]) if (m) m.free(); c.deco = null; } if (c && c.vao) { gl.deleteVertexArray(c.vao); c.bufs.forEach((b) => gl.deleteBuffer(b)); } };
// Chunks near the camera are built first; the rest follow a few milliseconds per frame, so nobody waits for blocks they cannot see.
let todo = 0;
function layChunks() { chunks.forEach(dropChunk); chunks.length = 0; for (let z = 0; z * CH < NZ; z++) for (let x = 0; x * CH < NX; x++) chunks.push({ cx: x, cz: z, x: x * CH + 8, z: z * CH + 8, todo: true }); todo = chunks.length; }
function meshNear(x, z, r, ms = 1e9) { if (!todo) return; const t = performance.now(), L = []; chunks.forEach((c, i) => { if (c.todo) { const d = Math.hypot(c.x - x, c.z - z); if (d < r) L.push([d, i]); } }); L.sort((a, b) => a[0] - b[0]); for (const [, i] of L) { chunks[i] = meshChunk(chunks[i].cx, chunks[i].cz); todo--; if (performance.now() - t > ms) break; } }
function setBlocks(list, type) { const S = new Set(); for (const [x, y, z] of list) { const i = vi(x, y, z); V[i] = type; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) boxCache.delete(vi(x + a, y + b, z + c)); S.add((x / CH | 0) + ',' + (z / CH | 0)); } for (const k of S) { const [a, b] = k.split(',').map(Number), i = chunks.findIndex((c) => c.cx === a && c.cz === b); if (chunks[i] && !chunks[i].todo) { dropChunk(chunks[i]); chunks[i] = meshChunk(a, b); } } }

// ---- skinned models
class Model {
  constructor(d) {
    this.nb = d.bones.length; const v = d.V, i = d.I; this.n = i.length; this.bones = d.bones; this.an = {};
    for (const k in d.an) { const [n, f, loop, dur] = d.an[k]; this.an[k] = { n, f, loop, dur, m: d.C[k] }; }
    this.vao = gl.createVertexArray(); this.bufs = [gl.createBuffer(), gl.createBuffer()]; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.BYTE, true, 16, 12); gl.bindVertexArray(null);
  }
  free() { gl.deleteVertexArray(this.vao); this.bufs.forEach((b) => gl.deleteBuffer(b)); }
  sample(clip, t, o) { // 3x4 row matrices per bone, on a smooth curve through the stored frames
    const a = this.an[clip] || this.an[Object.keys(this.an)[0]], n = a.n, e = (n - 1) / a.f; let x = Math.max(0, t), i, j, h, k, u;
    if (a.loop) { const D_ = a.dur > e + .2 / a.f ? a.dur : n / a.f; x %= D_; i = Math.min(Math.floor(x * a.f), n - 1); u = i === n - 1 ? (x - e) / (D_ - e) : x * a.f - i; j = (i + 1) % n; h = (i + n - 1) % n; k = (i + 2) % n; } // the last step back to the start is as long as it really is
    else { x *= a.f; i = Math.min(Math.floor(x), n - 1); j = Math.min(i + 1, n - 1); h = Math.max(0, i - 1); k = Math.min(j + 1, n - 1); u = Math.min(1, x - i); }
    const u2 = u * u, u3 = u2 * u, w0 = (-u3 + 2 * u2 - u) / 2, w1 = (3 * u3 - 5 * u2 + 2) / 2, w2 = (-3 * u3 + 4 * u2 + u) / 2, w3 = (u3 - u2) / 2, S = this.nb * 12, p = i * S, q = j * S, y = h * S, z = k * S, m = a.m, at = (c) => m[y + c] * w0 + m[p + c] * w1 + m[q + c] * w2 + m[z + c] * w3;
    for (let b = 0; b < this.nb; b++) { const s = b * 12; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) o[s + r * 4 + c] = at(s + r * 3 + c) / 8192; o[s + r * 4 + 3] = at(s + 9 + r) / 128; } } return o;
  }
  ease(clip, chains) { // evens out limbs that jump for a single frame of a loop. chains: [parent, child, grandchild...]; the turn at every joint is averaged with its neighbours and the limb is put back together at its joints
    const a = this.an[clip]; if (!a) return; const n = a.n, S = this.nb * 12, src = a.m, m = a.m = a.m.slice(), K = 8192, id = (x) => this.bones.indexOf(x), R9 = (M_, i, b) => { const p = i * S + b * 12, o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(M_[p + r * 3 + c] / K); return o; }, T3 = (M_, i, b) => { const p = i * S + b * 12 + 9; return [M_[p], M_[p + 1], M_[p + 2]]; };
    const mul = (A, B, t) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { let v = 0; for (let k = 0; k < 3; k++) v += (t ? A[k * 3 + r] : A[r * 3 + k]) * B[k * 3 + c]; o.push(v); } return o; }, app = (A, v) => [0, 1, 2].map((r) => A[r * 3] * v[0] + A[r * 3 + 1] * v[1] + A[r * 3 + 2] * v[2]);
    const ortho = (M_) => { const x = [M_[0], M_[3], M_[6]], y = [M_[1], M_[4], M_[7]], lx = Math.hypot(...x); for (let i = 0; i < 3; i++) x[i] /= lx; const d = x[0] * y[0] + x[1] * y[1] + x[2] * y[2]; for (let i = 0; i < 3; i++) y[i] -= d * x[i]; const ly = Math.hypot(...y); for (let i = 0; i < 3; i++) y[i] /= ly; const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
    for (const ch of chains) for (let j = 1; j < ch.length; j++) { const P = id(ch[j - 1]), C = id(ch[j]); if (P < 0 || C < 0) continue; const H = Array(9).fill(0), g = [0, 0, 0], L = [];
      for (let i = 0; i < n; i++) { const A = R9(src, i, P), B = R9(src, i, C), t = T3(src, i, C).map((v, q) => v - T3(src, i, P)[q]); L.push(mul(A, B, true)); for (let r = 0; r < 3; r++) { const w = [0, 1, 2].map((c) => A[r * 3 + c] - B[r * 3 + c]); for (let c = 0; c < 3; c++) { g[c] += w[c] * t[r]; for (let e = 0; e < 3; e++) H[c * 3 + e] += w[c] * w[e]; } } }
      const tr = (H[0] + H[4] + H[8]) * 1e-7; H[0] += tr; H[4] += tr; H[8] += tr; const det = H[0] * (H[4] * H[8] - H[5] * H[7]) - H[1] * (H[3] * H[8] - H[5] * H[6]) + H[2] * (H[3] * H[7] - H[4] * H[6]), D3 = (c) => { const q = H.slice(); for (let r = 0; r < 3; r++) q[r * 3 + c] = g[r]; return (q[0] * (q[4] * q[8] - q[5] * q[7]) - q[1] * (q[3] * q[8] - q[5] * q[6]) + q[2] * (q[3] * q[7] - q[4] * q[6])) / det; }, piv = [D3(0), D3(1), D3(2)]; this.piv = (this.piv || {}); this.piv[ch[j]] = piv;
      for (let i = 0; i < n; i++) { const u = L[(i + n - 1) % n], v = L[i], w = L[(i + 1) % n], l = ortho(v.map((x, q) => x * .5 + (u[q] + w[q]) * .25)), A = R9(m, i, P), B = mul(A, l), at = app(A, piv).map((x, q) => x + T3(m, i, P)[q]), t = app(B, piv), p = i * S + C * 12; for (let q = 0; q < 9; q++) m[p + q] = Math.round(B[q] * K); for (let q = 0; q < 3; q++) m[p + 9 + q] = Math.round(at[q] - t[q]); } }
  }
  calm(clip) { // takes the sudden jerk out of a standing loop: the frames around it become one slow move
    const a = this.an[clip]; if (!a || !a.loop) return; const S = this.nb * 12, n = a.n, m = a.m = a.m.slice(), bad = [];
    for (let i = 0; i < n; i++) { let top = 0; const p = i * S, q = (i + 1) % n * S; for (let b = 0; b < S; b += 12) { let t = 0; for (let c = 0; c < 9; c++) t += m[p + b + c] * m[q + b + c]; top = Math.max(top, Math.acos(clamp((t / 67108864 - 1) / 2, -1, 1))); } if (top * a.f > .8) bad.push(i); }
    if (!bad.length || bad.length > n / 3) return; const G_ = []; for (const i of bad) { const g = G_[G_.length - 1]; if (g && i - g[1] < 6) g[1] = i; else G_.push([i, i]); }
    for (const [f, l] of G_) { const A0 = Math.max(0, f - 2), B0 = Math.min(n - 1, l + 3); for (let i = A0 + 1; i < B0; i++) { let u = (i - A0) / (B0 - A0); u = u * u * (3 - 2 * u); for (let c = 0; c < S; c++) m[i * S + c] = m[A0 * S + c] + (m[B0 * S + c] - m[A0 * S + c]) * u; } } return G_;
  }
}
const BLOW = .36, BLOW_ = [BLOW, 1.8]; // where in the attack clip the blade has gone through
class Pose { // plays one clip at a time and cross-fades from whatever was showing
  constructor(m) { this.m = m; this.o = new Float32Array(m.nb * 12); this.f = new Float32Array(m.nb * 12); this.clip = ''; this.t = 0; this.bl = 1; this.act = null; this.seq = 0; }
  play(clip, dur, rate = 1) { const o = this.act; this.act = { clip, dur: dur || this.m.an[clip].dur / rate, t: 0, rate }; if ((clip === 'attack_wipe' || clip === 'attack_miss') && o && o.clip === 'attack' && o.t < (this.m.blow ? this.m.blow[0] : BLOW)) this.act.pre = o.t; this.seq++; } // one-shot over the base loop
  follow() { const a = this.act; if (a && this.m.an.attack) { a.fo = 1; if (a.pre === undefined) a.pre = .04; } } // a blow that lands at once is still seen all the way through
  stop() { this.act = null; this.seq++; }
  update(dt, base, rate = 1) { const [BLOW, QUICK] = this.m.blow || BLOW_;
    this.t += dt * rate; if (this.act) { this.act.t += dt; if (this.act.pre < BLOW) { this.act.pre += dt * QUICK; this.act.off = this.act.t; } if (this.act.t >= this.act.dur) this.act = null; }
    const pre = this.act && this.act.pre < BLOW, c = pre ? 'attack' : this.act ? this.act.clip : base, id = pre ? 'blow' : this.act || base; if (pre && this.clip === 'attack' && this.id !== base) this.id = id; if (id !== this.id) { this.f.set(this.o); this.bl = this.id === undefined ? 1 : 0; this.id = id; if (!this.act && this.base !== base) { const o = this.m.an[this.base], w = this.m.an[base]; this.t = o && w && o.loop && w.loop && /walk|run/.test(this.base) && /walk|run/.test(base) ? this.t % o.dur / o.dur * w.dur : 0; } if (!this.act) this.base = base; this.clip = c; }
    this.m.sample(c, pre ? this.act.pre : this.act ? (this.act.t - (this.act.off || 0)) * this.act.rate : this.t, this.o); if (this.bl < 1) { this.bl = Math.min(1, this.bl + dt / .14); const u = this.bl * this.bl * (3 - 2 * this.bl); for (let i = 0; i < this.o.length; i++) this.o[i] = this.f[i] + (this.o[i] - this.f[i]) * u; }
  }
  point(b, p, x, y, z, a) { const o = this.o, s = b * 12, q = [0, 1, 2].map((r) => (o[s + r * 4] * p[0] + o[s + r * 4 + 1] * p[1] + o[s + r * 4 + 2] * p[2] + o[s + r * 4 + 3]) * MS), c = Math.cos(a), n = Math.sin(a); return [x + c * q[0] + n * q[2], y + q[1], z - n * q[0] + c * q[2]]; }
}
const M = {}; // models by name

// ---- camera and frame
const cam = { x: 0, y: 5, z: 0, yaw: 0, pitch: 0, fov: 70, sx: 0, sy: 0, vp: new Float32Array(16), f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] };
function setCam() { // yaw: direction (sin, cos); pitch: positive looks down
  const cp = Math.cos(cam.pitch), f = [Math.sin(cam.yaw) * cp, -Math.sin(cam.pitch), Math.cos(cam.yaw) * cp], r = [-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; if (cam.roll) { const c = Math.cos(cam.roll), s = Math.sin(cam.roll); for (let i = 0; i < 3; i++) { const a = r[i], b = u[i]; r[i] = a * c + b * s; u[i] = b * c - a * s; } cam.roll = 0; } cam.f = f; cam.r = r; cam.u = u;
  const as = cv.width / cv.height; let th = Math.tan(cam.fov * Math.PI / 360); if (cam.cine) { th = cam.cine; cam.sx = cam.sy = 0; } else if (state === 'menu') th = cam.th0; else { cam.sx = cam.sy = 0; if (as < 1) th = Math.min(1.3, .7 / as); } cam.th = th; cam.as = as; const n = .08, F = Math.max(90, FOG1 + 30), A_ = (F + n) / (n - F), B = 2 * F * n / (n - F), e = [cam.x, cam.y, cam.z], d = (a) => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]); const m = cam.vp, sx = 1 / (th * as), sy = 1 / th;
  for (let i = 0; i < 3; i++) { m[i * 4] = r[i] * sx; m[i * 4 + 1] = u[i] * sy; m[i * 4 + 2] = -f[i] * A_; m[i * 4 + 3] = f[i]; } m[12] = d(r) * sx; m[13] = d(u) * sy; m[14] = -d(f) * A_ + B; m[15] = d(f); if (cam.sx || cam.sy) for (let i = 0; i < 4; i++) { m[i * 4] += cam.sx * m[i * 4 + 3]; m[i * 4 + 1] += cam.sy * m[i * 4 + 3]; }
}
function project(x, y, z) { const m = cam.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5, w]; }
const seen = (x, z, r) => { const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); if (d < r + 2) return true; if (d > FOG1 + r) return false; const h = Math.hypot(cam.f[0], cam.f[2]) || 1, w = Math.atan(cam.th * Math.max(1, cam.as) * (1 + Math.abs(cam.sx))) + .25, a = Math.acos(clamp((dx * cam.f[0] + dz * cam.f[2]) / (d * h), -1, 1)); return a < w + Math.asin(Math.min(1, r / d)) || Math.abs(cam.pitch) > .7; };
const lights = []; // {x,y,z,r,c:[r,g,b]}
const use = (n) => { const p = prog[n]; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.vp, false, cam.vp); if (p.u.eye) gl.uniform3f(p.u.eye, cam.x, cam.y, cam.z); if (p.u.fogc) gl.uniform3fv(p.u.fogc, FOG); if (p.u.fogr) gl.uniform2f(p.u.fogr, FOG0, FOG1); if (p.u.skyk) gl.uniform3fv(p.u.skyk, TOD.sk); if (p.u.lz) gl.uniform3fv(p.u.lz, TOD.lz); return p.u; };
let PACK = null; // a Java shader pack that takes over the drawing (shader.js)
function drawWorld() {
  if (PACK) return PACK.begin();
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); const u = use('world'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tileTex);
  const L = lights.map((l) => [Math.hypot(l.x - cam.x, l.z - cam.z), l]).sort((a, b) => a[0] - b[0]).slice(0, 4), a = new Float32Array(16), c = new Float32Array(12); L.forEach(([, l], i) => { a.set([l.x, l.y, l.z, l.r], i * 4); c.set(l.c, i * 3); }); gl.uniform4fv(u.pl, a); gl.uniform3fv(u.pc, c);
  const vis = chunks.filter((c) => c.vao && seen(c.x, c.z, 11.5)).sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z)); gl.uniform1f(u.cut, 0); gl.uniform3f(u.hole, 0, 0, 0); for (const c of vis) if (c.n1) { gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n1, c.it, 0); }
  gl.uniform1f(u.cut, .4); if (hole) gl.uniform3fv(u.hole, hole); // plants step aside for a mori camera
  gl.disable(gl.CULL_FACE); for (const c of vis) if (c.n2) { gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n2, c.it, c.n1 * c.ib); }
}
function drawSky() { if (PACK) return; gl.disable(gl.CULL_FACE); gl.depthMask(false); const p = prog.sky; gl.useProgram(p.p); const k = cam.th * cam.as; gl.uniform3fv(p.u.f, cam.f.map((v, i) => v - cam.r[i] * k * cam.sx - cam.u[i] * cam.th * cam.sy)); gl.uniform3fv(p.u.r, cam.r.map((v) => v * k)); gl.uniform3fv(p.u.u, cam.u.map((v) => v * cam.th)); gl.uniform3fv(p.u.fogc, FOG); gl.uniform3fv(p.u.top, TOD.top); gl.uniform3fv(p.u.sun, TOD.sun); gl.uniform3fv(p.u.sd, TOD.sd); gl.uniform1f(p.u.st, TOD.st); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, moonTex); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); }
const lit = (x, y, z) => { const q = lightAt(x, y, z), b = q[0] / 15 * (z > TOD.lz[0] && z < TOD.lz[1] ? 1 : TOD.lz[2]), s = q[1] / 15, lb = b / (4 - 3 * b), sb = s / (4 - 3 * s) * SKYL, k_ = TOD.sk, o = [lb * 1.12 + sb * .86 * k_[0] + .05, lb * .963 + sb * .92 * k_[1] + .05, lb * .739 + sb * 1.06 * k_[2] + .05]; for (const l of lights) { const k = Math.max(0, 1 - Math.hypot(x - l.x, y - l.y, z - l.z) / l.r); for (let i = 0; i < 3; i++) o[i] += l.c[i] * k * k; } return o.map((v) => Math.min(1.25, v)); };
function drawModel(m, tex, o, x, y, z, a, opt = {}) { // call between beginModels/end
  if (PACK) return PACK.model(m, tex, o, x, y, z, a, opt);
  const u = prog.model.u; gl.uniform4fv(u.m, [x, y, z, MS * (opt.s || 1), Math.cos(a), Math.sin(a), 0, 0]); gl.uniform4fv(u.B, o); gl.bindTexture(gl.TEXTURE_2D, tex); gl.bindVertexArray(m.vao);
  if (opt.aura) { gl.uniform4fv(u.flat_, opt.aura); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); gl.depthFunc(gl.GREATER); gl.enable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform4f(u.flat_, 0, 0, 0, 0); }
  if (opt.auraOnly) return; if (LENS.on) { LENS.key(u, x, y, z); LENS.cast(m, tex, o, x, y, z, a, opt.s || 1); } gl.uniform3fv(u.lt, opt.lt || lit(x, y + 1, z)); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
}
const beginModels = () => { if (!PACK) { const u = use('model'); gl.uniform4f(u.flat_, 0, 0, 0, 0); gl.activeTexture(gl.TEXTURE0); gl.disable(gl.CULL_FACE); } XM.draw(); SW.draw(); CA.draw(); };

// ---- effects: footprints, blood, embers, smoke, ropes, shadows
const FX = [], quadN = [0, 0]; let qb, qv, qd = new Float32Array(0); const SHEET = {}; const quads = [];
const fx = (o) => { if (FX.length < 900) { const p = Object.assign({ t: 0, life: 1, vx: 0, vy: 0, vz: 0, g: 0, s: .1, s1: null, c: [1, 1, 1], a: 1, k: 'dot' }, o); if (p.g > 0) p.f0 = groundAt(p.x, p.z, p.y + .3); FX.push(p); } };
const burst = (n, x, y, z, o) => { const v = o.v1 || 2.5, c = o.c; switch (o.m) {
  case 'blood': VX.drops(n, x, y, z, c, v * 1.15, { up: (o.u1 || 2.6) }); if (n > 7) VX.puff(2, x, y - .2, z, { c: [.30, .02, .02], s: .14, s1: .5, life: .5, a: .5, v: .5, up: .1, h: .2 }); return;
  case 'spark': VX.spark(n, x, y, z, c[0] > 1.001 ? c : [1.35, .82, .42], v * 1.35); return; case 'chip': VX.chips(n, x, y, z, c, v, o.s || .07); if (n > 9) VX.puff(3, x, y - .2, z, { c: c.map((e) => Math.min(1, e * 1.15)), s: .22, s1: .85, life: 1, a: .45, v: .8 }); return;
  case 'ink': VX.puff(Math.ceil(n * .7), x, y - .2, z, { k: Math.random() < .5 ? 'ink' : 'smk', c, s: .26, s1: .85, life: o.life || 1.3, a: .8, v, up: .5 }); return; case 'snow': for (let i = 0; i < n; i++) { const a = rnd(6.283), q = rnd(.4, v); fx({ x, y, z, vx: Math.cos(a) * q, vz: Math.sin(a) * q, vy: rnd(.4, 2.6), g: 4.5, d: 1.5, life: rnd(.6, 1.2), s: rnd(.018, .045), k: 'dot', c: shadeC(c, x, y, z), a: .95 }); } return;
  case 'puff': VX.puff(n, x, y - .1, z, { c, s: (o.s || .3), s1: o.s1 || .95, life: o.life || 1.5, a: o.a ?? .5, v, up: .4 }); return; }
  if (o.k === 'white' && o.g > 0) { if (c[0] > 1.001) VX.spark(n, x, y, z, c, v * 1.4); else VX.drops(n, x, y, z, c, v, { up: o.u1 || 2.4, s: .018, land: 0 }); return; }
  for (let i = 0; i < n; i++) { const a = rnd(Math.PI * 2), v = rnd(o.v0 || .5, o.v1 || 2.5); fx(Object.assign({}, o, { x: x + rnd(-.15, .15), y: y + rnd(-.15, .15), z: z + rnd(-.15, .15), vx: Math.cos(a) * v, vy: rnd(o.u0 || 0, o.u1 || 2), vz: Math.sin(a) * v, life: rnd(.6, 1) * (o.life || 1), s: rnd(.6, 1.2) * (o.s || .08) })); } };
const FXP = { blood: { m: 'blood', c: [.46, .025, .02], v1: 2.4 }, ember: { m: 'spark', c: [1.35, .82, .42], v1: 3.4 }, debris: { m: 'chip', c: [.46, .36, .27], v1: 3.2, s: .07 }, shade: { m: 'ink', c: [.05, .03, .07], v1: 1 }, snow: { m: 'snow', c: [.80, .88, .97], v1: 2.4 }, smoke: { m: 'puff', c: [.46, .43, .40], v1: .6, life: 1.6, s: .32, s1: .95, a: .5 } };
function updateFX(dt) { for (let i = FX.length - 1; i >= 0; i--) { const p = FX[i]; if (p.wait > 0) { p.wait -= dt; continue; } p.t += dt; if (p.t >= p.life) { FX.splice(i, 1); continue; } if (p.flat || p.draw) continue; if (p.d) { const q = Math.exp(-p.d * dt); p.vx *= q; p.vz *= q; if (p.sm) p.vy *= q; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.w) p.r += p.w * dt; if (p.wob !== undefined) { p.x += Math.sin(p.wob + p.t * 5) * dt * .25; p.z += Math.cos(p.wob * 1.7 + p.t * 4) * dt * .25; } if (p.g > 0 && p.y < p.f0 + .03) { p.y = p.f0 + .03; if (p.land) { VX.scar('splat', p.x, p.f0, p.z, rnd(.08, .2), p.c, .9, 6); p.life = 0; } else if (p.st) p.life = 0; else { p.vx *= .5; p.vz *= .5; p.vy = p.b && p.vy < -1.6 ? -p.vy * .3 : 0; p.w *= .4; if (!p.vy) p.w = 0; } } } }
const pushQuad = (P, k, c, a) => quads.push(P, k, c, a);
function rope(x0, y0, z0, x1, y1, z1, w, c, a, sag = 0) { const n = sag ? 10 : 1; let p = [x0, y0, z0]; for (let i = 1; i <= n; i++) { const t = i / n, q = [lerp(x0, x1, t), lerp(y0, y1, t) - Math.sin(t * Math.PI) * sag, lerp(z0, z1, t)], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [p[0] - cam.x, p[1] - cam.y, p[2] - cam.z]; let s = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]]; const l = Math.hypot(...s) || 1; s = s.map((e) => e / l * w); pushQuad([p[0] - s[0], p[1] - s[1], p[2] - s[2], p[0] + s[0], p[1] + s[1], p[2] + s[2], q[0] + s[0], q[1] + s[1], q[2] + s[2], q[0] - s[0], q[1] - s[1], q[2] - s[2]], c[0] > 1.001 ? 'beam' : 'white', c, a); p = q; } }
function bill(x, y, z, s, k, c, a) { const r = cam.r, u = cam.u; pushQuad([x - (r[0] + u[0]) * s, y - (r[1] + u[1]) * s, z - (r[2] + u[2]) * s, x + (r[0] - u[0]) * s, y + (r[1] - u[1]) * s, z + (r[2] - u[2]) * s, x + (r[0] + u[0]) * s, y + (r[1] + u[1]) * s, z + (r[2] + u[2]) * s, x - (r[0] - u[0]) * s, y - (r[1] - u[1]) * s, z - (r[2] - u[2]) * s], k, c, a); }
function decal(x, y, z, sx, sz, yaw, k, c, a) { const cs = Math.cos(yaw), sn = Math.sin(yaw), P = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(x + cs * i * sx + sn * j * sz, y, z - sn * i * sx + cs * j * sz); pushQuad(P, k, c, a); }
function drawFX() {
  SW.water();
  for (const p of FX) if (p.flat && Math.abs(p.x - cam.x) + Math.abs(p.z - cam.z) < 60) { const u = p.t / p.life, a = p.a * (u > .6 ? (1 - u) / .4 : 1); decal(p.x, p.y, p.z, p.s, p.sq ? p.s : p.s * 1.25, p.yaw, p.k, p.c, Math.min(.99, a)); }
  for (const p of FX) { if (p.flat || p.wait > 0) continue; const u = p.t / p.life; if (p.draw) { p.draw(p, u); continue; } const dc = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); if (dc < .5) continue; let a = p.a * (p.sm ? Math.min(1, u * 9) * (1 - u) ** 1.25 : u > .6 ? (1 - u) / .4 : 1); if (p.sm) a *= clamp((dc - .6) / 1.8, 0, 1); const s_ = p.s1 ? lerp(p.s, p.s1, p.sm ? 1 - (1 - u) ** 2.2 : u) : p.s * (1 - u * .5);
    if (p.st) { const v = Math.hypot(p.vx, p.vy, p.vz) || 1, l = clamp(v * p.st, p.s * 1.6, .7) / v; along(p.x - p.vx * l, p.y - p.vy * l, p.z - p.vz * l, p.x, p.y, p.z, s_, p.k, p.c, Math.min(.99, a)); } else if (p.r !== undefined) billR(p.x, p.y + (p.sm ? s_ * .35 : 0), p.z, s_, p.r, p.k, p.c, Math.min(.99, a)); else bill(p.x, p.y, p.z, s_, p.k, p.c, Math.min(.99, a)); }
  if (PACK) { XM.fall(); const A_ = [], B_ = [], sh = !!PACK.pack.g.shw; for (let i = 0; i < quads.length; i += 4) { if (sh && quads[i + 1] === 'shadow') continue; const c = quads[i + 2]; (c[0] > 1.001 || quads[i + 1] === 'glow' || /^f\d/.test(quads[i + 1]) ? B_ : A_).push(quads[i], quads[i + 1], c, quads[i + 3]); } quads.length = 0; for (const q of [A_, B_]) for (const v of q) quads.push(v); quadN[0] = A_.length / 4 * 6; quadN[1] = B_.length / 4 * 6; }
  const n = quads.length / 4; if (!n) { if (PACK) PACK.end([0, 0]); else XM.fall(); return; } if (!qb) { qv = gl.createVertexArray(); qb = gl.createBuffer(); gl.bindVertexArray(qv); gl.bindBuffer(gl.ARRAY_BUFFER, qb); [[0, 3, 0], [1, 2, 12], [2, 4, 20]].forEach(([i, k, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 36, o); }); }
  if (qd.length < n * 54) qd = new Float32Array(n * 54 * 2); let w = 0; const UV = [0, 1, 1, 1, 1, 0, 0, 0];
  for (let i = 0; i < n; i++) { const P = quads[i * 4], K = quads[i * 4 + 1], s = SHEET[K.k || K] || (window.BADK = (window.BADK || '') + JSON.stringify(K), SHEET.dot), T_ = K.uv || UV, c = quads[i * 4 + 2], a = quads[i * 4 + 3], du = s[2] - s[0], dv = s[3] - s[1]; for (const j of [0, 1, 2, 0, 2, 3]) { qd[w++] = P[j * 3]; qd[w++] = P[j * 3 + 1]; qd[w++] = P[j * 3 + 2]; qd[w++] = s[0] + T_[j * 2] * du; qd[w++] = s[1] + T_[j * 2 + 1] * dv; qd[w++] = c[0]; qd[w++] = c[1]; qd[w++] = c[2]; qd[w++] = a; } } quads.length = 0;
  if (PACK) { gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, qd.subarray(0, w), gl.DYNAMIC_DRAW); return PACK.end(quadN); }
  drawQuads(w); XM.fall();
}
function drawQuads(w) {
  use('quad'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fxTex); gl.bindVertexArray(qv); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, qd.subarray(0, w), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, w / 9); gl.disable(gl.BLEND); gl.depthMask(true);
}

// ------------------------------------------------------------------ sound: Minecraft sounds, same ids, volumes and pitches as the pack
const SND = { ctx: null, buf: [], vol: .8, ear: { x: 0, y: 0, z: 0, yaw: 0 } };
function decodeSounds() { const L = window.ASSETS_WAV; if (!SND.ctx || !L || SND.done) return; SND.done = true; L.forEach((w, i) => { try { SND.ctx.decodeAudioData(bytes(w).buffer, (b) => { SND.buf[i] = b; }, () => {}); } catch (e) {} }); }
function initSound() { if (SND.ctx) { SND.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { SND.ctx = new C(); SND.out = SND.ctx.createDynamicsCompressor(); SND.g = SND.ctx.createGain(); SND.g.gain.value = SND.vol; SND.g.connect(SND.out); SND.out.connect(SND.ctx.destination); SND.ctx.resume(); decodeSounds(); decodeExtra(); SW.dec(); FW.dec(); } catch (e) { SND.ctx = null; } }
function sfx(id, p, vol = 1, pitch = 1, range = 16) {
  const L = A.snd[id]; if (!SND.ctx || !L || !L.length || SND.ctx.state !== 'running') return; const [i, v, q] = L[Math.random() * L.length | 0], b = SND.buf[i]; if (!b) return; let g = vol * v, pan = 0;
  if (p) { const e = SND.ear, dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z, d = Math.hypot(dx, dy, dz), k = 1 - d / range; if (k <= 0) return; g *= k; pan = clamp((dx * -Math.cos(e.yaw) + dz * Math.sin(e.yaw)) / Math.max(d, 2), -1, 1) * .7; }
  const s = SND.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = pitch * q; const n = SND.ctx.createGain(); n.gain.value = g; s.connect(n); if (SND.ctx.createStereoPanner && pan) { const t = SND.ctx.createStereoPanner(); t.pan.value = pan; n.connect(t); t.connect(SND.g); } else n.connect(SND.g); s.start();
}
