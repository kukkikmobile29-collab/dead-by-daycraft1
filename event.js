// The New Year event. Everybody has rockets of their own hidden on the map; each one lit is a star when the match is over, and stars are traded for models.
// Daily jobs and a visit calendar bring stars too. It opens by itself at midnight and closes two weeks later.
const EV = {
  N: 8, ALL: 4, WIN: 3, R: 1.35,
  IT: { // price, where it is worn, what it is, how it moves
    party_hat: ['หมวกปาร์ตี้เที่ยงคืน', 100, 'สวมหัว', 'กรวยฟอยล์ดำแดงคาดทอง ติดดาวนูน พู่ทองฟูบนยอด', 'พู่แกว่ง, เด้ง'],
    glasses_2027: ['แว่น 2027', 120, 'สวมหน้า', 'ตัวเลขทองกลิตเตอร์ เลข 0 เป็นเลนส์แดง มีลูกไฟกระจายด้านบน', 'ส่ายเบา ๆ, เด้งขึ้น'],
    red_lantern: ['โคมแดงรับปีใหม่', 160, 'สะพายหลัง', 'โคมกระดาษโครงไผ่ลายดอกไม้ทอง ห้อยลูกปัดหยกกับพู่แดง', 'แกว่ง, เหวี่ยงแรง'],
    rocket_pack: ['พลุจรวดสะพายหลัง', 200, 'สะพายหลัง', 'พลุสามลูกมัดเชือกผูกโบ ชนวนติดไฟแล้ว', 'ชนวนลุก, ยิงขึ้นฟ้า'],
    goat_horns: ['เขาแพะทองปีมะแม', 260, 'สวมหัว', 'เขาม้วนทองเป็นปล้อง ฐานฝังพลอยแดง มีหูกับสร้อยกระดิ่ง', 'ยืนนิ่ง, กระดิกหู'],
    midnight_clock: ['นาฬิกาเที่ยงคืนต้องสาป', 350, 'สะพายหลัง', 'หน้าปัดเก่าร้าว ขอบเฟือง กะโหลกมีเขาเฝ้าอยู่ด้านบน', 'เข็มเดิน ลูกตุ้มแกว่ง, ตีเที่ยงคืน'],
    ember_wings: ['ปีกอัคคีรุ่งอรุณ', 500, 'สะพายหลัง', 'ขนปีกทองไล่เป็นแดงเพลิง เปลวไฟลุกตามขอบปีก รางวัลใหญ่ของปีใหม่', 'กางปีก, กระพือ, หุบปีก'],
  },
  OLD: { // from the Christmas hunt: whoever has them keeps them
    santa_hat: ['หมวกซานต้า', 100, 'สวมหัว', 'ผ้าสักหลาดมีรอยกรงเล็บเย็บปิดไว้ ขอบขนฟู กระดิ่งทอง', 'ปลายหมวกแกว่ง, เด้ง'],
    blood_knit_scarf: ['ผ้าพันคอไหมพรม', 120, 'พันคอ', 'ถักลายหัวกะโหลกกับตะขอ ชายผ้ามีพู่', 'หายใจ, ปลิวลม'],
    gingerbread_outlaw: ['คุกกี้ขิง The Outlaw', 140, 'สะพายหลัง', 'คุกกี้ขิงแต่งไอซิ่ง สวมหมวกคาวบอย ถือปืนลูกกวาด มือโดนกัดไปข้างหนึ่ง', 'ยืนนิ่ง, โบกมือ, ชักปืนไว'],
    reindeer_antlers: ['เขากวางเรนเดียร์', 150, 'สวมหัว', 'เขาพันสายไฟคริสต์มาส มีหู จมูกแดง และกระดิ่ง', 'ยืนนิ่ง, กระดิกหู'],
    hook_lantern: ['โคมไฟตะขอสังเวย', 180, 'สะพายหลัง', 'โคมเหล็กมีเทียนข้างใน หิมะเกาะหลังคา แขวนอยู่กับตะขอ', 'ไฟวูบไหว, แกว่ง'],
    candy_cane_hook: ['ตะขอลูกกวาด', 200, 'สะพายหลัง', 'ไม้เท้าลูกกวาดเหลาปลายจนคม ด้ามพันหนัง ผูกโบ', 'ยืนนิ่ง, ฟาด'],
    frost_crown: ['มงกุฎน้ำแข็ง', 220, 'สวมหัว', 'ผลึกน้ำแข็งงอกจากวงทองสลักลาย ประดับพลอยสีน้ำเงิน', 'ยืนนิ่ง, น้ำแข็งงอก'],
    campfire_snow_globe: ['ลูกแก้วหิมะ', 250, 'สะพายหลัง', 'ลานกองไฟ ต้นสน และตะขอ อยู่ในแก้วที่หิมะตกตลอด', 'หิมะหมุน, เขย่า'],
    cursed_gift_sack: ['ถุงของขวัญต้องสาป', 280, 'สะพายหลัง', 'ถุงผ้าปะชุน มีหมีตาเดียวโผล่มากับกล่องของขวัญ บางทีก็ดิ้นเอง', 'หายใจ, ดิ้น'],
    skull_wreath: ['พวงหรีดกะโหลก', 320, 'สะพายหลัง', 'พวงสนล้อมกะโหลกตาไฟ เทียนแดงสามเล่ม ตะขอ และโบ', 'ยืนนิ่ง, ฟันกระทบ'],
    mire_maw_plush: ['ตุ๊กตากบ Mire Maw', 350, 'สะพายหลัง', 'ตุ๊กตาผ้าเย็บมือ ใส่หมวกซานต้า', '7 ท่า รวมท่าหันหัวหลอน'],
    generator_tree: ['ต้นคริสต์มาสเครื่องปั่นไฟ', 380, 'สะพายหลัง', 'ต้นสนประดับไฟตั้งบนเครื่องปั่นไฟเก่า ลูกสูบขยับได้จริง', 'เครื่องเดิน, ติดเครื่อง'],
    krampus_mask: ['หน้ากากแครมปัส', 420, 'สวมหน้า', 'หน้าไม้แกะสลัก เขาโค้ง เขี้ยวยาว ลิ้นห้อย ขนรอบหน้า', 'ยืนนิ่ง, หัวเราะ'],
    frost_wings: ['ปีกน้ำแข็งนิรันดร์', 500, 'สะพายหลัง', 'ปีกจากใบน้ำแข็งเรียงสามชั้น มีหัวใจพลอยตรงกลาง รางวัลใหญ่ของกิจกรรม', 'กางปีก, กระพือ, หุบปีก'],
  },
  def(k) { return this.IT[k] || this.OLD[k]; },
  // small jobs for the day: how many, stars, words. One is for survivors, one for killers
  MS: {
    play: [2, 10, 'เล่นจบ 2 แมตช์'], win: [1, 15, 'ชนะ 1 แมตช์'], gens: [2, 15, 'ฝั่งเซอร์ ปั่นไฟเสร็จ 2 เครื่อง'], saves: [2, 15, 'ฝั่งเซอร์ ช่วยเพื่อน 2 ครั้ง'], out: [1, 15, 'ฝั่งเซอร์ หนีรอด 1 ครั้ง'], hits: [6, 15, 'ฝั่ง Killer โจมตีโดน 6 ครั้ง'], hooks: [3, 15, 'ฝั่ง Killer แขวนตะขอ 3 ครั้ง'], downs: [4, 15, 'ฝั่ง Killer ทำให้ล้ม 4 ครั้ง'], rocket: [12, 10, 'จุดพลุในแมตช์ 12 ลูก'], sky: [10, 10, 'ยิงพลุบนฟ้า 10 ลูก'],
  },
  DAYS: [10, 15, 'gold', 20, 25, 30, 100], // what each visit brings
  bal: 0, own: [], sel: 'santa_hat', m: {}, gm: null, id: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]),
  init() {
    const num = (k) => { const n = store.get(k, 0); return Number.isFinite(n) ? clamp(Math.floor(n), 0, 9999) : 0; }, o = store.get('evo', []); this.bal = num('nyb'); const g = num('evb'); if (g) { this.bal = Math.min(9999, this.bal + g); store.set('evb', 0); store.set('nyb', this.bal); } // gifts that were left become stars
    this.own = (Array.isArray(o) ? o : []).filter((k) => typeof k === 'string' && (Object.hasOwn(this.IT, k) || Object.hasOwn(this.OLD, k))); const c = store.get('nyc', {}), m = store.get('nym', {}); this.ci = { n: clamp(c && c.n | 0, 0, 7), d: c && c.d | 0 }; this.ms = m && typeof m.p === 'object' && m.p && Array.isArray(m.c) ? { d: m.d | 0, p: m.p, c: m.c } : { d: 0, p: {}, c: [] }; this.sel = Object.keys(this.IT).find((k) => !this.own.includes(k)) || 'ember_wings'; YE.init(); this.badge();
  },
  save() { store.set('nyb', this.bal); store.set('evo', this.own); store.set('nyc', this.ci); store.set('nym', this.ms); this.badge(); },
  next() { return Object.keys(this.IT).filter((k) => !this.own.includes(k)); },
  jobs() { const d = YE.day(), a = ['gens', 'saves', 'out'], b = ['hits', 'hooks', 'downs'], c = ['rocket', 'win', 'sky']; if (this.ms.d !== d) this.ms = { d, p: {}, c: [] }; return ['play', a[d % 3], b[(d + (d / 3 | 0)) % 3], c[(d + 1) % 3]]; },
  note(k, n) { if (!YE.on() || !n || !this.jobs().includes(k)) return; const [N] = this.MS[k], p = this.ms.p[k] | 0; if (p >= N) return; this.ms.p[k] = Math.min(N, p + n); this.save(); if (p + n >= N) UI.toast(`ภารกิจสำเร็จ ${this.MS[k][2]}`, 'good'); },
  ready() { return this.jobs().filter((k) => (this.ms.p[k] | 0) >= this.MS[k][0] && !this.ms.c.includes(k)); },
  gold() { return this.ci.n >= 3; }, visit() { return YE.on() && this.ci.n < 7 && this.ci.d !== YE.day(); },
  badge() { const b = $('evn'); if (!b) return; const w = YE.phase() === 'wait', can = !w && (this.next().some((k) => this.IT[k][1] <= this.bal) || YE.on() && (this.visit() || this.ready().length > 0)); b.textContent = w ? YE.hms() : this.bal; $('evq2').textContent = w ? '2027 ใน' : 'ปีใหม่'; $('evb').classList.toggle('can', can); $('evb').setAttribute('aria-label', w ? 'กิจกรรมปีใหม่ เปิดเที่ยงคืน' : `กิจกรรมปีใหม่ มีดาว ${this.bal} ดวง`); },
  clock() { if (YE.phase() !== 'wait') return; const t = YE.hms(); $('evn').textContent = t; $('nyw').textContent = t; },
  // ---- worn things. An id anybody may send in a room, so only known names count
  ok: (a) => typeof a === 'string' && a.startsWith('ev_') && !!EV.def(a.slice(3)) && Object.hasOwn({ ...EV.IT, ...EV.OLD }, a.slice(3)),
  worn(a) { const k = a.slice(3), q = this.m[k]; if (q) return q.m ? q : null; const o = this.m[k] = {}; getJS(`ev_${k}.js`).then(async () => { const d = window.EVM[k], [u, img] = await Promise.all([unpackModel(d), loadImg(d.tex)]); o.tex = tex2D(img, false, true); o.m = new Model(u); }).catch(() => { setTimeout(() => { if (!o.m) delete this.m[k]; }, 4000); }); return null; },
  // ---- in a match
  hide() { // spots everybody can walk to, spread over the whole map
    G.ev = { L: [], n: 0 }; if (!YE.on()) return this.hud(); if (G.client) buildNav(); const s0 = nearCell(G.me.x, G.me.z, G.me.y); if (s0 < 0) return; const S = new Uint8Array(NAV.h.length), Q_ = [s0], C_ = []; S[s0] = 1; const K = []; for (const p of [...props.gens, ...props.hooks, ...props.lockers, ...props.pallets, ...props.windows]) K.push(p);
    for (let i = 0; i < Q_.length; i++) { const c = Q_[i], x = cx_(c) + .5, z = cz_(c) + .5; let w = 0; for (let d = 0; d < 8; d++) { const j = NAV.nb[c * 8 + d]; if (j >= 0) { w++; if (!S[j]) { S[j] = 1; Q_.push(j); } } } const l = NAV.link.get(c); if (l && !S[l.to]) { S[l.to] = 1; Q_.push(l.to); } if (w > 5 && !SW.isW(x, z) && Math.abs(z - 90) < 74 && K.every((p) => Math.hypot(p.x - x, p.z - z) > 2.2) && Math.hypot(G.me.x - x, G.me.z - z) > 11) C_.push(c); }
    for (let gap = 26; gap > 5 && G.ev.L.length < this.N; gap -= 3) for (let i = 0; i < 500 && G.ev.L.length < this.N && C_.length; i++) { const c = C_[Math.random() * C_.length | 0], x = cx_(c) + .5, z = cz_(c) + .5; if (G.ev.L.every((g) => Math.hypot(g.x - x, g.z - z) > gap)) G.ev.L.push({ x, y: NAV.h[c], z, k: G.ev.L.length % 4, a: Math.random() * 6 }); }
    this.hud();
  },
  hud() { const e = G && G.ev; show($('evh'), !!(e && e.L.length)); if (e) $('evt').textContent = `${e.n}/${e.L.length}`; },
  tick() {
    const e = G.ev; if (!e || G.over || state !== 'play') return; const a = G.me; if (!alive(a) || ['locker', 'hooked', 'carried', 'mori', 'dead', 'out'].includes(a.mode)) return;
    for (const g of e.L) if (!g.got && Math.abs(g.y - a.y) < 1.7 && Math.hypot(g.x - a.x, g.z - a.z) < this.R) { g.got = 1; e.n++; const p = .8 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][Math.min(7, e.n - 1)] / 12); sfx('note.chime', null, .5, p); sfx('note.bell', null, .3, p); sfx('random.orb', null, .35, 1.1); const P_ = this.C[g.k]; FW.up(['peony', 'ring', 'star', 'palm'][g.k], g.x + rnd(-2, 2), g.y + rnd(19, 24), g.z + rnd(-2, 2), g.x, g.y + 1, g.z, .7); burst(16, g.x, g.y + .8, g.z, { k: 'white', c: P_[0], g: 6, life: .8, s: .06, v0: .6, v1: 2.6, u0: 1.5, u1: 4 }); burst(10, g.x, g.y + .8, g.z, { k: 'white', c: P_[1], g: 6, life: .9, s: .05, v0: .4, v1: 2.2, u0: 2, u1: 4.4 });
      UI.toast(e.n === e.L.length ? `จุดพลุครบแล้ว! โบนัส +${this.ALL}` : `จุดพลุ ${e.n}/${e.L.length}`, 'good'); if (e.n === e.L.length) setTimeout(() => sfx('random.levelup', null, .6, 1.2), 250); this.hud(); }
  },
  C: [[[.86, .14, .16], [1, .82, .36]], [[.14, .56, .28], [.95, .93, .9]], [[.2, .4, .85], [.85, .92, 1]], [[.62, .2, .7], [1, .82, .36]]],
  rocket(i) { const S = new Shape(['g']), c = ['paper0', 'paper1', 'paper2', 'paper3'][i], P = [[-.0, 0, 0]]; void P; S.on('g'); // a paper rocket on a stick, set in the ground
    S.tube([[0, -1, 1.7], [0, 8, 1.7], [0, 15, 1.7]], { r: .36, n: 6, seg: 3, e: 4, cell: 'bark' }); S.grid(18, 6, (u, v) => { const a = (u >= 1 ? 0 : u) * 6.2832; return [Math.cos(a) * 1.75, 6 + v * 9, Math.sin(a) * 1.75]; }, { cell: c, wrap: true, rep: [2, 1] }); for (const y of [6.2, 14.8]) S.ring(0, y, 0, 1.8, 1.8, .26, { cell: 'gold', m: 14, seg: 18 });
    S.grid(18, 8, (u, v) => { const a = (u >= 1 ? 0 : u) * 6.2832, q = 2.35 * (1 - v) ** .8; return [Math.cos(a) * q, 14.9 + v * 5.6 - (v ? 0 : .3), Math.sin(a) * q]; }, { cell: 'rib' + i, wrap: true }); S.blob([0, 20.6, 0], .42, { nu: 9, nv: 7, cell: 'gold' }); for (let k = 0; k < 3; k++) { const a = k * 2.094 + .5, x = Math.cos(a), z = Math.sin(a); for (const o of [-.1, .1]) S.grid(2, 2, (u, v) => [x * (1.7 + u * 2 * (1 - v * .75)) - z * o, 4.6 + v * 5 - u * 1.2 * (1 - v), z * (1.7 + u * 2 * (1 - v * .75)) + x * o], { cell: 'gold', dir: [-z * o, 0, x * o] }); }
    S.tube([[0, 6, 0], [.4, 4.6, -.4], [-.3, 3.6, -.9], [.4, 2.7, -1.2]], { r: .17, n: 5, seg: 8, cell: 'leather' }); return S.done(); },
  draw() { // the light above them shows over walls
    const e = G.ev; if (!e || !e.L.length) return; if (!this.gm) this.gm = [0, 1, 2, 3].map((i) => this.rocket(i));
    for (const g of e.L) if (!g.got && seen(g.x, g.z, 1)) drawModel(this.gm[g.k], ART.tex(), this.id, g.x, g.y, g.z, g.a, { lt: [1.2, 1.12, 1.0] });
  },
  fx(dt) {
    FW.step(dt); FW.draw(); const e = G.ev; if (!e) return; for (const g of e.L) { if (g.got) continue; const d = Math.hypot(g.x - cam.x, g.z - cam.z); if (d > 46 || !seen(g.x, g.z, 1)) continue; const c = this.C[g.k][1], f = clamp((46 - d) / 10, 0, 1), b = .8 + .2 * Math.sin(G.t * 2.2 + g.a); decal(g.x, g.y + .03, g.z, .95, .95, 0, 'glow', c, .5 * f); bill(g.x, g.y + .65, g.z, .95, 'glow', c, .3 * f * b); rope(g.x, g.y + .9, g.z, g.x, g.y + 8.5, g.z, .1, c, .2 * f * b); rope(g.x, g.y + .9, g.z, g.x, g.y + 7, g.z, .035, [1.3, 1.25, 1.1], .34 * f * b); if (d < 26 && Math.random() < dt * 2.5) burst(1, g.x + rnd(-.5, .5), g.y + rnd(.2, 1.3), g.z + rnd(-.5, .5), { k: 'glow', c, g: -.3, life: 1.2, s: .05 }); }
  },
  // ---- after a match. Leaving early leaves the gifts behind
  bank(win) { const e = G && G.ev; if (!e || e.paid || !e.L.length) return null; e.paid = 1; this.note('rocket', e.n); const all = e.L.length && e.n === e.L.length ? this.ALL : 0, w = win && e.n ? this.WIN : 0, sum = e.n + all + w; this.bal = Math.min(9999, this.bal + sum); this.save(); return { n: e.n, all, w, sum }; },
  end(win) { const S = { ...G.stats, ...(G.me.st || {}) }; this.note('play', 1); if (win) this.note('win', 1); if (G.role === 'killer') for (const k of ['hits', 'hooks', 'downs']) this.note(k, S[k] | 0); else { this.note('gens', S.gens | 0); this.note('saves', S.saves | 0); if (G.me.mode === 'out') this.note('out', 1); }
    const r = this.bank(win), b = $('evr'); show(b, !!r); if (!r) return; const parts = [`จุดพลุ ${r.n}`]; if (r.all) parts.push(`ครบทุกลูก +${r.all}`); if (r.w) parts.push(`ชนะ +${r.w}`); $('evs').textContent = parts.join('  '); $('evq').textContent = '+' + r.sum; const k = this.next().sort((a, c) => this.IT[a][1] - this.IT[c][1]).find((x) => this.IT[x][1] > this.bal), can = this.next().some((x) => this.IT[x][1] <= this.bal); $('evx').textContent = can ? 'มีของให้แลกแล้ว' : k ? `อีก ${this.IT[k][1] - this.bal} ดาวแลก${this.IT[k][0]}ได้` : 'แลกครบทุกชิ้นแล้ว'; },
  // ---- the page
  f: 0, v: 0, sure: null, tab: 'shop', open() { show($('shEv'), true); this.sure = null; this.f = 0; this.tab = YE.on() && this.visit() ? 'days' : 'shop'; this.past = false; this.page(); clearInterval(this.spin); const slow = matchMedia('(prefers-reduced-motion: reduce)').matches; this.spin = setInterval(() => { if ($('shEv').classList.contains('hide')) return clearInterval(this.spin); if (this.drag) return; if (Math.abs(this.v) > .02) { this.f += this.v; this.v *= .86; } else if (!slow) this.f += .5; this.turn(); }, 66); },
  close() { show($('shEv'), false); clearInterval(this.spin); },
  turn() { if ($('evv').style.backgroundSize) return; const i = ((Math.round(this.f) % 24) + 24) % 24; $('evv').style.backgroundPosition = `${i % 6 * 20}% ${(i / 6 | 0) * 100 / 3}%`; },
  url: (f) => f + (VQ ? '?' + VQ : ''),
  page() {
    const ph = YE.phase(), mine = this.own.filter((k) => this.OLD[k]), wait = ph === 'wait' && !this.past, T_ = { shop: 'ของรางวัล', jobs: 'ภารกิจวันนี้', days: 'เช็คอิน', sky: 'ยิงพลุ' }; if (ph !== 'on') this.tab = 'shop'; $('evc').textContent = this.bal; show($('evwt'), wait); show($('evp'), !wait && this.tab === 'shop'); show($('evjb'), !wait && this.tab === 'jobs'); show($('evdy'), !wait && this.tab === 'days'); show($('evtb'), ph === 'on');
    { const B = $('evtb'); B.textContent = ''; for (const t in T_) { const b = document.createElement('button'); b.className = 'pl'; b.textContent = T_[t]; b.setAttribute('aria-pressed', t === this.tab); if (t === 'jobs' && this.ready().length || t === 'days' && this.visit()) b.classList.add('dot'); b.onclick = () => { if (t === 'sky') { this.close(); return FW.sky(true); } this.tab = t; this.page(); }; B.append(b); } }
    if (wait) return this.waiting(mine); if (this.tab === 'jobs') return this.pageJobs(); if (this.tab === 'days') return this.pageDays();
    const list = [...(ph === 'wait' ? [] : Object.keys(this.IT)), ...mine]; if (!list.includes(this.sel)) this.sel = list[0];
    const g = $('evg'); g.textContent = ''; for (const k of list) { const [n, p] = this.def(k), own = this.own.includes(k), b = document.createElement('button'), i = document.createElement('img'), t = document.createElement('b'), s = document.createElement('span'); b.className = 'evk' + (own ? ' own' : p <= this.bal ? ' can' : ''); b.setAttribute('aria-pressed', k === this.sel); i.alt = ''; i.src = this.url(`evs_${k}.webp`); t.textContent = n; if (own) s.textContent = 'ได้แล้ว'; else { const c = document.createElement('i'); c.className = 'ic'; s.append(c, String(p)); } b.append(i, t, s); b.onclick = () => { if (this.sel !== k) { this.sel = k; this.sure = null; this.f = 0; this.v = 0; this.page(); } }; g.append(b); }
    const k = this.sel, [n, p, w, d, a] = this.def(k), own = this.own.includes(k), v = $('evv'); const u = this.url(`ev_${k}.webp`), I = new Image(), put = () => { if (this.sel !== k) return; v.style.backgroundImage = `url(${u})`; v.style.backgroundSize = ''; this.turn(); }; I.src = u; if (I.complete) put(); else { v.style.backgroundImage = `url(${this.url(`evs_${k}.webp`)})`; v.style.backgroundSize = '100% 100%'; I.onload = put; } $('evm').textContent = n; $('evd').textContent = d; $('eva').textContent = `ท่าขยับ: ${a}`;
    const B = $('evz'), D_ = $('evl'), W_ = $('evw'); show(B, !own); show(D_, own); show(W_, own); if (own) { D_.href = this.url(`gifts/${k}.bbmodel`); D_.download = k + '.bbmodel'; const on = PREF.acc === 'ev_' + k; W_.textContent = on ? 'ถอดออก' : w + 'ในเกม'; W_.setAttribute('aria-pressed', on); W_.onclick = () => { PREF.acc = on ? 'none' : 'ev_' + k; applyPref(); if (NET.role) NET.outfit(); this.page(); }; }
    else { const less = p - this.bal; B.disabled = less > 0; B.textContent = less > 0 ? `ขาดอีก ${less} ดาว` : this.sure === k ? 'แตะอีกครั้งเพื่อยืนยัน' : `แลกด้วย ${p} ดาว`; B.onclick = () => { if (this.bal < p || this.own.includes(k)) return; if (this.sure !== k) { this.sure = k; return this.page(); } this.sure = null; this.bal -= p; this.own.push(k); this.save(); sfx('random.levelup', null, .7, 1); sfx('note.chime', null, .5, 1.2); this.page(); drawLobbyUI(); }; }
  },
  waiting(mine) {
    $('nyw').textContent = YE.hms(); const L = $('evpv'); if (!L.firstChild) for (const k in this.IT) { const i = document.createElement('img'); i.alt = this.IT[k][0]; i.src = this.url(`evs_${k}.webp`); L.append(i); } show($('evpa'), mine.length > 0); $('evpa').onclick = () => { this.past = true; this.page(); };
  },
  pageJobs() {
    const L = $('evjb'); L.textContent = ''; for (const k of this.jobs()) { const [N, st, t] = this.MS[k], p = Math.min(N, this.ms.p[k] | 0), got = this.ms.c.includes(k), r = document.createElement('div'), a = document.createElement('div'), n = document.createElement('b'), m = document.createElement('u'), f = document.createElement('i'), c = document.createElement('span'), b = document.createElement('button'), s = document.createElement('i'); r.className = 'jb' + (got ? ' got' : ''); n.textContent = t; f.style.width = p / N * 100 + '%'; m.append(f); c.textContent = `${p}/${N}`; a.append(n, m); s.className = 'ic'; b.className = 'pl'; b.disabled = got || p < N; if (got) b.textContent = 'รับแล้ว'; else b.append(s, '+' + st);
      b.setAttribute('aria-label', `รับ ${st} ดาว`); b.onclick = () => { if (this.ms.c.includes(k) || (this.ms.p[k] | 0) < N) return; this.ms.c.push(k); this.bal = Math.min(9999, this.bal + st); this.save(); sfx('random.levelup', null, .6, 1.1); sfx('note.chime', null, .4, 1.3); this.page(); }; r.append(a, c, b); L.append(r); }
    const q = document.createElement('p'); q.textContent = 'ภารกิจเปลี่ยนใหม่ทุกเที่ยงคืน'; L.append(q);
  },
  pageDays() {
    const L = $('evdy'); L.textContent = ''; const g = document.createElement('div'), v = this.visit(); this.DAYS.forEach((w, i) => { const c = document.createElement('div'), d = document.createElement('span'), m = document.createElement(w === 'gold' ? 'em' : 'i'), t = document.createElement('b'), got = i < this.ci.n; c.className = 'dy' + (got ? ' got' : v && i === this.ci.n ? ' now' : ''); d.textContent = `วันที่ ${i + 1}`; if (w !== 'gold') m.className = 'ic'; t.textContent = got ? 'ได้แล้ว' : w === 'gold' ? 'ชุดทอง' : '+' + w; c.append(d, m, t); g.append(c); }); L.append(g);
    const b = document.createElement('button'), p = document.createElement('p'); b.className = 'go'; b.disabled = !v; b.textContent = v ? 'รับของวันนี้' : this.ci.n > 6 ? 'รับครบแล้ว' : 'พรุ่งนี้มารับต่อ'; b.onclick = () => { if (!this.visit()) return; const w = this.DAYS[this.ci.n]; this.ci = { n: this.ci.n + 1, d: YE.day() }; if (w !== 'gold') this.bal = Math.min(9999, this.bal + w); this.save(); sfx('random.levelup', null, .7, 1); sfx('note.chime', null, .5, 1.2); if (w === 'gold') UI.toast('ได้ชุดทองของ Killer ทุกตัวแล้ว เลือกได้ในหน้าเลือก Killer', 'good'); this.page(); }; p.textContent = 'ไม่ต้องมาติดกันทุกวัน วันที่ 3 ได้ชุดทองของ Killer ทุกตัว'; L.append(b, p);
  },
};
