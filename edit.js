// Moving the match buttons: drag to place, sliders for size and opacity. Kept per side and per screen direction on this device.
'use strict';
const EDIT = {
  on: false, sel: 'bA', role: 'killer', all: null, back: null,
  names: { vcp: 'ไมค์', spp: 'ลำโพง', emh: 'อีโมท', bA: 'โจมตี', bG: 'สกิล 1', bL: 'สกิล 2', bM: 'ท่าปิดฉาก', bU: 'ปุ่มทำสิ่งตรงหน้า', bS: 'ย่อ', bI: 'ไอเทม', bP: 'Last Dash', ob: 'เวลาและไฟ', cards: 'รายชื่อเซอร์' },
  ids() { return this.role === 'killer' ? ['bA', 'bG', 'bL', 'bM', 'bU', 'ob', 'cards', 'vcp', 'spp', 'emh'] : ['bS', 'bI', 'bP', 'bU', 'ob', 'cards', 'vcp', 'spp', 'emh']; },
  key() { return (this.on ? this.role : $('hud').classList.contains('sv') ? 'survivor' : 'killer') + (innerWidth < innerHeight ? 'T' : 'W'); },
  apply() { // left and top are shares of the screen, so a place keeps its meaning on any phone
    const S = (this.all = this.all || store.get('layout', {}))[this.key()] || {}; for (const id in this.names) { const e = $(id), v = S[id]; e.style.cssText = v ? `left:${v.x * 100}%;top:${v.y * 100}%;right:auto;bottom:auto;transform:translate(-50%,-50%) scale(${v.s});opacity:${v.o}` : ''; }
  },
  get(id) { const S = this.all[this.key()] || (this.all[this.key()] = {}); if (!S[id]) { const r = $(id).getBoundingClientRect(); S[id] = { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight, s: 1, o: 1 }; } return S[id]; },
  keep(id) { const v = this.get(id), r = $(id).getBoundingClientRect(), w = r.width / 2 / innerWidth, h = r.height / 2 / innerHeight; v.x = clamp(v.x, Math.min(.5, w), Math.max(.5, 1 - w)); v.y = clamp(v.y, Math.min(.5, h), Math.max(.5, 1 - h)); },
  open(role, back) { this.role = role; this.back = back; this.on = true; this.fresh = state === 'menu'; $('menu').classList.add('hide'); show($('shPause'), false); show($('hud'), true); show($('edl'), true); $('hud').classList.add('ed'); show($('er2'), this.fresh); this.dress(); },
  dress() { // sample contents, so everything that can be moved is on screen
    const sv = this.role === 'survivor'; $('hud').classList.toggle('sv', sv); $('hud').classList.remove('in'); if (this.fresh) { $('time').textContent = '10:00'; $('gt').textContent = 'เหลือไฟ 5 เครื่อง'; $('cards').innerHTML = NAMES.map((n, i) => `<div class="card"><span class="f"><img class="px" alt="" src="${SKIN.get('b' + i).face}"></span><span><b>${n}</b><small>ปกติ</small></span></div>`).join(''); const K = SKILLS[kidNow()] || SKILLS.outlaw; ['bG', 'bL'].forEach((id, i) => $(id).querySelector('.ic').style.setProperty('--i', `var(--i${K[i]})`)); }
    if (art) for (const [id, s] of [['bI', art.item.medkit], ['bP', art.perk.dead_hard]]) $(id).firstElementChild.style.setProperty('--i', `url(${s})`); $('bI').it = null; $('bP').ok = 0; $('bU').textContent = sv ? 'ปั่นไฟ' : 'อุ้ม'; $('bU').className = 'go'; $('er2').textContent = sv ? 'ดูปุ่ม Killer' : 'ดูปุ่มเซอร์'; this.apply(); this.pick(sv ? 'bS' : 'bA');
  },
  pick(id) { this.sel = id; const v = (this.all[this.key()] || {})[id] || { s: 1, o: 1 }; $('en2').textContent = this.names[id]; $('es').value = v.s; $('eo').value = v.o; this.box(); },
  box() { const r = $(this.sel).getBoundingClientRect(), b = $('eb').style; b.left = r.left - 4 + 'px'; b.top = r.top - 4 + 'px'; b.width = r.width + 8 + 'px'; b.height = r.height + 8 + 'px'; },
  close() { if (!this.on) return; store.set('layout', this.all); this.on = false; show($('edl'), false); $('hud').classList.remove('ed'); for (const id of ['bM', 'bU', 'bI', 'bP']) show($(id), false); if (this.fresh) { show($('hud'), false); show($('menu'), true); $('cards').textContent = ''; } else if (G) $('hud').classList.toggle('sv', G.role === 'survivor'); this.apply(); if (this.back) this.back(); this.back = null; },
};
{ let d = null; const L = $('edl');
  L.addEventListener('pointerdown', (e) => { if (e.target !== L) return; const hit = EDIT.ids().map((id) => [id, $(id).getBoundingClientRect()]).filter(([, r]) => e.clientX > r.left - 6 && e.clientX < r.right + 6 && e.clientY > r.top - 6 && e.clientY < r.bottom + 6).sort((a, b) => Math.hypot(e.clientX - a[1].left - a[1].width / 2, e.clientY - a[1].top - a[1].height / 2) - Math.hypot(e.clientX - b[1].left - b[1].width / 2, e.clientY - b[1].top - b[1].height / 2))[0]; if (!hit) return; EDIT.pick(hit[0]); const v = EDIT.get(hit[0]); d = { p: e.pointerId, x: e.clientX, y: e.clientY, vx: v.x, vy: v.y }; try { L.setPointerCapture(e.pointerId); } catch (x) {} });
  L.addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.p) return; const v = EDIT.get(EDIT.sel); v.x = d.vx + (e.clientX - d.x) / innerWidth; v.y = d.vy + (e.clientY - d.y) / innerHeight; EDIT.keep(EDIT.sel); EDIT.apply(); EDIT.box(); });
  const end = (e) => { if (d && e.pointerId === d.p) { d = null; store.set('layout', EDIT.all); } }; L.addEventListener('pointerup', end); L.addEventListener('pointercancel', end);
  const set = () => { const v = EDIT.get(EDIT.sel); v.s = +$('es').value; v.o = +$('eo').value; EDIT.apply(); EDIT.keep(EDIT.sel); EDIT.apply(); EDIT.box(); }; $('es').oninput = set; $('eo').oninput = set;
  $('ed2').onclick = () => EDIT.close(); $('ez').onclick = () => { delete EDIT.all[EDIT.key()]; EDIT.apply(); EDIT.pick(EDIT.sel); }; $('er2').onclick = () => { EDIT.role = EDIT.role === 'killer' ? 'survivor' : 'killer'; EDIT.dress(); }; addEventListener('resize', () => { if ($('hud').classList.contains('hide')) return; EDIT.apply(); if (EDIT.on) EDIT.box(); });
}
