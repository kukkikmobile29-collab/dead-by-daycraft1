// Match rules, bots and movement. Numbers come from the Reapcraft pack (seconds and blocks).
'use strict';
const C = {
  gensNeeded: 5, repair: 1.05, great: 1.5, miss: 10, kick: 10, regress: .65, matchTime: 780, heal: 4.5, bleed: 140, hookPhase: 70, gate: 24, collapse: 130, terror: 30,
  sWalk: 3.8, sRun: 4.92, sSneak: 1.7, sCrawl: .95, kRun: 5.7, kWalk: 5.53, kCarry: 4.15, kLunge: 7, kWipe: .86, kMiss: 1.3, kSkill: 1.38,
  swing: .3, wipe: 2.1, missCd: 1.4, reach: 3.3, half: 1, protect: 1.3, burst: 1.8, stun: 2, breakT: 1.5, pickup: 1.6, hook: 1.5, kickT: 1.2, kVault: 1.1,
  shotRange: 16, shotCd: 20, shotMiss: 14, shotHalf: .62, shotAim: .65, shotDown: 8, lassoRange: 11.5, lassoCd: 24, lassoMiss: 20, lassoHalf: .92, lassoAim: .4, lassoPull: .9, lassoStop: 3.9, bloodlust: [15, 25, 35],
};
const mapX = (rx) => rx + 88.5, mapZ = (rz) => rz + 90.5, mc = (deg) => -deg * Math.PI / 180, GY = 2;
const NAMES = ['Aki', 'Ben', 'Cat', 'Dew'];
const LEVEL = { easy: { react: 1, aim: .22, kSpeed: .9, drop: .8, see: 16, skill: .8, gun: 2.2, rest: 9 }, normal: { react: .55, aim: .13, kSpeed: .92, drop: .75, see: 20, skill: .86, gun: 1.5, rest: 6 }, hard: { react: .2, aim: .05, kSpeed: 1, drop: .6, see: 28, skill: .92, gun: .8, rest: 1.5 } };
let G = null; // current match
const dist = (a, b) => { const h = a.y !== undefined && b.y !== undefined ? Math.abs(a.y - b.y) : 0; return Math.hypot(a.x - b.x, a.z - b.z, h > 1.7 ? h * 1.5 : 0); }, // people on another floor are out of reach
  dirTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (a, to, k) => a + wrap(to - a) * Math.min(1, k);

// ------------------------------------------------------------------ props
let props = null;
function buildProps() {
  const P = { gens: [], pallets: [], hooks: [], lockers: [], gates: [], windows: [], hatch: null };
  D.gens.forEach(([x, z, y], i) => { const a = mc(y), side = Math.abs(Math.sin(a)) > .5, o = { i, x: mapX(x), y: GY, z: mapZ(z), a, r: 1.25, prog: 0, done: false, reg: false, users: 0, t: rnd(3), clip: 'idle', ct: 0, chug: 0 }; o.ob = { x0: o.x - (side ? .55 : .8), x1: o.x + (side ? .55 : .8), z0: o.z - (side ? .8 : .55), z1: o.z + (side ? .8 : .55), y: GY, h: 1.4, on: true }; P.gens.push(o); });
  D.pallets.forEach(([x, z, y], i) => { const o = { i, x: x - 92, y: GY, z: z + 90, a: mc(y), ax: y === 90 ? 'x' : 'z', st: 0, t: 0, clip: 'idle_up', busy: 0 }; const w = 1.05, k = .2; o.ob = o.ax === 'x' ? { x0: o.x - k, x1: o.x + k, z0: o.z - w, z1: o.z + w, y: GY, h: 1.1, on: false } : { x0: o.x - w, x1: o.x + w, z0: o.z - k, z1: o.z + k, y: GY, h: 1.1, on: false }; P.pallets.push(o); });
  D.hooks.forEach(([x, z, y], i) => { const o = { i, x: mapX(x), y: GY, z: mapZ(z), a: mc(y), who: null }; o.ob = { x0: o.x - .3, x1: o.x + .3, z0: o.z - .3, z1: o.z + .3, y: GY, h: 3, on: true }; P.hooks.push(o); });
  D.lockers.forEach(([x, z, y], i) => { const o = { i, x: mapX(x), y: GY, z: mapZ(z), a: mc(y), who: null, clip: 'idle', ct: 0 }; o.ob = { x0: o.x - .5, x1: o.x + .5, z0: o.z - .5, z1: o.z + .5, y: GY, h: 2.2, on: true }; P.lockers.push(o); });
  D.gates.forEach(([x, z, y, bar], i) => { const o = { i, x: mapX(x), y: GY, z: mapZ(z), a: mc(y), prog: 0, open: false, users: 0, bz: mapZ(bar), s: Math.sign(bar), name: i ? 'ประตูใต้' : 'ประตูเหนือ' }; o.ob = { x0: o.x - .35, x1: o.x + .35, z0: o.z - .35, z1: o.z + .35, y: GY, h: 1.6, on: true }; P.gates.push(o); });
  D.windows.forEach(([x, z, n], i) => P.windows.push({ i, x: mapX(x), y: GY, z: mapZ(z), ax: n, win: true, busy: 0 }));
  propsExtra(P); props = P; obstacles.length = 0; for (const L of [P.gens, P.pallets, P.hooks, P.lockers, P.gates, P.chests, P.totems]) for (const o of L) obstacles.push(o.ob);
}

// ------------------------------------------------------------------ navigation on a 1-block grid, ground and one floor above it
const LN = NX * NZ, NAV = { h: null, nb: null, link: new Map(), pal: new Map() };
const ci = (x, z, y = GY) => { const c = Math.floor(z) * NX + Math.floor(x), a = NAV.h[c], b = NAV.h[c + LN]; return b >= 0 && (a < 0 || Math.abs(b - y) < Math.abs(a - y)) ? c + LN : c; }, cx_ = (i) => (i % LN) % NX, cz_ = (i) => (i % LN) / NX | 0;
const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function buildNav() {
  const H = NAV.h = new Float32Array(LN * 2).fill(-1), B = NAV.nb = new Int32Array(LN * 16).fill(-1), obs = obstacles.filter((o) => o.on), hit = (x, z, g) => obs.some((o) => hitObs(o, x, z, g)) || x < 9 || z < 7 || x > NX - 9 || z > NZ - 6;
  const s = Math.floor(mapZ(D.sSpawn[0][1])) * NX + Math.floor(mapX(D.sSpawn[0][0])), q = [s]; H[s] = GY;
  const probe = (x, z, y) => { const g = groundAt(x, z, y); return g < y - 5.2 || g < 1 || hit(x, z, g) || bodyBlocked(x, z, g) || (g < y - 1 && bodyBlocked(x, z, y)) ? null : g; };
  for (let k = 0; k < q.length; k++) { const i = q[k], x = cx_(i), z = cz_(i), y = H[i]; for (let d = 0; d < 4; d++) { const X = x + DIR[d][0], Z = z + DIR[d][1], c = Z * NX + X, mid = probe(x + .5 + DIR[d][0] * .5, z + .5 + DIR[d][1] * .5, y); if (mid === null) continue; const g = probe(X + .5, Z + .5, Math.max(mid, y - 1)); if (g === null) continue; let j = -1; for (const e of [c, c + LN]) { if (H[e] < 0) { H[e] = g; q.push(e); j = e; break; } if (Math.abs(H[e] - g) <= .3) { j = e; break; } } if (j >= 0) B[i * 8 + d] = j; } }
  for (const i of q) for (let d = 4; d < 8; d++) { const a = DIR[d][0] > 0 ? 0 : 1, b = DIR[d][1] > 0 ? 2 : 3, m = B[i * 8 + a], n = B[i * 8 + b]; if (m < 0 || n < 0 || Math.abs(H[m] - H[i]) > .3 || Math.abs(H[n] - H[i]) > .3) continue; const t = B[m * 8 + b]; if (t >= 0 && t === B[n * 8 + a]) B[i * 8 + d] = t; }
  NAV.link.clear(); NAV.pal.clear();
  for (const w of props.windows) { const n = w.ax === 'x' ? [1, 0] : [0, 1], a = ci(w.x + n[0], w.z + n[1]), b = ci(w.x - n[0], w.z - n[1]); if (H[a] < 0 || H[b] < 0) { w.off = true; continue; } NAV.link.set(a, { to: b, o: w }); NAV.link.set(b, { to: a, o: w }); }
  for (const p of props.pallets) for (const s of [-.5, .5]) for (const e of [-.5, .5]) NAV.pal.set(ci(p.x + (p.ax === 'x' ? s * .9 : e), p.z + (p.ax === 'x' ? e : s * .9)), p);
}
const nearCell = (x, z, y = GY) => { const i = ci(x, z, y); if (NAV.h[i] >= 0 && Math.abs(NAV.h[i] - y) < 1.5) return i; let b = NAV.h[i] >= 0 ? i : -1, bd = b < 0 ? 1e9 : Math.abs(NAV.h[i] - y) * 1.5; for (let r = 1; r < 6 && bd > r - 1; r++) for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { const j = ci(x + a, z + c, y); if (NAV.h[j] < 0) continue; const d = Math.hypot(cx_(j) + .5 - x, cz_(j) + .5 - z) + Math.abs(NAV.h[j] - y) * 1.5; if (d < bd) { bd = d; b = j; } } return b; };
const aG = new Float32Array(LN * 2), aS = new Uint32Array(LN * 2), aP = new Int32Array(LN * 2); let stamp = 0;
function findPath(a, b, killer, avoid) {
  const s = nearCell(a.x, a.z, a.y), e = nearCell(b.x, b.z, b.y); if (s < 0 || e < 0) return null; const ex = cx_(e), ez = cz_(e), eh = NAV.h[e], hq = [], hf = [], down = !killer && !(G && G.bt) && a.hp === 0; stamp++;
  const push = (i, f) => { let k = hq.length; hq.push(i); hf.push(f); while (k) { const p = k - 1 >> 1; if (hf[p] <= f) break; hq[k] = hq[p]; hf[k] = hf[p]; k = p; } hq[k] = i; hf[k] = f; };
  const pop = () => { const r = hq[0], i = hq.pop(), f = hf.pop(), n = hq.length; if (n) { let k = 0; for (;;) { let c = k * 2 + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; hq[k] = hq[c]; hf[k] = hf[c]; k = c; } hq[k] = i; hf[k] = f; } return r; };
  const h = (i) => Math.hypot(cx_(i) - ex, cz_(i) - ez, NAV.h[i] - eh); aS[s] = stamp; aG[s] = 0; aP[s] = -1; push(s, h(s)); let n = 0, best = s, bh = h(s);
  while (hq.length && n++ < 16000) {
    const i = pop(); if (i === e) { best = e; break; } const g = aG[i];
    const go = (j, c) => { const x = cx_(j), z = cz_(j); if (j < LN) { const v = V[vi(x, 2, z)]; if (v && KIND[v] === 5 && AX[vi(x, 2, z)]) c *= 1.12; } const p = NAV.pal.get(j); if (p && p.st === 1) { if (down && ((p.ax === 'x' ? cx_(i) : cz_(i)) + .5 - p[p.ax]) * ((p.ax === 'x' ? x : z) + .5 - p[p.ax]) < 0) return; c += killer ? 7 : 2.4; } if (!killer && G && G.traps.length) for (const t of G.traps) if (Math.hypot(x + .5 - t.x, z + .5 - t.z) < 2) c += 5; if (avoid) { const d = Math.hypot(x + .5 - avoid.x, z + .5 - avoid.z); if (d < 9) c += (9 - d) * 1.6; } const f = g + c; if (aS[j] === stamp && aG[j] <= f) return; aS[j] = stamp; aG[j] = f; aP[j] = i; const q = h(j); if (q < bh) { bh = q; best = j; } push(j, f + q); };
    for (let d = 0; d < 8; d++) { const j = NAV.nb[i * 8 + d]; if (j >= 0) go(j, d < 4 ? 1 : 1.414); } const l = NAV.link.get(i); if (l && !(killer && a.carry) && !down) go(l.to, killer ? 8 : 3.6);
  }
  const o = []; for (let i = best; i >= 0; i = aP[i]) o.push([cx_(i) + .5, cz_(i) + .5, NAV.h[i]]); o.reverse(); if (best === e && NAV.h[ci(b.x, b.z, b.y)] >= 0) o[o.length - 1] = [b.x, b.z, NAV.h[e]]; o.len = aG[best]; o.ok = best === e; return o;
}
function straight(x0, z0, x1, z1, y = GY, y1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .3), sx = -(z1 - z0) / d * .32, sz = (x1 - x0) / d * .32; for (const s of [-1, 1]) { let h = y; for (let i = 0; i <= n; i++) { const t = i / n, c = ci(lerp(x0, x1, t) + sx * s, lerp(z0, z1, t) + sz * s, h), H = NAV.h[c]; if (H < 0 || Math.abs(H - h) > .62 || (NAV.pal.get(c) || {}).st === 1) return false; h = H; } if (y1 !== undefined && Math.abs(h - y1) > .62) return false; } return true; }

// ------------------------------------------------------------------ actors
const texOf = {};
class Actor {
  constructor(o) { Object.assign(this, { x: 0, y: GY, z: 0, gy: GY, vy: 0, a: 0, face: null, speed: 0, mv: 0, mode: 'free', until: 0, noise: 0, step: 0, foot: 1, path: null, pi: 0, pt: 0, stuck: 0, warp: 0 }, o); this.pose = new Pose(this.model); }
  at(x, z) { this.x = x; this.z = z; this.gy = this.y = groundAt(x, z, GY + .5); }
}
// ---- who wears which skin. Bots take the skins nobody picked
const used = (key) => crew.some((c) => c.key === key) || (G && G.surv.some((s) => s.skin === key)), wear = (key, i) => SKIN.has(key) ? key : 'b' + (/^b[0-3]$/.test(key) ? key[1] : i % 4);
function dress(keys) { const free_ = ['b1', 'b0', 'b2', 'b3'].filter((k) => !keys.includes(k)); return [0, 1, 2, 3].map((i) => keys[i] || free_.shift() || 'b' + i); }
function reskin(s, key) { s.skin = key; const k = wear(key, s.i); s.model = SKIN.model(k); s.tex = SKIN.get(k).t; const c = $('cards').children[s.i]; if (c) c.querySelector('img').src = SKIN.get(k).face; }
const botsFor = (hu) => Math.max(1, hu + Math.min(PREF.nb, 4 - hu)); // how many survivors there are: people, and as many bots as are wanted
function pickSpawns(n0) {
  const ks = D.kSpawn[Math.random() * D.kSpawn.length | 0];
  const far = [...D.sSpawn].sort((a, b) => Math.hypot(b[0] - ks[0], b[1] - ks[1]) - Math.hypot(a[0] - ks[0], a[1] - ks[1]));
  const anc = far[Math.random() * Math.min(3, far.length) | 0], ax = mapX(anc[0]), az = mapZ(anc[1]), ay = groundAt(ax, az, GY + .5);
  const ok = (x, z, pts, sep) => {
    if (x < 10 || z < 8 || x > NX - 10 || z > NZ - 7) return false;
    const g = groundAt(x, z, GY + .5); if (g < 1 || Math.abs(g - ay) > 1.2 || bodyBlocked(x, z, g) || obstacles.some((o) => hitObs(o, x, z, g))) return false;
    if (Math.hypot(x - ax, z - az) > .5 && !clearLine(ax, ay + 1.2, az, x, g + 1.2, z, .2)) return false;
    return pts.every((p) => Math.hypot(p[0] - x, p[1] - z) >= sep);
  };
  const sp = [], base = rnd(Math.PI * 2);
  for (let i = 0; i < n0; i++) {
    let put = null;
    if (i === 0 && ok(ax, az, sp, 0)) put = [ax, az];
    for (const sep of [2.2, 1.5, .8]) {
      for (let r = 2; r <= 7.5 && !put; r += 1.1) for (let k = 0; k < 12 && !put; k++) {
        const a = base + (i * 1.7 + k / 12 * Math.PI * 2) + rnd(-.15, .15), x = ax + Math.sin(a) * r, z = az + Math.cos(a) * r;
        if (ok(x, z, sp, sep)) put = [x, z];
      }
      if (put) break;
    }
    sp.push(put || [ax, az]);
  }
  return { ks, sp };
}
function newMatch(role, level, mp = null) { // mp: {me, human: {actor id: guest id, or 'L' for nobody remote}, names}
  if (props) for (const g of props.gates) if (g.open) setGate(g, false);
  buildProps(); FX.length = 0; closeCine(); const L = LEVEL[level] || LEVEL.normal, sto = mp ? mp.story ?? null : STORY.want;
  G = { role, level, L, t: 0, left: C.matchTime, need: C.gensNeeded, powered: false, end: 0, over: null, surv: [], k: null, me: null, scratch: [], blood: [], msgs: [], traps: [], stats: { hits: 0, downs: 0, hooks: 0, gens: 0, great: 0, saves: 0, chase: 0, pallets: 0, kills: 0 }, skill: null, lasso: null, tracer: null, shake: 0, pings: [], intro: 0 };
  const skins = mp ? mp.skins || dress([]) : dress(role === 'survivor' ? [PREF.skin] : []);
  const n0 = G.n0 = sto !== null ? 4 : mp ? clamp(mp.n | 0 || 4, 1, 4) : botsFor(role === 'survivor' ? 1 : 0); G.need = Math.min(C.gensNeeded, n0 + 1);
  const { ks, sp } = pickSpawns(n0);
  for (let i = 0; i < n0; i++) { const s = new Actor({ i, name: mp ? mp.names[i] || NAMES[i] : role === 'survivor' && i === 0 && PREF.name || NAMES[i], skin: skins[i], acc: mp ? OUTFIT.okA((mp.accs || [])[i]) : role === 'survivor' && i === 0 ? OUTFIT.okA(PREF.acc) : OUTFIT.bot(i), bot: mp ? !mp.human[i] : !(role === 'survivor' && i === 0), peer: mp && mp.human[i] !== 'L' ? mp.human[i] : null, st: { great: 0, saves: 0, stuns: 0 }, hist: [], model: SKIN.model(wear(skins[i], i)), tex: SKIN.get(wear(skins[i], i)).t, hp: 2, hooks: 0, hookT: 0, bleed: C.bleed, heal: 0, wig: 0, prot: 0, burst: 0, job: null, flee: 0, think: rnd(.3), jobT: 0, sees: 0, tries: 0, mark: 0, expo: 0 }); s.at(sp[i][0], sp[i][1]); s.a = dirTo(s, { x: 88, z: 90 }); G.surv.push(s); }
  const k = G.k = new Actor({ killer: true, name: KIT[cur.kid].name, kid: cur.kid, ks: OUTFIT.ok(mp ? mp.ks : OUTFIT.of(cur.kid)), kit: KIT[cur.kid], hide: 0, inv: 0, fast: 0, ambush: 0, bot: mp ? !mp.human[4] : role !== 'killer', peer: mp && mp.human[4] !== 'L' ? mp.human[4] : null, model: M[cur.kid], tex: texOf[cur.kid], gunCd: 6, lassoCd: 6, swing: 0, carry: null, tgt: null, seenT: -9, last: null, chaseT: 0, think: 0, aimT: 0, patrol: null, job: null, sp: 1 }); if (k.bot) k.sp = L.kSpeed * (level === 'hard' ? 1 : k.kit.ease || 1); G.mp = !!mp; G.client = !!(mp && mp.client); k.at(mapX(ks[0]), mapZ(ks[1])); k.a = dirTo(k, { x: 88, z: 90 });
  G.me = mp ? act_(mp.me) : role === 'killer' ? k : G.surv[0]; G.me.inp = IN; dealPerks(mp ? mp.perks : { [aid(G.me)]: myPerks(G.me.killer ? 'k' : 's') }); if (sto !== null) STORY.rig(sto); return G;
}
const alive = (s) => s.mode !== 'dead' && s.mode !== 'out', standing = (s) => alive(s) && s.hp > 0 && s.mode !== 'hooked' && s.mode !== 'carried';
const mine = (a) => G.me === a, aid = (a) => a.killer ? 4 : a.i, act_ = (i) => i === 4 ? G.k : G.surv[i];
// Every message, sound and effect goes through these, so a host can pass them on to the other players.
const local = { dl(e) { DV.ev(e.dl); },  mo(e) { const o = e.mo, v = G.surv[o.v]; if (!v) return; G.k.a = v.a = o.a; const c = openCine(G.k.kid, o, o.l || aid(G.me) === 4 || mine(v)); if (c) c.t0 = G.t; }, m(e) { const own = e.w === aid(G.me) && e.o; UI.toast(own || e.m, e.c || (e.d ? (e.d === (G.role === 'killer' ? 'k' : 's') ? 'good' : 'bad') : '')); }, sh(e) { G.shake = e.sh; }, xs(e) { XFX.run(e.xs); }, fl(e) { UI.flash(); BLOOD.hit(e.fl); }, gore(e) { BLOOD.hit(0); }, bd(e) { UI.badge(e.bd); if (e.bd) { sfx(e.bd === 2 ? 'note.chime' : 'note.hat', null, .9, e.bd === 2 ? 1.85 : 1.45); if (e.bd === 2) sfx('random.levelup', null, .4, 1.6); } }, sk(e) { G.skill = { t: -.45, d: 1.15, z: e.sk, w: .15, g: .045 }; sfx('note.bell', null, .9, 1.65); }, s(e) { const [id, p, v, q, r] = e.s; sfx(id, p && { x: p[0], y: p[1], z: p[2] }, v, q, r || 16); }, b(e) { const [n, x, y, z, k] = e.b; burst(n, x, y, z, FXP[k]); }, nm(e) { const s = G.surv[e.nm[0]], c = $('cards').children[e.nm[0]]; if (!s) return; s.name = cleanName(e.nm[1]); if (c) c.querySelector('b').textContent = s.name; s.acc = OUTFIT.okA(e.nm[3]); if (SKIN.ok(e.nm[2])) { reskin(s, e.nm[2]); if (NET.role === 'client') SKIN.need(e.nm[2], NET.up); } }, tr(e) { G.tracer = { a: e.tr[0], b: e.tr[1], t: .13 }; }, pg(e) { if (G.role === 'killer') G.pings.push({ x: e.pg[0], y: GY + 1.2, z: e.pg[1], t: e.pg[2], u: 4 }); } };
const apply = (e) => { for (const k in local) if (k in e) local[k](e); };
const pub = (e) => { apply(e); if (NET.role === 'host') NET.queue(e); }, to = (a, e) => { if (mine(a)) apply(e); else if (a.peer) NET.queue(e, a.peer); };
const say = (m, d, who, own) => pub({ m, d, w: who ? aid(who) : -1, o: own }), tell = (a, m, c) => to(a, { m, c }); const r2 = (v) => Math.round(v * 100) / 100;
const gsfx = (id, p, v = 1, q = 1, r = 16) => pub({ s: [id, p ? [r2(p.x), r2(p.y), r2(p.z)] : 0, r2(v), r2(q), r] }), gburst = (n, x, y, z, k) => pub({ b: [n, r2(x), r2(y), r2(z), k] });
const ping = (x, z, t = 'noise') => { pub({ pg: [r2(x), r2(z), t] }); if (G.k.bot && t === 'noise' && !G.k.tgt && dist(G.k, { x, z }) < 60) G.k.patrol = { x, z, noise: true }; };
const busy = (a) => a.until > G.t;
const lock = (a, mode, t, clip, rate) => { a.mode = mode; a.until = G.t + t; if (clip) a.pose.play(clip, t, rate || 1); };
const free = (a) => { if (a.job && a.job.locker) { a.job.locker.who = null; } a.mode = 'free'; a.use = null; a.until = 0; a.pose.stop(); };
const inFront = (a, b, d) => { const e = dist(a, b); return e < d && (e < .9 || Math.cos(wrap(dirTo(a, b) - a.a)) > .2); };
const canSee = (a, b) => clearLine(a.x, a.y + 1.6, a.z, b.x, b.y + 1.3, b.z) ;

// ---- things a survivor can do right now, best first
const gateBusy = (g, s) => G.surv.some((v) => v !== s && alive(v) && v.use && v.use.id === 'gate' && v.use.p === g);
function optionsS(s) {
  const o = []; if (!alive(s)) return o; const k = G.k;
  if (s.mode === 'carried') return s.ds > G.t ? [{ id: 'ds', t: 'แทงสวน!' }] : [{ id: 'wiggle', t: 'ดิ้นหนี', tap: true }];
  if (s.mode === 'hooked') return G.t > s.hookAt + 1.5 && s.tries < 3 ? [{ id: 'gamble', t: `เสี่ยงดวง ${has(s, 'slippery_meat') ? 20 : 10}% (${3 - s.tries})` }] : [];
  if (s.mode === 'locker') return [{ id: 'exit', t: 'ออกจากตู้' }]; if (s.hp === 0 && !s.use && !busy(s) && s.mode === 'free' && !s.healer && !s.ubU && s.speed < .4 && has(s, 'unbreakable')) return [{ id: 'ub', p: s, t: 'ลุกขึ้นเอง' }]; if (s.hp === 0 || busy(s) || s.mode !== 'free') return s.use ? [{ id: 'stop', t: 'หยุด' }] : o;
  for (const p of props.pallets) { const d = dist(s, p); if (d < 2.2 && p.st === 0) o.push({ id: 'drop', p, d: d - 1.5, t: 'พับกระดาน' }); else if (d < 2 && p.st === 1 && !p.busy) o.push({ id: 'vault', p, d: d - 1.5, t: 'ข้ามกระดาน' }); }
  for (const w of props.windows) { const d = dist(s, w); if (d < 1.75 && !w.off && !(w.blk > G.t)) o.push({ id: 'vault', p: w, d: d - 1.4, t: 'ข้ามหน้าต่าง' }); }
  for (const h of props.hooks) if (h.who && h.who !== s && dist(s, h) < 2.4) o.push({ id: 'unhook', p: h, d: -2, t: 'ช่วยลงตะขอ' });
  for (const g of props.gens) if (!g.done && !G.powered && !(g.blk > G.t) && dist(s, g) < 2.3) o.push({ id: 'repair', p: g, d: dist(s, g) - .6, t: 'ปั่นไฟ' });
  for (const v of G.surv) if (v !== s && alive(v) && v.hp < 2 && v.mode !== 'hooked' && v.mode !== 'carried' && v.mode !== 'locker' && v.mode !== 'mori' && dist(s, v) < 2) o.push({ id: 'heal', p: v, d: dist(s, v) - (v.hp ? .4 : 1), t: v.hp ? 'รักษา ' + v.name : 'พยุง ' + v.name });
  if (G.powered) for (const g of props.gates) if (!g.open && !g.shut && !gateBusy(g, s) && dist(s, g) < 2.2) o.push({ id: 'gate', p: g, d: -1, t: 'เปิดประตู' });
  for (const l of props.lockers) if (!l.who && dist(s, l) < 1.8) o.push({ id: 'locker', p: l, d: dist(s, l) + .5, t: 'ซ่อนในตู้' });
  if (props.hatch && props.hatch.open && dist(s, props.hatch) < 1.6) o.push({ id: 'hatch', d: -9, t: 'หนีลงท่อ' });
  moreS(s, o); if (G.story) STORY.opts(s, o); return o.sort((a, b) => a.d - b.d);
}
function optionsK(k) {
  const o = []; if (busy(k)) return o; if (k.carry) { for (const h of props.hooks) if (!h.who && !(h.brk > G.t) && dist(k, h) < 2.6) return [{ id: 'hook', p: h, t: 'แขวนตะขอ' }]; return [{ id: 'release', t: 'วางลง', weak: true }]; }
  for (const s of G.surv) if (s.hp === 0 && alive(s) && s.mode === 'free' && dist(k, s) < 2.5) o.push({ id: 'pickup', p: s, d: dist(k, s) - 2, t: 'อุ้ม ' + s.name }); { const v = moriOption(k); if (v) o.push({ id: 'mori', p: v, d: 99, t: 'ท่าปิดฉาก' }); }
  for (const p of props.pallets) if (p.st === 1 && !p.busy && dist(k, p) < 2.3) o.push({ id: 'break', p, d: dist(k, p) - .5, t: 'พังกระดาน' });
  for (const w of props.windows) if (!w.off && dist(k, w) < 1.75) o.push({ id: 'vault', p: w, d: dist(k, w), t: 'ข้ามหน้าต่าง' });
  for (const g of props.gens) if (!g.done && !g.reg && g.prog > .5 && dist(k, g) < 2.3) o.push({ id: 'kick', p: g, d: dist(k, g), t: 'เตะเครื่องปั่นไฟ' });
  for (const l of props.lockers) if (dist(k, l) < 1.8) o.push({ id: 'search', p: l, d: dist(k, l), t: 'ค้นตู้' });
  if (props.hatch && props.hatch.open && dist(k, props.hatch) < 1.8) o.push({ id: 'close', d: 0, t: 'ปิดท่อหนี' });
  return o.sort((a, b) => a.d - b.d);
}
function startVault(a, p, t, clip, arc) { const n = p.ax === 'x' ? [1, 0] : [0, 1], s = (a.x - p.x) * n[0] + (a.z - p.z) * n[1] > 0 ? -1 : 1, off = clamp(p.ax === 'x' ? a.z - p.z : a.x - p.x, p.win ? 0 : -.6, p.win ? 0 : .6); a.v = { x0: a.x, z0: a.z, y0: a.y, x1: p.x + n[0] * s * 1.42 + (n[0] ? 0 : off), z1: p.z + n[1] * s * 1.42 + (n[1] ? 0 : off), t: 0, d: t, arc }; a.a = Math.atan2(n[0] * s, n[1] * s); lock(a, 'vault', t, clip); a.pose.act.rate = a.model.an[clip].dur / t; }
function actS(s, o) {
  if (!o) return; const p = o.p;
  switch (o.id) {
    case 'wiggle': if (G.t - (s.wigT || 0) > .14) { s.wigT = G.t; s.wig += .95; } break;
    case 'gamble': s.tries++; if (Math.random() < (has(s, 'slippery_meat') ? .2 : .1)) { unhook(s, null); } else { s.hookT -= (s.hooks === 1 ? 15 : 20) * (has(s, 'slippery_meat') ? .65 : 1); tell(s, 'ไม่หลุด เวลาบนตะขอลดลง', 'bad'); gsfx('game.player.hurt', s, .8, .9); } break;
    case 'exit': leaveLocker(s, s.job.locker); s.job.locker.who = null; s.job.locker.clip = 'open_close'; s.job.locker.ct = 0; s.x = s.job.out[0]; s.z = s.job.out[1]; s.job = null; s.warp++; free(s); gsfx('random.door_open', s, .8, .9); break;
    case 'stop': free(s); break;
    case 'drop': dropPallet(p, s); break;
    case 'vault': { if (s.hp === 0) break; const run = s.speed > 4, t = (p.win ? (run ? .5 : 1.1) : (run ? .65 : .95)) * (s.hp === 1 && has(s, 'resilience') ? .9 : 1); s.use = null; startVault(s, p, t, 'pallet_vault', p.win ? .75 : .85); if (run && !onVault(s, p, run)) { gsfx('dig.wood', s, .8, 1.1, 24); ping(p.x, p.z); } break; }
    case 'unhook': s.use = o; lock(s, 'use', 1.3, 'unhook'); s.a = dirTo(s, p); break;
    case 'repair': s.use = o; s.mode = 'use'; s.a = dirTo(s, p); s.sk = rnd(4, 8); gsfx('random.click', p, .9, .7); gsfx('tile.piston.out', p, .7, .62); break;
    case 'heal': s.use = o; s.mode = 'use'; s.a = dirTo(s, p); s.sk = rnd(3.5, 6); p.healer = s; gsfx('dig.cloth', p, .75, .95); break;
    case 'gate': if (p.open || p.shut || gateBusy(p, s)) break; s.use = o; s.mode = 'use'; s.a = dirTo(s, p); gsfx('random.lever_click', p, .9, .8); break;
    case 'locker': s.inT = G.t; p.who = s; p.clip = 'open_close'; p.ct = 0; s.job = { locker: p, out: [s.x, s.z] }; s.mode = 'locker'; s.x = p.x; s.z = p.z; s.a = p.a; gsfx('random.door_close', s, .8, .9); break;
    case 'st': case 'std': STORY.act(s, o); break; case 'hatch': getAway(s); break; case 'ds': strike(s); break; case 'chest': case 'cleanse': case 'self': case 'ub': startWork(s, o); break;
  }
}
function dropPallet(p, s) {
  G.stats.drops = (G.stats.drops || 0) + 1; p.st = 1; p.t = 0; p.clip = 'drop'; p.ob.on = true; lock(s, 'drop', .5, 'pallet_drop'); s.a = dirTo(s, p); gsfx('mob.zombie.woodbreak', p, .95, .82, 30); gsfx('damage.fallbig', p, .88, .76); ping(p.x, p.z); gburst(10, p.x, p.y + .4, p.z, 'debris');
  const n = p.ax === 'x' ? 'x' : 'z', q = p.ax === 'x' ? 'z' : 'x'; for (const a of [G.k, ...G.surv]) { if (!alive(a) || a.mode === 'carried' || a.mode === 'hooked' || a.mode === 'locker' || a.mode === 'mori') continue; const along = a[n] - p[n], ac = a[q] - p[q]; if (a === G.k ? (Math.abs(along) < 1.85 && Math.abs(ac) < 1.7) : (Math.abs(along) < .55 && Math.abs(ac) < 1.4)) { const to = p[n] + (a === G.k ? Math.sign(along || (s[n] < p[n] ? 1 : -1)) * Math.max(Math.abs(along), 1) : Math.sign(along || 1) * .75); const b = { x: a.x, z: a.z }; b[n] = to; a.x = b.x; a.z = b.z; a.warp++; if (a === G.k) stunKiller(s); } }
}
function stunKiller(by) { const k = G.k; if (k.mode === 'stun' || k.mode === 'mori') return; if (k.carry) { const v = k.carry; dropCarry(true); v.hp = 1; } k.swing = 0; k.v = null; const tS = onStun(C.stun); lock(k, 'stun', tS, 'stun'); G.stats.pallets++; gsfx('mob.endermen.scream', k, .85, .58, 26); gsfx('random.anvil_land', k, .9, .62); gburst(14, k.x, k.y + 1.6, k.z, 'ember'); to(k, { sh: .35 }); tell(k, 'โดนกระดานฟาด!', 'bad'); if (by) { by.st.stuns++; tell(by, 'สตั้น ' + k.name + '!', 'good'); } k.bl = 0; k.chaseT = 0; }
function dropCarry(freeIt) { const k = G.k, v = k.carry; if (!v) return; k.carry = null; v.mode = 'free'; v.wig = 0; const a = k.a + 1.2; v.x = k.x; v.z = k.z; v.y = v.gy = k.gy; moveBody(v, Math.sin(a) * .8, Math.cos(a) * .8); v.warp++; if (freeIt) { v.hp = 1; v.prot = G.t + 1; v.burst = G.t + 2; } }
function getAway(s) { if (!alive(s)) return; s.mode = 'out'; s.pose.stop(); if (s.use) s.use = null; tell(s, 'คุณหนีรอด!', 'good'); gsfx('random.levelup', null, .8, 1.1); }
function die(s, mori) { if (!alive(s)) return; s.mode = 'dead'; G.stats.kills++; if (s.hookP) { s.hookP.who = null; s.hookP = null; } if (!mori) gsfx('mob.wither.shoot', s, .9, .5, 60); gburst(26, s.x, s.y + (mori ? .4 : 1.2), s.z, 'smoke'); }
function unhook(v, by) { const h = v.hookP; if (h) h.who = null; v.hookP = null; v.mode = 'free'; v.hp = 1; v.heal = 0; v.prot = G.t + 5; v.burst = G.t + 2.5; v.pose.stop(); v.flee = G.t + 2; const a = h ? h.a : 0; v.x = (h ? h.x : v.x) + Math.sin(a) * .9; v.z = (h ? h.z : v.z) + Math.cos(a) * .9; v.warp++; v.y = v.gy = groundAt(v.x, v.z, GY + .5); gsfx('block.bell.hit', v, .6, 1.3, 30); gsfx('dig.cloth', v, .8, .8); onUnhook(v, by, h); if (by) by.st.saves++; }
function hurt(s, how, melee) {
  if (s.prot > G.t || !standing(s) || s.mode === 'locker') return false; if (onHit(s, melee)) return 'saved'; if (s.use || s.mode !== 'free') { if (s.v) s.v = null; free(s); } const one = oneHit(s, melee), expo = one || melee && s.hp === 2 && G.t > s.expo && G.t < s.expo + 6 && s.expo > 0; if (one) s.myc = 0; s.hp = expo ? 0 : s.hp - 1; if (expo || !s.hp) s.mark = s.expo = 0; if (expo) say(s.name + (one ? ' โดนฟันทีเดียวล้ม!' : ' โดนตราเลือด ล้มในทีเดียว!'), 'k'); s.heal = 0; s.prot = G.t + C.protect; s.burst = G.t + C.burst; G.stats.hits++; gsfx('game.player.hurt', s, 1, s.hp ? .96 : .82, 24); gsfx('game.player.attack.strong', s, .9, .85); gburst(16, s.x, s.y + 1.2, s.z, 'blood'); to(s, { sh: .4, fl: s.hp ? 1 : 2 }); if (melee) to(G.k, { gore: 1 });
  if (s.hp === 0) { s.pose.play('downed_fall'); s.until = G.t + .7; s.bleed = Math.min(s.bleed, C.bleed); G.stats.downs++; gsfx('damage.fallbig', s, .85, .78, 20); G.k.tgt = null; } else { s.pose.play('injured_hit', .5); }
  s.flee = G.t + 6; s.fl = null; afterHit(s, melee, !s.hp); return true;
}
function actK(k, o) {
  if (!o || busy(k)) return; const p = o.p; k.swing = 0; if (p) k.a = dirTo(k, p);
  switch (o.id) {
    case 'pickup': lock(k, 'pickup', C.pickup, 'pickup'); k.job = o; p.until = G.t + C.pickup; p.healer = null; gsfx('dig.cloth', k, .8, .65); gsfx('mob.endermen.idle', k, .65, .55); break;
    case 'hook': lock(k, 'hook', C.hook, 'hook'); k.job = o; { const s = [p.x + Math.sin(p.a) * 1.15, p.z + Math.cos(p.a) * 1.15]; if (Math.hypot(k.x - s[0], k.z - s[1]) < 2.8 && NAV.h[ci(s[0], s[1])] >= 0) { k.x = s[0]; k.z = s[1]; k.a = dirTo(k, p); k.warp++; } } break;
    case 'mori': startMori(k, p); break;
    case 'release': dropCarry(false); lock(k, 'miss', .6); break;
    case 'break': lock(k, 'break', C.breakT * (has(k, 'brutal_strength') ? .75 : 1), 'break_pallet_fast'); k.job = o; p.busy = 1; gsfx('mob.zombie.wood', p, 1, .78, 24); break;
    case 'vault': { const bz = has(k, 'bamboozle') && p.win; startVault(k, p, bz ? .95 : C.kVault, 'vault', .8); if (bz) p.blk = G.t + 14; break; }
    case 'kick': lock(k, 'kick', C.kickT * (has(k, 'brutal_strength') ? .75 : 1), 'kick_gen'); k.job = o; break;
    case 'search': lock(k, 'search', 1.15, 'pickup'); k.job = o; p.clip = 'killer_search'; p.ct = 0; gsfx('random.door_open', p, .9, .7); break;
    case 'close': props.hatch.open = false; say('ท่อหนีถูกปิด ประตูมีไฟแล้ว', 'k'); power(); break;
  }
}
function finishK(k) { // when a locked action ends
  const o = k.job, m = k.mode; k.job = null; k.mode = 'free'; if (!o) return; if (m === 'crouch') return o.id === 'fly' ? soar(k) : o.id === 'storm' ? stormGo(k) : takeOff(k); if (m === 'leap') return o.id === 'soar' ? settle(k, o) : touchDown(k); if (m === 'mori') { k.pose.stop(); if (alive(o.p)) die(o.p, true); return; } if (m === 'aim') return o.id === 'gun' ? fireGun(k, o.err) : o.id === 'cleave' ? fireCleave(k, o.err) : o.id === 'tongue' ? lash(k, o.err) : o.id === 'card' ? fling(k, o.err) : o.id === 'swap' ? swap(k, o) : o.id === 'chime' ? toll(k) : o.id === 'brood' ? hatch(k) : o.id === 'reap' ? reapGo(k, o.err) : o.id === 'home' ? reapHome(k) : o.id === 'seal' ? sealDown(k) : o.id === 'breach' ? rift(k) : throwLasso(k, o.err); if (m === 'pounce') { if (o.id === 'storm') return stormEnd(k, o); if (!o.hit) { lock(k, 'miss', .9); tell(k, 'กระโจนพลาด'); } return; } const p = o.p;
  if (m === 'pickup' && p.hp === 0 && alive(p) && p.mode === 'free') { k.carry = p; p.mode = 'carried'; p.wig = 0; p.use = null; p.pose.stop(); }
  if (m === 'hook' && k.carry && !p.who) { const v = k.carry; k.carry = null; v.mode = 'hooked'; v.hookP = p; p.who = v; v.hooks++; v.hookT = C.hookPhase; v.hookAt = G.t; v.tries = 0; v.a = p.a; G.stats.hooks++; gsfx('random.anvil_use', p, .85, .65, 40); gsfx('mob.endermen.scream', null, .7, .65); gsfx('block.bell.hit', null, .45, 1.45); gburst(18, p.x, p.y + 2.2, p.z, 'blood'); onHook(v); if (v.hooks >= 3) die(v); k.patrol = null; k.after = G.t + 8; }
  if (m === 'break' && p.st === 1) { if (has(k, 'spirit_fury')) { k.fury = Math.min(3, k.fury + 1); tell(k, `Splinter Rage ${k.fury}/3`, 'good'); } p.st = 2; p.busy = 0; p.t = 0; p.clip = 'break'; p.ob.on = false; gsfx('random.break', p, 1, .72, 24); gsfx('dig.wood', p, 1, .55, 24); gburst(26, p.x, p.y + .5, p.z, 'debris'); }
  if (m === 'kick' && !p.done) { p.prog = Math.max(0, p.prog - onKick(k, p)); p.reg = p.prog > 0; p.clip = 'damaged_kick'; p.ct = 0; gsfx('random.anvil_land', p, 1, .48, 24); gsfx('random.break', p, .9, .68); gburst(20, p.x, p.y + 1, p.z, 'ember'); for (const s of G.surv) if (s.use && s.use.p === p) free(s); }
  if (m === 'search') { const v = p.who; if (v) { p.who = null; v.x = v.job.out[0]; v.z = v.job.out[1]; v.job = null; v.hp = 0; v.mode = 'carried'; k.carry = v; v.wig = 0; say('เจอ ' + v.name + ' ในตู้!', 'k'); gsfx('mob.endermen.scream', p, .9, .9); } else tell(k, 'ตู้ว่าง'); }
}
function attack(k) { if (busy(k) || k.swing || k.cd > G.t) return; k.swing = G.t + C.swing + lunge(k); k.pose.play('attack', .85); k.hitDone = false; if (k.kid === 'oath') { k.swAt = G.t + .17; gsfx('oath.swing', k, 1, .72, 26); gsfx('oath.plate', k, .5, .6, 20); } else gsfx('mob.skeleton.hurt', k, .3, .58); }
// Where a guest playing the killer saw this survivor when they pressed, and only there: no hits on places somebody already left
function seenAt(k, s) { if (!k.peer || !(k.lag > .02) || !s.hist.length) return s; const t = G.t - k.lag; for (const q of s.hist) if (q.t <= t) return q; return s.hist[s.hist.length - 1]; }
// The same swing for every killer: three blocks from body to body, .62 to each side up close and .85 at arm's length, and nothing behind
const inSwing = (k, q) => { const fx_ = Math.sin(k.a), fz = Math.cos(k.a), dx = q.x - k.x, dz = q.z - k.z, al = dx * fx_ + dz * fz, pe = Math.abs(dx * fz - dz * fx_); if (al < 0 || al > k.kit.reach) return 99; const half = Math.min(k.kit.half, .62 + al * .2); return pe <= half || Math.hypot(dx, dz) < .9 ? al + pe * 1.3 : 99; };
// A weapon needs free space all the way: walls, a dropped pallet and the sill of a window all stop it, at the chest and at the knee. Somebody in the middle of a vault counts from the killer's floor, not from how high they are.
function canReach(k, q, s) {
  const d = Math.hypot(q.x - k.x, q.z - k.z); if (d < .4) return true; const y = s.v || s.mode === 'vault' ? k.y : Math.max(k.y, s.y), n = Math.ceil(d / .1);
  for (let i = 1; i < n; i++) { const t = i / n; if (d * (1 - t) < .3) break; const x = lerp(k.x, q.x, t), z = lerp(k.z, q.z, t); if (solidAt(x, y + 1.3, z) || solidAt(x, y + .55, z)) return false; if (props.pallets.some((p) => p.st === 1 && Math.abs(p.y - y) < 1.5 && x > p.ob.x0 && x < p.ob.x1 && z > p.ob.z0 && z < p.ob.z1)) return false; }
  return true;
}
function resolveSwing(k) {
  if (!k.swing || k.kid === 'oath' && G.t < k.swAt) return; let hit = null, best = 9; // the great swords have to come down first
  for (const s of G.surv) { if (!standing(s) || s.prot > G.t || s.mode === 'locker' || Math.abs(s.y - k.y) > 1.7) continue; const q = seenAt(k, s), sc = inSwing(k, q); if (sc < best && canReach(k, q, s) && (q === s || canReach(k, s, s))) { best = sc; hit = s; } }
  if (hit) { k.swing = 0; const hw = hurt(hit, null, true); if (k.mode === 'stun') return; reveal(k); k.chaseT = 0; const t = k.carry ? 1 : wipeT(G.t < k.ambush ? C.wipe * .75 : C.wipe); if (G.t < k.ambush) tell(k, 'Shadow Strike! ปาดเลือดไวขึ้น', 'good'); k.ambush = 0; if (k.kid === 'oath') chop(k, 1); lock(k, 'wipe', t, 'attack_wipe'); k.pose.act.dur = t; k.pose.follow(); } else if (G.t >= k.swing) { k.swing = 0; const t = k.carry ? 1 : missT(C.missCd); lock(k, 'miss', t, 'attack_miss'); if (k.kid === 'oath') chop(k, 0); }
}
const reveal = (k) => { k.hide = k.inv = k.fast = 0; };
function shoot(k, err = 0) { // draw and aim first, the shot goes off when the aim ends
  if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; lock(k, 'aim', C.shotAim, 'skill_aim'); k.job = { id: 'gun', err }; gsfx('random.click', k, 1, .62, 24); gsfx('random.lever_click', k, 1, .7, 24); const ax = Math.sin(k.a), az = Math.cos(k.a);
  for (const s of G.surv) { const d = dist(k, s); if (standing(s) && s.mode !== 'locker' && d < C.shotRange && ((s.x - k.x) * ax + (s.z - k.z) * az) / d > .94) tell(s, 'คาวบอยกำลังเล็ง หักหลบ!', 'bad'); } return true;
}
function fireGun(k, err) {
  const a = k.a + err, fx_ = Math.sin(a), fz = Math.cos(a), ex = k.x, ey = k.y + 1.55, ez = k.z; let stop = C.shotRange; for (let d = 1; d <= C.shotRange; d += .3) if (solidAt(ex + fx_ * d, ey - .1, ez + fz * d)) { stop = d; break; }
  let hit = null, best = 99; for (const s of G.surv) { if (!standing(s) || s.mode === 'locker') continue; const q = seenAt(k, s), dx = q.x - ex, dz = q.z - ez, al = dx * fx_ + dz * fz, pe = Math.hypot(dx * fz - dz * fx_, (s.y + 1.05 - ey) * .65); if (al < .8 || al > stop + .5 || pe > C.shotHalf || !clearLine(ex, ey, ez, q.x, s.y + 1.3, q.z, .15)) continue; if (al < best) { best = al; hit = s; } }
  lock(k, 'skill', .8); k.pose.play('skill_shriek'); gsfx('firework.blast', k, 1, 1.45, 44); gsfx('random.explode', k, .72, 1.85, 44); const r = -Math.cos(a) * .3, rz = Math.sin(a) * .3, L = hit ? best : stop; pub({ tr: [[ex + fx_ * .9 + r, ey - .15, ez + fz * .9 + rz].map(r2), [ex + fx_ * L, ey - .2, ez + fz * L].map(r2)] }); xs('shot', ex + fx_ * 1.1 + r, ey - .1, ez + fz * 1.1 + rz, a, Math.max(.5, L - 1.1)); gburst(8, ex + fx_ * 1.1 + r, ey - .1, ez + fz * 1.1 + rz, XFX.kind(k, 'ember')); gburst(3, ex + fx_ * 1.1 + r, ey, ez + fz * 1.1 + rz, 'smoke'); to(k, { sh: .2 }); if (!hit && stop < C.shotRange) gburst(8, ex + fx_ * (stop - .2), ey, ez + fz * (stop - .2), XFX.kind(k, 'debris'));
  const far = hit && hit.hp === 1 && best > C.shotDown && !(hit.prot > G.t);
  if (far) { hit.prot = G.t + C.protect; hit.flee = G.t + 6; hit.pose.play('injured_hit', .5); gsfx('game.player.hurt', hit, 1, .96, 24); gburst(8, hit.x, hit.y + 1.2, hit.z, 'blood'); k.gunCd = C.shotCd; lock(k, 'wipe', 1.9); tell(k, 'กระสุนเฉี่ยว ไกลเกิน 8 บล็อก'); tell(hit, 'กระสุนเฉี่ยว ยังไม่ล้ม!'); } else if (hit && hurt(hit, 'ยิงโดน')) { k.gunCd = C.shotCd; lock(k, 'wipe', 1.9); k.chaseT = 0; tell(hit, 'โดนยิง!', 'bad'); } else { k.gunCd = C.shotMiss; tell(k, 'ยิงพลาด'); } return true;
}
function ropeClear(a, b) { const n = Math.max(2, Math.ceil(dist(a, b) / .25)); for (let i = 1; i < n; i++) { const t = i / n, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t); if (solidAt(x, lerp(a.y, b.y, t) + 1.05, z) || props.pallets.some((p) => p.st === 1 && x > p.ob.x0 && x < p.ob.x1 && z > p.ob.z0 && z < p.ob.z1)) return false; } return true; }
function lasso(k, err = 0) { if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; lock(k, 'aim', C.lassoAim, 'skill_stalk'); k.job = { id: 'lasso', err }; gsfx('mob.spider.step', k, .9, .65, 24); return true; }
function throwLasso(k, err) {
  const a = k.a + err, fx_ = Math.sin(a), fz = Math.cos(a); let stop = C.lassoRange; for (let d = 1; d <= stop; d += .3) if (solidAt(k.x + fx_ * d, k.y + 1.4, k.z + fz * d)) { stop = d; break; }
  let hit = null, best = 99; for (const s of G.surv) { if (!standing(s) || s.mode === 'locker' || s.mode === 'vault' || s.prot > G.t || !ropeClear(k, s)) continue; const q = seenAt(k, s), dx = q.x - k.x, dz = q.z - k.z, al = dx * fx_ + dz * fz, pe = Math.abs(dx * fz - dz * fx_); if (al < 1 || al > stop + .6 || pe > C.lassoHalf) continue; if (al < best) { best = al; hit = s; } }
  k.lassoCd = hit ? C.lassoCd : C.lassoMiss; k.mode = 'skill'; k.until = G.t + .6; gsfx('random.bow', k, 1, .72, 24); xs('lasso', k.x, k.y, k.z, a); G.lasso = { t: 0, v: hit, x: k.x + fx_ * stop, z: k.z + fz * stop, pull: false }; if (!hit) tell(k, 'บ่วงพลาด'); return true;
}
function tickLasso(dt) { const L = G.lasso; if (!L) return; const k = G.k; L.t += dt; if (L.v && !L.pull && L.t > .3) { if (!standing(L.v) || L.v.mode === 'locker') { G.lasso = null; return; } L.pull = true; if (L.v.use || L.v.mode !== 'free') { L.v.v = null; free(L.v); } k.gunCd = Math.max(k.gunCd, 8); k.pose.play('lasso_pull', C.lassoPull); k.mode = 'skill'; k.until = G.t + C.lassoPull + .5; gsfx('leashknot.break', L.v, 1, .72, 24); say('บ่วงเกี่ยว ' + L.v.name, 'k', L.v, 'โดนบ่วงบาศ!'); } if (L.pull) { const v = L.v, d = dist(k, v); if (!ropeClear(k, v)) { G.lasso = null; k.until = G.t + .3; gsfx('leashknot.break', v, 1, 1.3, 24); tell(v, 'เชือกขาดแล้ว วิ่งเลย!', 'good'); tell(k, 'เชือกติดของขวางจนขาด'); return; } if (d <= C.lassoStop) { G.lasso = null; k.until = G.t + .5; return; } { const s = Math.min(d - C.lassoStop + .02, 6.5 * dt), a = dirTo(v, k); moveBody(v, Math.sin(a) * s, Math.cos(a) * s); } } if (L.t > (L.v ? .3 + C.lassoPull : .55)) G.lasso = null; }
// ---- Hollow Stalker
function blink(k) { // step through the dark: up to 8.5 blocks ahead, 10.5 from the mist, through walls no thicker than about a block and a half
  if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; const mist = G.t < k.hide, far = mist ? 10.5 : 8.5, fx_ = Math.sin(k.a), fz = Math.cos(k.a); let best = 0, run = 0;
  for (let d = .7; d <= far; d += .35) { const x = k.x + fx_ * d, z = k.z + fz * d; if (x < 10 || z < 12 || x > NX - 10 || z > NZ - 11) break; const y = groundAt(x, z, k.y + .4), c = ci(x, z, y); if (y > 1 && Math.abs(y - k.y) <= 1.05 && NAV.h[c] >= 0 && Math.abs(NAV.h[c] - y) < .7 && !bodyBlocked(x, z, y) && !obstacles.some((o) => hitObs(o, x, z, y))) { best = d; run = 0; } else if ((run += .35) > 1.65) break; }
  if (best < 1.1) { tell(k, 'ข้างหน้าติดสิ่งกีดขวาง'); return false; } xs('blink', k.x, k.y, k.z, k.a, 0, k.x + fx_ * best, k.z + fz * best); gburst(12, k.x, k.y + 1, k.z, XFX.kind(k, 'shade')); gsfx('mob.endermen.portal', k, .9, .58, 26); k.x += fx_ * best; k.z += fz * best; k.gy = k.y = groundAt(k.x, k.z, k.y + .4); k.warp++; k.path = null; gburst(14, k.x, k.y + 1.1, k.z, XFX.kind(k, 'shade')); gsfx('mob.endermen.portal', k, .9, .78, 26);
  reveal(k); k.gunCd = k.kit.cd[0]; k.ambush = G.t + 3; lock(k, 'skill', .3); k.pose.play('skill_stalk', .85);
  if (mist) { gsfx('mob.wither.spawn', k, .65, .85, 30); for (const s of G.surv) if (standing(s) && s.mode !== 'locker' && dist(s, k) < 14) { interrupt(s); s.slow = Math.max(s.slow || 0, G.t + .7); tell(s, k.name + ' โผล่ออกมาจากเงา!', 'bad'); } } return true;
}
function interrupt(s) { if (s.use) free(s); s.skW = 0; }
function mist(k) { // hidden for 8 seconds, and the scream shows where everyone near is
  if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; k.lassoCd = k.kit.cd[1]; k.hide = k.fast = G.t + 8; k.inv = G.t + 2.5; k.pose.play('skill_stalk', .85); gsfx('mob.endermen.scream', k, .9, .5, 44); gsfx('mob.endermen.portal', k, .85, .52, 30); xs('mist', k.x, k.y, k.z); gburst(18, k.x, k.y + 1.1, k.z, XFX.kind(k, 'shade')); let n = 0;
  for (const g of props.gens) if (!g.done && g.users && dist(g, k) < 20) { g.prog = Math.max(0, g.prog - 6); g.reg = g.prog > 0; gburst(14, g.x, g.y + 1.2, g.z, 'ember'); gsfx('random.explode', g, .5, 1.6); }
  for (const s of G.surv) if (alive(s) && !['hooked', 'locker', 'carried'].includes(s.mode) && dist(s, k) < 26) { n++; interrupt(s); ping(s.x, s.z); tell(s, 'เสียงกรีดร้องในหมอก ตำแหน่งคุณถูกเห็น!', 'bad'); } tell(k, n ? `ซุ่มหมอก 8 วิ เจอ ${n} คน` : 'ซุ่มหมอก 8 วิ', 'good'); return true;
}
// ---- Crimson Butcher
function cleave(k, err = 0) { if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; reveal(k); k.gunCd = k.kit.cd[0]; lock(k, 'aim', .5, 'skill_shriek'); k.pose.act.dur = 1.25; k.job = { id: 'cleave', err }; gsfx('game.player.attack.strong', k, .95, .5, 24); return true; }
function fireCleave(k, err) { // a wave 8 blocks long that passes windows and dropped pallets but not walls
  const a = k.a + err, fx_ = Math.sin(a), fz = Math.cos(a); let n = 0, env = 0; gsfx('random.anvil_land', k, .95, .48, 34); gsfx('mob.ravager.roar', k, .8, .62, 34); to(k, { sh: .3 }); let stop = 8; for (let d = .6; d <= 8; d += .3) if (solidAt(k.x + fx_ * d, k.y + 1.5, k.z + fz * d)) { stop = d; break; }
  xs('cleave', k.x, k.y, k.z, a, stop); for (let d = 1.4; d <= stop; d += 1.3) { gburst(5, k.x + fx_ * d, k.y + .4, k.z + fz * d, XFX.kind(k, 'debris')); if (k.ks === 'base') gburst(3, k.x + fx_ * d, k.y + .8, k.z + fz * d, 'blood'); }
  for (const s of G.surv) { if (!standing(s) || s.mode === 'locker' || Math.abs(s.y - k.y) > 2.2) continue; const dx = s.x - k.x, dz = s.z - k.z, al = dx * fx_ + dz * fz, pe = Math.abs(dx * fz - dz * fx_); if (al < .3 || al > stop + .4 || pe > 1.1 || !clearLine(k.x, k.y + 1.5, k.z, s.x, s.y + 1.4, s.z, .15)) continue; if (hurt(s, 'คลื่นขวานโดน')) n++; }
  const front = (p) => { const d = dist(k, p); return d < 8.5 && (d < 2.4 || ((p.x - k.x) * fx_ + (p.z - k.z) * fz) / d > .25) && Math.abs((p.x - k.x) * fz - (p.z - k.z) * fx_) < 2.2; }, p = props.pallets.find((p) => p.st === 1 && !p.busy && front(p)); if (p) { p.st = 2; p.t = 0; p.clip = 'break'; p.ob.on = false; gsfx('random.break', p, 1, .72, 24); gburst(26, p.x, p.y + .5, p.z, 'debris'); env = 1; }
  for (const q of props.gens) if (!q.done && q.prog > 0 && front(q)) { q.prog = Math.max(0, q.prog - 6); q.reg = q.prog > 0; q.clip = 'damaged_kick'; q.ct = 0; gburst(14, q.x, q.y + 1, q.z, 'ember'); env = 1; for (const s of G.surv) if (s.use && s.use.p === q) interrupt(s); break; }
  if (n) { k.chaseT = 0; lock(k, 'wipe', 1.9); k.pose.act = k.pose.act || null; } else if (env) lock(k, 'skill', .7); else { lock(k, 'miss', .9); tell(k, 'คลื่นขวานพลาด'); } return true;
}
function bloodMark(k) { // shows one survivor for 10 seconds; close and in sight, a single swing downs them for 6 seconds
  if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; k.lassoCd = k.kit.cd[1]; k.hide = G.t + 6; k.fast = G.t + 3.5; k.pose.play('skill_stalk', .85); gsfx('mob.warden.heartbeat', k, 1, .72, 24); gsfx('mob.endermen.stare', k, .65, .46, 24); let s = null, bd = 22;
  for (const q of G.surv) { if (!standing(q) || q.mode === 'locker') continue; const d = dist(k, q), f = Math.cos(wrap(dirTo(k, q) - k.a)); if (d < bd && (f > .2 || d < 8)) { bd = d; s = q; } } if (!s) { tell(k, 'เร่งล่า 3.5 วิ ไม่เจอเป้าใกล้พอ'); return true; }
  s.mark = G.t + 10; const e = bd <= 9 && canSee(k, s); s.expo = e ? G.t + 1.2 : 0; gsfx('mob.wither.spawn', s, .75, .72, 14); xs('mark', s.x, s.y, s.z, 0, s.i); gburst(10, s.x, s.y + 1.5, s.z, k.ks === 'base' ? 'blood' : XFX.kind(k, 'ember')); ping(s.x, s.z); tell(s, e ? 'ตราเลือด! โดนฟันทีเดียวล้ม 6 วิ หนีเร็ว!' : 'ติดตราเลือด ตำแหน่งถูกเห็น 10 วิ', 'bad'); tell(k, e ? `${s.name} ล้มในทีเดียว 6 วิ` : `เห็นตำแหน่ง ${s.name} 10 วิ`, 'good'); return true;
}
// ---- SCP-4666
function pounce(k) { if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; reveal(k); k.gunCd = k.kit.cd[0]; lock(k, 'pounce', .95, 'skill_shriek'); k.job = { id: 'pounce', hit: false, still: 0 }; k.pa = k.a; gsfx('mob.endermen.scream', k, .95, .44, 34); gsfx('mob.ravager.roar', k, .72, .56, 30); xs('pounce', k.x, k.y, k.z, k.a); gburst(10, k.x, k.y + .6, k.z, XFX.kind(k, 'smoke')); return true; }
function frostTrap(k) { // up to three snares; hidden for 8 seconds after placing one
  if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; k.lassoCd = k.kit.cd[1]; k.hide = k.fast = G.t + 8; k.pose.play('skill_stalk', .85); let x = k.x + Math.sin(k.a) * 1.2, z = k.z + Math.cos(k.a) * 1.2; const c = ci(x, z, k.y); if (NAV.h[c] < 0 || Math.abs(NAV.h[c] - k.y) > .7) { x = k.x; z = k.z; } if (G.traps.length > 2) G.traps.shift(); G.traps.push({ x: r2(x), y: r2(groundAt(x, z, k.y + .3)), z: r2(z) }); gsfx('mob.endermen.stare', k, .85, .44, 24); gsfx('step.bone_block', k, .9, .65); xs('trap', x, groundAt(x, z, k.y + .3), z); gburst(14, x, k.y + .3, z, XFX.kind(k, 'snow'));
  for (const s of G.surv) if (standing(s) && s.mode !== 'locker' && dist(s, k) < 24) { ping(s.x, s.z); tell(s, 'ไอหนาว... ' + k.name + ' ซุ่มอยู่ใกล้ ๆ', 'bad'); } tell(k, `วางกับดัก ${G.traps.length}/3 ซุ่ม 8 วิ`, 'good'); return true;
}
function tickPower(dt) { // pounce contact, snares, the double
  const k = G.k; tickFly(k); tickBugs(dt); tickReap(k, dt); tickOath(k); if (G.decoy) { const d = G.decoy; if (G.t > d.u) popDecoy(); else { const s = G.surv.find((s) => standing(s) && s.mode !== 'locker' && Math.abs(s.y - d.y) < 1.5 && Math.hypot(s.x - d.x, s.z - d.z) < 1.3); if (s) popDecoy(s); } } if (k.mode === 'pounce' && busy(k) && k.job && k.job.id === 'pounce') { const j = k.job; for (const s of G.surv) if (!j.hit && standing(s) && s.mode !== 'locker' && s.prot < G.t && Math.abs(s.y - k.y) < 1.8 && dist(s, k) < 1.75 && canReach(k, s, s) && hurt(s, 'กระโจนกัดโดน')) { j.hit = true; k.job = null; k.chaseT = 0; gsfx('mob.ravager.roar', s, .95, .82, 24); lock(k, 'wipe', 1.9, 'attack_wipe'); k.pose.act.dur = 1.9; return; }
    j.t = (j.t || 0) + dt; j.still = j.t > .25 && k.mv < 1.2 ? j.still + dt : 0; if (j.still > .14) { k.job = null; lock(k, 'miss', .9); gsfx('dig.stone', k, .85, .65); gburst(8, k.x + Math.sin(k.a) * .6, k.y + .9, k.z + Math.cos(k.a) * .6, 'debris'); } }
  for (let i = G.traps.length - 1; i >= 0; i--) { const t = G.traps[i], s = G.surv.find((s) => standing(s) && !s.v && !['locker', 'vault'].includes(s.mode) && Math.abs(s.y - t.y) < 1.5 && Math.hypot(s.x - t.x, s.z - t.z) < 1.35); if (!s) continue; G.traps.splice(i, 1); interrupt(s); s.slow = G.t + 2.2; gsfx('random.anvil_land', t, .9, .65, 26); xs('snap', t.x, t.y, t.z); gburst(18, t.x, t.y + .4, t.z, XFX.kind(k, 'snow')); ping(t.x, t.z); tell(s, 'เหยียบกับดักหิมะ ขาแข็ง 2.2 วิ!', 'bad'); tell(k, 'กับดักงับ ' + s.name, 'good'); if (dist(k, t) > 12) k.fast = Math.max(k.fast, G.t + 3); }
}
// ---- the frog
const LEAP = { up: 5.9, air: .84, r: 2.6, far: 12.4, wave: 6 }, hop = (u) => (4 * u * (1 - u)) ** .6, sky = (x, z, y) => { for (let q = 1.6; q < 4; q += .8) if (solidAt(x, y + q, z)) return false; return true; };
function leapSpot(k) { // where a jump would land: on somebody straight ahead if there is one, otherwise a good way off. The whole way through the air has to be free
  const fx_ = Math.sin(k.a), fz = Math.cos(k.a); let want = 9.5; if (!sky(k.x, k.z, k.y)) return null; { let b = 99; for (const s of G.surv) { if (!standing(s) || s.mode === 'locker' || s.prot > G.t) continue; const d = dist(k, s), al = Math.abs(wrap(dirTo(k, s) - k.a)); if (d > 2.6 && d < LEAP.far && al < .3 && al * d + d * .1 < b && Math.abs(s.y - k.y) < 2.6) { b = al * d + d * .1; want = d; } } }
  for (let d = want; d >= 2.4; d -= .3) { const x = k.x + fx_ * d, z = k.z + fz * d; if (x < 10 || z < 12 || x > NX - 10 || z > NZ - 11) continue; const y = groundAt(x, z, k.y + .5), c = ci(x, z, y); if (y < 1.4 || Math.abs(y - k.y) > 2.6 || NAV.h[c] < 0 || Math.abs(NAV.h[c] - y) > .6 || bodyBlocked(x, z, y, 2) || obstacles.some((o) => hitObs(o, x, z, y)) || !sky(x, z, y)) continue;
    let ok = true; for (let i = 1; i < 24 && ok; i++) { const u = i / 24, X = lerp(k.x, x, u), Z = lerp(k.z, z, u), Y = lerp(k.y, y, u) + hop(u) * LEAP.up; if (bodyBlocked(X, Z, Y, 2)) ok = false; } if (ok) return { x, z, y, d }; } return null;
}
function leap(k) { if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; if (!leapSpot(k)) { tell(k, 'กระโดดไม่ได้ เพดานเตี้ยหรือข้างหน้าตัน'); return false; } reveal(k); k.gunCd = k.kit.cd[0]; lock(k, 'crouch', .36, 'leap_charge'); k.pose.act.rate = 2; k.job = { id: 'leap' }; gsfx('frog.croak', k, 1, .55, 34); return true; }
function takeOff(k) { const p = leapSpot(k); if (!p) { k.gunCd = 3; lock(k, 'miss', .5); tell(k, 'ข้างหน้าตัน'); return; } k.v = { x0: k.x, z0: k.z, y0: k.y, x1: p.x, z1: p.z, y1: p.y, t: 0, d: LEAP.air, arc: LEAP.up }; lock(k, 'leap', LEAP.air, 'leap_air'); k.pose.act.rate = .9 / LEAP.air; k.job = { id: 'land', x: p.x, z: p.z }; k.leapT = G.t; gsfx('frog.jump', k, 1, .6, 34); gsfx('mob.ravager.roar', k, .6, .7, 30); xs('leap', p.x, p.y, p.z, k.a, LEAP.air, k.x, k.z); gburst(12, k.x, k.y + .2, k.z, 'smoke'); }
function touchDown(k) { let n = 0, m = 0; to(k, { sh: .35 }); gsfx('random.explode', k, .7, .62, 34); gsfx(SW.wet(k) ? 'frog.splash' : 'dig.stone', k, 1, .55, 34); xs('land', k.x, k.y, k.z, SW.wet(k) ? 1 : 0); gburst(16, k.x, k.y + .2, k.z, 'debris');
  for (const s of G.surv) { if (!alive(s) || s.mode === 'locker') continue; const d = dist(k, s); if (standing(s) && d < 6) to(s, { sh: .25 }); if (standing(s) && s.prot < G.t && Math.abs(s.y - k.y) < 1.6 && d < LEAP.r && canReach(k, s, s)) { const g = s.goo > G.t && s.hp === 2; if (g) s.hp = 1; const h = hurt(s, 'ทับโดน'); if (h) { n++; if (g && h !== 'saved') { tell(s, 'ติดเมือกอยู่ โดนทับทีเดียวล้ม!', 'bad'); tell(k, 'ทับคนติดเมือก ล้มทีเดียว!', 'good'); } } if (g && s.hp === 1 && (!h || h === 'saved')) s.hp = 2; } // whoever is slimed goes down at once
    else if (standing(s) && s.prot < G.t && Math.abs(s.y - k.y) < 1.6 && d < LEAP.wave && s.mode === 'free' && canReach(k, s, s)) { s.goo = Math.max(s.goo || 0, G.t + 2); m++; tell(s, 'แรงกระแทก! ช้าลง 2 วิ', 'bad'); } } // the ground shakes: near misses are slowed for a moment
  for (const p of props.pallets) if (p.st === 1 && !p.busy && dist(k, p) < 1.9) { p.st = 2; p.t = 0; p.clip = 'break'; p.ob.on = false; gsfx('random.break', p, 1, .72, 24); gburst(26, p.x, p.y + .5, p.z, 'debris'); }
  if (n) { k.chaseT = 0; lock(k, 'wipe', 1.4, 'leap_land'); } else { lock(k, 'miss', m ? .6 : .85, 'leap_land'); tell(k, 'กระโดดพลาด'); } k.pose.act.dur = .84; k.warp++; }
function tongue(k, err = 0) { if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; reveal(k); lock(k, 'aim', .28, 'tongue'); k.pose.act.dur = .95; k.job = { id: 'tongue', err }; k.lassoCd = k.kit.cd[1]; gsfx('frog.croak', k, .8, .9, 24); return true; }
function lash(k, err) { // ten blocks, stopped by walls and dropped pallets. It does not pull: whoever it touches is slow and drips for a while
  const a = k.a + err, fx_ = Math.sin(a), fz = Math.cos(a); let stop = 10; for (let d = 1; d <= stop; d += .3) if (solidAt(k.x + fx_ * d, k.y + 1.3, k.z + fz * d)) { stop = d; break; } let hit = null, best = 99;
  for (const s of G.surv) { if (!standing(s) || ['locker', 'vault'].includes(s.mode) || s.prot > G.t || !ropeClear(k, s)) continue; const q = seenAt(k, s), dx = q.x - k.x, dz = q.z - k.z, al = dx * fx_ + dz * fz, pe = Math.abs(dx * fz - dz * fx_); if (al < .6 || al > stop + .5 || pe > .85) continue; if (al < best) { best = al; hit = s; } }
  gsfx('frog.tongue', k, 1, .7, 26); xs('tongue', k.x, k.y, k.z, a, hit ? best : stop, hit ? hit.i : -1); lock(k, 'skill', .55); if (hit) { interrupt(hit); hit.goo = G.t + 6; k.fast = Math.max(k.fast || 0, G.t + 2.5); hit.pose.play('injured_hit', .4); gsfx('frog.splash', hit, 1, 1.2, 20); gsfx('dig.cloth', hit, .9, .6); gburst(14, hit.x, hit.y + 1.1, hit.z, 'slime'); tell(hit, 'โดนเมือกกบ! ช้าลงและทิ้งรอยเมือก 6 วิ', 'bad'); tell(k, 'เมือกเกาะ ' + hit.name, 'good'); } else { k.lassoCd = Math.min(k.lassoCd, 8); tell(k, 'ลิ้นพลาด'); } return true;
}
// ---- the Pale Jester
function cardWay(k, a) { // how far a thrown card carries, and the last place on the way where he can stand. It goes through windows and over dropped pallets, not through walls
  const fx_ = Math.sin(a), fz = Math.cos(a); let stop = 14; for (let d = .8; d <= stop; d += .25) if (solidAt(k.x + fx_ * d, k.y + 1.5, k.z + fz * d) || inTall(k.x + fx_ * d, k.y + 1.5, k.z + fz * d)) { stop = d - .3; break; }
  let best = 0, hit = null; for (const s of G.surv) { if (!standing(s) || ['locker', 'vault'].includes(s.mode) || s.prot > G.t) continue; const q = seenAt(k, s), dx = q.x - k.x, dz = q.z - k.z, al = dx * fx_ + dz * fz, pe = Math.abs(dx * fz - dz * fx_); if (al < 1.2 || al > stop + .3 || pe > .8 || Math.abs(s.y - k.y) > 2) continue; if (!hit || al < hit.al) hit = { s, al }; }
  const far = hit ? Math.max(.5, hit.al - 1.35) : stop; for (let d = .7; d <= far; d += .3) { const x = k.x + fx_ * d, z = k.z + fz * d; if (x < 10 || z < 12 || x > NX - 10 || z > NZ - 11) break; const y = groundAt(x, z, k.y + .5), c = ci(x, z, y); if (y > 1 && Math.abs(y - k.y) < 1.6 && NAV.h[c] >= 0 && Math.abs(NAV.h[c] - y) < .7 && !bodyBlocked(x, z, y) && !obstacles.some((o) => hitObs(o, x, z, y))) best = d; }
  return { best, stop: hit ? hit.al : stop, hit: hit && hit.s };
}
const inTall = (x, y, z) => obstacles.some((o) => o.on && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && y < o.y + o.h && y > o.y);
function card(k, err = 0) { if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; if (cardWay(k, k.a).best < 1.6) { tell(k, 'ข้างหน้าติดสิ่งกีดขวาง'); return false; } reveal(k); k.gunCd = k.kit.cd[0]; lock(k, 'aim', .34, 'card_throw'); k.pose.act.dur = .9; k.job = { id: 'card', err }; gsfx('jester.card', k, 1, .8, 24); return true; }
function fling(k, err) { const a = k.a + err, w = cardWay(k, a), T = .1 + w.stop / 46; gsfx('jester.card', k, 1, 1.25, 26); xs('card', k.x, k.y, k.z, a, w.stop, T); if (w.best < 1.2) { k.gunCd = 4; lock(k, 'skill', .4); tell(k, 'ข้างหน้าติดสิ่งกีดขวาง'); return; } k.job = { id: 'swap', x: k.x + Math.sin(a) * w.best, z: k.z + Math.cos(a) * w.best, s: w.hit }; k.mode = 'aim'; k.until = G.t + T; }
function swap(k, o) { // he is where the card fell; somebody who looks just like him stays behind
  G.decoy = { x: r2(k.x), y: r2(k.y), z: r2(k.z), a: Math.round(k.a * 100) / 100, u: r2(G.t + 6) }; xs('poof', k.x, k.y, k.z); gsfx('jester.poof', k, .8, .8, 26); k.x = o.x; k.z = o.z; k.gy = k.y = groundAt(k.x, k.z, k.y + .5); k.warp++; k.path = null; xs('poof', k.x, k.y, k.z); gsfx('jester.poof', k, .9, 1.05, 22); lock(k, 'skill', .3, 'card_in'); k.pose.act.dur = .75; k.hide = k.fast = G.t + 3.5;
  const s = o.s; if (s && standing(s) && dist(s, k) < 3) { interrupt(s); s.slow = Math.max(s.slow || 0, G.t + .45); s.pose.play('injured_hit', .4); tell(s, 'โดนไพ่! ' + k.name + ' โผล่มาแล้ว!', 'bad'); tell(k, 'ไพ่โดน ' + s.name, 'good'); }
}
function popDecoy(s) { const d = G.decoy; if (!d) return; G.decoy = null; xs('poof', d.x, d.y, d.z); gsfx('jester.giggle', d, .9, 1, 22); if (s) { ping(s.x, s.z); s.slow = Math.max(s.slow || 0, G.t + .6); tell(s, 'ตัวปลอม! ตำแหน่งคุณถูกเห็น', 'bad'); tell(G.k, s.name + ' ชนตัวปลอม', 'good'); } }
function chime(k) { if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; k.lassoCd = k.kit.cd[1]; lock(k, 'aim', .42, 'bell_shake'); k.pose.act.dur = 1.35; k.job = { id: 'chime' }; for (let i = 0; i < 5; i++) gsfx('jester.bell', k, 1, .8 + i * .1 + (i % 2) * .25, 40); return true; }
function toll(k) { // everyone near hears a heartbeat that is not there; their footprints burn, even when they sneak, and whoever works gets a skill check at once
  let n = 0; gsfx('jester.laugh', k, .9, .85, 40); gsfx('jester.cast', k, .7, .8, 30); xs('toll', k.x, k.y, k.z); lock(k, 'skill', .25); for (const s of G.surv) { if (!alive(s) || ['hooked', 'carried', 'mori'].includes(s.mode) || dist(s, k) > 28) continue; n++; s.bell = G.t + 10; if (s.use && ['repair', 'heal'].includes(s.use.id)) s.sk = 0; tell(s, 'เสียงกระดิ่งหลอน! อย่าเชื่อเสียงหัวใจ 10 วิ', 'bad'); }
  if (n) k.fast = Math.max(k.fast || 0, G.t + 4); tell(k, n ? `กระดิ่งหลอน ${n} คน รอยเท้าสว่าง 10 วิ` : 'ไม่มีใครได้ยินกระดิ่ง', n ? 'good' : ''); return true;
}
// ---- the Gutter King
const FLY = { far: 13.5, v: 14.5, r: 1.6 };
const footAt = (k, x, z) => { if (x < 10 || z < 12 || x > NX - 10 || z > NZ - 11) return false; const y = groundAt(x, z, k.y + .5), c = ci(x, z, y); return y > 1 && Math.abs(y - k.y) < 1.6 && NAV.h[c] >= 0 && Math.abs(NAV.h[c] - y) < .7 && !bodyBlocked(x, z, y) && !obstacles.some((o) => hitObs(o, x, z, y)); };
function airWay(k) { // how far he can fly straight ahead: over pallets and through windows, but not through walls
  const fx_ = Math.sin(k.a), fz = Math.cos(k.a); for (let d = .7; d <= FLY.far; d += .2) for (const w of [0, .3, -.3]) { const x = k.x + fx_ * d + fz * w, z = k.z + fz * d - fx_ * w; if (x < 10 || z < 12 || x > NX - 10 || z > NZ - 11 || solidAt(x, k.y + 1.5, z) || inTall(x, k.y + 1.5, z)) return { d: Math.max(0, d - .35), wall: true }; } return { d: FLY.far, wall: false };
}
function wings(k) { if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; if (airWay(k).d < 2.6) { tell(k, 'บินไม่ได้ ข้างหน้าตัน'); return false; } reveal(k); k.gunCd = k.kit.cd[0]; lock(k, 'crouch', .52, 'fly_start'); k.pose.act.dur = .62; k.job = { id: 'fly' }; gsfx('roach.wings', k, 1, .8, 36); gsfx('roach.hiss', k, .8, .8, 26); xs('wings', k.x, k.y, k.z); return true; }
function soar(k) { const w = airWay(k), D = Math.max(.6, w.d), T = D / FLY.v, x = k.x + Math.sin(k.a) * D, z = k.z + Math.cos(k.a) * D; k.v = { x0: k.x, z0: k.z, y0: k.y, x1: x, z1: z, y1: k.y, t: 0, d: T, arc: 0, lin: 1 }; const j = { id: 'soar', x: k.x, z: k.z, D, wall: w.wall }; lock(k, 'leap', T, 'fly'); k.pose.act.dur = T + .1; k.job = j; gsfx('roach.wings', k, 1, 1.15, 40); xs('fly', k.x, k.y, k.z, k.a, D, T); }
function perch(k, j, d) { const fx_ = Math.sin(k.a), fz = Math.cos(k.a); for (let q = d; q >= 0; q -= .2) if (footAt(k, j.x + fx_ * q, j.z + fz * q)) { k.x = j.x + fx_ * q; k.z = j.z + fz * q; k.gy = k.y = groundAt(k.x, k.z, k.y + .5); break; } if (d - Math.hypot(k.x - j.x, k.z - j.z) > .4) k.warp++; k.path = null; }
function settle(k, j) { perch(k, j, j.D); if (j.wall) { lock(k, 'stun', 1.35, 'fly_crash'); k.pose.act.dur = 1.6; gsfx('random.anvil_land', k, .7, .55, 34); gsfx('dig.stone', k, 1, .6, 26); to(k, { sh: .5 }); xs('land', k.x, k.y, k.z, 0); gburst(16, k.x + Math.sin(k.a) * .7, k.y + 1.2, k.z + Math.cos(k.a) * .7, 'debris'); tell(k, 'ชนกำแพง! มึนไปแป๊บ', 'bad'); for (const s of G.surv) if (alive(s) && dist(s, k) < 16) tell(s, k.name + ' บินชนกำแพง!', 'good'); } else { lock(k, 'miss', .6, 'fly_land'); k.pose.act.dur = .8; gsfx('dig.stone', k, .7, .7, 24); xs('land', k.x, k.y, k.z, 0); tell(k, 'บินพลาด'); } }
function tickFly(k) { const j = k.job; if (!(k.mode === 'leap' && k.v && j && j.id === 'soar')) return; for (const s of G.surv) if (standing(s) && s.mode !== 'locker' && s.prot < G.t && Math.abs(s.y - k.y) < 1.9 && dist(s, k) < FLY.r && canReach(k, s, s)) { const d = Math.hypot(k.x - j.x, k.z - j.z); if (!hurt(s, 'บินชน')) continue; k.v = null; k.job = null; perch(k, j, Math.max(0, d - .3)); k.chaseT = 0; lock(k, 'wipe', 1.7, 'attack_wipe'); k.pose.act.dur = 1.85; gsfx('roach.bite', s, 1, .7, 26); gsfx('roach.hiss', k, 1, .7, 30); xs('land', k.x, k.y, k.z, 0); return; } }
function brood(k) { if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; if (!prey(k)) { tell(k, 'ไม่มีใครอยู่ในระยะฝูง'); return false; } reveal(k); k.lassoCd = k.kit.cd[1]; lock(k, 'aim', .5, 'swarm'); k.pose.act.dur = 1.35; k.job = { id: 'brood' }; gsfx('roach.hiss', k, 1, .62, 34); gsfx('roach.wings', k, .7, .7, 26); return true; }
const prey = (k) => G.surv.filter((s) => standing(s) && s.mode !== 'locker' && s.prot < G.t && dist(s, k) < 24).sort((a, b) => dist(a, k) - dist(b, k))[0];
function hatch(k) { lock(k, 'skill', .45); const s = prey(k); xs('hatch', k.x, k.y, k.z, k.a); gsfx('roach.pop', k, 1, .7, 26); if (!s) { k.lassoCd = 8; tell(k, 'ไม่มีใครอยู่ในระยะฝูง'); return; } G.bugs = { x: k.x, y: k.y, z: k.z, a: k.a, u: G.t + 9, s, pt: 0, path: null, pi: 0, nt: 0, w: G.t + .35 }; tell(s, 'ฝูงแมลงสาบกำลังไต่มาหาคุณ!', 'bad'); }
function tickBugs(dt) { // the brood runs along the floor, under pallets and over sills, after one person, and spreads to whoever is close
  const b = G.bugs, k = G.k; if (b && !G.client) { if (G.duel || G.t > b.u || !standing(b.s) || b.s.mode === 'locker') { G.bugs = null; xs('scatter', b.x, b.y, b.z); } else if (G.t > b.w) { b.pt -= dt; if (!b.path || b.pt <= 0) { b.path = findPath(b, b.s, true); b.pi = 0; b.pt = .55; } const P = b.path; let left = 5.45 * dt; while (P && left > 0 && b.pi < P.length) { const q = P[b.pi], dx = q[0] - b.x, dz = q[1] - b.z, d = Math.hypot(dx, dz); if (d < .05) { b.pi++; continue; } const m = Math.min(d, left); b.x += dx / d * m; b.z += dz / d * m; b.y += (q[2] - b.y) * Math.min(1, dt * 12); b.a = turn(b.a, Math.atan2(dx, dz), dt * 9); left -= m; if (d <= left + m) b.pi++; } b.nt -= dt; if (b.nt <= 0) { b.nt = .42; gsfx('roach.skitter', b, .8, rnd(.9, 1.25), 18); }
      if (Math.hypot(b.x - b.s.x, b.z - b.s.z) < .9 && Math.abs(b.y - b.s.y) < 1.6) { let n = 0; for (const s of G.surv) if (standing(s) && s.mode !== 'locker' && s.prot < G.t && Math.abs(s.y - b.y) < 1.6 && Math.hypot(s.x - b.x, s.z - b.z) < 2) { n++; s.bug = G.t + 14; s.br = 0; s.bp = G.t + 2; interrupt(s); s.pose.play('injured_hit', .4); ping(s.x, s.z); tell(s, 'แมลงสาบเกาะตัว! ยืนนิ่ง 1.7 วิ เพื่อปัดออก', 'bad'); } gsfx('roach.chirp', b, 1, .9, 26); tell(k, `ฝูงเกาะ ${n} คน`, 'good'); G.bugs = null; xs('scatter', b.x, b.y, b.z); } } }
  if (G.client) return; for (const s of G.surv) { if (!(s.bug > G.t)) continue; if (!standing(s) || G.duel) { s.bug = 0; continue; } if (s.mv < .3 && !s.use && s.mode === 'free') { s.br = (s.br || 0) + dt; if (s.br >= 1.7) { s.bug = 0; xs('scatter', s.x, s.y, s.z); gsfx('dig.cloth', s, 1, 1.3, 14); tell(s, 'ปัดแมลงสาบออกหมดแล้ว', 'good'); continue; } } else s.br = Math.max(0, (s.br || 0) - dt * .5); if (G.t > s.bp) { s.bp = G.t + 2.6; ping(s.x, s.z); gsfx('roach.skitter', s, .7, 1.2, 16); } }
}
// ---- the Successor: a scythe that flies out and comes home, and a seal that opens where somebody is about to be
const RP = { far: 12.5, v: 19, r: 1.05, wait: 1.25, seal: 2.5, see: 17 };
function reapWay(k, a) { const s = Math.sin(a), c = Math.cos(a); let d = .8; for (; d < RP.far; d += .25) { const x = k.x + s * d, z = k.z + c * d; if (solidAt(x, k.y + 1.5, z) || inTall(x, k.y + 1.5, z)) return [Math.max(.6, d - .5), 1]; } return [RP.far, 0]; }
function reap(k, err = 0) { if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; reveal(k); k.gunCd = k.kit.cd[0]; lock(k, 'aim', .44, 'reap_throw'); k.pose.act.dur = .7; k.job = { id: 'reap', err }; gsfx('reaper.moan', k, .7, .7, 26); return true; }
function reapGo(k, err) { const a = k.a + err, [D, wall] = reapWay(k, a), T = D / RP.v; lock(k, 'aim', T * 2 + .02); k.job = { id: 'home', x: k.x, y: k.y, z: k.z, a, D, T, t: G.t, hit: new Set(), wall }; xs('reap', k.x, k.y, k.z, a, D, T); gsfx('reaper.throw', k, 1, .9, 34); gsfx('reaper.swing', k, .7, 1.1, 26); }
function reapHome(k) { lock(k, 'skill', .42, 'reap_catch'); k.pose.act.dur = .6; gsfx('reaper.catch', k, 1, 1, 26); if (!k.job && !k.rh) tell(k, 'เคียวพลาด'); k.rh = 0; }
function tickReap(k, dt) {
  const j = k.job; if (k.kid === 'reaper' && G.t < (k.rfly || 0) && !(k.mode === 'aim' && j && j.id === 'home')) { k.rfly = 0; xs('reapx', k.x, k.y, k.z); }
  if (k.mode === 'aim' && j && j.id === 'home') { k.rfly = k.until; const t = G.t - j.t; if (t > .26 && !j.w) { j.w = 1; k.pose.play('reap_wait', Math.max(.1, k.until - G.t + .1)); } if (t > j.T && !j.c) { j.c = 1; if (j.wall) { const x = j.x + Math.sin(j.a) * j.D, z = j.z + Math.cos(j.a) * j.D; xs('clang', x, j.y, z); gsfx('reaper.cut', { x, y: j.y, z }, .9, 1.3, 26); } }
    const u = t < j.T ? t / j.T : 2 - t / j.T, d = .9 + (j.D - .9) * (t < j.T ? 1 - (1 - u) ** 1.6 : 1 - (1 - u) ** 1.35), q = { x: j.x + Math.sin(j.a) * d, y: j.y, z: j.z + Math.cos(j.a) * d };
    for (const s of G.surv) if (standing(s) && s.mode !== 'locker' && s.prot < G.t && !j.hit.has(s) && Math.abs(s.y - j.y) < 1.7) { const p = seenAt(k, s); if (Math.hypot(p.x - q.x, p.z - q.z) < RP.r && Math.hypot(p.x - j.x, p.z - j.z) > .8 && !solidAt((p.x + q.x) / 2, j.y + 1.4, (p.z + q.z) / 2)) { j.hit.add(s); if (hurt(s, 'เคียวโดน')) { k.rh = 1; gsfx('reaper.cut', s, 1, .8, 26); } } } }
  if (G.seals) for (let i = G.seals.length - 1; i >= 0; i--) { const q = G.seals[i]; if (G.t < q.t) continue; G.seals.splice(i, 1); xs('sealed', q.x, q.y, q.z, RP.seal); gsfx('reaper.crush', q, 1, 1, 24); let n = 0; if (!G.duel) for (const s of G.surv) if (standing(s) && s.mode !== 'locker' && Math.abs(s.y - q.y) < 1.7 && Math.hypot(s.x - q.x, s.z - q.z) < RP.seal) { n++; interrupt(s); s.goo = Math.max(s.goo || 0, G.t + 3.5); s.mark = Math.max(s.mark || 0, G.t + 6); s.pose.play('injured_hit', .4); ping(s.x, s.z); tell(s, 'โดนผนึก! ช้าลง และตำแหน่งถูกเห็น 6 วิ', 'bad'); tell(k, 'ผนึก ' + s.name + ' ได้แล้ว', 'good'); } if (!n) tell(k, 'ผนึกไม่โดนใคร'); }
}
const doomed = (k) => G.surv.filter((s) => standing(s) && s.mode !== 'locker' && dist(s, k) < RP.see).sort((a, b) => dist(a, k) - dist(b, k)).slice(0, 2);
function sealCast(k) { if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; if (!doomed(k).length) { tell(k, 'ไม่มีใครอยู่ในระยะผนึก'); return false; } reveal(k); k.lassoCd = k.kit.cd[1]; lock(k, 'aim', .56, 'seal'); k.pose.act.dur = 1.15; k.job = { id: 'seal' }; gsfx('reaper.soul', k, 1, .8, 30); return true; }
function sealDown(k) { // it opens a little ahead of somebody who runs in a straight line, so turning round is the way out
  lock(k, 'skill', .4); xs('butt', k.x + Math.sin(k.a) * .55, k.y, k.z + Math.cos(k.a) * .55); gsfx('reaper.toll', k, 1, .55, 44); G.seals = G.seals || []; for (const s of doomed(k)) { const run = s.mv > 1 && s.mode === 'free' ? Math.min(s.mv, 5.4) * .85 : 0, x = s.x + Math.sin(s.a) * run, z = s.z + Math.cos(s.a) * run, ok = run && !solidAt(x, s.y + .5, z); const q = { x: ok ? x : s.x, z: ok ? z : s.z, t: G.t + RP.wait }; q.y = groundAt(q.x, q.z, s.y + .6); G.seals.push(q); xs('seal', q.x, q.y, q.z, RP.seal, RP.wait); gsfx('reaper.soul', q, 1, 1, 24); tell(s, 'ผนึกวิญญาณใต้เท้า! รีบออกจากวง', 'bad'); }
}
// ---- the Oathbreaker: a walk straight through people with both blades turning, and a burning crack in the ground
const OA = { v: 9.6, T: .95, r: 2.1, far: 15, run: 26, w: 1.0, hold: 6 };
const smash = (p) => { p.st = 2; p.t = 0; p.clip = 'break'; p.ob.on = false; gsfx('random.break', p, 1, .72, 24); gburst(26, p.x, p.y + .5, p.z, 'debris'); };
function chop(k, n) { xs('chop', k.x, k.y, k.z, k.a, n); gsfx(n ? 'oath.hit' : 'oath.stab', k, n ? 1 : .6, n ? .7 : 1.1, 26); to(k, { sh: n ? .4 : .22 }); }
function storm(k) { if (busy(k) || k.swing || k.gunCd > 0 || k.carry) return false; reveal(k); k.gunCd = k.kit.cd[0]; lock(k, 'crouch', .5, 'storm_in'); k.pose.act.dur = .6; k.job = { id: 'storm' }; gsfx('oath.roar', k, .8, .8, 30); gsfx('oath.draw', k, .9, .7, 24); xs('stormin', k.x, k.y, k.z); return true; }
function stormGo(k) { lock(k, 'pounce', OA.T, 'storm'); k.pose.act.dur = OA.T + .12; k.job = { id: 'storm', hit: new Set(), n: 0 }; k.pa = k.a; gsfx('oath.spin', k, 1, 1.05, 34); gsfx('oath.swing', k, 1, .8, 30); xs('storm', k.x, k.y, k.z, k.a, OA.T); }
function stormEnd(k, o) { const n = o.n; lock(k, n ? 'wipe' : 'miss', n ? 1.5 : 1.0, 'storm_out'); k.pose.act.dur = 1.2; if (!n) tell(k, 'พายุดาบพลาด'); else k.chaseT = 0; gsfx('oath.plate', k, .8, .8, 20); }
function breach(k) { if (busy(k) || k.swing || k.lassoCd > 0 || k.carry) return false; reveal(k); k.lassoCd = k.kit.cd[1]; lock(k, 'aim', .58, 'breach'); k.pose.act.dur = 1.55; k.job = { id: 'breach' }; gsfx('oath.draw', k, 1, .6, 24); return true; }
function rift(k) { // it runs along the ground until something solid stands in the way, and the ground stays hot behind it
  const s = Math.sin(k.a), c = Math.cos(k.a); let L = 1.2; for (let d = 1.2; d <= OA.far; d += .3) { const x = k.x + s * d, z = k.z + c * d; if (solidAt(x, k.y + .6, z) || solidAt(x, k.y + 1.5, z) || Math.abs(groundAt(x, z, k.y + .6) - k.y) > .7) break; L = d; }
  lock(k, 'skill', .8); G.rifts = G.rifts || []; G.rifts.push({ x: k.x, y: k.y, z: k.z, s, c, L, t: G.t, u: G.t + OA.hold + L / OA.run, hit: new Set() }); xs('rift', k.x, k.y, k.z, k.a, L, OA.hold); gsfx('oath.stab', k, 1, .8, 40); gsfx('oath.fire', k, 1, .7, 30); to(k, { sh: .35 }); for (const v of G.surv) if (alive(v) && dist(v, k) < 9) to(v, { sh: .22 });
}
function tickOath(k) {
  if (k.mode === 'pounce' && busy(k) && k.job && k.job.id === 'storm') { const j = k.job; for (const s of G.surv) if (standing(s) && s.mode !== 'locker' && s.prot < G.t && !j.hit.has(s) && Math.abs(s.y - k.y) < 1.8 && dist(s, k) < OA.r && canReach(k, s, s)) { j.hit.add(s); if (hurt(s, 'พายุดาบโดน')) { j.n++; gsfx('oath.hit', s, 1, .8, 26); } } for (const p of props.pallets) if (p.st === 1 && !p.busy && dist(k, p) < 1.9) smash(p); }
  if (G.rifts) for (let i = G.rifts.length - 1; i >= 0; i--) { const q = G.rifts[i], f = Math.min(q.L, (G.t - q.t) * OA.run); if (G.t > q.u) { G.rifts.splice(i, 1); continue; } const on = (o, w) => { const dx = o.x - q.x, dz = o.z - q.z, d = dx * q.s + dz * q.c; return d > .2 && d < f + .6 && Math.abs(dx * q.c - dz * q.s) < w && Math.abs(o.y - q.y) < 1.5; };
    for (const p of props.pallets) if (p.st === 1 && !p.busy && f < q.L + 1 && G.t - q.t < q.L / OA.run + .1 && on(p, 1.5)) smash(p);
    if (!G.duel) for (const s of G.surv) if (standing(s) && s.mode !== 'locker' && !s.v && on(s, OA.w)) { s.goo = Math.max(s.goo || 0, G.t + .8); if (!q.hit.has(s)) { q.hit.add(s); interrupt(s); s.goo = Math.max(s.goo, G.t + 2.5); s.mark = Math.max(s.mark || 0, G.t + 4); s.pose.play('injured_hit', .4); ping(s.x, s.z); gsfx('oath.fire', s, .8, 1.2, 20); tell(s, 'เหยียบรอยแยกไฟ! ช้าลง และตำแหน่งถูกเห็น', 'bad'); tell(k, 'รอยแยกโดน ' + s.name, 'good'); } } }
}
// what sets each killer apart. s1 and s2 are the two skill buttons
const KIT = {
  outlaw: { name: 'The Outlaw', reach: 3, half: .85, cd: [C.shotCd, C.lassoCd], s1: shoot, s2: lasso, step: ['step.stone', .62], n1: 'ยิงปืน', n2: 'บ่วงบาศ', d1: 'เล็งแล้วยิงไกล 16 บล็อก', d2: 'เหวี่ยงบ่วงลากเซอร์เข้ามาใกล้' },
  hollow: { name: 'Hollow Stalker', ease: .945, reach: 3, half: .85, cd: [14, 23], s1: blink, s2: mist, step: ['step.gravel', .46], n1: 'วาร์ปเงา', n2: 'ซุ่มหมอก', d1: 'วาร์ปไปข้างหน้า 8.5 บล็อก ทะลุกำแพงบางได้', d2: 'หายตัว ไร้เสียงหัวใจ และเห็นตำแหน่งเซอร์ใกล้ ๆ' },
  suit_axe: { name: 'Crimson Butcher', ease: .945, reach: 3.1, half: .82, cd: [18, 30], s1: cleave, s2: bloodMark, step: ['step.stone', .54], n1: 'คลื่นขวาน', n2: 'ตราเลือด', d1: 'ฟาดคลื่นไกล 8 บล็อก ข้ามหน้าต่างและพังกระดาน', d2: 'ตีตราเซอร์หนึ่งคน ถ้าอยู่ใกล้จะฟันล้มในทีเดียว' },
  yule_man: { name: 'SCP-4666', ease: .98, reach: 3, half: .85, cd: [16, 23], s1: pounce, s2: frostTrap, step: ['step.bone_block', .48], n1: 'กระโจน', n2: 'กับดักหิมะ', d1: 'กระโจนไกลราว 9 บล็อก เลี้ยวได้ กัดโดนเจ็บทันที', d2: 'วางกับดักได้ 3 จุด เซอร์ที่เหยียบจะขาแข็ง' },
  frog: { name: 'Mire Maw', hold: [.68, 1.5, .16], reach: 3.1, half: .9, pace: 1.03, cd: [9, 10], s1: leap, s2: tongue, step: ['dig.cloth', .5], n1: 'กระโดดทับ', n2: 'ลิ้นเมือก', d1: 'กระโจนข้ามกำแพงไกล 12 บล็อก ทับคนติดเมือกล้มทันที คนใกล้ ๆ ช้าลง', d2: 'ลิ้นไกล 10 บล็อก โดนแล้วติดเมือก 6 วิ กบวิ่งเร็วขึ้น' },
  roach: { name: 'Gutter King', hold: [.60, 1.30, .14], ease: .97, reach: 3.1, half: .9, cd: [14, 21], s1: wings, s2: brood, step: ['roach.step', .7], n1: 'บินพุ่ง', n2: 'ฝูงแมลงสาบ', d1: 'บินพุ่งไกล 13 บล็อก ข้ามไม้กับหน้าต่างได้ ชนกำแพงแล้วมึน', d2: 'ปล่อยฝูงไล่เซอร์ที่ใกล้สุด คนโดนเกาะช้าลงและโดนเห็นตำแหน่ง ต้องยืนนิ่งปัดออก' },
  reaper: { name: 'The Successor', lore: 'เขาไม่ใช่นักล่า แค่มาทำงานแทนยมทูต จนได้เลื่อนขั้นเป็นยมทูต', hold: [.50, 1.44, .10], ease: .97, reach: 3.1, half: .88, cd: [16, 20], s1: reap, s2: sealCast, step: ['step.stone', .58], n1: 'ขว้างเคียว', n2: 'ผนึกวิญญาณ', d1: 'ขว้างเคียวหมุนไกล 12 บล็อก แล้ววนกลับมือ โดนได้ทั้งขาไปและขากลับ', d2: 'วงผนึกเปิดใต้เท้าเซอร์ใกล้ ๆ 2 คน ออกไม่ทันจะช้าลงและโดนเห็นตำแหน่ง' },
  oath: { name: 'The Oathbreaker', lore: 'อัศวินที่สาบานว่าจะปกป้องปราสาท แต่สุดท้ายเป็นคนฆ่าทุกคนในนั้นเอง', hold: [.60, 2.06, -.05], ease: .965, reach: 3.3, half: .95, cd: [14, 20], s1: storm, s2: breach, step: ['oath.step', .8], n1: 'พายุดาบคู่', n2: 'รอยแยกเพลิง', d1: 'หมุนดาบคู่พุ่งไป 9 บล็อก ฟันทุกคนที่ขวางและพังกระดาน พลาดแล้วชะงัก', d2: 'ปักดาบลงพื้น เปิดรอยแยกไฟยาว 15 บล็อก ใครเหยียบจะช้าลงและโดนเห็นตำแหน่ง' },
  jester: { name: 'Pale Jester', hold: [.36, 1.52, .1], ease: .97, reach: 3.1, half: .85, cd: [14, 24], s1: card, s2: chime, step: ['step.cloth', .8], n1: 'สลับที่', n2: 'กระดิ่งหลอน', d1: 'ปาไพ่ไกล 14 บล็อก แล้วโผล่ตรงที่ไพ่ตก ทิ้งตัวปลอมไว้ที่เดิม', d2: 'เซอร์ใกล้ ๆ ได้ยินเสียงหัวใจปลอม รอยเท้าสว่างขึ้น 10 วิ' },
};
const MAPS_ = { farm: ['Harrow Farm', 'ไร่ข้าวโพดกับโรงนาแดง'], ironworks: ['Blackvein Ironworks', 'โรงถลุงเหล็กกลางป่าสน'], autohaven: ['Rustgrave Scrapyard', 'สุสานซากรถกับปั๊มร้าง'], chapel: ['Crimson Chapel', 'วิหารโลหิตกับสุสานโกธิก'], swamp: ['Rotmire Swamp', 'หนองน้ำกับเรือกลไฟเกยตื้น'], castle: ['Mourncrest Castle', 'ปราสาทยักษ์กับโถงบัลลังก์'], works: ['Blackvein Night Shift', 'ในโรงเหล็กตอนกะกลางคืน'] };
const cur = { map: null, kid: null }; // what is loaded now
const skillA = (k, e) => k.kit.s1(k, e), skillB = (k, e) => k.kit.s2(k, e);
function power() { if (G.powered) return; G.powered = true; for (const g of props.gens) if (!g.done) g.reg = false; onPower(); gsfx('beacon.activate', null, .9, .9); gsfx('block.bell.hit', null, .9, .7); say('ประตูทางออกมีไฟแล้ว!', 's'); }
function setGate(g, open) { const barType = T.findIndex((t) => t.bars); const L = []; for (let x = -2; x <= 2; x++) for (let y = 2; y <= 5; y++) L.push([Math.floor(mapX(x)), y, Math.floor(g.bz)]); setBlocks(L, open ? 0 : barType); g.open = open; }

// ---- continuous survivor work
function workS(s, dt) {
  const o = s.use; if (o && o.id === 'st') return STORY.work(s, dt); if (!o || doWork(s, dt)) return; const p = o.p; if (dist(s, p) > (o.id === 'heal' ? 2.4 : 3)) return free(s);
  if (o.id === 'unhook') { if (!p.who) return free(s); if (G.t >= s.until) { const v = p.who; free(s); unhook(v, s); } return; }
  if (o.id === 'repair') { if (p.done || G.powered) return free(s); p.reg = false; const n = p.users; p.prog += C.repair * Math.max(.55, 1 - (n - 1) * .15) * rate.repair(s, p) * dt; if (p.prog >= 100) genDone(p); }
  if (o.id === 'heal') { if (p.hp >= 2 || !alive(p) || p.mode === 'hooked' || p.mode === 'carried' || (p.hp && (p.speed > .5 || p.v))) { if (p.healer === s) p.healer = null; return free(s); } p.healer = s; p.heal += C.heal * rate.heal(s, p) * dt; if (p.heal >= 100) { p.heal = 0; p.hp = p.hp ? 2 : 1; p.mang = 0; p.healer = null; gsfx('random.orb', p, .9, 1.35); gsfx('random.levelup', p, .6, 1.35); s.st.saves++; return free(s); } if (Math.random() < dt * 1.2) gsfx('step.cloth', p, .5, rnd(.9, 1.1)); }
  if (o.id === 'gate') { if (p.open || p.shut || G.surv.some((v) => v !== s && alive(v) && v.use && v.use.id === 'gate' && v.use.p === p && v.i < s.i)) return free(s); p.prog += dt / C.gate * 100 * rate.gate(s); if (p.prog >= 100) { p.prog = 100; setGate(p, true); if (!G.end) G.end = G.t + C.collapse; free(s); gsfx('random.anvil_use', p, 1, .5, 60); gsfx('random.door_open', p, 1, .5, 60); say(p.name + 'เปิดแล้ว!', 's'); } }
  if (o.id === 'gate') return; s.sk -= dt; if (s.sk > 0) return;
  if (!s.bot) { if (!s.skW) { s.skW = 1; s.skT = G.t + 3.5; to(s, { sk: rnd(.45, .8) }); } else if (G.t > s.skT) { s.skW = 0; skillResult(s, 0); } } else skillResult(s, Math.random() < G.L.skill ? (Math.random() < .18 ? 2 : 1) : 0); if (s.bot) s.sk = rnd(6.5, 11);
}
function skillResult(s, r) {
  s.skW = 0; const o = s.use; if (!o) return; const p = o.p, h = o.id === 'heal'; s.sk = h ? rnd(4.2, 7.2) : rnd(6.5, 11);
  if (r) { if (h) p.heal += r === 2 ? 3.5 : 1.5; else if (r === 2) p.prog = Math.min(100, p.prog + C.great); if (!s.bot) { if (r === 2) s.st.great++; to(s, { bd: r }); } if (!h && p.prog >= 100) genDone(p); return; }
  to(s, { bd: 0 }); if (h) { p.heal = Math.max(0, p.heal - 8); gsfx('game.player.hurt', p, .95, 1); return; } p.prog = Math.max(0, p.prog - C.miss); p.clip = 'skillcheck_fail'; p.ct = 0; s.until = G.t + 1.2; s.pose.play('repair_fail'); gsfx('random.explode', p, 1, 1.08, 40); gsfx('random.fizz', p, .88, .75); gburst(24, p.x, p.y + 1.1, p.z, 'ember'); gburst(8, p.x, p.y + 1, p.z, 'smoke'); ping(p.x, p.z);
}
function genDone(p) { if (p.done) return; p.done = true; p.prog = 100; p.reg = false; for (const s of G.surv) if (s.use && s.use.p === p) free(s); G.need = Math.max(0, G.need - 1); G.stats.gens++; gsfx('beacon.activate', p, 1, 1, 90); gsfx('block.bell.hit', p, .9, .88, 90); gsfx('random.levelup', p, 1, .82, 40); ping(p.x, p.z, 'gen'); gburst(20, p.x, p.y + 2.5, p.z, 'ember'); if (G.need <= 0) power(); onGen(p); }

// ------------------------------------------------------------------ bot steering
function follow(a, to, dt, killer, avoid) { // returns a wanted direction or null
  a.pt -= dt; const moved = a.goal ? Math.hypot(a.goal.x - to.x, a.goal.z - to.z) : 99; if (!a.path || a.pt <= 0 || moved > 3) { a.path = findPath(a, to, killer, avoid); a.pi = 0; a.pt = rnd(.7, 1.1) + (dist(a, to) > 25 ? 1 : 0); a.goal = { x: to.x, y: to.y, z: to.z }; }
  const P = a.path; if (!P || !P.length) return null; while (a.pi < P.length - 1 && Math.hypot(P[a.pi][0] - a.x, P[a.pi][1] - a.z) < .55) a.pi++;
  let j = a.pi; for (let n = 1; n < 9 && a.pi + n < P.length; n++) { const q = P[a.pi + n]; if (Math.hypot(q[0] - P[a.pi + n - 1][0], q[1] - P[a.pi + n - 1][1]) > 1.6) break; if (straight(a.x, a.z, q[0], q[1], a.y, q[2])) j = a.pi + n; } if (j > a.pi) a.pi = j;
  const q = P[a.pi], n = P[Math.min(a.pi + 1, P.length - 1)]; // obstacle ahead: vault or break
  if (killer || (G && G.bt) || a.hp !== 0) for (const w of [...props.windows, ...props.pallets]) { if (w.off || (!w.win && w.st !== 1) || (w.win && killer && a.carry)) continue; const ax = w.ax, bx = ax === 'z' ? 'x' : 'z', A0 = a[ax] - w[ax]; if (Math.abs(A0) > 1.6 || Math.abs(a[bx] - w[bx]) > (w.win ? .7 : 1.4)) continue; const beyond = (r) => r && (r[ax === 'x' ? 0 : 1] - w[ax]) * A0 < 0 && Math.abs(r[ax === 'x' ? 1 : 0] - w[bx]) < 1.6; if (beyond(q) || (Math.hypot(q[0] - a.x, q[1] - a.z) < .8 && beyond(n))) { a.path = null; if (killer) actK(a, w.win ? { id: 'vault', p: w } : { id: 'break', p: w }); else actS(a, { id: 'vault', p: w }); return null; } }
  const d = Math.hypot(q[0] - a.x, q[1] - a.z); if (d < .12) return null; return Math.atan2(q[0] - a.x, q[1] - a.z);
}
function unstick(a, dt, want) { if (want !== null && a.speed > 1 && a.mv < .3) { a.stuck += dt; if (a.stuck > .5) { a.stuck = 0; a.path = null; a.side = G.t + .45; a.sa = rnd(Math.PI * 2); } } else a.stuck = Math.max(0, a.stuck - dt); return a.side > G.t ? a.sa : want; }

function pickFlee(s) {
  const k = G.k, best = { v: -1e9 }; const away = dirTo(k, s); const add = (x, z, b, o) => { const d = dist(s, { x, z }), kd = dist(k, { x, z }); if (d < 3 && !o) return; const cut = kd < d * 1.02 ? 14 : 0, tw = Math.cos(wrap(dirTo(s, { x, z }) - away)); const v = b - d * .55 + kd * .4 - cut + tw * 6 + rnd(4); if (v > best.v) { best.v = v; best.x = x; best.z = z; best.o = o; } };
  for (const p of props.pallets) if (p.st === 0 && dist(s, p) < 34) add(p.x, p.z, 19, p); for (const w of props.windows) if (!w.off && dist(s, w) < 24) add(w.x, w.z, 10, w);
  for (let i = 0; i < 12; i++) { const a = away + (i - 6) / 6 * 2.2, r = rnd(12, 22), x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (x > 12 && z > 14 && x < NX - 12 && z < NZ - 14 && NAV.h[ci(x, z)] >= 0) add(x, z, 2, null); }
  if (best.o) { const p = best.o, n = p.ax, kd = k[n] - p[n], sd = s[n] - p[n]; best.side = Math.sign(sd) === Math.sign(kd) || Math.abs(sd) > 3 ? -Math.sign(kd || 1) : Math.sign(sd); if (Math.abs(sd) > 2.5) best.side = -Math.sign(sd); best[n] = p[n] + best.side * 1.9; } best.t = G.t + 7; return best;
}
function botSurvivor(s, dt) {
  const k = G.k, d = dist(s, k); let want = null, run = true; s.think -= dt;
  if (s.mode === 'hooked' || s.mode === 'carried' || s.mode === 'locker') { if (s.mode === 'locker' && (d > 18 || G.t > s.hideT)) actS(s, { id: 'exit' }); return { want, run }; }
  if (s.hp === 0) { const h = G.surv.filter((o) => o !== s && standing(o)).sort((a, b) => dist(a, s) - dist(b, s))[0]; if (h && !s.healer && d > 6) want = follow(s, h, dt, false); return { want, run }; }
  if (s.think <= 0) { s.think = rnd(.15, .3); const facing = Math.cos(wrap(dirTo(k, s) - k.a)) > .3, danger = !k.carry && k.mode !== 'stun' && ((d < 10 && canSee(k, s)) || d < 5 || (d < 17 && facing && k.speed > 1 && canSee(k, s))); if (danger) { s.sees += .25; if (s.sees > (G.k.bot ? .3 : G.L.react)) s.flee = G.t + (d < 14 ? 4 : 2.5); } else s.sees = 0; if (k.carry && d < 5) s.flee = Math.max(s.flee, G.t + 1); }
  if (s.flee > G.t) { // run, use pallets and windows
    if (s.use) free(s); s.job = null; if (busy(s)) return { want, run };
    if (!s.fl || s.fl.t < G.t || (s.fl.o && s.fl.o.st >= 1)) s.fl = pickFlee(s); const f = s.fl, p = f.o; if (dist(s, f) < 1.1) { if (!p) s.fl = null; else if (p.win) { s.fl = null; } else if (!f.arr) f.arr = G.t; }
    if (p && !p.win && p.st === 0) { const n = p.ax, side = Math.sign(s[n] - p[n]), kn = (k[n] - p[n]) * side, kd = dist(k, p); if (dist(s, p) < 2.2 && kn < .3 && kd < 3.4 && Math.abs(s[n] - p[n]) > .6 && Math.random() < dt * 9 * (!G.k.bot ? { easy: .35, normal: .7, hard: 1.2 }[G.level] : .75)) { actS(s, { id: 'drop', p }); s.fl = null; return { want: null, run }; } if (f.arr && (G.t - f.arr > 2.2 || kn > .8)) s.fl = null; }
    if (s.fl) { want = follow(s, s.fl, dt, false, d > 2.5 ? k : null); if (s.fl && s.fl.arr && dist(s, s.fl) < .8) want = null; } if (want === null && !busy(s) && d < 6 && !(s.fl && s.fl.arr)) want = dirTo(k, s); return { want, run };
  }
  if (s.use || busy(s)) return { want, run }; if (s.healer && s.healer.use) return { want, run };
  if (s.jobT < G.t || !s.job) { s.job = pickJob(s); s.jobT = G.t + rnd(3, 5); } const j = s.job; if (!j) return { want, run };
  if (j.id === 'exit') { if (Math.abs(s.z - j.p.bz) < 4 && Math.abs(s.x - 88.5) < 2.2) return { want: j.p.s > 0 ? 0 : Math.PI, run }; return { want: follow(s, { x: 88.5 + rnd(-.3, .3), z: j.p.bz + j.p.s * 1.2 }, dt, false) ?? (j.p.s > 0 ? 0 : Math.PI), run }; }
  if (j.id === 'wait' || (j.id === 'near' && dist(s, j.p) < 5.5)) return { want, run }; const r = j.id === 'heal' ? 1.4 : j.id === 'hatch' ? 1.2 : 1.75; if (j.id !== 'near' && dist(s, j.p) < r) { const o = optionsS(s).find((q) => q.id === j.id && (q.p === j.p || q.id === 'hatch')); if (o && !(j.id === 'chest' && s.item)) actS(s, o); else s.job = null; return { want: null, run }; }
  if (j.id === 'heal' && j.p.bot && j.p.hp && j.p.flee < G.t && !j.p.use && dist(s, j.p) < 14) j.p.job = { id: 'wait' }, j.p.jobT = G.t + 1; want = follow(s, j.p, dt, false, d < 22 ? k : null); if (d < 16 && !canSee(k, s) && !k.tgt) run = false; return { want, run };
}
function pickJob(s) {
  if (G.story) return STORY.job(s);
  const k = G.k, o = G.surv.filter((v) => v !== s), taken = (id, p) => o.filter((v) => v.job && v.job.id === id && v.job.p === p).length + o.filter((v) => v.use && v.use.p === p && v.use.id !== 'heal' && !v.job).length;
  if (props.hatch && props.hatch.open) return { id: 'hatch', p: props.hatch };
  const hk = o.filter((v) => v.mode === 'hooked' && (dist(k, v) > 10 || v.hookT < 22)).sort((a, b) => dist(s, a) - dist(s, b))[0]; if (hk && !taken('unhook', hk.hookP) && !o.some((v) => v.bot && standing(v) && v.flee < G.t && dist(v, hk) < dist(s, hk) - 3) && (s.hp === 2 || hk.hookT < 45)) return { id: 'unhook', p: hk.hookP };
  const og = props.gates.find((g) => g.open); if (og) { if (!o.some((v) => v.mode === 'hooked' && v.hookT > 15) || G.end - G.t < 45 || s.hp < 2) return { id: 'exit', p: og }; }
  const dn = o.filter((v) => alive(v) && v.hp === 0 && v.mode === 'free' && dist(k, v) > 9).sort((a, b) => dist(s, a) - dist(s, b))[0]; if (dn && !taken('heal', dn) && dist(s, dn) < 60) return { id: 'heal', p: dn };
  const ij = o.filter((v) => standing(v) && v.hp === 1 && v.mode !== 'locker' && v.flee < G.t && dist(s, v) < 22 && dist(k, v) > 18).sort((a, b) => dist(s, a) - dist(s, b))[0]; if (ij && !taken('heal', ij) && !s.healer) return { id: 'heal', p: ij };
  const hx = props.totems.find((t) => t.st === 2 && dist(s, t) < 40 && dist(k, t) > 14 && NAV.h[nearCell(t.x, t.z, t.y)] >= 0); if (hx && !taken('cleanse', hx) && (hx.hex === 'noed' || hx.i % 2 === s.i % 2)) return { id: 'cleanse', p: hx }; const cb = botChest(s); if (cb && !taken('chest', cb)) return { id: 'chest', p: cb };
  if (G.powered && !og) { const G_ = props.gates.filter((g) => !g.open && !g.shut), F = G_.filter((g) => !taken('gate', g) && !gateBusy(g, s)); if (F.length) return { id: 'gate', p: F.sort((a, b) => dist(s, a) - dist(k, a) * .6 - dist(s, b) + dist(k, b) * .6)[0] }; const g = G_.sort((a, b) => b.prog - a.prog || dist(s, a) - dist(s, b))[0]; return g && dist(s, g) > 7 ? { id: 'near', p: g } : { id: 'wait' }; }
  if (!G.powered) { const g = props.gens.filter((g) => !g.done && !(g.blk > G.t)).map((g) => ({ g, v: dist(s, g) - g.prog * .4 + taken('repair', g) * 26 + (dist(k, g) < 16 ? 40 : 0) })).sort((a, b) => a.v - b.v)[0]; if (g) return { id: 'repair', p: g.g }; } return null;
}
function botKiller(k, dt) {
  let want = null; if (busy(k)) return { want }; k.think -= dt; const L = G.L;
  if (k.carry) { const h = props.hooks.filter((h) => !h.who && !(h.brk > G.t)).map((h) => [dist(k, h), h]).sort((a, b) => a[0] - b[0])[0]; if (!h) return { want }; if (h[0] < 2.2) { actK(k, { id: 'hook', p: h[1] }); return { want }; } return { want: follow(k, { x: h[1].x + Math.sin(h[1].a) * 1.2, z: h[1].z + Math.cos(h[1].a) * 1.2 }, dt, true) }; }
  if (k.think <= 0) { k.think = .2; let b = null, bv = 1e9; for (const s of G.surv) { if (!standing(s) || s.mode === 'locker') continue; const d = dist(k, s); if (d > L.see || s.hid > G.t && d > 2.5 || d > 3 && inSmoke(s)) continue; const v = Math.cos(wrap(dirTo(k, s) - k.a)) > .35 || k.tgt === s || d < 5; if (!v || (d > 3 && !canSee(k, s))) continue; const q = d - (s.hp === 1 ? 5 : 0) - (k.tgt === s ? 6 : 0) + (s.prot > G.t + 1.5 ? 12 : 0); if (q < bv) { bv = q; b = s; } } if (b) { if (k.tgt !== b) { k.tgt = b; k.aimT = 0; } k.seenT = G.t; k.last = { x: b.x, y: b.y, z: b.z }; } else if (k.tgt) { if (!standing(k.tgt) || k.tgt.mode === 'locker' && G.t - k.seenT > 1.5) { k.lk = k.tgt.mode === 'locker' ? k.tgt.job.locker : null; k.tgt = null; } else if (G.t - k.seenT < 2.2 && k.tgt.speed > 4) k.last = { x: k.tgt.x, y: k.tgt.y, z: k.tgt.z }; else if (G.t - k.seenT > 5) k.tgt = null; } }
  const dn = G.story ? null : G.surv.filter((s) => s.hp === 0 && alive(s) && s.mode === 'free' && !(s.until > G.t)).sort((a, b) => dist(k, a) - dist(k, b))[0]; if (dn && (!k.tgt || dist(k, k.tgt) > 7 || dist(k, dn) < 4)) { if (dist(k, dn) < 1.8) { const v = moriOption(k); actK(k, v && (G.surv.filter(alive).length === 1 || Math.random() < .6) ? { id: 'mori', p: v } : { id: 'pickup', p: dn }); } else want = follow(k, dn, dt, true); return { want }; }
  const s = k.tgt; if (s) {
    const d = dist(k, s), los = d < 2 || canSee(k, s), to = d < .7 ? k.a : dirTo(k, s); if (d < 1.3 && s.prot > G.t) { k.face = to; return { want: null }; } // right on top of someone it cannot hit yet: hold still instead of spinning
    if (!los) k.goT = G.t + .5; const open_ = los && !(k.goT > G.t); // after a corner, keep to the path for half a second
    if (open_ && d < 3.1 && s.prot < G.t && canReach(k, s, s)) { k.face = to; if (Math.abs(wrap(to - k.a)) < .4 && Math.random() < dt / Math.max(.05, L.react * .4)) attack(k); return { want: to }; }
    if (k.kid === 'outlaw') {
      if (los && d > 4 && d < (s.hp === 1 ? C.shotDown - 1 : 13) && k.gunCd <= 0 && s.prot < G.t) { k.aimT += dt; k.face = to; if (k.aimT > .2 * L.gun && Math.abs(wrap(to - k.a)) < .15) { shoot(k, (Math.random() + Math.random() - 1) * L.aim * 2 + (s.mv > 3 ? rnd(-.05, .05) : 0)); k.aimT = 0; return { want: null }; } return { want: to, slow: .6 }; } k.aimT = Math.max(0, k.aimT - dt); if (los && d > 4.5 && d < 10 && k.lassoCd <= 0 && k.gunCd > 3 && Math.abs(wrap(to - k.a)) < .12 && Math.random() < dt * 1.6) { lasso(k, (Math.random() + Math.random() - 1) * L.aim * 2); return { want: null }; }
    } else { const al = Math.abs(wrap(to - k.a)), ok = los && s.prot < G.t && Math.abs(k.y - s.y) < 1.5, e = (Math.random() + Math.random() - 1) * L.aim * 1.6;
      if (k.kid === 'frog') { if (los && s.prot < G.t && k.gunCd <= 0 && d > 4.2 && d < 11.8 && s.mode !== 'vault') { k.face = to; k.aimT += dt; if (al < .16 && k.aimT > .35 * L.gun) { k.aimT = 0; if (leap(k)) { k.gunCd += L.rest; return { want: null }; } k.gunCd = 2; } return { want: to }; } if (ok && k.lassoCd <= 0 && d > 3.4 && d < 9.4 && al < .14 && Math.random() < dt * 3) { tongue(k, e * .8); return { want: null }; } }
      if (k.kid === 'roach') { if (los && s.prot < G.t && k.gunCd <= 0 && d > 4 && d < 11.5 && Math.abs(k.y - s.y) < 1.5) { k.face = to; k.aimT += dt; if (al < .12 && k.aimT > .35 * L.gun) { k.aimT = 0; if (airWay(k).d > d - .6 && wings(k)) { k.gunCd += L.rest * 1.2; return { want: null }; } k.gunCd = 2; } return { want: to, slow: .85 }; } if (k.lassoCd <= 0 && d > 6 && d < 20 && Math.random() < dt * .8 && brood(k)) { k.lassoCd += L.rest * 2; return { want: null }; } }
      if (k.kid === 'reaper') { if (los && s.prot < G.t && k.gunCd <= 0 && d > 3.8 && d < 11 && Math.abs(k.y - s.y) < 1.5 && s.mode !== 'vault') { k.face = to; k.aimT += dt; if (al < .12 && k.aimT > .35 * L.gun) { k.aimT = 0; if (reapWay(k, k.a)[0] > d - .3 && reap(k, e * .7)) { k.gunCd += L.rest * 1.2; return { want: null }; } k.gunCd = 2; } return { want: to, slow: .85 }; } if (k.lassoCd <= 0 && d > 5 && d < 15 && Math.random() < dt * .8 && sealCast(k)) { k.lassoCd += L.rest * 2; return { want: null }; } }
      if (k.kid === 'oath') { if (ok && k.gunCd <= 0 && d > 3 && d < (s.mv > 3 && Math.abs(wrap(s.a - to)) < 1.2 ? 5.9 : 8.4) && s.mode !== 'vault') { k.face = to; k.aimT += dt; if (al < .14 && k.aimT > .3 * L.gun) { k.aimT = 0; if (storm(k)) { k.gunCd += L.rest * 1.2; return { want: null }; } } return { want: to }; } if (ok && k.lassoCd <= 0 && k.gunCd > 2 && d > 4 && d < 13 && al < .12 && Math.random() < dt * 1.4) { if (breach(k)) { k.lassoCd += L.rest * 2; return { want: null }; } } }
      if (k.kid === 'jester') { if (los && k.gunCd <= 0 && d > 5 && d < 13.5 && Math.abs(k.y - s.y) < 1.5 && s.mode !== 'vault') { k.face = to; k.aimT += dt; if (al < .16 && k.aimT > .3 * L.gun) { k.aimT = 0; if (card(k, e * .5)) { k.gunCd += L.rest * 1.2; return { want: null }; } k.gunCd = 2; } return { want: to, slow: .8 }; } if (k.lassoCd <= 0 && d > 6 && d < 24 && Math.random() < dt * .7) { chime(k); k.lassoCd += L.rest * 2; return { want: null }; } }
      if (k.kid === 'hollow') { if (k.gunCd <= 0 && d > 5.5 && d < 13 && s.mv > 3 && Math.abs(k.y - s.y) < 1.5) { k.face = to; k.aimT += dt; if (al < .2 && k.aimT > .3 * L.gun && NAV.h[ci(k.x + Math.sin(to) * Math.min(d - 2, 8.5), k.z + Math.cos(to) * Math.min(d - 2, 8.5), k.y)] >= 0) { k.aimT = 0; if (blink(k)) { k.gunCd += L.rest * 1.5; return { want: null }; } k.gunCd = 1; } } if (!los && k.lassoCd <= 0 && G.t - k.seenT > 1.5) { if (mist(k)) k.lassoCd += L.rest * 3; } }
      if (k.kid === 'suit_axe') { if (ok && k.gunCd <= 0 && d > 2.8 && d < 6.8) { k.face = to; k.aimT += dt; if (al < .15 && k.aimT > .15 * L.gun) { k.aimT = 0; cleave(k, e); k.gunCd += L.rest; return { want: null }; } return { want: to }; } if (ok && k.lassoCd <= 0 && s.hp === 2 && d > 2 && d < 8 && Math.random() < dt * 1.2) { bloodMark(k); k.lassoCd += L.rest * 2; } }
      if (k.kid === 'yule_man') { if (ok && k.gunCd <= 0 && d > 3.6 && d < 8.6) { k.face = to; k.aimT += dt; if (al < .16 && k.aimT > .18 * L.gun) { k.aimT = 0; pounce(k); k.gunCd += L.rest * .4; return { want: null }; } return { want: to }; } if (k.lassoCd <= 0 && k.gunCd > 2 && d > 6 && Math.random() < dt * .8 && [...props.pallets.filter((p) => p.st === 0), ...props.windows].some((p) => dist(p, k) < 2.6)) frostTrap(k); }
    }
    want = open_ && d < 7 && Math.abs(k.y - s.y) < .6 && straight(k.x, k.z, s.x, s.z, k.y, s.y) ? to : follow(k, k.last || s, dt, true); if (!los && k.last && dist(k, k.last) < 1.2 && G.t - k.seenT > 2.2) k.tgt = null; return { want };
  }
  if (k.lk) { const l = k.lk; if (dist(k, l) < 1.7) { k.lk = null; if (Math.random() < .55) actK(k, { id: 'search', p: l }); return { want }; } want = follow(k, { x: l.x + Math.sin(l.a) * 1.1, z: l.z + Math.cos(l.a) * 1.1 }, dt, true); if (want === null) k.lk = null; return { want }; }
  if (!k.patrol) { const og = props.gates.filter(() => G.powered); const c = (og.length ? og : props.gens.filter((g) => !g.done)).map((g) => ({ g, v: dist(k, g) * .5 - (g.open ? 0 : g.prog * .35) + (k.lastP === g ? 130 : 0) + rnd(30) })).sort((a, b) => a.v - b.v)[0]; k.patrol = c ? c.g : props.gens[0]; }
  const p = k.patrol; if (k.lassoCd <= 0 && dist(k, p) < 6 && k.kid === 'yule_man' && !p.noise) frostTrap(k); if (k.lassoCd <= 0 && k.kid === 'hollow' && dist(k, p) < 19 && p.users) mist(k); if (k.lassoCd <= 0 && k.kid === 'roach' && dist(k, p) < 20 && p.users && prey(k)) { brood(k); return { want }; } if (k.lassoCd <= 0 && k.kid === 'reaper' && dist(k, p) < 15 && p.users && doomed(k).length) { sealCast(k); return { want }; } if (k.lassoCd <= 0 && k.kid === 'jester' && dist(k, p) < 22 && p.users) { chime(k); return { want }; } if (dist(k, p) < (p.noise ? 2.5 : 2.6)) { k.lastP = p; k.patrol = null; if (p.prog > 4 && !p.done && !p.reg && p.ct !== undefined) actK(k, { id: 'kick', p }); return { want }; } want = follow(k, p, dt, true); if (want === null && !busy(k) && k.path && !k.path.ok && dist(k, p) < 5) k.patrol = null; return { want };
}

// ------------------------------------------------------------------ one step of the match
const IN = { x: 0, y: 0, yaw: 0, sneak: false, walk: false }; // from this device's controls
const wantOf = (n) => n.x || n.y ? n.yaw - Math.atan2(n.x, n.y) : null;
function tread(a, m) { // footsteps, scratch marks and blood, worked out on every device from how far an actor moved
  a.step += m; if (a.step <= (a.bell > G.t ? 1 : 1.67) || Math.abs(a.y - a.gy) > .1) return; a.step = 0; a.foot = -a.foot; const wet = SW.wet(a); if (wet) SW.step(a); const n = T[V[vi(Math.floor(a.x), Math.max(0, Math.floor(a.y - .1)), Math.floor(a.z))]].name, id = /dirt|podzol|gravel|path|granite|andesite/.test(n) ? 'step.gravel' : /plank|log|wood|barrel|hay/.test(n) ? 'step.wood' : /moss|grass|mud|roots/.test(n) ? 'step.grass' : 'step.stone', q = a.killer ? 1.5 : a.sneak ? .15 : a.mv > 4 ? 1.1 : .4;
  if (wet && a.killer) return; if (a.killer) { const w = a.kit.step; sfx(w[0], mine(a) ? null : a, w[0] === 'step.gravel' ? 1.9 : 1, w[1] * rnd(.94, 1.06) * 1.5, G.t < a.hide ? 9 : 20); return; }
  if (!wet) sfx(id, mine(a) ? null : a, q * (id === 'step.gravel' ? 1.4 : id === 'step.grass' ? .35 : .6), rnd(.92, 1.06), a.killer ? 20 : 15); if (a.killer) return; const d = a.dir ?? a.a;
  if (a.offr > G.t) return; const drip = (a.iron || has(a, 'iron_will') ? .25 : 1) * (a.mang ? 1.6 : 1); if (a.mv > (a.bell > G.t ? 1 : 4.2) && a.hp && !wet) { const r = d + Math.PI / 2; G.scratch.push({ x: a.x + Math.sin(r) * .16 * a.foot, y: a.gy + .025, z: a.z + Math.cos(r) * .16 * a.foot, a: d, t: G.t, b: a.bell > G.t ? 1 : 0 }); } if (a.goo > G.t && G.k.kid === 'frog') G.blood.push({ x: a.x + rnd(-.12, .12), y: a.gy + .024, z: a.z + rnd(-.12, .12), a: rnd(6), t: G.t, s: rnd(.13, .24), goo: 1 }); if (a.hp < 2 && !wet && Math.random() < .55 * drip) G.blood.push({ x: a.x + rnd(-.2, .2), y: a.gy + .022, z: a.z + rnd(-.2, .2), a: rnd(6), t: G.t, s: rnd(.07, .15) });
}
function stepActor(a, dt, want, sp) {
  const ox = a.x, oz = a.z, on = want !== null && want !== undefined, t = on ? sp : 0; a.speed = lerp(a.speed, t, Math.min(1, dt * (t > a.speed ? 14 : 18))); if (on) a.dir = want; if (a.speed > .05) moveBody(a, Math.sin(a.dir) * a.speed * dt, Math.cos(a.dir) * a.speed * dt);
  if (a.y < a.gy) a.y = Math.min(a.gy, a.y + dt * 7); else if (a.y > a.gy) { a.vy += 26 * dt; a.y = Math.max(a.gy, a.y - a.vy * dt); if (a.y === a.gy) a.vy = 0; } else a.vy = 0; const m = Math.hypot(a.x - ox, a.z - oz); a.mv = lerp(a.mv, m / dt, .3); tread(a, m);
}
const HOLD_K = ['mori', 'pickup', 'hook', 'break', 'kick', 'vault', 'search', 'leap'], SLOW_K = { crouch: .12, leap: 0, mori: 0, stun: 0, pickup: 0, hook: 0, break: 0, kick: 0, vault: 0, search: 0, wipe: C.kWipe, miss: C.kMiss, skill: C.kSkill, aim: C.kSkill };
function moveKiller(k, dt) {
  if (DUEL.in(k)) return G.client && DUEL.client(dt); if (G.story && STORY.still()) { k.speed = 0; k.mv = lerp(k.mv, 0, .3); return; }
  if (k.mode === 'pounce' && busy(k)) { if (k.pa === undefined || k.pa === null) k.pa = k.a; const to = k.bot ? (k.tgt ? dirTo(k, k.tgt) : k.a) : k.inp.yaw; const oa = k.kid === 'oath'; k.pa += wrap(to - k.pa) * Math.min(1, dt * (oa ? 1.5 : k.bot ? 2.4 : 3.6)); k.a = k.pa; k.speed = Math.max(k.speed, 7); stepActor(k, dt, k.pa, oa ? OA.v : 9.5); return; } k.pa = null;
  const r = k.bot ? botKiller(k, dt) : { want: wantOf(k.inp) }; let sp = C.kRun * k.sp; if (!k.bot && k.inp.y < -.2) sp = C.kWalk * .8; if (G.t < k.fast) sp *= 1.08; if (k.kit.pace && !k.carry) sp *= k.kit.pace; if (r.slow) sp *= r.slow; if (G.t < k.slowT) sp *= .55; if (k.carry) sp = C.kCarry + (has(k, 'agitation') ? .85 : 0); const mo = busy(k) ? k.mode : '', T0 = SLOW_K[mo];
  if (T0 !== undefined) sp = mo === 'crouch' && k.kid === 'oath' ? 3 : T0; else if (k.swing) { sp = C.kLunge; r.want = k.bot && k.tgt ? dirTo(k, k.tgt) : k.a; } else if (k.chaseT > C.bloodlust[0]) sp += k.chaseT > C.bloodlust[2] ? .6 : k.chaseT > C.bloodlust[1] ? .43 : .21; if (k.bot && T0 !== undefined && r.want === null && sp > 0 && k.dir !== undefined) r.want = k.dir;
  if (k.bot) { if (mo === 'aim' && k.tgt) k.face = dirTo(k, k.tgt); r.want = unstick(k, dt, r.want); const f = k.face !== null ? k.face : r.want; k.face = null; if (f !== null && mo !== 'stun' && !HOLD_K.includes(mo)) k.a = turn(k.a, f, dt * 9); } else if (!HOLD_K.includes(mo)) k.a = k.inp.yaw;
  if (k.v) vaultMove(k, dt); else stepActor(k, dt, sp > 0 ? r.want : null, sp);
}
function moveSurvivor(s, dt) {
  if (DUEL.in(s)) return G.client && DUEL.client(dt);
  const r = s.bot ? botSurvivor(s, dt) : { want: wantOf(s.inp), run: !s.inp.walk }; if (!s.bot) { s.go = r.want !== null; s.sneak = s.inp.sneak && s.hp > 0; if (!G.client) cancelWork(s); } else s.sneak = false;
  let sp = s.hp === 0 ? (busy(s) ? 0 : C.sCrawl) : s.sneak ? C.sSneak : r.run ? C.sRun : C.sWalk; if (s.burst > G.t && s.hp) sp = C.sRun * 1.35; sp = runSpeed(s, sp); if (s.slow > G.t) sp *= .3; else if (s.goo > G.t && s.hp) sp *= .75; else if (s.bug > G.t && s.hp) sp *= .87; if (s.bot && s.bug > G.t && s.hp && !s.use && s.mode === 'free' && dist(s, G.k) > 9.5) r.want = null; if (s.emU > G.t && s.bot) { if (s.flee > G.t || dist(s, G.k) < 15) s.emU = 0; else r.want = null; } if (s.use || s.mode === 'drop' || (busy(s) && s.hp)) sp = 0; if (s.bot) r.want = unstick(s, dt, r.want);
  if (s.v) vaultMove(s, dt); else { stepActor(s, dt, sp ? r.want : null, sp); if (sp && r.want !== null) s.a = turn(s.a, r.want, dt * 12); else if (s.use) s.a = turn(s.a, dirTo(s, s.use.p), dt * 10); }
}
const cancelWork = (s) => { if (!s.go) return; if (s.use && s.use.id !== 'unhook') { free(s); s.skW = 0; if (mine(s)) G.skill = null; } if (s.healer) { if (s.healer.use) free(s.healer); s.healer = null; } };
const forced = (a) => a.v || a.mode === 'mori' || a.mode === 'carried' || a.mode === 'hooked' || a.mode === 'locker' || !alive(a) || (G.lasso && G.lasso.pull && G.lasso.v === a);
function moveRemote(a, dt) { // host: another player's actor follows what their device reports, and keeps walking between two messages
  if (a.v) return vaultMove(a, dt); const n = a.net; if (!n || n.w !== a.warp || forced(a)) { a.mv = lerp(a.mv, 0, .2); return; } if (Math.hypot(n.x - a.x, n.z - a.z) > 7) { a.warp++; return; }
  n.age = (n.age || 0) + dt; const ox = a.x, oz = a.z, u = Math.min(1, dt * 18), q = n.mv > .5 ? n.mv * Math.min(n.age, .07) : 0; a.x = lerp(a.x, n.x + Math.sin(n.d) * q, u); a.z = lerp(a.z, n.z + Math.cos(n.d) * q, u); a.y = lerp(a.y, n.y, u); a.gy = n.y; a.a = turn(a.a, n.a, dt * 20); a.dir = n.d; a.go = n.go; const m = Math.hypot(a.x - ox, a.z - oz); a.speed = a.mv = lerp(a.mv, n.mv, .3); tread(a, m); if (!a.killer) { a.sneak = !!n.sn && a.hp > 0; cancelWork(a); }
}
function attach(s) { const k = G.k; if (s.mode === 'carried') { const c = Math.cos(k.a), n = Math.sin(k.a); const h_ = k.kit.hold || [.42, 1.56, 0]; s.x = k.x + c * h_[0] - n * h_[2]; s.z = k.z - n * h_[0] - c * h_[2]; s.y = k.y + h_[1]; s.gy = k.gy; s.a = k.a; } else if (s.mode === 'hooked' && s.hookP) { const h = s.hookP; s.x = h.x + Math.sin(h.a) * .48; s.z = h.z + Math.cos(h.a) * .48; s.y = h.y + .8; s.a = h.a; } }
function passTime(dt) { const g = G; g.t += dt; g.left -= dt; g.shake = Math.max(0, g.shake - dt); g.k.gunCd = Math.max(0, g.k.gunCd - dt); g.k.lassoCd = Math.max(0, g.k.lassoCd - dt); if (g.tracer && (g.tracer.t -= dt) <= 0) g.tracer = null; for (let i = g.pings.length - 1; i >= 0; i--) if ((g.pings[i].u -= dt) <= 0) g.pings.splice(i, 1); while (g.scratch.length && g.t - g.scratch[0].t > 6) g.scratch.shift(); while (g.blood.length && g.t - g.blood[0].t > 9) g.blood.shift(); }
function propLife(dt) { // looks and sounds of props, the same on every device
  for (const p of props.gens) { p.t += dt; p.ct += dt; if (p.reg && Math.random() < dt * 2) sfx('random.fizz', p, .36, .58); if (p.users || p.done) { p.chug -= dt; if (p.chug <= 0) { p.chug = p.done ? 1.1 : .95; p.alt = !p.alt; sfx(p.alt ? 'tile.piston.out' : 'tile.piston.in', p, p.done ? .2 : .42, p.alt ? .9 : .96, 18); if (!p.done && Math.random() < .5) sfx('block.blastfurnace.fire_crackle', p, .4, 1.1); } if (Math.random() < dt * (p.done ? .8 : 2)) burst(1, p.x + rnd(-.3, .3), p.y + 1.6, p.z, FXP.smoke); } if (p.reg && Math.random() < dt * 5) burst(2, p.x, p.y + 1, p.z, FXP.ember); }
  for (const p of props.pallets) p.t += dt; for (const l of props.lockers) l.ct += dt;
  const q = G.skill; if (q) { q.t += dt / q.d; if (!G.me.use) G.skill = null; else if (q.t > 1) sendSkill(0); }
}
function unwedge(a) { // anyone who ends up a little inside a wall is put back on the nearest clear spot
  if (a.v || !['free', 'use'].includes(a.mode) || !alive(a) || !bodyBlocked(a.x, a.z, a.gy)) { a.wg = 0; return; } if (++a.wg < 3) return; a.wg = 0;
  for (let r = .06; r < 1.6; r += .06) for (let i = 0; i < 16; i++) { const x = a.x + Math.sin(i / 8 * Math.PI) * r, z = a.z + Math.cos(i / 8 * Math.PI) * r, y = groundAt(x, z, a.y + .2); if (y < 1 || Math.abs(y - a.y) > 1.1 || bodyBlocked(x, z, y) || obstacles.some((o) => hitObs(o, x, z, y)) || !clearLine(a.x, a.y + 1.2, a.z, x, y + 1.2, z, .1)) continue; a.x = x; a.z = z; a.gy = y; a.warp++; a.path = null; return; }
}
const sendSkill = (r) => { G.skill = null; if (G.client) NET.act({ t: 'k', r }); else skillResult(G.me, r); };
function step(dt) {
  const g = G, k = g.k; passTime(dt); if ((g.uw = (g.uw || 0) + 1) % 12 === 0) for (const a of [k, ...g.surv]) unwedge(a);
  if (g.duel) return DUEL.step(dt); if (g.story && STORY.step(dt)) return;
  if (k.until && g.t >= k.until) { k.until = 0; if (k.v) { k.x = k.v.x1; k.z = k.v.z1; k.gy = groundAt(k.x, k.z, (k.v.y1 ?? GY) + .5); k.y = k.gy; k.v = null; k.path = null; } finishK(k); }
  if (k.peer) moveRemote(k, dt); else moveKiller(k, dt); resolveSwing(k); tickLasso(dt); tickPower(dt); tickPerks(dt); for (const p of props.gens) p.users = 0; for (const s of g.surv) if (s.use && s.use.id === 'repair') s.use.p.users++;
  let chase = false;
  for (const s of g.surv) {
    if (!alive(s)) continue; if (g.mp) { s.hist.unshift({ x: s.x, z: s.z, t: g.t }); if (s.hist.length > 26) s.hist.pop(); } if (s.v && g.t >= s.until) { s.x = s.v.x1; s.z = s.v.z1; s.gy = s.y = groundAt(s.x, s.z, GY + .5); s.v = null; s.mode = 'free'; s.path = null; } if (s.mode === 'drop' && !busy(s)) s.mode = 'free';
    if (s.mode === 'carried') { attach(s); s.wig += (s.bot ? 3.6 : 2) * dt; if (s.wig >= 100 && k.mode !== 'hook') { dropCarry(true); lock(k, 'stun', 1.6, 'stun'); say(s.name + ' ดิ้นหลุด!', 's'); } continue; }
    if (s.mode === 'mori') { if (k.mode !== 'mori') { s.mode = 'free'; s.until = 0; s.pose.stop(); } continue; }
    if (s.mode === 'hooked') { const h = s.hookP; attach(s); const res = g.surv.some((o) => o.use && o.use.id === 'unhook' && o.use.p === h); if (!res) s.hookT -= dt; if (s.hookT <= 0) { s.hooks++; if (s.hooks >= 3) die(s); else { s.hookT = C.hookPhase; s.tries = 3; gsfx('mob.wither.shoot', s, .6, .6, 40); } } if (s.bot && !s.tries && s.hooks === 1 && Math.random() < dt * .002) { unhook(s, null); } continue; }
    if (s.hp === 0) { if (!s.healer || !s.healer.use) s.bleed -= dt; if (s.bleed <= 0) { die(s); continue; } if (k.job && k.job.p === s) { s.speed = 0; continue; } }
    if (s.healer && (!s.healer.use || s.healer.use.p !== s)) s.healer = null; if (s.mode === 'locker') { if (s.bot) botSurvivor(s, dt); continue; }
    if (s.peer) moveRemote(s, dt); else moveSurvivor(s, dt); if (s.use) workS(s, dt);
    if (standing(s) && dist(s, k) < 13 && s.speed > 3 && !k.carry && canSee(k, s)) chase = true; if (props.gates.some((q) => q.open && (s.z - q.bz) * q.s > .6 && Math.abs(s.x - 88.5) < 4)) getAway(s);
  }
  k.chaseT = chase ? k.chaseT + dt : Math.max(0, k.chaseT - dt * 3); if (chase && !k.bot) g.stats.chase += dt;
  for (const p of props.gens) { if (p.reg && !(p.blk > g.t)) { p.prog -= C.regress * dt; if (p.prog <= 0) { p.prog = 0; p.reg = false; } } if (!(['skillcheck_fail', 'damaged_kick'].includes(p.clip) && p.ct < 1.1)) p.clip = p.done ? 'running' : p.users ? 'repair_fast' : p.reg ? 'regress' : 'idle'; }
  for (const p of props.pallets) { if (p.st === 1 && p.t > .5 && p.clip === 'drop') p.clip = 'idle_down'; if (p.busy && k.mode !== 'break') p.busy = 0; } for (const l of props.lockers) if (l.clip !== 'idle' && l.clip !== 'occupied' && l.ct > (l.clip === 'killer_search' ? 1.15 : .75)) l.clip = l.who ? 'occupied' : 'idle'; for (const s of g.surv) if (s.use && s.use.id === 'gate') s.use.p.users = g.t;
  propLife(dt);
  const live = g.surv.filter(alive); if (g.story) return; DUEL.ask(dt); if (g.duel) return;
  if (g.end && g.t > g.end || g.left <= 0) for (const s of live) die(s); if (!g.over && !g.surv.some(alive)) g.over = g.t; if (!g.over && !g.mp && g.role === 'survivor' && !alive(g.me)) g.over = g.t;
}
function vaultMove(a, dt) { const v = a.v; v.t = Math.min(1, v.t + dt / v.d); const u = v.arc > 2 || v.lin ? v.t : v.t * v.t * (3 - 2 * v.t); a.x = lerp(v.x0, v.x1, u); a.z = lerp(v.z0, v.z1, u); a.y = lerp(v.y0, v.y1 ?? GY, v.t) + (v.arc > 2 ? hop(v.t) : Math.sin(Math.PI * v.t)) * v.arc; a.gy = a.y; a.speed = 0; }
const baseClip = (a) => a.bc = pickClip(a, a.bc || '');
function pickClip(a, was) { // each pace is kept a little past its limit, so nobody flickers between two of them
  if (DUEL.in(a)) return DUEL.base(a, was); const go = /walk|run|crawl/.test(was) ? .3 : .6, fast = /run/.test(was) ? -.5 : .3;
  if (a.killer) { if (a.carry) return a.mv > go ? 'carry_walk' : 'carry_idle'; return a.mv < go ? 'idle' : a.mv > 3 + fast ? 'run' : 'walk'; }
  if (a.use && a.use.id === 'st' && a.use.p && a.hp) return 'repair'; if (a.mode === 'hooked') return 'hooked'; if (a.mode === 'carried') return 'carried'; if (a.hp === 0) return a.healer ? 'downed_being_healed' : a.mv > .2 ? 'downed_crawl' : 'downed_idle'; if (a.use) return a.use.id === 'med' || a.use.id === 'self' ? 'being_healed' : a.use.id === 'cleanse' ? 'cleanse_totem' : ['chest', 'saw', 'pal', 'key'].includes(a.use.id) ? 'repair' : a.use.id === 'repair' ? 'repair' : a.use.id === 'heal' ? 'heal_other' : 'open_gate'; if (a.healer) return 'being_healed'; const v = a.mv; if (a.sneak) return v > go * .7 ? 'sneak_walk' : 'sneak_idle';
  if (a.hp === 1) return v < go ? 'injured_idle' : v > 3 + fast ? 'injured_run' : 'injured_walk'; return v < go ? 'idle_tense' : v > 4.1 + (fast < 0 ? -.3 : .1) ? (a.flee > G.t && dist(a, G.k) < (was === 'run_lookback' ? 10 : 7) && a.bot ? 'run_lookback' : 'run') : 'walk';
}
