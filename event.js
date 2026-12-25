// The gift hunt. Everybody has gifts of their own hidden on the map; they are handed in when the match is over and traded for models.
const EV = {
  N: 8, ALL: 4, WIN: 3, R: 1.35,
  IT: { // price, where it is worn, what comes with it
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
  bal: 0, own: [], sel: 'santa_hat', m: {}, gm: null, id: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]),
  init() { const n = store.get('evb', 0), o = store.get('evo', []); this.bal = Number.isFinite(n) ? clamp(Math.floor(n), 0, 9999) : 0; this.own = (Array.isArray(o) ? o : []).filter((k) => Object.hasOwn(this.IT, k)); this.sel = Object.keys(this.IT).find((k) => !this.own.includes(k)) || 'mire_maw_plush'; this.badge(); },
  save() { store.set('evb', this.bal); store.set('evo', this.own); this.badge(); },
  next() { return Object.keys(this.IT).filter((k) => !this.own.includes(k)); },
  badge() { const b = $('evn'); if (!b) return; const L = this.next(), can = L.some((k) => this.IT[k][1] <= this.bal); b.textContent = this.bal; $('evb').classList.toggle('can', can); $('evb').setAttribute('aria-label', `กิจกรรมคริสต์มาส มีของขวัญ ${this.bal} กล่อง`); },
  // ---- worn things. An id anybody may send in a room, so only known names count
  ok: (a) => typeof a === 'string' && a.startsWith('ev_') && Object.hasOwn(EV.IT, a.slice(3)),
  worn(a) { const k = a.slice(3), q = this.m[k]; if (q) return q.m ? q : null; const o = this.m[k] = {}; getJS(`ev_${k}.js`).then(async () => { const d = window.EVM[k], [u, img] = await Promise.all([unpackModel(d), loadImg(d.tex)]); o.tex = tex2D(img, false, true); o.m = new Model(u); }).catch(() => { setTimeout(() => { if (!o.m) delete this.m[k]; }, 4000); }); return null; },
  // ---- in a match
  hide() { // spots everybody can walk to, spread over the whole map
    G.ev = { L: [], n: 0 }; if (G.client) buildNav(); const s0 = nearCell(G.me.x, G.me.z, G.me.y); if (s0 < 0) return; const S = new Uint8Array(NAV.h.length), Q_ = [s0], C_ = []; S[s0] = 1; const K = []; for (const p of [...props.gens, ...props.hooks, ...props.lockers, ...props.pallets, ...props.windows]) K.push(p);
    for (let i = 0; i < Q_.length; i++) { const c = Q_[i], x = cx_(c) + .5, z = cz_(c) + .5; let w = 0; for (let d = 0; d < 8; d++) { const j = NAV.nb[c * 8 + d]; if (j >= 0) { w++; if (!S[j]) { S[j] = 1; Q_.push(j); } } } const l = NAV.link.get(c); if (l && !S[l.to]) { S[l.to] = 1; Q_.push(l.to); } if (w > 5 && !SW.isW(x, z) && Math.abs(z - 90) < 74 && K.every((p) => Math.hypot(p.x - x, p.z - z) > 2.2) && Math.hypot(G.me.x - x, G.me.z - z) > 11) C_.push(c); }
    for (let gap = 26; gap > 5 && G.ev.L.length < this.N; gap -= 3) for (let i = 0; i < 500 && G.ev.L.length < this.N && C_.length; i++) { const c = C_[Math.random() * C_.length | 0], x = cx_(c) + .5, z = cz_(c) + .5; if (G.ev.L.every((g) => Math.hypot(g.x - x, g.z - z) > gap)) G.ev.L.push({ x, y: NAV.h[c], z, k: G.ev.L.length % 4, a: Math.random() * 6 }); }
    this.hud();
  },
  hud() { const e = G && G.ev; show($('evh'), !!(e && e.L.length)); if (e) $('evt').textContent = `${e.n}/${e.L.length}`; },
  tick() {
    const e = G.ev; if (!e || G.over || state !== 'play') return; const a = G.me; if (!alive(a) || ['locker', 'hooked', 'carried', 'mori', 'dead', 'out'].includes(a.mode)) return;
    for (const g of e.L) if (!g.got && Math.abs(g.y - a.y) < 1.7 && Math.hypot(g.x - a.x, g.z - a.z) < this.R) { g.got = 1; e.n++; const p = .8 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][Math.min(7, e.n - 1)] / 12); sfx('note.chime', null, .5, p); sfx('note.bell', null, .3, p); sfx('random.orb', null, .35, 1.1); const P_ = this.C[g.k]; burst(16, g.x, g.y + .8, g.z, { k: 'white', c: P_[0], g: 6, life: .8, s: .06, v0: .6, v1: 2.6, u0: 1.5, u1: 4 }); burst(10, g.x, g.y + .8, g.z, { k: 'white', c: P_[1], g: 6, life: .9, s: .05, v0: .4, v1: 2.2, u0: 2, u1: 4.4 });
      UI.toast(e.n === e.L.length ? `เก็บของขวัญครบแล้ว! โบนัส +${this.ALL}` : `เก็บของขวัญ ${e.n}/${e.L.length}`, 'good'); if (e.n === e.L.length) setTimeout(() => sfx('random.levelup', null, .6, 1.2), 250); this.hud(); }
  },
  C: [[[.86, .14, .16], [1, .82, .36]], [[.14, .56, .28], [.95, .93, .9]], [[.2, .4, .85], [.85, .92, 1]], [[.62, .2, .7], [1, .82, .36]]],
  draw() { // turning presents; the light above them shows over walls
    const e = G.ev; if (!e) return; if (!this.gm) this.gm = [0, 1, 2, 3].map((i) => { const S = new Shape(['g']); S.on('g'); OUTFIT.gift(S, 0, 5.4, 0, [4.4, 4, 4.4], i); return S.done(); });
    for (const g of e.L) if (!g.got && seen(g.x, g.z, 1)) drawModel(this.gm[g.k], ART.tex(), this.id, g.x, g.y + .28 + Math.sin(G.t * 2.2 + g.a) * .09, g.z, g.a + G.t * 1.3, { lt: [1.25, 1.2, 1.12] });
  },
  fx(dt) {
    const e = G.ev; if (!e) return; for (const g of e.L) { if (g.got) continue; const d = Math.hypot(g.x - cam.x, g.z - cam.z); if (d > 46 || !seen(g.x, g.z, 1)) continue; const c = this.C[g.k][1], f = clamp((46 - d) / 10, 0, 1), b = .8 + .2 * Math.sin(G.t * 2.2 + g.a); decal(g.x, g.y + .03, g.z, .95, .95, 0, 'glow', c, .5 * f); bill(g.x, g.y + .65, g.z, .95, 'glow', c, .3 * f * b); rope(g.x, g.y + .9, g.z, g.x, g.y + 8.5, g.z, .1, c, .2 * f * b); rope(g.x, g.y + .9, g.z, g.x, g.y + 7, g.z, .035, [1.3, 1.25, 1.1], .34 * f * b); if (d < 26 && Math.random() < dt * 2.5) burst(1, g.x + rnd(-.5, .5), g.y + rnd(.2, 1.3), g.z + rnd(-.5, .5), { k: 'glow', c, g: -.3, life: 1.2, s: .05 }); }
  },
  // ---- after a match. Leaving early leaves the gifts behind
  bank(win) { const e = G && G.ev; if (!e || e.paid) return null; e.paid = 1; const all = e.L.length && e.n === e.L.length ? this.ALL : 0, w = win && e.n ? this.WIN : 0, sum = e.n + all + w; this.bal = Math.min(9999, this.bal + sum); this.save(); return { n: e.n, all, w, sum }; },
  end(win) { const r = this.bank(win), b = $('evr'); show(b, !!r); if (!r) return; const parts = [`เก็บได้ ${r.n}`]; if (r.all) parts.push(`ครบทุกกล่อง +${r.all}`); if (r.w) parts.push(`ชนะ +${r.w}`); $('evs').textContent = parts.join('  '); $('evq').textContent = '+' + r.sum; const k = this.next().sort((a, c) => this.IT[a][1] - this.IT[c][1]).find((x) => this.IT[x][1] > this.bal), can = this.next().some((x) => this.IT[x][1] <= this.bal); $('evx').textContent = can ? 'มีของให้แลกแล้ว' : k ? `อีก ${this.IT[k][1] - this.bal} กล่องแลก${this.IT[k][0]}ได้` : 'แลกครบทุกชิ้นแล้ว'; },
  // ---- the page
  f: 0, v: 0, sure: null, open() { show($('shEv'), true); this.sure = null; this.f = 0; this.page(); clearInterval(this.spin); const slow = matchMedia('(prefers-reduced-motion: reduce)').matches; this.spin = setInterval(() => { if ($('shEv').classList.contains('hide')) return clearInterval(this.spin); if (this.drag) return; if (Math.abs(this.v) > .02) { this.f += this.v; this.v *= .86; } else if (!slow) this.f += .5; this.turn(); }, 66); },
  close() { show($('shEv'), false); clearInterval(this.spin); },
  turn() { if ($('evv').style.backgroundSize) return; const i = ((Math.round(this.f) % 24) + 24) % 24; $('evv').style.backgroundPosition = `${i % 6 * 20}% ${(i / 6 | 0) * 100 / 3}%`; },
  url: (f) => f + (VQ ? '?' + VQ : ''),
  page() {
    $('evc').textContent = this.bal; const g = $('evg'); g.textContent = ''; for (const k in this.IT) { const [n, p] = this.IT[k], own = this.own.includes(k), b = document.createElement('button'), i = document.createElement('img'), t = document.createElement('b'), s = document.createElement('span'); b.className = 'evk' + (own ? ' own' : p <= this.bal ? ' can' : ''); b.setAttribute('aria-pressed', k === this.sel); i.alt = ''; i.src = this.url(`evs_${k}.webp`); t.textContent = n; if (own) s.textContent = 'ได้แล้ว'; else { const c = document.createElement('i'); c.className = 'ic'; s.append(c, String(p)); } b.append(i, t, s); b.onclick = () => { if (this.sel !== k) { this.sel = k; this.sure = null; this.f = 0; this.v = 0; this.page(); } }; g.append(b); }
    const k = this.sel, [n, p, w, d, a] = this.IT[k], own = this.own.includes(k), v = $('evv'); const u = this.url(`ev_${k}.webp`), I = new Image(), put = () => { if (this.sel !== k) return; v.style.backgroundImage = `url(${u})`; v.style.backgroundSize = ''; this.turn(); }; I.src = u; if (I.complete) put(); else { v.style.backgroundImage = `url(${this.url(`evs_${k}.webp`)})`; v.style.backgroundSize = '100% 100%'; I.onload = put; } $('evm').textContent = n; $('evd').textContent = d; $('eva').textContent = `ท่าขยับ: ${a}`;
    const B = $('evz'), D_ = $('evl'), W_ = $('evw'); show(B, !own); show(D_, own); show(W_, own); if (own) { D_.href = this.url(`gifts/${k}.bbmodel`); D_.download = k + '.bbmodel'; const on = PREF.acc === 'ev_' + k; W_.textContent = on ? 'ถอดออก' : w + 'ในเกม'; W_.setAttribute('aria-pressed', on); W_.onclick = () => { PREF.acc = on ? 'none' : 'ev_' + k; applyPref(); if (NET.role) NET.outfit(); this.page(); }; }
    else { const less = p - this.bal; B.disabled = less > 0; B.textContent = less > 0 ? `ขาดอีก ${less} กล่อง` : this.sure === k ? 'แตะอีกครั้งเพื่อยืนยัน' : `แลกด้วย ${p} กล่อง`; B.onclick = () => { if (this.bal < p || this.own.includes(k)) return; if (this.sure !== k) { this.sure = k; return this.page(); } this.sure = null; this.bal -= p; this.own.push(k); this.save(); sfx('random.levelup', null, .7, 1); sfx('note.chime', null, .5, 1.2); this.page(); drawLobbyUI(); }; }
  },
};
