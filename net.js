// Rooms with friends. The player who opens a room runs the match; the others send their movement and button presses to that player's device.
// Connections are WebRTC data channels, set up through the free PeerJS service.
'use strict';
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', ROOM = 'dbdcraft-v1-', SITE = 'https://kukkikmobile29-collab.github.io/dead-by-daycraft1/';
const cleanName = (s) => String(s ?? '').replace(/[<>&"'`\\§]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const NET = {
  role: null, peer: null, code: '', players: [], me: 0, conns: new Map(), up: null, ev: [], priv: new Map(), sendT: 0, fullT: 0, sig: {}, buf: [], off: null, heard: 0, nid: 1,
  // ---- connecting
  async lib() { if (window.Peer) return; if (typeof RTCPeerConnection === 'undefined') throw new Error('blocked'); await new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEER_LIB; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); }); if (!window.Peer) throw new Error('lib'); },
  open(id) { return new Promise((ok, no) => { const p = new Peer(id), t = setTimeout(() => { p.destroy(); no(new Error('timeout')); }, 15000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', (e) => { clearTimeout(t); no(e); if (NET.onErr) NET.onErr(e); }); p.on('disconnected', () => { if (NET.peer === p && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) {} }, 1500); }); }); },
  async host(name) {
    await this.lib(); const AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; for (let n = 0; ; n++) { this.code = Array.from({ length: 5 }, () => AB[Math.random() * AB.length | 0]).join(''); try { this.peer = await this.open(ROOM + this.code); break; } catch (e) { if (e.type !== 'unavailable-id' || n > 3) throw e; } }
    this.role = 'host'; this.me = 0; this.players = [{ id: 0, name, side: 's' }]; this.peer.on('connection', (c) => this.incoming(c)); LOBBY.draw();
  },
  incoming(c) {
    const id = this.nid++; let ok = false; c.on('data', (d) => { c.seen = performance.now();
      if (!d || typeof d !== 'object') return; if (d.t === 'hi' && !ok) { if (this.players.length >= 5) { c.send({ t: 'no', why: 'ห้องเต็มแล้ว' }); setTimeout(() => c.close(), 400); return; } if (state === 'play' || state === 'end') { c.send({ t: 'no', why: 'ห้องนี้กำลังเล่นอยู่ รอรอบใหม่แล้วลองอีกที' }); setTimeout(() => c.close(), 400); return; } ok = true; this.conns.set(id, c); this.priv.set(id, []); this.players.push({ id, name: cleanName(d.name) || 'ผู้เล่น ' + (id + 1), side: 's' }); this.lobby(id); sfx('random.orb', null, .6, 1); return; }
      if (ok) this.fromClient(id, d);
    }); const gone = () => { if (ok) { ok = false; this.left(id); } }; c.on('close', gone); c.on('error', gone);
  },
  async join(code, name) {
    await this.lib(); this.peer = await this.open(); this.code = code; await new Promise((ok, no) => {
      const c = this.peer.connect(ROOM + code, { reliable: true, serialization: 'json' }), t = setTimeout(() => no(new Error('timeout')), 20000); this.onErr = (e) => { clearTimeout(t); no(e); }; this.up = c;
      c.on('open', () => c.send({ t: 'hi', name })); c.on('data', (d) => { if (!d || typeof d !== 'object') return; this.heard = performance.now(); if (d.t === 'no') { clearTimeout(t); no(Object.assign(new Error('no'), { why: String(d.why) })); return; } if (d.t === 'room' && !this.role) { clearTimeout(t); this.role = 'client'; ok(); } if (this.role === 'client') this.fromHost(d); });
      const gone = () => { clearTimeout(t); no(new Error('closed')); if (this.role === 'client') this.quit('เจ้าของห้องออกไปแล้ว'); }; c.on('close', gone); c.on('error', gone);
    }).finally(() => { this.onErr = null; });
  },
  quit(why) { const p = this.peer; this.role = null; this.peer = null; this.up = null; this.conns.clear(); this.priv.clear(); this.players = []; this.ev = []; this.buf = []; if (p) try { p.destroy(); } catch (e) {} toMenu(); if (why) LOBBY.note(why); },
  left(id) { const p = this.players.find((q) => q.id === id); const c = this.conns.get(id); if (c) try { c.close(); } catch (e) {} this.conns.delete(id); this.priv.delete(id); this.players = this.players.filter((q) => q.id !== id); if (G && G.mp && !G.client) for (const a of [G.k, ...G.surv]) if (a.peer === id) { a.peer = null; a.bot = true; a.net = null; a.path = null; a.skW = 0; if (a.killer) a.sp = G.L.kSpeed; } if (p) { if (state === 'play') say(p.name + ' หลุดไป บอทเล่นแทน'); this.lobby(); } },
  // ---- room
  lobby() { if (this.role !== 'host') return; const list = this.players.map(({ id, name, side }) => [id, name, side]); for (const [id, c] of this.conns) this.raw(c, { t: 'room', me: id, list, level: PREF.level }); LOBBY.draw(); },
  side(side, id = this.me) { if (this.role === 'client' && id === this.me) { this.raw(this.up, { t: 'side', side }); return; } const p = this.players.find((q) => q.id === id); if (!p || (side === 'k' && this.players.some((q) => q !== p && q.side === 'k')) || (side === 's' && p.side === 'k' && this.players.filter((q) => q.side === 's').length >= 4)) return; p.side = side; this.lobby(); },
  begin() {
    if (this.players.filter((p) => p.side === 's').length > 4) { LOBBY.note('มี 5 คน ต้องมีหนึ่งคนเป็น Killer'); return; } const human = {}, names = {}, seat = {}; let n = 0; const S = this.players.filter((p) => p.side === 's'), order = [0, 1, 2, 3]; for (const p of this.players) { const a = p.side === 'k' ? 4 : order[n++]; seat[p.id] = a; human[a] = p.id || 'L'; if (a < 4) names[a] = p.name; } if (!S.length && !this.players.length) return;
    const used = new Set(Object.values(names)); for (let i = 0; i < 4; i++) if (!names[i]) names[i] = NAMES.find((q) => !used.has(q)) || NAMES[i], used.add(names[i]); const kn = this.players.find((p) => p.side === 'k'); this.sig = {}; this.ev = []; for (const k of this.priv.keys()) this.priv.set(k, []); start({ human, names, me: seat[0], kn: kn ? kn.name : null });
    for (const [id, c] of this.conns) this.raw(c, { t: 'go', me: seat[id], names, humans: Object.keys(human).map(Number), level: PREF.level, kn: kn ? kn.name : null }); for (const a of [G.k, ...G.surv]) a.warp = 1; this.snap(true);
  },
  // ---- sending
  raw(c, o) { try { if (c && c.open) c.send(o); } catch (e) {} },
  queue(e, id) { if (id !== undefined) { const q = this.priv.get(id); if (q) q.push(e); } else if (this.ev.length < 200) this.ev.push(e); },
  act(o) { this.raw(this.up, o); },
  pack(a) { const u = a.use, v = a.v; return [r3(a.x), r3(a.y), r3(a.z), r3(a.a), a.mode, r3(a.until), r2(a.mv), a.warp, a.pose.seq, a.pose.act ? [a.pose.act.clip, r3(a.pose.act.dur), r3(a.pose.act.rate)] : 0, v ? [v.x0, v.z0, v.y0, v.x1, v.z1, v.t, v.d, v.arc].map(r3) : 0, r3(a.dir ?? a.a), a.bot ? 1 : 0].concat(a.killer ? [r2(a.gunCd), r2(a.lassoCd), r3(a.swing), a.carry ? a.carry.i : -1, r2(a.chaseT)] : [a.hp, a.sneak ? 1 : 0, u ? [u.id, u.p.i] : 0, a.healer ? a.healer.i : -1, a.hooks, r2(a.hookT), r2(a.hookAt || 0), r2(a.bleed), r2(a.heal), r2(a.wig), r3(a.prot), r3(a.burst), r3(a.slow || 0), a.tries, a.hookP ? a.hookP.i : -1, a.job && a.job.locker ? a.job.locker.i : -1, a.flee > G.t && dist(a, G.k) < 8 ? 1 : 0]); },
  snap(all) {
    if (!this.conns.size) { this.ev = []; return; } const P = { g: props.gens.map((p) => [r2(p.prog), +p.done, +p.reg, p.clip, p.users]), p: props.pallets.map((p) => [p.st, p.clip, p.busy]), h: props.hooks.map((p) => p.who ? p.who.i : -1), l: props.lockers.map((p) => [p.who ? p.who.i : -1, p.clip]), e: props.gates.map((p) => [r2(p.prog), +p.open, +(p.users > G.t - .2)]), x: props.hatch ? [props.hatch.x, props.hatch.z, +props.hatch.open] : 0 }, pr = {}; for (const k in P) { const s = JSON.stringify(P[k]); if (all || s !== this.sig[k]) { this.sig[k] = s; pr[k] = P[k]; } }
    const L = G.lasso, o = { t: 's', T: r3(G.t), L: r2(G.left), E: r2(G.end), N: G.need, P: +G.powered, k: this.pack(G.k), s: G.surv.map((s) => this.pack(s)), pr, la: L ? [r3(L.t), L.v ? L.v.i : -1, r2(L.x), r2(L.z), +L.pull] : 0 }, ev = this.ev; this.ev = [];
    for (const [id, c] of this.conns) { const q = this.priv.get(id) || []; this.priv.set(id, []); const e = ev.concat(q), full = c.dataChannel && c.dataChannel.bufferedAmount > 60000; if (full && !e.length) continue; this.raw(c, e.length ? { ...o, ev: e } : o); }
  },
  finish() { if (this.role === 'host') { this.snap(true); for (const c of this.conns.values()) this.raw(c, { t: 'end', T: G.t, st: G.stats, s: G.surv.map((s) => [s.mode, s.st]) }); } },
  // ---- host receives
  fromClient(id, d) {
    if (d.t === 'side') return this.side(d.side === 'k' ? 'k' : 's', id); if (!G || !G.mp || state !== 'play') return; const a = [G.k, ...G.surv].find((q) => q.peer === id); if (!a) return;
    if (d.t === 'p') { const v = d.v; if (!Array.isArray(v) || v.length < 9 || !v.every(Number.isFinite)) return; a.net = { x: v[0], y: v[1], z: v[2], a: v[3], mv: v[4], d: v[5], go: !!v[6], sn: v[7], w: v[8] }; return; } if (G.intro > 0 || G.over || !alive(a)) return;
    if (Number.isFinite(d.a) && a.killer && !busy(a)) a.a = d.a; if (d.t === 'a') { if (a.killer) { if (d.id === 'atk') attack(a); else if (d.id === 'gun') shoot(a); else if (d.id === 'lasso') lasso(a); else actK(a, optionsK(a).find((o) => o.id === d.id && (!o.p || o.p.i === d.i))); } else actS(a, optionsS(a).find((o) => o.id === d.id && (!o.p || o.p.i === d.i))); } else if (d.t === 'k' && a.skW) skillResult(a, d.r === 2 ? 2 : d.r === 1 ? 1 : 0);
  },
  // ---- client receives
  fromHost(d) {
    if (d.t === 'room') { this.me = d.me; this.players = (d.list || []).map(([id, name, side]) => ({ id, name: cleanName(name), side })); this.level = d.level; LOBBY.draw(); } else if (d.t === 'go') { const human = {}; for (const i of d.humans) human[i] = 'L'; const names = {}; for (const i in d.names) names[i] = cleanName(d.names[i]); this.buf = []; this.off = null; start({ human, names, me: d.me, client: true, level: d.level, kn: d.kn ? cleanName(d.kn) : null }); }
    else if (d.t === 's' && G && G.client) this.read(d); else if (d.t === 'end' && G && G.client && state === 'play') { G.t = d.T; G.stats = d.st; d.s.forEach(([m, st], i) => { G.surv[i].mode = m; G.surv[i].st = st; }); finish(); }
  },
  read(d) {
    const g = G, now = performance.now() / 1000, off = d.T - now; this.off = this.off === null ? off : Math.max(this.off - .002, Math.min(off, this.off + .05), off - .25); if (Math.abs(g.t - d.T) > .3) g.t = d.T; else g.t = lerp(g.t, d.T, .1); g.left = d.L; g.end = d.E; g.need = d.N; if (d.P && !g.powered) g.powered = true; this.buf.push({ T: d.T, a: [...d.s, d.k].map((v) => [v[0], v[1], v[2], v[3]]) }); if (this.buf.length > 12) this.buf.shift();
    const P = d.pr; if (P.g) P.g.forEach((v, i) => { const p = props.gens[i]; [p.prog] = v; p.done = !!v[1]; p.reg = !!v[2]; if (p.clip !== v[3]) p.ct = 0; p.clip = v[3]; p.users = v[4]; }); if (P.p) P.p.forEach((v, i) => { const p = props.pallets[i]; if (p.st !== v[0] || p.clip !== v[1]) p.t = 0; p.st = v[0]; p.clip = v[1]; p.busy = v[2]; p.ob.on = p.st === 1; }); if (P.h) P.h.forEach((v, i) => { props.hooks[i].who = g.surv[v] || null; }); if (P.l) P.l.forEach((v, i) => { const l = props.lockers[i]; l.who = g.surv[v[0]] || null; if (l.clip !== v[1]) l.ct = 0; l.clip = v[1]; }); if (P.e) P.e.forEach((v, i) => { const e = props.gates[i]; e.prog = v[0]; if (v[1] && !e.open) setGate(e, true); e.busy = v[2]; }); if (P.x) props.hatch = { x: P.x[0], z: P.x[1], y: GY, open: !!P.x[2] };
    const put = (a, v) => {
      const own = a === g.me; a.mode = v[4]; a.until = v[5]; a.bot = !!v[12]; if (a.pose.seq !== v[8] && a.seqH !== v[8]) { a.seqH = v[8]; const c = v[9]; if (c && !(own && a.pose.act && a.pose.act.clip === c[0] && a.pose.act.t < .5)) a.pose.play(c[0], c[1], c[2]); else if (!c) a.pose.act = null; } else if (v[9] && a.pose.act && v[9][0] === a.pose.act.clip) a.pose.act.dur = v[9][1];
      if (v[10]) { if (!a.v && a.vend !== v[7] + ':' + v[10][0] + v[10][3]) { const q = v[10]; a.v = { x0: own ? a.x : q[0], z0: own ? a.z : q[1], y0: q[2], x1: q[3], z1: q[4], t: q[5], d: q[6], arc: q[7], id: v[7] + ':' + q[0] + q[3] }; a.a = v[3]; } } else a.v = null; if (!own) { a.dir = v[11]; a.mv = v[6]; } if (own && a.warp !== v[7]) { a.warp = v[7]; a.x = v[0]; a.y = a.gy = v[1]; a.z = v[2]; a.speed = 0; if (!a.killer) a.a = v[3]; }
    };
    put(g.k, d.k); const K = d.k, k = g.k; k.gunCd = K[13]; k.lassoCd = K[14]; k.swing = Math.max(K[15] > g.t ? K[15] : 0, k.pred > g.t ? k.pred : 0); k.carry = g.surv[K[16]] || null; k.chaseT = K[17];
    d.s.forEach((v, i) => { const s = g.surv[i]; put(s, v); s.hp = v[13]; if (s !== g.me) s.sneak = !!v[14]; const u = v[15]; s.use = u ? { id: u[0], p: { repair: props.gens, heal: g.surv, gate: props.gates, unhook: props.hooks }[u[0]][u[1]] } : null; s.hId = v[16]; s.hooks = v[17]; s.hookT = v[18]; s.hookAt = v[19]; s.bleed = v[20]; s.heal = v[21]; s.wig = v[22]; s.prot = v[23]; s.burst = v[24]; s.slow = v[25]; s.tries = v[26]; s.hookP = props.hooks[v[27]] || null; if (v[28] >= 0) { const l = props.lockers[v[28]]; s.x = l.x; s.z = l.z; s.y = l.y; } s.flee = v[29] ? g.t + .3 : 0; }); for (const s of g.surv) s.healer = g.surv[s.hId] || null; g.lasso = d.la ? { t: d.la[0], v: g.surv[d.la[1]] || null, x: d.la[2], z: d.la[3], pull: !!d.la[4] } : null; if (d.ev) for (const e of d.ev) apply(e);
  },
  // ---- every frame
  tick(dt) { // host
    if (this.role !== 'host' || !G || !G.mp) return; this.sendT -= dt; this.fullT -= dt; if (this.sendT <= 0) { this.sendT = .05; const f = this.fullT <= 0; if (f) this.fullT = 1.5; this.snap(f); }
  },
  frame(dt) { // client: own movement runs here at once, everyone else is shown a moment behind
    const g = G, me = g.me; passTime(dt); if (alive(me)) { if (me.v) { vaultMove(me, dt); if (me.v.t >= 1) { me.vend = me.v.id; me.v = null; } } else if (me.mode !== 'carried' && me.mode !== 'hooked' && me.mode !== 'locker' && !(g.lasso && g.lasso.pull && g.lasso.v === me)) { if (me.killer) moveKiller(me, dt); else moveSurvivor(me, dt); if (g.lasso) g.lasso.t += dt; } }
    const T = performance.now() / 1000 + this.off - .11, B = this.buf; let i = B.length - 1; while (i > 0 && B[i].T > T) i--; const A0 = B[i], A1 = B[i + 1] || A0; if (A0) { const u = A1 === A0 ? 0 : clamp((T - A0.T) / (A1.T - A0.T), 0, 1); [...g.surv, g.k].forEach((a, n) => { if (a === me && !(g.lasso && g.lasso.pull && g.lasso.v === me)) return; if (!alive(a) || a.mode === 'carried' || a.mode === 'hooked' || a.mode === 'locker') return; const p = A0.a[n], q = A1.a[n], far = Math.hypot(q[0] - p[0], q[2] - p[2]) > 4, w = far ? 1 : u, ox = a.x, oz = a.z; a.x = lerp(p[0], q[0], w); a.y = lerp(p[1], q[1], w); a.z = lerp(p[2], q[2], w); if (a !== me) a.a = p[3] + wrap(q[3] - p[3]) * w; a.gy = a.mode === 'vault' ? GY : a.y; a.v = a === me ? a.v : null; const m = Math.hypot(a.x - ox, a.z - oz); if (m < 2) tread(a, m); }); }
    for (const s of g.surv) attach(s); for (const e of props.gates) e.users = e.busy ? g.t : 0; propLife(dt);
    this.sendT -= dt; if (this.sendT <= 0) { this.sendT = .05; if (alive(me) && !forced(me)) this.act({ t: 'p', v: [me.x, me.y, me.z, me.a, me.mv, me.dir ?? me.a, me.go ? 1 : 0, me.sneak ? 1 : 0, me.warp].map(r3) }); }
    const quiet = (performance.now() - this.heard) / 1000; show($('wait'), quiet > 3); if (quiet > 25) this.quit('ขาดการติดต่อกับเจ้าของห้อง');
  },
};
// Heartbeat both ways: a phone that drops off without closing the page is noticed and its seat goes to a bot.
setInterval(() => { const now = performance.now(), lim = state === 'play' ? 15000 : 45000; if (NET.role === 'host') for (const [id, c] of [...NET.conns]) { NET.raw(c, { t: 'h' }); if (now - (c.seen || now) > lim) NET.left(id); } else if (NET.role === 'client') { NET.act({ t: 'h' }); if (state !== 'play' && now - NET.heard > lim) NET.quit('ขาดการติดต่อกับเจ้าของห้อง'); } }, 1000);
addEventListener('pagehide', (e) => { if (!e.persisted && NET.peer) try { NET.peer.destroy(); } catch (x) {} });
const r3 = (v) => Math.round((v || 0) * 1000) / 1000;

// ------------------------------------------------------------------ room screen
const LOBBY = {
  note(s) { $('ln').textContent = s || ''; show($('ln'), !!s); if (s) show($('shRoom'), true); },
  why(e) { return e.why || { blocked: 'หน้านี้เล่นออนไลน์ไม่ได้ เปิดที่ ' + SITE, lib: 'โหลดระบบออนไลน์ไม่ได้ เล่นออนไลน์ได้ที่ ' + SITE, timeout: 'เชื่อมต่อไม่สำเร็จ ลองใหม่ หรือสลับไปใช้ WiFi', closed: 'ห้องปิดไปแล้ว' }[e.message] || { 'peer-unavailable': 'ไม่พบห้องนี้ เช็กรหัสอีกที', network: 'ต่อเซิร์ฟเวอร์จับห้องไม่ได้ ลองใหม่อีกครั้ง', 'browser-incompatible': 'เบราว์เซอร์นี้เล่นออนไลน์ไม่ได้' }[e.type] || 'เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้ง'; },
  async run(f) { this.note(''); for (const b of ['mk', 'jn']) $(b).disabled = true; $('lw').textContent = 'กำลังเชื่อมต่อ'; try { await f(); $('lw').textContent = ''; } catch (e) { $('lw').textContent = ''; const p = NET.peer; NET.role = null; NET.peer = null; NET.up = null; if (p) try { p.destroy(); } catch (x) {} this.note(this.why(e)); this.draw(); } for (const b of ['mk', 'jn']) $(b).disabled = false; },
  name() { const n = cleanName($('nm').value) || 'ผู้เล่น'; store.set('name', n); return n; },
  draw() {
    const r = NET.role; show($('l1'), !r); show($('l2'), !!r); if (!r) return; if (state === 'menu' || state === 'end' || state === 'room') { show($('shRoom'), true); } $('rc').textContent = NET.code; const L = $('pl'); L.textContent = ''; for (const p of NET.players) { const d = document.createElement('div'), b = document.createElement('b'), i = document.createElement('span'); b.textContent = p.name + (p.id === NET.me ? ' (คุณ)' : ''); i.textContent = p.side === 'k' ? 'Killer' : 'เซอร์'; i.className = p.side; d.append(b, i); L.append(d); }
    const me = NET.players.find((p) => p.id === NET.me); for (const [id, s] of [['sk_', 'k'], ['ss_', 's']]) $(id).setAttribute('aria-pressed', !!me && me.side === s); const k = NET.players.some((p) => p.side === 'k'), n = NET.players.length; $('lh').textContent = n < 2 ? 'ส่งรหัสหรือลิงก์ให้เพื่อน แล้วรอเพื่อนเข้าห้อง' : `ที่ว่างจะเป็นบอท${k ? '' : ' ตอนนี้บอทเป็น Killer'}`; show($('st'), r === 'host'); $('st').textContent = 'เริ่มเกม'; show($('lv2'), r === 'host'); show($('lg'), r === 'client'); for (const b of $('lv2').children) b.setAttribute('aria-pressed', b.dataset.l === PREF.level);
  },
  open(code) { $('nm').value = store.get('name', ''); if (code) $('cd').value = code; this.draw(); show($('shRoom'), true); initSound(); },
};
