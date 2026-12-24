// Rooms with friends. The player who opens a room runs the match; the others send their movement and button presses to that player's device.
// Open rooms sit on numbered places that every player's device can look at, so nobody has to type a code. Rooms for friends only have a secret id that is in the invite link.
// Connections are WebRTC data channels, set up through the free PeerJS service.
'use strict';
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', ROOM = 'dbdcraft-v2-', SLOTS = 8, SITE = 'https://kukkikmobile29-collab.github.io/dead-by-daycraft1/';
const cleanName = (s) => String(s ?? '').replace(/[<>&"'`\\§]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const NET = {
  role: null, peer: null, id: '', key: '', watch: new Set(), ban: new Set(), players: [], me: 0, conns: new Map(), up: null, ev: [], priv: new Map(), sendT: 0, fullT: 0, sig: {}, buf: [], off: null, heard: 0, nid: 1,
  // ---- connecting
  async lib() { if (window.Peer) return; if (typeof RTCPeerConnection === 'undefined') throw new Error('blocked'); await new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEER_LIB; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); }); if (!window.Peer) throw new Error('lib'); },
  open(id) { return new Promise((ok, no) => { const p = new Peer(id), t = setTimeout(() => { p.destroy(); no(new Error('timeout')); }, 15000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', (e) => { clearTimeout(t); no(e); if (NET.onErr) NET.onErr(e); }); p.on('disconnected', () => { if (NET.peer === p && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) {} }, 1500); }); }); },
  link() { return (location.protocol.startsWith('http') && !/claude/.test(location.host) ? location.href.split('#')[0] : SITE) + '#' + (this.id.length > 2 ? this.id : 'r' + this.id + this.key); },
  async host(name, priv, skip = []) { // an open room takes the first free place; the pairing server refuses a taken one, so two players can never open the same room
    await this.lib(); const word = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => 'abcdefghjkmnpqrstuvwxyz23456789'[v % 31]).join(''); this.key = word(4); let p = null;
    for (const id of priv ? ['p' + word(10)] : Array.from({ length: SLOTS }, (_, i) => String(i + 1)).filter((i) => !skip.includes(i))) try { p = await this.open(ROOM + id); this.id = id; break; } catch (e) { if (e.type !== 'unavailable-id') throw e; const g = LIST.at.get(id); if (!priv && g && g.st !== 'none' && await LIST.wait(id)) return this.enter(id, '', name, LIST.at.get(id).c); }
    if (!p) throw new Error('nospace'); LIST.stop(); this.peer = p; this.role = 'host'; this.me = 0; this.nid = 1; this.watch.clear(); this.ban.clear(); this.players = [{ id: 0, name, side: 's' }]; p.on('connection', (c) => this.incoming(c)); LOBBY.draw();
  },
  async quick(name) { // join the fullest open room, or open one when there is none
    await LIST.start(); const t = performance.now(); let g; while (!(g = LIST.best()) && LIST.busy() && performance.now() - t < 3500) await new Promise((r) => setTimeout(r, 120));
    if (g) try { return await this.enter(g[0], '', name, g[1].c); } catch (e) { if (this.role) return; if (this.peer) try { this.peer.destroy(); } catch (x) {} this.peer = this.up = null; await LIST.start(); } await this.host(name, false, g ? [g[0]] : []);
  },
  seat() { return state === 'play' && G && G.mp && !G.client && !G.over ? G.surv.find((s) => s.bot && standing(s) && s.mode !== 'locker' && !s.v) : null; }, // a bot that a newcomer can take over in the middle of a match
  info() { const n = this.players.length, play = state === 'play'; return { t: 'i', name: this.players[0].name, n, play, ok: n < 5 && (!play || !!this.seat()) }; },
  tell() { if (this.role !== 'host' || !this.watch.size) return; const i = this.info(), k = JSON.stringify(i), now = performance.now(); for (const c of [...this.watch]) if (now - c.seen > 40000) { this.watch.delete(c); try { c.close(); } catch (e) {} } else if (c.sent !== k) { c.sent = k; this.raw(c, i); } },
  incoming(c) {
    const id = this.nid++; let ok = false; const refuse = (why) => { this.raw(c, { t: 'no', why }); setTimeout(() => c.close(), 400); };
    c.on('data', (d) => { c.seen = performance.now(); if (!d || typeof d !== 'object') return; if (ok) return this.fromClient(id, d);
      if (d.t === 'q') { if (this.watch.size < 40) this.watch.add(c); c.sent = ''; return this.tell(); } if (d.t !== 'hi') return;
      this.watch.delete(c); if (this.ban.has(c.peer)) return refuse('เจ้าของห้องไม่ให้เข้าห้องนี้'); if (d.k && d.k !== this.key) return refuse('ลิงก์นี้หมดอายุแล้ว ห้องปิดไปแล้ว'); if (this.players.length >= 5) return refuse('ห้องเต็มแล้ว'); const s = this.seat(); if (state === 'play' && !s) return refuse('ห้องนี้กำลังเล่นอยู่และไม่มีที่ว่าง ลองใหม่รอบหน้า');
      ok = true; const name = cleanName(d.name) || 'ผู้เล่น ' + (id + 1); this.conns.set(id, c); this.priv.set(id, []); this.players.push({ id, name, side: this.players.filter((p) => p.side === 's').length < 4 ? 's' : 'k' }); this.lobby(); sfx('random.orb', null, .6, 1); if (s) this.drop(id, s, name);
    }); const gone = () => { this.watch.delete(c); if (ok) { ok = false; this.left(id); } }; c.on('close', gone); c.on('error', gone);
  },
  drop(id, s, name) { // put a newcomer in a bot's place while the match goes on
    if (s.use) free(s); Object.assign(s, { bot: false, peer: id, net: null, path: null, fl: null, job: null, skW: 0, go: false, sneak: false, st: { great: 0, saves: 0, stuns: 0 } }); s.warp++; pub({ nm: [s.i, name] }); say(name + ' เข้ามาเล่นแล้ว', 's');
    const names = {}; G.surv.forEach((q) => { names[q.i] = q.name; }); this.raw(this.conns.get(id), { t: 'go', me: s.i, names, humans: [...G.surv, G.k].filter((a) => !a.bot).map(aid), level: G.level, kn: G.k.name === 'The Outlaw' ? null : G.k.name, it: Math.max(.01, G.intro) }); this.snap(true);
  },
  kick(id) { const c = this.conns.get(id); if (this.role !== 'host' || !c) return; this.ban.add(c.peer); this.raw(c, { t: 'no', why: 'เจ้าของห้องเอาคุณออกจากห้อง' }); this.conns.delete(id); setTimeout(() => { try { c.close(); } catch (e) {} }, 400); this.left(id); },
  rename(name) { if (this.role === 'client') return this.raw(this.up, { t: 'nm', name }); if (this.role === 'host') { this.players[0].name = name; this.lobby(); } },
  async enter(id, key, name, conn) { // conn: a connection the room list already has open, which makes joining instant
    let c = conn && conn.open ? conn : null; if (c) this.peer = LIST.take(c); else { LIST.stop(); await this.lib(); this.peer = await this.open(); c = this.peer.connect(ROOM + id, { reliable: true, serialization: 'json' }); } this.id = id; this.key = key; this.up = c;
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('timeout')), c.open ? 8000 : 20000), hi = () => c.send({ t: 'hi', name, k: key }); this.onErr = (e) => { if (e.type === 'peer-unavailable' && !String(e.message).includes(ROOM + id)) return; clearTimeout(t); no(e); };
      c.on('data', (d) => { if (this.up !== c || !d || typeof d !== 'object') return; this.heard = performance.now(); if (d.t === 'no') { clearTimeout(t); if (this.role === 'client') return this.quit(String(d.why).slice(0, 80)); no(Object.assign(new Error('no'), { why: String(d.why).slice(0, 80) })); return; } if (d.t === 'room' && !this.role) { clearTimeout(t); this.role = 'client'; ok(); } if (this.role === 'client') this.fromHost(d); });
      const gone = () => { if (this.up !== c) return; clearTimeout(t); no(new Error('closed')); if (this.role === 'client') this.quit('เจ้าของห้องออกไปแล้ว'); }; c.on('close', gone); c.on('error', gone); if (c.open) hi(); else c.on('open', hi);
    }).finally(() => { this.onErr = null; });
  },
  quit(why) { const p = this.peer; this.role = null; this.peer = null; this.up = null; this.conns.clear(); this.priv.clear(); this.watch.clear(); this.players = []; this.ev = []; this.buf = []; if (p) try { p.destroy(); } catch (e) {} toMenu(); if (why) LOBBY.note(why); if (!$('shRoom').classList.contains('hide')) LIST.start(); },
  left(id) { const p = this.players.find((q) => q.id === id); const c = this.conns.get(id); if (c) try { c.close(); } catch (e) {} this.conns.delete(id); this.priv.delete(id); this.players = this.players.filter((q) => q.id !== id); if (G && G.mp && !G.client) for (const a of [G.k, ...G.surv]) if (a.peer === id) { a.peer = null; a.bot = true; a.net = null; a.path = null; a.skW = 0; if (a.killer) a.sp = G.L.kSpeed; } if (p) { if (state === 'play') say(p.name + ' หลุดไป บอทเล่นแทน'); this.lobby(); } },
  // ---- room
  lobby() { if (this.role !== 'host') return; const list = this.players.map(({ id, name, side }) => [id, name, side]); for (const [id, c] of this.conns) this.raw(c, { t: 'room', me: id, list, level: PREF.level }); LOBBY.draw(); this.tell(); },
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
    if (d.t === 'side') return this.side(d.side === 'k' ? 'k' : 's', id); if (d.t === 'nm') { const p = this.players.find((q) => q.id === id), n = cleanName(d.name); if (p && n && state !== 'play') { p.name = n; this.lobby(); } return; } if (!G || !G.mp || state !== 'play') return; const a = [G.k, ...G.surv].find((q) => q.peer === id); if (!a) return;
    if (d.t === 'p') { const v = d.v; if (!Array.isArray(v) || v.length < 9 || !v.every(Number.isFinite)) return; a.net = { x: v[0], y: v[1], z: v[2], a: v[3], mv: v[4], d: v[5], go: !!v[6], sn: v[7], w: v[8] }; return; } if (G.intro > 0 || G.over || !alive(a)) return;
    if (Number.isFinite(d.a) && a.killer && !busy(a)) a.a = d.a; if (d.t === 'a') { if (a.killer) { if (d.id === 'atk') attack(a); else if (d.id === 'gun') shoot(a); else if (d.id === 'lasso') lasso(a); else actK(a, optionsK(a).find((o) => o.id === d.id && (!o.p || o.p.i === d.i))); } else actS(a, optionsS(a).find((o) => o.id === d.id && (!o.p || o.p.i === d.i))); } else if (d.t === 'k' && a.skW) skillResult(a, d.r === 2 ? 2 : d.r === 1 ? 1 : 0);
  },
  // ---- client receives
  fromHost(d) {
    if (d.t === 'room') { this.me = d.me; this.players = (d.list || []).map(([id, name, side]) => ({ id, name: cleanName(name), side })); this.level = d.level; LOBBY.draw(); } else if (d.t === 'go') { const human = {}; for (const i of d.humans) human[i] = 'L'; const names = {}; for (const i in d.names) names[i] = cleanName(d.names[i]); this.buf = []; this.off = null; start({ human, names, me: d.me, client: true, level: d.level, kn: d.kn ? cleanName(d.kn) : null }); if (Number.isFinite(d.it)) G.intro = Math.min(5.2, d.it); }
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
setInterval(() => { const now = performance.now(), lim = state === 'play' ? 15000 : 45000; NET.tell(); if (NET.role === 'host') for (const [id, c] of [...NET.conns]) { NET.raw(c, { t: 'h' }); if (now - (c.seen || now) > lim) NET.left(id); } else if (NET.role === 'client') { NET.act({ t: 'h' }); if (state !== 'play' && now - NET.heard > lim) NET.quit('ขาดการติดต่อกับเจ้าของห้อง'); } }, 1000);
addEventListener('pagehide', (e) => { if (!e.persisted) { LIST.stop(); if (NET.peer) try { NET.peer.destroy(); } catch (x) {} } });
const r3 = (v) => Math.round((v || 0) * 1000) / 1000;

// ------------------------------------------------------------------ looking for open rooms
const LIST = {
  peer: null, at: new Map(), gen: 0, timer: 0, on: null, fail: '',
  start() { if (this.on) return this.on; const g = ++this.gen; this.fail = ''; this.at.clear(); LOBBY.rooms(); this.on = (async () => { await NET.lib(); const p = await NET.open(); if (g !== this.gen) { p.destroy(); return; } this.peer = p; p.on('error', (e) => { const m = /(\d)$/.exec(String(e.message).trim()); if (e.type === 'peer-unavailable' && m && String(e.message).includes(ROOM)) this.none(m[1]); }); for (let i = 1; i <= SLOTS; i++) this.look(String(i)); this.timer = setInterval(() => this.again(), 1000); LOBBY.rooms(); })(); this.on.catch((e) => { if (g === this.gen) { this.on = null; this.fail = LOBBY.why(e); LOBBY.rooms(); } }); return this.on; },
  look(id) { const c = this.peer.connect(ROOM + id, { reliable: true, serialization: 'json' }), o = { c, st: 'try', t: performance.now(), info: null }; this.at.set(id, o); const mineOnly = () => this.at.get(id) === o && this.peer; c.on('open', () => { if (mineOnly()) c.send({ t: 'q' }); }); c.on('data', (d) => { if (!mineOnly() || !d || d.t !== 'i') return; o.st = 'open'; o.info = { name: cleanName(d.name) || 'ผู้เล่น', n: clamp(d.n | 0, 1, 5), play: !!d.play, ok: !!d.ok }; LOBBY.rooms(); }); const gone = () => { if (mineOnly()) this.none(id); }; c.on('close', gone); c.on('error', gone); },
  none(id) { const o = this.at.get(id); if (!o) return; const had = o.st; o.st = 'none'; o.info = null; o.t = performance.now(); try { o.c.close(); } catch (e) {} if (had !== 'none') LOBBY.rooms(); },
  again() { if (!this.peer) return; const now = performance.now(); if (this.peer.disconnected && !this.peer.destroyed) try { this.peer.reconnect(); } catch (e) {} for (const [id, o] of [...this.at]) if (o.st === 'try' && now - o.t > 9000) this.none(id); else if (o.st === 'none' && now - o.t > 7000 && !document.hidden) this.look(id); else if (o.st === 'open') { if (now - (o.beat || 0) > 10000) { o.beat = now; NET.raw(o.c, { t: 'h' }); } if (!o.c.open) this.none(id); } },
  busy() { return !this.peer || [...this.at.values()].some((o) => o.st === 'try'); },
  best() { return [...this.at].filter(([, o]) => o.info && o.info.ok && o.c.open).sort((a, b) => a[1].info.play - b[1].info.play || b[1].info.n - a[1].info.n)[0]; },
  async wait(id) { for (let i = 0; i < 50; i++) { const o = this.at.get(id); if (!o || o.st === 'none') return false; if (o.info) return o.info.ok && o.c.open; await new Promise((r) => setTimeout(r, 120)); } return false; },
  take(c) { const p = this.peer; this.peer = null; this.stop(c); return p; },
  stop(keep) { this.gen++; this.on = null; clearInterval(this.timer); const p = this.peer; this.peer = null; for (const o of this.at.values()) if (o.c !== keep) try { o.c.close(); } catch (e) {} this.at.clear(); if (p) try { p.destroy(); } catch (e) {} },
};

// ------------------------------------------------------------------ room screen
const LOBBY = {
  note(s) { $('ln').textContent = s || ''; show($('ln'), !!s); if (s) show($('shRoom'), true); },
  why(e) { return e.why || { blocked: 'หน้านี้เล่นออนไลน์ไม่ได้ เปิดที่ ' + SITE, lib: 'โหลดระบบออนไลน์ไม่ได้ เล่นออนไลน์ได้ที่ ' + SITE, timeout: 'เชื่อมต่อไม่สำเร็จ ลองใหม่ หรือสลับไปใช้ WiFi', closed: 'ห้องปิดไปแล้ว', nospace: 'ห้องเต็มทุกห้อง รอสักครู่แล้วลองใหม่ หรือเปิดห้องเฉพาะเพื่อน' }[e.message] || { 'peer-unavailable': 'ห้องนี้ปิดไปแล้ว', network: 'ต่อเซิร์ฟเวอร์จับห้องไม่ได้ ลองใหม่อีกครั้ง', 'browser-incompatible': 'เบราว์เซอร์นี้เล่นออนไลน์ไม่ได้' }[e.type] || 'เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้ง'; },
  async run(text, f) { if (this.wait) return; this.wait = true; this.note(''); this.busy(text); try { await f(); } catch (e) { const p = NET.peer; NET.role = null; NET.peer = null; NET.up = null; if (p) try { p.destroy(); } catch (x) {} this.note(this.why(e)); this.draw(); LIST.start(); } this.wait = false; this.busy(''); this.rooms(); },
  busy(t) { $('qk').textContent = t || 'เล่นเลย'; for (const b of ['qk', 'pv']) $(b).disabled = !!t; for (const b of $('rl').querySelectorAll('button')) b.disabled = !!t; },
  name() { let n = cleanName($('nm').value); if (!n) { n = 'ผู้เล่น ' + (10 + Math.random() * 90 | 0); $('nm').value = n; } store.set('name', n); return n; },
  row(a, b, cls, btn, f) { const d = document.createElement('div'), t = document.createElement('b'), i = document.createElement('span'); t.textContent = a; i.textContent = b; i.className = cls; d.append(t, i); if (btn) { const q = document.createElement('button'); q.textContent = btn; q.onclick = f; d.append(q); } return d; },
  rooms() { // the list of open rooms
    if (NET.role) return; const L = $('rl'), R = [...LIST.at].filter(([, o]) => o.info).sort((a, b) => b[1].info.ok - a[1].info.ok); L.textContent = ''; for (const [id, o] of R) { const i = o.info, d = this.row('ห้องของ ' + i.name, `${i.n}/5 ${i.play ? 'กำลังเล่น' : 'รอเริ่ม'}`, i.play ? 'k' : 's', i.ok ? 'เข้า' : '', () => { initSound(); const n = this.name(); this.run('กำลังเข้าห้อง', () => NET.enter(id, '', n, o.c)); }); if (this.wait && i.ok) d.lastChild.disabled = true; L.append(d); }
    $('lw').textContent = LIST.fail || (R.length ? '' : LIST.busy() ? 'กำลังหาห้องที่เปิดอยู่' : 'ยังไม่มีห้องเปิดอยู่ กดเล่นเลยเพื่อเปิดห้องแรก');
  },
  draw() {
    const r = NET.role; show($('l1'), !r); show($('l2'), !!r); $('lt2').textContent = r ? 'ห้องของ ' + ((NET.players[0] || {}).name || '') : 'เล่นออนไลน์'; if (!r) return this.rooms(); if (state === 'menu') show($('shRoom'), true); const L = $('pl'); L.textContent = ''; for (const p of NET.players) L.append(this.row(p.name + (p.id === NET.me ? ' (คุณ)' : ''), p.side === 'k' ? 'Killer' : 'เซอร์', p.side, r === 'host' && p.id ? 'เอาออก' : '', () => NET.kick(p.id))); const E = 5 - NET.players.length; if (E) L.append(this.row(`ว่าง ${E} ที่`, 'บอทเล่นแทน', 'e'));
    const me = NET.players.find((p) => p.id === NET.me); for (const [id, s] of [['sk_', 'k'], ['ss_', 's']]) $(id).setAttribute('aria-pressed', !!me && me.side === s); $('lh').textContent = NET.id.length > 2 ? 'ห้องเฉพาะเพื่อน เข้าได้เฉพาะคนที่มีลิงก์' : 'ใครกดเล่นออนไลน์ก็เห็นห้องนี้ เริ่มเลยก็ได้ คนมาทีหลังเข้าแทนบอทกลางเกมได้'; show($('st'), r === 'host'); show($('lv2'), r === 'host'); show($('lg'), r === 'client'); for (const b of $('lv2').children) b.setAttribute('aria-pressed', b.dataset.l === PREF.level);
  },
  async invite() { const url = NET.link(), b = $('cp'), back = () => setTimeout(() => { b.textContent = 'ชวนเพื่อน'; }, 1800); if (navigator.share) try { await navigator.share({ title: 'Dead by Daycraft', text: 'มาเล่น Dead by Daycraft ด้วยกัน กดลิงก์แล้วเข้าห้องได้เลย', url }); return; } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); b.textContent = 'คัดลอกลิงก์แล้ว'; back(); } catch (e) { this.note('ส่งลิงก์นี้ให้เพื่อน ' + url); } },
  open(hash) { // hash: from an invite link, goes straight into the room
    $('nm').value = store.get('name', ''); this.draw(); show($('shRoom'), true); const m = /^#(?:r([1-9])([a-z0-9]{4})|(p[a-z0-9]{10}))$/.exec(hash || ''); if (m) { const n = this.name(); this.run('กำลังเข้าห้องเพื่อน', () => NET.enter(m[1] || m[3], m[2] || '', n)); } else { if (hash) this.note('ลิงก์นี้หมดอายุแล้ว กดเล่นเลยเพื่อหาห้องใหม่'); initSound(); LIST.start().catch(() => {}); }
  },
};
