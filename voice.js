// Talking in a room. Every pair of players has its own audio connection; the room's data channel only carries the setup messages.
// The voice is played by an <audio> element, not by Web Audio: that is what lets the phone take the friend's voice out of our own microphone.
'use strict';
const VOICE = {
  on: false, st: null, busy: false, P: new Map(), mics: new Set(), mute: new Set(), known: new Set(), tries: new Map(), lv: 0, me: 0, key: '',
  can: () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof RTCPeerConnection !== 'undefined'),
  // ---- the microphone
  async toggle() {
    if (this.on) return this.off(); if (this.busy || !NET.role) return; if (!this.can()) return this.say_('เบราว์เซอร์นี้ใช้ไมค์ไม่ได้ เปิดเกมใน Chrome หรือ Safari');
    this.busy = true; initSound(); let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { this.busy = false; return this.say_(e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'ยังไม่ได้อนุญาตไมค์ กดรูปแม่กุญแจข้างชื่อเว็บแล้วเปิดไมโครโฟน' : e.name === 'NotFoundError' ? 'ไม่เจอไมค์ในเครื่องนี้' : 'เปิดไมค์ไม่ได้ อาจมีแอปอื่นใช้ไมค์อยู่'); }
    this.busy = false; if (!NET.role) { st.getTracks().forEach((t) => t.stop()); return; } this.st = st; this.on = true; const t = st.getAudioTracks()[0]; t.onended = () => this.st === st && this.off(); t.enabled = !document.hidden;
    try { const a = SND.ctx.createAnalyser(); a.fftSize = 512; this.src = SND.ctx.createMediaStreamSource(st); this.src.connect(a); this.an = a; this.buf = new Float32Array(512); } catch (e) { this.an = null; }
    for (const p of this.P.values()) this.put(p); this.send(-1, { k: 'm', v: '1' }); this.sync(); this.ways(); this.say_('เปิดไมค์แล้ว เพื่อนในห้องได้ยินคุณ'); this.draw();
  },
  off(quiet) { if (!this.on) return; this.on = false; if (this.src) try { this.src.disconnect(); } catch (e) {} this.src = this.an = null; this.lv = this.me = 0; for (const p of this.P.values()) this.put(p); this.st.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.st = null; if (!quiet) { this.send(-1, { k: 'm', v: '' }); this.say_('ปิดไมค์แล้ว'); } this.draw(); },
  say_(s) { if (state === 'play' && G) say(s); else UI.note(s); },
  put(p) { if (p.tx) p.tx.replaceTrack(this.on ? this.st.getAudioTracks()[0] : null).catch(() => {}); },
  // ---- setup messages. k: h asks for a connection, d a description, c a network address, m the microphone went on or off
  send(to, o) { if (NET.role === 'host') this.pass(0, { to, ...o }); else if (NET.role === 'client') NET.raw(NET.up, { t: 'v', to, ...o }); },
  pass(from, d) { // on the host: hand a guest's message to whom it is for
    if (!/^[hdcm]$/.test(d.k) || typeof (d.v ?? '') !== 'string' || (d.v || '').length > 16000 || !Number.isInteger(d.to)) return; const c = from && NET.conns.get(from), now = performance.now();
    if (c) { if (!(c.vT > now)) { c.vT = now + 10000; c.vN = 0; } if (++c.vN > 400) return; } const m = { t: 'v', f: from, k: d.k, v: d.v || '' };
    for (const [id, q] of NET.conns) if (id !== from && (d.to === id || d.to === -1)) NET.raw(q, m); if (from && d.to <= 0) this.recv(m);
  },
  async recv(d) {
    const id = d.f; if (!NET.role || !Number.isInteger(id) || id === NET.me || typeof d.v !== 'string') return; if (d.k === 'm') { this.mics[d.v ? 'add' : 'delete'](id); this.sync(); return this.draw(); }
    let p = this.P.get(id); if (d.k === 'h') { if (NET.me < id && (!p || performance.now() - p.t > 6000)) this.make(id, true); return; }
    try {
      const v = JSON.parse(d.v); if (d.k === 'c') { if (!p) return; if (p.rd) await p.pc.addIceCandidate(v); else p.q.push(v); return; }
      if (d.k !== 'd' || typeof v.sdp !== 'string') return; const sdp = { type: v.type, sdp: v.sdp.replace(/useinbandfec=1/g, 'useinbandfec=1;usedtx=1;maxaveragebitrate=28000') }; // nothing is sent while nobody speaks
      if (v.type === 'offer') { if (NET.me < id) return; p = this.make(id, false); await p.pc.setRemoteDescription(sdp); const x = p.pc.getTransceivers()[0]; x.direction = 'sendrecv'; p.tx = x.sender; this.put(p); await p.pc.setLocalDescription(await p.pc.createAnswer()); this.send(id, { k: 'd', v: JSON.stringify(p.pc.localDescription) }); } else if (v.type === 'answer' && p && !p.rd) await p.pc.setRemoteDescription(sdp); else return;
      p.rd = true; for (const c of p.q.splice(0)) await p.pc.addIceCandidate(c);
    } catch (e) { if (p && this.P.get(id) === p && p.pc.connectionState !== 'connected') this.drop(id, true); }
  },
  // ---- one connection for each friend. The lower number in the room always calls, so two calls never meet
  make(id, call) {
    this.drop(id); const o = NET.peer && NET.peer.options, pc = new RTCPeerConnection((o && o.config) || { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }), p = { pc, q: [], rd: false, tx: null, au: null, lv: 0, sp: 0, t: performance.now(), id }; this.P.set(id, p); const mine = () => this.P.get(p.id) === p;
    pc.onicecandidate = (e) => { if (e.candidate && mine()) this.send(p.id, { k: 'c', v: JSON.stringify(e.candidate) }); };
    pc.ontrack = (e) => { if (!mine()) return; const a = p.au = p.au || new Audio(); a.playsInline = true; a.srcObject = new MediaStream([e.track]); p.rx = e.receiver; a.volume = 0; if (this.by === 'out' && this.sink) a.setSinkId(this.sink).catch(() => {}); this.play(p); };
    pc.onconnectionstatechange = () => { if (!mine()) return; if (pc.connectionState === 'connected') this.tries.delete(p.id); if (pc.connectionState === 'failed') this.drop(p.id, true); };
    if (call) { p.tx = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; this.put(p); pc.createOffer().then((d) => pc.setLocalDescription(d)).then(() => { if (mine()) this.send(p.id, { k: 'd', v: JSON.stringify(pc.localDescription) }); }).catch(() => { if (mine()) this.drop(p.id, true); }); } return p;
  },
  remap([a, n]) { const f = (i) => i === a ? 0 : i === 0 ? n : i; for (const k of ['P', 'tries']) { const M = [...this[k]]; this[k].clear(); for (const [i, v] of M) { const j = f(i); this[k].set(j, v); if (k === 'P') v.id = j; } } for (const k of ['mics', 'known', 'mute']) this[k] = new Set([...this[k]].map(f)); }, // the one who runs the room is always number 0
  play(p) { const r = p.au.play(); if (r) r.catch(() => { p.wait = true; }); }, // some browsers want a touch first
  drop(id, again) { const p = this.P.get(id); if (!p) return; this.P.delete(id); try { p.pc.close(); } catch (e) {} if (p.au) { p.au.pause(); p.au.srcObject = null; } if (!again) return; const n = (this.tries.get(id) || 0) + 1; this.tries.set(id, n); if (n < 5) setTimeout(() => this.sync(), 1200 * n); else { const q = NET.players.find((x) => x.id === id); if (q) this.say_('ต่อเสียงกับเพื่อนบางคนไม่ได้'); } },
  sync() { // after any change in the room
    if (!NET.role) return this.end(); const L = new Set(NET.players.map((p) => p.id)); L.delete(NET.me); for (const id of [...this.P.keys()]) if (!L.has(id)) this.drop(id); for (const S of [this.mics, this.known, this.mute]) for (const id of S) if (!L.has(id)) S.delete(id);
    for (const id of L) { if (!this.known.has(id)) { this.known.add(id); if (this.on) this.send(id, { k: 'm', v: '1' }); } if ((this.on || this.mics.has(id)) && !this.P.has(id) && this.can() && (this.tries.get(id) || 0) < 5) { if (NET.me < id) this.make(id, true); else this.send(id, { k: 'h' }); } } this.draw();
  },
  end() { this.off(true); for (const id of [...this.P.keys()]) this.drop(id); for (const S of [this.mics, this.known, this.mute, this.tries]) S.clear(); this.draw(); },
  // ---- the speaker: everybody off or on with one touch, and where the sound comes out
  speaker() { PREF.spk = !PREF.spk; store.set('spk', PREF.spk); if (PREF.spk && PREF.voc < .05) { PREF.voc = 1; store.set('voc', 1); $('voc').value = 1; } initSound(); for (const p of this.P.values()) if (p.au) this.play(p); this.say_(PREF.spk ? 'เปิดลำโพงแล้ว ได้ยินเสียงเพื่อน' : 'ปิดลำโพงแล้ว ไม่ได้ยินเสียงเพื่อน'); this.draw(); this.tick(); },
  sink: '', outs: [], dir: () => typeof HTMLMediaElement.prototype.setSinkId === 'function',
  // computers can name the speaker itself. Android phones only let a page choose the microphone, and the loudspeaker, the earpiece or the headset comes with it
  async ways() { let L = []; try { L = await navigator.mediaDevices.enumerateDevices(); } catch (e) { return; } const A_ = L.filter((d) => d.kind === 'audiooutput' && d.label); this.by = this.dir() && A_.length > 1 ? 'out' : 'in'; this.outs = this.by === 'out' ? A_ : L.filter((d) => d.kind === 'audioinput' && /speaker|earpiece|bluetooth|headset|ลำโพง|หูฟัง|บลูทูธ/i.test(d.label)); this.outs = this.outs.slice(0, 6).map((d) => ({ id: d.deviceId, n: /speakerphone|ลำโพง/i.test(d.label) ? 'ลำโพง' : /earpiece/i.test(d.label) ? 'หูฟังแนบหู' : /bluetooth|บลูทูธ/i.test(d.label) ? 'บลูทูธ' : d.label.slice(0, 28) })); this.route(); },
  async go_(id) { if (this.by === 'out') { this.sink = id; for (const p of this.P.values()) if (p.au) await p.au.setSinkId(id).catch(() => {}); return this.route(); }
    if (!this.on || this.busy) return this.say_('เปิดไมค์ก่อน แล้วค่อยเลือกทางออกเสียง'); this.busy = true; const old = this.st; try { old.getAudioTracks().forEach((t) => { t.onended = null; t.stop(); }); const st = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id }, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.sink = id; this.take(st); } catch (e) { this.say_('เปลี่ยนทางออกเสียงไม่ได้'); this.busy = false; this.off(); return this.toggle(); } this.busy = false; this.route(); },
  take(st) { this.st = st; const t = st.getAudioTracks()[0]; t.onended = () => this.st === st && this.off(); t.enabled = !document.hidden; if (this.src) try { this.src.disconnect(); } catch (e) {} try { const a = SND.ctx.createAnalyser(); a.fftSize = 512; this.src = SND.ctx.createMediaStreamSource(st); this.src.connect(a); this.an = a; this.buf = new Float32Array(512); } catch (e) { this.an = null; } for (const p of this.P.values()) this.put(p); },
  route() { const B = $('vco'); B.textContent = ''; show($('vcr'), this.outs.length > 1); for (const o of this.outs) { const b = document.createElement('button'); b.className = 'pl'; b.textContent = o.n; b.setAttribute('aria-pressed', o.id === this.sink); b.onclick = () => this.go_(o.id); B.append(b); } },
  // ---- who is heard, and how loud. Your own side always; the other side only from close by
  gain(q) {
    if (!PREF.spk || this.mute.has(q.id)) return 0; if (state !== 'play' || !G || !G.mp || G.story || !alive(G.me)) return 1; const k = q.side === 'k'; if (k === !!G.me.killer) return 1; const a = k ? G.k : G.surv.find((s) => s.peer === q.id || s.name === q.name && !s.bot); return a && alive(a) ? clamp((28 - Math.hypot(a.x - G.me.x, a.z - G.me.z)) / 20, 0, 1) : 0;
  },
  tick() {
    if (!NET.role) { if (this.on || this.P.size || this.known.size) this.end(); return; } const now = performance.now(), T = [];
    if (this.on && this.an) { this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const v of this.buf) s += v * v; if (Math.sqrt(s / 512) > .018) this.me = now + 400; if (this.me > now) T.push([NET.me, 'คุณ']); }
    for (const q of NET.players) { const p = this.P.get(q.id); if (!p) continue; if (p.pc.connectionState !== 'connected' && now - p.t > 22000) { this.drop(q.id, true); continue; } if (!p.au) continue; const g = this.gain(q), v = clamp(g * PREF.voc, 0, 1); if (Math.abs(p.au.volume - v) > .01) p.au.volume = v; p.au.muted = v < .02; const r = p.rx && p.rx.getSynchronizationSources ? p.rx.getSynchronizationSources()[0] : null; if (r && r.timestamp !== p.ts && r.audioLevel > .012 && this.mics.has(q.id)) p.sp = now + 400; if (r) p.ts = r.timestamp; if (p.sp > now && v >= .02) T.push([q.id, q.name]); }
    $('vcs').className = document.querySelector('.sheet:not(.hide)') ? 'hide' : state === 'menu' ? 'm' : ''; const k = T.join(); if (k !== this.key) { this.key = k; const B = $('vcs'); B.textContent = ''; for (const [, n] of T) { const e = document.createElement('span'), i = document.createElement('i'); i.className = 'ic'; e.append(i, n); B.append(e); } const me = T.some((t) => t[0] === NET.me); $('vcb').classList.toggle('sp', me); $('vcp').classList.toggle('sp', me); }
  },
  draw() {
    const r = !!NET.role; for (const id of ['vcb', 'vcp']) { const b = $(id); show(b, r); b.classList.toggle('on', this.on); b.setAttribute('aria-pressed', this.on); } for (const id of ['spb', 'spp']) { const b = $(id); show(b, r); b.classList.toggle('on', !!PREF.spk); b.setAttribute('aria-pressed', !!PREF.spk); } $('vcm').textContent = 'ลำโพง: ' + (PREF.spk ? 'เปิด' : 'ปิด'); show($('vcx'), r); if (!r) return; const B = $('vcl'); B.textContent = '';
    for (const q of NET.players) if (q.id !== NET.me) { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'), m = this.mute.has(q.id); b.className = 'pl'; n.textContent = q.name; s.textContent = m ? 'ปิดเสียงอยู่' : this.mics.has(q.id) ? 'เปิดไมค์' : 'ไมค์ปิด'; b.setAttribute('aria-pressed', m); b.append(n, s); b.onclick = () => { this.mute[m ? 'delete' : 'add'](q.id); this.draw(); }; B.append(b); } show($('vcn'), !B.firstChild);
  },
};
$('vcb').onclick = $('vcp').onclick = () => VOICE.toggle(); $('spb').onclick = $('spp').onclick = $('vcm').onclick = () => VOICE.speaker(); if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => { if (VOICE.on) VOICE.ways(); }); $('voc').oninput = (e) => { PREF.voc = +e.target.value; store.set('voc', PREF.voc); }; setInterval(() => VOICE.tick(), 120);
addEventListener('pointerdown', () => { for (const p of VOICE.P.values()) if (p.wait) { p.wait = false; VOICE.play(p); } }, true); document.addEventListener('visibilitychange', () => { if (VOICE.st) VOICE.st.getAudioTracks()[0].enabled = !document.hidden; }); // nobody listens in while the game is in the background
