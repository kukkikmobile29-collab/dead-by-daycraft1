// Languages. The game is written in Thai; whatever reaches the page is put into the player's language here, also what a host in another language sends.
'use strict';
{
  const TH = /[\u0e00-\u0e7f]/, B = '[\\u0e00-\\u0e7f]', esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), AT = ['aria-label', 'placeholder', 'title', 'alt'];
  const early = LANG.q, was = new WeakMap(), wasA = new WeakMap(); let D = null, P = [], F = null, cache = new Map();
  Object.assign(LANG, {
    names: { th: 'ไทย', en: 'English', zh: '中文', id: 'Indonesia', es: 'Español' },
    got(l, d) { if (l !== this.l) return; this.q = [l, d]; this.use(d); },
    use(d) {
      D = d; cache = new Map(); P = []; F = null;
      if (d) { const f = []; for (const k in d) if (/\{\d\}/.test(k)) { const o = [], r = k.split(/(\{\d\})/).map((x) => /^\{\d\}$/.test(x) ? (o.push(+x[1]), '(.+?)') : esc(x)).join(''); P.push({ r: new RegExp('^' + r + '$', 's'), o, v: d[k], n: k.length }); } else f.push(k); P.sort((a, b) => b.n - a.n); F = new RegExp(`(?<!${B})(?:${f.sort((a, b) => b.length - a.length).map(esc).join('|')})(?!${B})`, 'g'); }
      document.documentElement.lang = this.l; document.documentElement.classList.remove('wl'); document.documentElement.style.setProperty('--tready', JSON.stringify(this.t('แลกได้'))); this.all();
    },
    t(s) { // one text
      if (!D || !TH.test(s)) return s; let r = cache.get(s); if (r !== undefined) return r; const a = /^\s*/.exec(s)[0], z = /\s*$/.exec(s)[0]; r = a + this.in(s.trim().replace(/\s+/g, ' ')) + z; if (cache.size > 3000) cache.clear(); cache.set(s, r); return r; },
    in(s) { if (!TH.test(s)) return s; if (Object.hasOwn(D, s)) return D[s]; for (const p of P) { const m = p.r.exec(s); if (m) { const v = {}; p.o.forEach((n, i) => { v[n] = this.in(m[i + 1]); }); return p.v.replace(/\{(\d)\}/g, (x, n) => v[n]); } } return s.replace(F, (x) => D[x]); },
    node(n) { const s = n.data, t = this.t(s); if (t !== s) { was.set(n, [s, t]); n.data = t; } },
    attrs(e) { for (const a of AT) { const s = e.getAttribute(a); if (s && TH.test(s)) { const t = this.t(s); if (t !== s) { const o = wasA.get(e) || {}; o[a] = [s, t]; wasA.set(e, o); e.setAttribute(a, t); } } } },
    walk(r) { if (r.nodeType === 3) return this.node(r); if (r.nodeType !== 1 || r.tagName === 'SCRIPT' || r.tagName === 'STYLE') return; this.attrs(r); for (let c = r.firstChild; c; c = c.nextSibling) this.walk(c); },
    all() { // the whole page again: back to Thai first, then into the new language
      const w = (n) => { if (n.nodeType === 3) { const o = was.get(n); if (o && n.data === o[1]) n.data = o[0]; was.delete(n); this.node(n); } else if (n.nodeType === 1 && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') { const o = wasA.get(n); if (o) { for (const a in o) if (n.getAttribute(a) === o[a][1]) n.setAttribute(a, o[a][0]); wasA.delete(n); } this.attrs(n); for (let c = n.firstChild; c; c = c.nextSibling) w(c); } }; w(document.body); this.pick(); },
    set(l) { if (!this.names[l]) return; this.l = l; try { localStorage.setItem('dbdc-lang', JSON.stringify(l)); } catch (e) {} if (l === 'th') { this.use(null); return; } this.load(l).catch(() => { if (this.l === l) this.err(); }); this.pick(); },
    err() { this.l = document.documentElement.lang; this.pick(); if (window.UI && UI.note) UI.note('โหลดไม่สำเร็จ เช็กเน็ตแล้วลองใหม่'); else document.documentElement.classList.remove('wl'); },
    pick() { const b = document.getElementById('lgs'); if (!b) return; if (!b.firstChild) for (const l in this.names) { const e = document.createElement('button'); e.className = 'pl'; e.lang = l; e.dataset.l = l; e.textContent = this.names[l]; e.onclick = () => this.set(l); b.append(e); } for (const e of b.children) e.setAttribute('aria-pressed', e.dataset.l === this.l); },
  });
  new MutationObserver((L) => { if (!D) return; for (const m of L) if (m.type === 'characterData') LANG.node(m.target); else if (m.type === 'attributes') LANG.attrs(m.target); else for (const n of m.addedNodes) LANG.walk(n); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: AT });
  if (LANG.l === 'th') LANG.use(null); else if (early) LANG.got(...early); LANG.pick();
}
