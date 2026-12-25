// Friends. There is no server of our own: every player has a code, waits under that code at the pairing service, and friends' games talk to each other directly.
// A friendship is a secret that both devices keep, so knowing somebody's code is not enough to pass for their friend.
'use strict';
const FPRE = 'dbdcraft-f1-', FCODE = /^[abcdefghjkmnpqrstuvwxyz23456789]{8}$/, FTOK = /^[a-z0-9]{16}$/, FMAX = 40;
const FR = {
  me: '', list: [], out: [], inq: [], no: [], peer: null, st: '', at: new Map(), sent: '', invs: null, sentInv: new Map(), told: 0,
  word: (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => 'abcdefghjkmnpqrstuvwxyz23456789'[v % 31]).join(''),
  init() {
    const a = (k) => { const v = store.get(k, []); return Array.isArray(v) ? v : []; }; this.me = store.get('frme', ''); if (!FCODE.test(this.me)) { this.me = this.word(8); store.set('frme', this.me); }
    const ok = (q) => q && FTOK.test(q.k) && (FCODE.test(q.c) || q.c === null), fix = (q) => ({ c: q.c, k: q.k, n: cleanName(q.n), f: this.face(q.f), t: q.t | 0 }); this.list = a('frl').filter((q) => ok(q) && q.c).map(fix).slice(0, FMAX); this.out = a('fro').filter(ok).map(fix).slice(0, 20); this.inq = a('frq').filter((q) => ok(q) && q.c).map(fix).slice(0, 20); this.no = a('frn').filter((c) => FCODE.test(c)).slice(-60);
    if (this.list.length || this.out.length || this.inq.length) setTimeout(() => this.start(), 2500); setInterval(() => this.beat(), 2000); this.badge();
  },
  save() { store.set('frl', this.list); store.set('fro', this.out); store.set('frq', this.inq); store.set('frn', this.no); this.badge(); this.page(); },
  face: (f) => typeof f === 'string' && f.length < 9000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(f) ? f : '',
  myFace() { const s = SKIN.get(PREF.skin); return s ? this.face(s.face) : ''; },
  show: (c) => (c.slice(0, 4) + '-' + c.slice(4)).toUpperCase(),
  // ---- being reachable
  async start() {
    if (this.st === 'on' || this.st === 'try') return; this.st = 'try'; this.page(); clearTimeout(this.re);
    try { await NET.lib(); } catch (e) { this.st = 'off'; this.page(); return; }
    const p = this.peer = new Peer(FPRE + this.me); const again = (ms) => { clearTimeout(this.re); this.re = setTimeout(() => { if (this.peer === p) { this.peer = null; this.st = ''; this.start(); } }, ms); };
    p.on('open', () => { if (this.peer !== p) return; this.st = 'on'; for (const q of [...this.list, ...this.out]) if (q.c) this.dial(q.c); this.page(); });
    p.on('connection', (c) => { const code = String(c.peer).slice(FPRE.length); if (!String(c.peer).startsWith(FPRE) || !FCODE.test(code) || this.at.size > 80) { try { c.close(); } catch (e) {} return; } this.hook(c, code, false); });
    p.on('error', (e) => { if (this.peer !== p || e.type === 'peer-unavailable') return; if (e.type === 'unavailable-id') { this.st = 'taken'; try { p.destroy(); } catch (x) {} again(20000); } else if (!p.open) { this.st = 'off'; try { p.destroy(); } catch (x) {} again(30000); } this.page(); });
    p.on('disconnected', () => { if (this.peer === p && !p.destroyed && this.st === 'on') setTimeout(() => { try { if (this.peer === p) p.reconnect(); } catch (e) {} }, 3000); });
  },
  dial(code) { if (this.st !== 'on' || !this.peer) return; const o = this.at.get(code); if (o && (o.c.open || performance.now() - o.t < 9000)) return; try { this.hook(this.peer.connect(FPRE + code, { reliable: true, serialization: 'json' }), code, true); } catch (e) {} },
  hook(c, code, mine) {
    const o = { c, mine, t: performance.now(), seen: performance.now(), ok: false, st: null, n: 0, set: false, hied: false }, was = this.at.get(code); if (!was || !was.c.open) this.at.set(code, o);
    const open = () => { if (o.set) return; o.set = true; o.t = performance.now(); const cur = this.at.get(code); if (cur && cur !== o && cur.c.open) { const keep = (cur.mine ? this.me < code : code < this.me) ? cur : o, drop = keep === cur ? o : cur; this.at.set(code, keep); setTimeout(() => { try { drop.c.close(); } catch (e) {} }, 1500); } else this.at.set(code, o); if (mine) this.greet(code, o); };
    c.on('open', open); c.on('data', (d) => { if (!o.set) open(); o.seen = performance.now(); if (++o.n > 400) return; if (d && typeof d === 'object') this.got(code, o, d); }); const gone = () => { if (this.at.get(code) === o) { this.at.delete(code); this.page(); this.badge(); } }; c.on('close', gone); c.on('error', gone);
  },
  say(o, m) { NET.raw(o.c, m); },
  greet(code, o) { const f = this.list.find((q) => q.c === code), w = this.out.find((q) => q.c === code), q = f || w; if (!q) return; if (f) o.hied = true; this.say(o, { t: f ? 'hi' : 'req', n: LOBBY.name(), k: q.k, f: this.myFace(), st: f ? this.status() : 0 }); },
  add_(code, k, n, f) { this.out = this.out.filter((q) => q.k !== k && q.c !== code); this.inq = this.inq.filter((q) => q.c !== code); this.no = this.no.filter((c) => c !== code); const o = this.list.find((q) => q.c === code); if (o) { o.k = k; o.n = cleanName(n) || o.n; } else if (this.list.length < FMAX) this.list.push({ c: code, k, n: cleanName(n) || 'เพื่อน', f: this.face(f), t: Date.now() / 1000 | 0 }); this.save(); },
  got(code, o, d) {
    const f = this.list.find((q) => q.c === code);
    if (d.t === 'hi') { if (!FTOK.test(d.k)) return; let q = f && f.k === d.k ? f : null; if (!q) { const w = this.out.find((x) => x.k === d.k && (x.c === code || x.c === null)); if (w) { this.add_(code, d.k, d.n, d.f); q = this.list.find((x) => x.c === code); this.news(`${q.n} เป็นเพื่อนกับคุณแล้ว`); } } if (!q) { if (!f) this.say(o, { t: 'bye' }); return; } o.ok = true; q.n = cleanName(d.n) || q.n; q.f = this.face(d.f) || q.f; q.t = Date.now() / 1000 | 0; o.st = this.clean(d.st); if (!o.hied) this.greet(code, o); this.save(); return; }
    if (d.t === 'req') { if (!FTOK.test(d.k)) return; if (f) { f.k = d.k; this.greet(code, o); this.save(); return; } const w = this.out.find((q) => q.c === code); if (w) { this.add_(code, w.k < d.k ? w.k : d.k, d.n, d.f); this.greet(code, o); this.news(`${cleanName(d.n) || 'เพื่อน'} เป็นเพื่อนกับคุณแล้ว`); return; } this.ask(code, d); return; }
    if (d.t === 'bye') { const n = this.list.length + this.out.length; this.list = this.list.filter((q) => q.c !== code); this.out = this.out.filter((q) => q.c !== code); if (n !== this.list.length + this.out.length) this.save(); return; }
    if (!f || !o.ok) return; if (d.t === 'st') { o.st = this.clean(d.st); f.n = cleanName(d.n) || f.n; this.page(); this.badge(); } else if (d.t === 'inv') this.invited(f, d);
  },
  ask(code, d) { // somebody wants to be friends
    if (this.no.includes(code) || code === this.me || !FCODE.test(code) || !FTOK.test(d.k)) return; const n = cleanName(d.n) || 'ผู้เล่น', q = this.inq.find((x) => x.c === code); if (q) { q.k = d.k; q.n = n; return this.save(); } if (this.inq.length >= 20) return; this.inq.push({ c: code, k: d.k, n, f: this.face(d.f), t: 0 }); this.save(); this.news(`${n} ขอเป็นเพื่อน`); this.start(); },
  clean(s) { if (!s || typeof s !== 'object') return { s: 'menu', r: null }; const r = s.r && /^([1-9]|c[a-z0-9]{6})$/.test(s.r.id) ? { id: s.r.id, lock: !!s.r.lock, n: clamp(s.r.n | 0, 1, 5), mx: clamp(s.r.mx | 0, 2, 5), rn: cleanRoom(s.r.rn) } : null; return { s: s.s === 'play' || s.s === 'room' ? s.s : 'menu', r }; },
  status() { const s = state === 'play' ? 'play' : NET.role ? 'room' : 'menu'; let r = null; if (NET.role === 'host') { const i = NET.info(); if (i.ok) r = { id: NET.id, lock: i.lock, n: i.n, mx: i.mx, rn: i.rn }; } else if (NET.role === 'client' && NET.id.length === 1 && state !== 'play' && NET.players.length < NET.mx) r = { id: NET.id, lock: NET.lock, n: NET.players.length, mx: NET.mx, rn: NET.rn }; return { s, r }; },
  on: (c) => { const o = FR.at.get(c); return o && o.ok && o.c.open ? o : null; },
  beat() {
    const now = performance.now(); for (const [c, o] of [...this.at]) { o.n = Math.max(0, o.n - 60); if (o.c.open && now - o.seen > 40000 || !o.c.open && now - o.t > 12000 || !o.ok && now - o.t > 90000) { this.at.delete(c); try { o.c.close(); } catch (e) {} this.page(); this.badge(); } }
    if (this.st !== 'on') return; const s = this.status(), k = JSON.stringify([s, PREF.name]), send = k !== this.sent; this.sent = k; this.hb = (this.hb || 0) + 1; for (const q of this.list) { const o = this.on(q.c); if (o) { if (send) this.say(o, { t: 'st', st: s, n: LOBBY.name() }); else if (this.hb % 5 === 0) this.say(o, { t: 'h' }); } } if (this.hb % 30 === 0 && !document.hidden) for (const q of [...this.list, ...this.out]) if (q.c && !this.at.has(q.c)) this.dial(q.c); if (this.invs && Date.now() > this.invs.till) this.pop(null);
  },
  // ---- what the player does
  add(text) { const m = String(text).toLowerCase().match(/#f([a-z0-9]{8})/), c = m ? m[1] : String(text).toLowerCase().replace(/[^a-z0-9]/g, ''); if (!FCODE.test(c)) return this.note('รหัสเพื่อนมี 8 ตัว ลองดูอีกครั้ง'); if (c === this.me) return this.note('นี่คือรหัสของคุณเอง ส่งให้เพื่อนได้เลย'); if (this.list.some((q) => q.c === c)) return this.note('เป็นเพื่อนกันอยู่แล้ว'); if (this.inq.some((q) => q.c === c)) return this.yes(c); if (this.list.length >= FMAX) return this.note('รายชื่อเพื่อนเต็มแล้ว');
    if (!this.out.some((q) => q.c === c)) this.out = [...this.out, { c, k: this.word(16), n: '', f: '', t: 0 }].slice(-20); this.no = this.no.filter((x) => x !== c); this.save(); this.start(); const o = this.at.get(c); if (o && o.c.open) this.greet(c, o); else this.dial(c); this.note('ส่งคำขอแล้ว ถ้าเพื่อนยังไม่ออนไลน์ เกมจะส่งให้เองตอนที่ออนไลน์พร้อมกัน', true); return true; },
  yes(c) { const q = this.inq.find((x) => x.c === c); if (!q) return; this.add_(q.c, q.k, q.n, q.f); this.start(); const o = this.at.get(c); if (o && o.c.open) { this.greet(c, o); } else this.dial(c); this.note(''); },
  nope(c) { this.inq = this.inq.filter((q) => q.c !== c); this.no = [...this.no, c].slice(-60); this.save(); },
  drop(c) { const o = this.at.get(c); if (o) { this.say(o, { t: 'bye' }); setTimeout(() => { try { o.c.close(); } catch (e) {} }, 500); } this.list = this.list.filter((q) => q.c !== c); this.out = this.out.filter((q) => q.c !== c); this.save(); },
  meet(id, name) { // ask somebody in the same room, without needing their code
    if (this.told > performance.now()) return; this.told = performance.now() + 2500; const k = this.word(16); this.out = [...this.out.filter((q) => q.c || q.n !== name), { c: null, k, n: cleanName(name), f: '', t: 0 }].slice(-20); this.save(); this.start(); const m = { t: 'fr', to: id, c: this.me, n: LOBBY.name(), k }; if (NET.role === 'host') NET.raw(NET.conns.get(id), m); else NET.raw(NET.up, m); UI.note(`ส่งคำขอเป็นเพื่อนให้ ${name} แล้ว`); },
  async invite(c) { const q = this.list.find((x) => x.c === c); if (!q || !this.on(c)) return; if (!NET.role) { initSound(); const n = LOBBY.name(); await LOBBY.run('กำลังเปิดห้อง', () => NET.host(n, { priv: 'fr' })); if (NET.role !== 'host') return; } const o = this.on(c); if (!o) return; this.say(o, { t: 'inv', id: NET.id, key: NET.key, rn: NET.rn }); this.sentInv.set(c, Date.now() + 10000); setTimeout(() => this.page(), 10100); this.page(); UI.note(`ชวน ${q.n} แล้ว`); },
  invited(f, d) { if (!/^([1-9]|c[a-z0-9]{6})$/.test(d.id) || !/^[a-z0-9]{0,4}$/.test(d.key || '')) return; if (f.mute > Date.now()) return; f.mute = Date.now() + 5000; this.pop({ c: f.c, n: f.n, f: f.f, id: d.id, key: d.key || '', rn: cleanRoom(d.rn), till: Date.now() + 45000 }); sfx('note.bell', null, .5, 1); if (state === 'play') UI.toast(`${f.n} ชวนคุณเข้าห้อง`); },
  pop(v) { this.invs = v; this.popUI(); },
  popUI() { const v = this.invs, on = !!v && state === 'menu'; show($('frp'), on); if (on) { $('frt').textContent = `${v.n} ชวนคุณเข้าห้อง`; $('frr').textContent = v.rn; } },
  go(id, key, lock) { // into a friend's room, from wherever we are now
    if (state !== 'menu' || NET.role && NET.id === id) return; const run = (pw) => { if (NET.role) NET.quit(); initSound(); const n = LOBBY.name(); LOBBY.run('กำลังเข้าห้องเพื่อน', () => NET.enter(id, key, n, null, pw)); }; if (lock && !key) LOBBY.askPw(run); else run(''); },
  news(s) { this.note(''); if (state === 'play') UI.toast(s); else UI.note(s); sfx('random.orb', null, .5, 1.3); },
  note(s, good) { const e = $('frm'); e.textContent = s || ''; e.className = good ? 'good' : 'warn'; show(e, !!s); },
  link() { return NET.site() + '#f' + this.me; },
  async share() { const url = this.link(), t = `รหัสเพื่อนของฉันใน Dead by Daycraft คือ ${this.show(this.me)}`; if (navigator.share) try { await navigator.share({ title: 'Dead by Daycraft', text: LANG.t(t), url }); return; } catch (e) { if (e.name === 'AbortError') return; } this.copy(url); },
  async copy(s) { try { await navigator.clipboard.writeText(s); this.note('คัดลอกแล้ว', true); } catch (e) { this.note(s, true); } },
  // ---- on screen
  badge() { const b = $('frb'); if (!b) return; const n = this.inq.length, on = this.list.filter((q) => this.on(q.c)).length, e = $('frc'); e.textContent = n || on || ''; e.className = n ? 'new' : on ? 'on' : 'hide'; b.setAttribute('aria-label', n ? `เพื่อน มีคำขอใหม่ ${n}` : `เพื่อน ออนไลน์ ${on}`); const t = $('tbq'); t.textContent = n || ''; show(t, !!n); },
  row(q, sub, btns, cls) { const d = document.createElement('div'), i = document.createElement('img'), s = document.createElement('span'), b = document.createElement('b'), m = document.createElement('small'); d.className = 'frw ' + (cls || ''); i.alt = ''; i.className = 'px'; i.src = q.f || SKIN.get('b1').face; b.textContent = q.n || (q.c ? this.show(q.c) : 'ผู้เล่น'); m.textContent = sub; s.append(b, m); d.append(i, s); for (const [t, f, c, off] of btns) { const e = document.createElement('button'); e.className = 'pl ' + (c || ''); e.textContent = t; e.disabled = !!off; e.onclick = () => f(e); d.append(e); } return d; },
  page() {
    if ($('shRoom').classList.contains('hide') || LOBBY.tab !== 'f' || !SKIN.has('b1')) return; $('frx').textContent = this.show(this.me); $('frz').textContent = { on: '', try: 'กำลังเชื่อมต่อ', taken: 'เปิดเกมอยู่อีกหน้าต่างหนึ่ง ปิดหน้านั้นก่อนแล้วรอสักครู่', off: 'ต่อระบบเพื่อนไม่ได้ จะลองใหม่ให้เอง' }[this.st] || ''; const L = $('frl'), top = L.parentNode.scrollTop, O = []; const h = (t) => { const e = document.createElement('h3'); e.textContent = t; O.push(e); };
    if (this.inq.length) { h('คำขอเป็นเพื่อน'); for (const q of this.inq) O.push(this.row(q, 'อยากเป็นเพื่อนกับคุณ', [['รับ', () => this.yes(q.c), 'ok'], ['ไม่รับ', () => this.nope(q.c)]], 'new')); }
    const F = this.list.map((q) => ({ q, o: this.on(q.c) })).sort((a, b) => !!b.o - !!a.o || a.q.n.localeCompare(b.q.n)); if (F.length) h(`เพื่อน ${F.length}/${FMAX}`);
    for (const { q, o } of F) { const s = o && o.st, B = []; let sub = 'ออฟไลน์'; if (o) { sub = s && s.s === 'play' ? 'กำลังเล่น' : s && s.s === 'room' ? 'อยู่ในห้อง' : 'ออนไลน์'; const same = NET.role && s && s.r && s.r.id === NET.id; if (same) sub = 'อยู่ห้องเดียวกับคุณ'; else { if (s && s.r) B.push([`เข้าห้อง ${s.r.n}/${s.r.mx}`, () => this.go(s.r.id, '', s.r.lock), 'ok', LOBBY.wait]); const w = (this.sentInv.get(q.c) || 0) > Date.now(), full = NET.role && NET.players.length >= NET.mx; B.push([w ? 'ชวนแล้ว' : 'ชวน', () => this.invite(q.c), '', w || full || LOBBY.wait]); } } B.push([this.sure === q.c ? 'ลบเลย' : 'ลบ', () => { if (this.sure === q.c) { this.sure = null; this.drop(q.c); } else { this.sure = q.c; this.page(); setTimeout(() => { if (this.sure === q.c) { this.sure = null; this.page(); } }, 3000); } }, this.sure === q.c ? 'bad' : 'dim']); O.push(this.row(q, sub, B, o ? 'on' : 'off')); }
    if (this.out.length) { h('คำขอที่ส่งไป'); for (const q of this.out) O.push(this.row(q, 'รอเพื่อนตอบรับ', [['ยกเลิก', () => { this.out = this.out.filter((x) => x.k !== q.k); this.save(); }, 'dim']], 'off')); }
    if (!O.length) { const p = document.createElement('p'); p.textContent = 'ยังไม่มีเพื่อน ส่งรหัสของคุณให้เพื่อน หรือใส่รหัสของเพื่อนด้านบน'; O.push(p); } L.replaceChildren(...O); L.parentNode.scrollTop = top;
  },
};
addEventListener('pagehide', (e) => { if (!e.persisted && FR.peer) try { FR.peer.destroy(); } catch (x) {} });
