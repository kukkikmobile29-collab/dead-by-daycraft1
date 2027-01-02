// Keyboard and mouse: which key does what, the page to change it, and the key names shown on screen. Kept on this device.
'use strict';
const KB = {
  // id: [name, where it counts, keys]. Where: S survivor, K killer, D survivor in the duel, E killer in the duel. Two things may share a key only if they never meet
  ACT: {
    up: ['เดินหน้า', 'SKDE', ['KeyW', 'ArrowUp']], down: ['ถอยหลัง', 'SKDE', ['KeyS', 'ArrowDown']], left: ['ไปซ้าย', 'SKDE', ['KeyA', 'ArrowLeft']], right: ['ไปขวา', 'SKDE', ['KeyD', 'ArrowRight']], pause: ['หยุดเกม', 'SKDE', ['KeyP', '']], mic: ['เปิด ปิดไมค์', 'SKDE', ['KeyV', '']], spk: ['เปิด ปิดลำโพง', 'SKDE', ['KeyN', '']], emo: ['อีโมท', 'SK', ['KeyB', '']],
    su: ['ทำสิ่งตรงหน้า / กดเข็ม', 'S', ['Space', 'Mouse0', 'KeyF']], sn: ['ย่อ', 'S', ['ShiftLeft', 'ShiftRight']], it: ['ใช้ไอเทม', 'S', ['KeyQ', '']], dh: ['Last Dash', 'S', ['KeyE', '']], hide: ['เลือกซ่อนแล้วหนี', 'S', ['Digit1', '']], fight: ['เลือกสู้', 'S', ['Digit2', '']],
    ka: ['โจมตี', 'K', ['Mouse0', '']], k1: ['สกิล 1', 'K', ['Mouse2', 'KeyQ']], k2: ['สกิล 2', 'K', ['KeyE', '']], mo: ['ท่าปิดฉาก', 'K', ['KeyR', '']], ku: ['ทำสิ่งตรงหน้า', 'K', ['Space', 'KeyF']],
    dl: ['ฟัน', 'D', ['Mouse0', '']], dh2: ['ฟันหนัก', 'D', ['Mouse2', '']], dr: ['กลิ้งหลบ', 'D', ['Space', '']], dp: ['ปัด', 'D', ['KeyF', 'KeyQ']], de: ['ดื่มยา', 'D', ['KeyE', '']],
    ea: ['ฟัน', 'E', ['Mouse0', '']], eh: ['ฟันหนัก', 'E', ['Mouse2', 'KeyR']], ep: ['ปัด (Killer Battle)', 'E', ['KeyF', '']], ed: ['ก้าวหลบ', 'E', ['Space', '']], e1: ['ท่าพิเศษ 1', 'E', ['KeyQ', '']], e2: ['ท่าพิเศษ 2', 'E', ['KeyE', '']],
  },
  TABS: [['ทั่วไป', [['เดิน', ['up', 'down', 'left', 'right']], ['อื่นๆ', ['pause', 'mic', 'spk', 'emo']]]], ['เซอร์', [['', ['su', 'sn', 'it', 'dh', 'hide', 'fight']]]], ['Killer', [['', ['ka', 'k1', 'k2', 'mo', 'ku']]]], ['ดวล', [['เซอร์', ['dl', 'dh2', 'dr', 'dp', 'de']], ['Killer', ['ea', 'eh', 'ed', 'ep', 'e1', 'e2']]]]],
  NO: /^(Control|Meta|OS|Alt|Escape$|F5$|F11$|F12$|ContextMenu|PrintScreen|NumLock|Unidentified|$)/, // the browser or the system keeps these
  b: {}, tog: false, inv: false, tab: 0, wait: null, held: {}, map: null, wt: 0, eat: '', pt: '',

  // ---- names
  name(c, short) {
    if (!c) return ''; const M = { Mouse0: ['คลิกซ้าย', 'M1'], Mouse1: ['คลิกกลาง', 'M3'], Mouse2: ['คลิกขวา', 'M2'], Mouse3: ['เมาส์ 4', 'M4'], Mouse4: ['เมาส์ 5', 'M5'], WheelUp: ['ลูกกลิ้งขึ้น', 'Whl+'], WheelDown: ['ลูกกลิ้งลง', 'Whl-'] }[c]; if (M) return M[short ? 1 : 0];
    const l = this.map && this.map.get(c); if (l && /^[!-~]$/.test(l)) return l.toUpperCase(); let m; if ((m = /^Key(.)$/.exec(c)) || (m = /^Digit(.)$/.exec(c))) return m[1]; if (m = /^Numpad(.+)$/.exec(c)) return 'Num ' + ({ Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: '.' }[m[1]] || m[1]); if (m = /^Arrow(.+)$/.exec(c)) return m[1];
    return { ShiftLeft: 'Shift', ShiftRight: short ? 'Shift' : 'R Shift', Space: 'Space', Backspace: 'Bksp', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', IntlBackslash: '\\', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins' }[c] || c;
  },
  key(id, short) { return this.name(this.b[id].find((c) => c) || '', short); },

  // ---- keeping
  load() { const s = store.get('keys', {}) || {}, B = s.b || {}; this.tog = !!s.tog; this.inv = !!s.inv; for (const id in this.ACT) { const d = this.ACT[id][2], v = B[id]; this.b[id] = Array.isArray(v) && v.length === d.length && v.every((c) => typeof c === 'string' && (!c || !this.NO.test(c))) ? v.slice() : d.slice(); } },
  save() { const b = {}; for (const id in this.ACT) if (this.b[id].join() !== this.ACT[id][2].join()) b[id] = this.b[id]; store.set('keys', { b, tog: this.tog, inv: this.inv }); this.held = {}; this.paint(); },
  meet(a, b) { return [...this.ACT[a][1]].some((x) => this.ACT[b][1].includes(x)); },
  users(id, c) { return Object.keys(this.ACT).filter((k) => k !== id && this.meet(k, id) && this.b[k].includes(c)); },
  set(id, i, c) { // what had this key gets the old one in exchange, if it is free there
    const B = this.b[id], old = B[i]; if (old === c) return ''; const j = c ? B.indexOf(c) : -1; if (j >= 0) { B[j] = old; B[i] = c; return ''; } const L = c ? this.users(id, c) : []; B[i] = c; const got = [], lost = [];
    for (const k of L) { const n = this.b[k].indexOf(c), ok = old && !this.b[k].includes(old) && !this.users(k, old).length; this.b[k][n] = ok ? old : ''; if (ok) got.push(k); else if (!this.b[k].some((x) => x)) lost.push(k); }
    return lost.length ? `${this.ACT[lost[0]][0]} ยังไม่มีปุ่ม` : got.length ? `สลับปุ่มกับ ${this.ACT[got[0]][0]} แล้ว` : L.length ? `เอาปุ่มมาจาก ${this.ACT[L[0]][0]} แล้ว` : '';
  },

  // ---- playing
  side() { return G.duel ? G.me.killer ? 'E' : 'D' : G.role === 'killer' ? 'K' : 'S'; },
  RUN: { pause: () => pause(), mic: () => VOICE.toggle(), spk: () => { if (NET.role) VOICE.speaker(); }, emo: () => EMO.flip(), su: () => useBtn(), sn: () => setSneak(KB.tog ? !IN.sneak : true), it: () => doItem(), dh: () => doDead(), hide: () => KB.pick(0), fight: () => KB.pick(1), ka: () => primary(), k1: () => skill1(), k2: () => skill2(), mo: () => doMori(), ku: () => useBtn(), dl: () => DUEL.press('l'), dh2: () => DUEL.press('h'), dr: () => DUEL.press('roll'), dp: () => DUEL.press('parry'), de: () => DUEL.press('heal'), ea: () => DUEL.press('a'), eh: () => DUEL.press('h'), ed: () => DUEL.press('dash'), ep: () => { if (G.bt) DUEL.press('parry'); }, e1: () => DUEL.press('s1'), e2: () => DUEL.press('s2') },
  pick(i) { if (G.last && G.last.st === 'ask' && !G.duel) DUEL.pick(i); },
  walk() { if (joy.id !== null) return; const h = (id) => this.b[id].some((c) => c && this.held[c]) ? 1 : 0; IN.x = h('right') - h('left'); IN.y = h('up') - h('down'); IN.walk = false; },
  uses(c) { return Object.keys(this.ACT).filter((id) => this.b[id].includes(c)); },
  down(c) { // true: the key is ours
    if (state !== 'play' || !G) return false; const U = this.uses(c); if (menuOpen()) return false; const s = this.side(), L = U.filter((id) => this.ACT[id][1].includes(s)); if (!c.startsWith('Wheel')) this.held[c] = 1; this.walk(); if (L.includes('pause')) { pause(); return true; } if (G.intro > .3 && !G.mp) { G.intro = .3; return true; } for (const id of L) if (this.RUN[id]) this.RUN[id](); return U.length > 0;
  },
  up(c) { if (!this.held[c]) return; delete this.held[c]; if (state === 'play') this.walk(); if (!this.tog && this.b.sn.includes(c) && !this.b.sn.some((k) => k && this.held[k])) setSneak(false); },
  free() { const n = !this.tog && this.b.sn.some((c) => c && this.held[c]); this.held = {}; IN.x = IN.y = 0; if (n) setSneak(false); },

  // ---- names on the screen
  BTN: { bA: 'ka', bG: 'k1', bL: 'k2', bM: 'mo', bI: 'it', bP: 'dh', bS: 'sn', dR: 'dr', dP: 'dp', dF: 'de', dD: 'ed', d1: 'e1', d2: 'e2' },
  paint() {
    const on = !touchy, k = G && G.role === 'killer', put = (id, a) => { const v = on ? this.key(a, true) : ''; if (v) $(id).dataset.k = v; else delete $(id).dataset.k; }; for (const id in this.BTN) put(id, this.BTN[id]); put('bU', k ? 'ku' : 'su'); put('dA', k ? 'ea' : 'dl'); put('dP', k ? 'ep' : 'dp'); put('dH', k ? 'eh' : 'dh2'); $('lc0').querySelector('.kk').textContent = this.key('hide'); $('lc1').querySelector('.kk').textContent = this.key('fight');
  },
  hint(ms) {
    const k = G.role === 'killer', d = !!G.duel, L = G.hunt ? PH.keys() : d ? k ? ['ea', 'eh', 'ed', ...(G.bt ? [['ep', 'ปัด']] : []), 'e1', 'e2'] : ['dl', 'dh2', 'dr', 'dp', 'de'] : k ? ['ka', ['k1', G.k.kit.n1], ['k2', G.k.kit.n2], 'ku'] : [['up', 'เดิน'], 'sn', 'su'], E_ = $('keys'); E_.textContent = '';
    for (const q of L) { const [id, n] = Array.isArray(q) ? q : [q, this.ACT[q][0]], c = id === 'up' ? ['up', 'left', 'down', 'right'].map((x) => this.key(x, true)) : [this.key(id)]; if (!c.some((x) => x)) continue; const s = document.createElement('span'), t = document.createElement('span'); for (const x of c.every((x) => x.length === 1) && c.length > 1 ? [c.join('')] : c) { const e = document.createElement('kbd'); e.textContent = x; s.append(e); } t.textContent = n; s.append(t); E_.append(s); }
    show(E_, true); clearTimeout(this.ht); this.ht = setTimeout(() => show(E_, false), ms);
  },

  // ---- the page
  open() { this.tab = state === 'menu' || !G ? 0 : G.duel ? 3 : G.role === 'killer' ? 2 : 1; this.say(''); this.draw(); show($('shKeys'), true); if (navigator.keyboard && navigator.keyboard.getLayoutMap && !this.map) navigator.keyboard.getLayoutMap().then((m) => { this.map = m; this.draw(); this.paint(); }).catch(() => {}); },
  close() { this.stop(); show($('shKeys'), false); },
  say(s, bad) { const e = $('kbn'); e.textContent = s || 'กดที่ช่องแล้วกดปุ่มใหม่ ใช้ได้ทั้งคีย์บอร์ด เมาส์ และลูกกลิ้ง'; e.className = bad ? 'warn' : ''; },
  draw() {
    const T_ = $('kbt'), L = $('kbl'); T_.textContent = ''; L.textContent = ''; this.TABS.forEach(([n], i) => { const b = document.createElement('button'); b.className = 'pl'; b.textContent = n; b.setAttribute('aria-pressed', i === this.tab); b.onclick = () => { this.stop(); this.tab = i; this.say(''); this.draw(); }; T_.append(b); });
    for (const [h, A_] of this.TABS[this.tab][1]) { const box = document.createElement('div'); if (h) { const t = document.createElement('h3'); t.textContent = h; box.append(t); }
      for (const id of A_) { const r = document.createElement('div'), n = document.createElement('span'); r.className = this.b[id].length > 2 ? 'kr t' : 'kr'; n.textContent = this.ACT[id][0]; r.append(n); this.b[id].forEach((c, i) => { const b = document.createElement('button'), w = this.wait && this.wait.id === id && this.wait.i === i; b.className = 'pl' + (w ? ' w' : c ? '' : ' no'); b.dataset.a = id + i; b.textContent = w ? 'กดปุ่ม' : this.name(c) || 'ว่าง'; b.setAttribute('aria-label', `${this.ACT[id][0]} ${this.name(c) || 'ว่าง'}`); b.onclick = () => this.listen(id, i); r.append(b); }); if (!this.b[id].some((c) => c)) n.className = 'warn'; box.append(r); }
      if (h === 'อื่นๆ') for (const [t, v, f] of [['การย่อ', this.tog ? 'กดสลับ' : 'กดค้าง', () => { this.tog = !this.tog; setSneak(false); }], ['เมาส์ขึ้นลง', this.inv ? 'กลับด้าน' : 'ปกติ', () => { this.inv = !this.inv; }]]) { const r = document.createElement('div'), n = document.createElement('span'), b = document.createElement('button'); r.className = 'kr'; n.textContent = t; b.className = 'pl wd'; b.textContent = v; b.onclick = () => { f(); this.save(); this.draw(); }; r.append(n, b); box.append(r); }
      L.append(box); }
  },
  listen(id, i) { this.wait = { id, i }; this.say('กดปุ่มที่ต้องการ Esc ยกเลิก Delete ลบปุ่มออก'); this.draw(); },
  stop() { if (this.wait) { this.wait = null; this.draw(); } },
  take(c) { const w = this.wait; if (!w) return; if (this.NO.test(c)) { this.say(c.startsWith('Control') ? 'ใช้ Ctrl ไม่ได้ เพราะ Ctrl+W จะปิดหน้าเว็บ' : 'ปุ่มนี้เบราว์เซอร์ใช้อยู่ เลือกปุ่มอื่น', true); return; } if (c.startsWith('Wheel') && ['up', 'down', 'left', 'right'].includes(w.id)) { this.say('ลูกกลิ้งใช้เดินไม่ได้ เลือกปุ่มอื่น', true); return; } const m = this.set(w.id, w.i, c); this.wait = null; this.save(); this.draw(); this.say(m || 'บันทึกแล้ว', /ยังไม่มีปุ่ม/.test(m)); const b = $('kbl').querySelector(`[data-a="${w.id}${w.i}"]`); if (b) b.focus({ preventScroll: true }); },
  init() {
    this.load(); document.documentElement.classList.toggle('kb', !touchy); const O = { capture: true, passive: false }, eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); }, typing = (e) => /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range';
    addEventListener('pointerdown', (e) => { this.pt = e.pointerType; }, true);
    // changing a key: the next thing pressed is taken before anything else hears it
    addEventListener('keydown', (e) => { if (!this.wait) return; eat(e); if (e.repeat) return; this.eat = e.code; if (e.code === 'Escape') { this.stop(); this.say(''); } else if (e.code === 'Delete') { const w = this.wait; this.b[w.id][w.i] = ''; this.wait = null; this.save(); this.draw(); this.say(''); } else this.take(e.code); }, O);
    addEventListener('keyup', (e) => { if (this.eat && e.code === this.eat) { this.eat = ''; eat(e); } }, O);
    addEventListener('mousedown', (e) => { if (!this.wait) return; eat(e); if (this.pt !== 'mouse') { this.stop(); return; } this.mE = performance.now() + 700; this.take('Mouse' + e.button); }, O); for (const n of ['mouseup', 'click', 'auxclick', 'contextmenu']) addEventListener(n, (e) => { if (this.mE > performance.now()) { eat(e); if (n === 'click' || n === 'auxclick') this.mE = 0; } }, O);
    addEventListener('wheel', (e) => { if (this.wait) { eat(e); if (e.deltaY) this.take(e.deltaY < 0 ? 'WheelUp' : 'WheelDown'); return; } if (state !== 'play' || !e.deltaY || menuOpen()) return; const n = performance.now(); if (n - this.wt < 160) return; this.wt = n; this.down(e.deltaY < 0 ? 'WheelUp' : 'WheelDown'); }, O);
    // playing
    addEventListener('keydown', (e) => { if (state !== 'play' || typing(e)) return; if (e.code === 'Escape') { pause(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.repeat) { if (this.uses(e.code).length) e.preventDefault(); return; } if (this.down(e.code)) e.preventDefault(); });
    addEventListener('keyup', (e) => this.up(e.code)); addEventListener('blur', () => this.free());
    $('gl').addEventListener('mousedown', (e) => { if (this.pt !== 'mouse' || state !== 'play' || EDIT.on) return; e.preventDefault(); this.down('Mouse' + e.button); }); addEventListener('mouseup', (e) => { if (state === 'play' && e.button > 2) e.preventDefault(); this.up('Mouse' + e.button); });
    $('kbb').onclick = () => this.open(); $('kbx').onclick = () => this.close(); $('kbz').onclick = () => { this.stop(); for (const id in this.ACT) this.b[id] = this.ACT[id][2].slice(); this.tog = this.inv = false; setSneak(false); this.save(); this.draw(); this.say('คืนค่าเริ่มต้นแล้ว'); }; show($('kbb'), !touchy); addEventListener('keydown', () => show($('kbb'), true), { once: true }); this.paint();
  },
};
