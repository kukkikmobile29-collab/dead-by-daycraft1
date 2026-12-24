// Installing the game as an app, on a phone or on Windows, and keeping all of it on the device so it also opens without internet.
'use strict';
const APP = {
  ask: null, sw: null, ZIP: 'https://github.com/kukkikmobile29-collab/dead-by-daycraft1/archive/refs/heads/main.zip',
  inApp: () => matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches && !document.fullscreenElement || navigator.standalone === true,
  os() { const u = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(u) || /Macintosh/.test(u) && navigator.maxTouchPoints > 1; return ios ? 'ios' : /Android/.test(u) ? 'android' : /Windows/.test(u) ? 'win' : 'pc'; },
  inside: () => /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Messenger|Discord|; wv\)/i.test(navigator.userAgent), // pages opened inside a chat or social app cannot install anything
  how() {
    const o = this.os(), W = 'กด', L = o === 'ios' ? ['เปิดหน้านี้ใน Safari', 'กดปุ่มแชร์ (สี่เหลี่ยมมีลูกศรขึ้น)', 'เลือก "เพิ่มไปยังหน้าจอโฮม" แล้วกดเพิ่ม'] : o === 'android' ? ['เปิดหน้านี้ใน Chrome', 'กดจุดสามจุดมุมขวาบน', 'เลือก "ติดตั้งแอป" หรือ "เพิ่มลงในหน้าจอหลัก"'] : ['เปิดหน้านี้ใน Edge หรือ Chrome', 'กดไอคอนติดตั้งที่ท้ายช่องที่อยู่เว็บ', 'กดติดตั้ง แล้วเกมจะอยู่ใน Start Menu']; return L;
  },
  draw() {
    const web = location.protocol.startsWith('http'), here = this.inApp(), o = this.os(), can = !!this.ask; show($('dl'), web && !here && !NET.role && state === 'menu'); if ($('shGet').classList.contains('hide')) return;
    $('gb').textContent = this.done ? 'ติดตั้งแล้ว' : 'ติดตั้งเกม'; show($('gb'), can || !!this.done); $('gb').disabled = !!this.done; show($('gw'), !can && !this.done && this.inside()); show($('gli'), !can && !this.done); if ($('gli').os !== o) { $('gli').os = o; $('gli').innerHTML = this.how().map((t) => `<li>${t}</li>`).join(''); }
    show($('gz'), o === 'win' || o === 'pc'); show($('gt2'), o === 'win' || o === 'pc'); $('gp').textContent = this.done ? 'เปิดเกมจากไอคอนบนเครื่องได้เลย' : can ? 'ได้ไอคอนเกมบนเครื่อง เปิดแล้วเต็มจอ และเล่นกับบอทได้แม้ไม่มีเน็ต' : 'ติดตั้งเองได้ใน 3 ขั้น'; $('gs').textContent = this.note || '';
  },
  open() { show($('shGet'), true); this.draw(); },
  async install() { const a = this.ask; if (!a) return; this.ask = null; try { a.prompt(); const r = await a.userChoice; if (r && r.outcome === 'accepted') { this.done = true; this.keep(); } else this.ask = null; } catch (e) {} this.draw(); },
  async keep() { // everything in the game is about 3.5 MB
    if (!this.sw) return; const r = await this.sw.catch(() => null); if (!r) return; const w = (await navigator.serviceWorker.ready).active; if (w) w.postMessage('all');
  },
  init() {
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.ask = e; this.draw(); }); addEventListener('appinstalled', () => { this.done = true; this.ask = null; this.keep(); this.draw(); });
    $('dl').onclick = () => this.open(); $('gx').onclick = () => show($('shGet'), false); $('gb').onclick = () => this.install(); $('gz').href = this.ZIP;
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) { navigator.serviceWorker.addEventListener('message', (e) => { const d = e.data || {}; if (d.all) { this.note = d.n >= d.all ? 'เก็บเกมลงเครื่องครบแล้ว' : d.bad ? 'เก็บเกมลงเครื่องไม่ครบ ต่อเน็ตแล้วเปิดเกมอีกครั้ง' : `กำลังเก็บเกมลงเครื่อง ${Math.round(d.n / d.all * 100)}%`; this.draw(); } }); this.sw = navigator.serviceWorker.register('sw.js'); this.sw.catch(() => {}); if (this.inApp()) setTimeout(() => this.keep(), 4000); }
    this.draw();
  },
};
if (window.READY) APP.init(); else addEventListener('dbdc-menu', () => APP.init(), { once: true });
