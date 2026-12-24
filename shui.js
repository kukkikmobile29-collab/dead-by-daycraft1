// The shader sheet: adding a Java shader pack from a zip, choosing one, its quality level, the time of day. The heavy parts (glsl.js, shader.js) are fetched only when a pack is used.
'use strict';
const SHUI = {
  L: [], db: null, busy: false, info: null,
  async open_() { if (!this.db) this.db = await new Promise((ok, no) => { const r = indexedDB.open('dbd-daycraft-shaders', 1); r.onupgradeneeded = () => r.result.createObjectStore('packs', { keyPath: 'name' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error || new Error('db')); }); return this.db; },
  async tx(m, f) { const d = await this.open_(); return new Promise((ok, no) => { const t = d.transaction('packs', m), r = f(t.objectStore('packs')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error('db')); }); },
  say(s, bad) { const e = $('shn'); e.textContent = s || ''; e.className = bad ? 'warn' : ''; },
  label: (n) => n.replace(/\.zip$/i, ''),
  async start() { // after the game is up: bring back the last pack, unless it closed the page last time
    try { this.L = await this.tx('readonly', (s) => s.getAllKeys()); } catch (e) { this.L = []; } this.draw(); if (!PREF.shd) return; if (store.get('shtry', '')) { store.set('shtry', ''); PREF.shd = ''; applyPref(); this.draw(); UI.note('ปิด shader ให้ก่อน เพราะรอบที่แล้วเกมหลุดตอนเปิด'); return; } if (this.L.includes(PREF.shd)) this.use(PREF.shd, true); else { PREF.shd = ''; applyPref(); this.draw(); }
  },
  async add(f) {
    if (!f || this.busy) return; if (f.size > 1.5e8) return this.say('ไฟล์ใหญ่เกิน 150 MB', true); const name = f.name, buf = await f.arrayBuffer(); this.mem = { name, buf }; const ok = await this.use(name, false, buf); if (!ok) return;
    try { await this.tx('readwrite', (s) => s.put({ name, buf })); } catch (e) { this.say('ใช้ได้แล้ว แต่เครื่องเก็บไฟล์ไว้ไม่ได้ เปิดเกมรอบหน้าต้องเพิ่มใหม่', true); } if (!this.L.includes(name)) this.L.push(name); this.draw();
  },
  off() { if (this.busy) return; if (typeof SHD !== 'undefined') SHD.free(); PACK = null; this.info = null; PREF.shd = ''; store.set('shtry', ''); applyPref(); this.say(''); this.draw(); },
  async use(name, quiet, buf) {
    if (this.busy) return false; if (NET.role && state === 'play') { this.say('เปลี่ยน shader ตอนแข่งออนไลน์ไม่ได้ เพราะเกมจะค้างระหว่างโหลด รอจบรอบก่อน', true); return false; } this.busy = true; this.draw(); this.say('กำลังโหลด ' + this.label(name)); const held = busyLoad; let ok = false; PACK = null;
    try {
      while (busyLoad) await new Promise((r) => setTimeout(r, 60)); busyLoad = 1; overlay('กำลังเปิด shader', 2); await getJS('glsl.js'); await getJS('shader.js'); if (!buf) buf = this.mem && this.mem.name === name ? this.mem.buf : (await this.tx('readonly', (s) => s.get(name))).buf; store.set('shtry', name);
      const P = await SHD.load(buf, name, { profile: PREF.shP[name] || '' }, (p, t) => { overlay(t || $('lt').textContent, p); return tick_(); }); PACK = SHD; SHD.dark = false; this.info = { name, prof: P.profiles, miss: P.bad.filter(([n]) => !/^(uniform|variable|texture|customTexture)\./.test(n)).length, csh: P.note.has('csh') }; PREF.shd = name; ok = true; this.say(`เปิด ${this.label(name)} แล้ว` + (this.info.miss ? ` มี ${this.info.miss} เอฟเฟคที่เบราว์เซอร์ทำไม่ได้ เลยข้ามไป` : this.info.csh ? ' บางเอฟเฟคใช้ compute shader เลยถูกข้ามไป' : ''), false); this.watch();
    } catch (e) { console.warn(e); SHD_FREE(); PREF.shd = ''; store.set('shtry', ''); const m = /[ก-๙]/.test(e.message) ? e.message : 'เปิดไฟล์นี้ไม่ได้'; this.say(m, true); if (quiet || $('shShd').classList.contains('hide')) UI.note('Shader: ' + m); }
    finally { busyLoad = 0; overlay(''); this.busy = false; void held; } applyPref(); this.draw(); return ok;
  },
  watch() { // once it has drawn for a while it is safe to open by itself next time; a pack that only draws black is closed again
    clearInterval(this.w); this.w = setInterval(() => { if (!PACK) return clearInterval(this.w); if (SHD.dark) { clearInterval(this.w); const n = this.info && this.label(this.info.name); this.off(); const m = `${n} ต้องใช้ compute shader ภาพเลยดำ ปิดให้แล้ว ลองตัวอื่น`; this.say(m, true); UI.note(m); return; } if (SHD.fc > 90) { store.set('shtry', ''); clearInterval(this.w); } }, 500);
  },
  async drop(name) { if (this.busy) return; if (PREF.shd === name) this.off(); try { await this.tx('readwrite', (s) => s.delete(name)); } catch (e) {} if (this.mem && this.mem.name === name) this.mem = null; this.L = this.L.filter((n) => n !== name); delete PREF.shP[name]; applyPref(); this.draw(); },
  btn(t, on, f, cls = 'pl') { const b = document.createElement('button'); b.className = cls; b.textContent = t; if (on !== null) b.setAttribute('aria-pressed', !!on); b.disabled = this.busy; b.onclick = f; return b; },
  glow() { cv.style.filter = PACK && PREF.shB !== 1 ? `brightness(${PREF.shB})` : ''; },
  draw() {
    this.glow(); $('shbr').value = PREF.shB;
    $('shb').textContent = 'Shader: ' + (PREF.shd ? this.label(PREF.shd) : 'ปิด'); if ($('shShd').classList.contains('hide')) return; const l = $('shl'); l.textContent = ''; const row = (...b) => { const d = document.createElement('div'); d.append(...b); l.append(d); }; row(this.btn('ไม่ใช้ shader', !PREF.shd, () => this.off(), 'pl n'));
    for (const n of this.L) { const x = this.btn('ลบ', null, () => { if (x.sure) this.drop(n); else { x.sure = 1; x.textContent = 'ลบเลย?'; setTimeout(() => { x.sure = 0; x.textContent = 'ลบ'; }, 2600); } }); row(this.btn(this.label(n), PREF.shd === n, () => PREF.shd !== n && this.use(n), 'pl n'), x); }
    show($('sho'), !!PREF.shd); const T_ = $('sht'); T_.textContent = ''; for (const [k, t] of [['night', 'กลางคืน'], ['sunset', 'เย็น'], ['day', 'กลางวัน']]) T_.append(this.btn(t, PREF.shT === k, () => { PREF.shT = k; if (typeof SHD !== 'undefined') SHD.fc = 0; applyPref(); this.draw(); }));
    const R = $('shr'); R.textContent = ''; ['ลื่น', 'กลาง', 'คมสุด'].forEach((t, i) => R.append(this.btn(t, PREF.shR === i, () => { PREF.shR = i; applyPref(); this.draw(); }))); const P = $('shp'), pr = this.info ? this.info.prof : []; P.textContent = ''; show($('shph'), pr.length > 0); const cur_ = PREF.shP[PREF.shd] || ''; if (pr.length) P.append(this.btn('ค่าเริ่มต้น', !cur_, () => this.level(''))); for (const p of pr) P.append(this.btn(p, cur_ === p, () => this.level(p)));
  },
  level(p) { const n = PREF.shd; if (!n || this.busy) return; if (NET.role && state === 'play') return this.say('เปลี่ยนตอนแข่งออนไลน์ไม่ได้ รอจบรอบก่อน', true); PREF.shP[n] = p; applyPref(); this.use(n); },
  init() { addEventListener('pagehide', () => store.set('shtry', '')); $('shb').onclick = () => { show($('shShd'), true); this.draw(); }; $('shx').onclick = () => { show($('shShd'), false); }; $('shbr').oninput = (e) => { PREF.shB = +e.target.value; this.glow(); }; $('shbr').onchange = applyPref; $('sha').onclick = () => $('shf').click(); $('shf').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; this.add(f); }; this.start(); },
};
const SHD_FREE = () => { PACK = null; if (typeof SHD !== 'undefined') try { SHD.free(); } catch (e) {} };
if (window.READY) SHUI.init(); else addEventListener('dbdc-menu', () => SHUI.init(), { once: true });
