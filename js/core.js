/* 공통 기능: 기기 저장 · 탐험 완료 확인 · 효과음 · 조작 · 그림 · 게임 공통 화면
   (서버·학급 관리·결과 코드·CSV 없음: 기록은 이 기기 브라우저에만 저장돼요) */
(function () {
const C = window.DMZ_CONFIG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const find = (list, id) => D[list].find(x => x.id === id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* ---------- 실행 중인 타이머·반복·이벤트를 한곳에서 정리 (화면 이동·미션 종료 시 모두 해제) ---------- */
const Life = {
  t: new Set(), i: new Set(), r: new Set(), l: [], gen: 0,
  timeout(f, ms) { const g = this.gen, id = setTimeout(() => { this.t.delete(id); if (g === this.gen) f(); }, ms); this.t.add(id); return id; },
  interval(f, ms) { const id = setInterval(f, ms); this.i.add(id); return id; },
  raf(f) { const g = this.gen, id = requestAnimationFrame(t => { this.r.delete(id); if (g === this.gen) f(t); }); this.r.add(id); return id; },
  on(el, ev, fn, o) { el.addEventListener(ev, fn, o); this.l.push([el, ev, fn, o]); },
  clear() { this.gen++; this.t.forEach(clearTimeout); this.i.forEach(clearInterval); this.r.forEach(cancelAnimationFrame); this.l.forEach(([e, v, f, o]) => e.removeEventListener(v, f, o)); this.t.clear(); this.i.clear(); this.r.clear(); this.l = []; }
};

/* ---------- 저장 (localStorage: 반·번호별로 이 기기에만 저장) ---------- */
const NS = 'dmz2';
const CLS_MAX = 20;
const LS = {
  get(k, d) { try { const v = localStorage.getItem(NS + ':' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(NS + ':' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(NS + ':' + k); } catch (e) {} }
};
function newStudent(cls, no, nick, demo) {
  return { v: 3, cls, no, nick, demo: !!demo, created: Date.now(), updated: Date.now(), ver: 1,
    l1: { found: [], acts: {}, pieces: [], fog: '', pos: null, done: false, talk: null, myMsg: '', introSeen: false, visited: [], events: [] },
    hero: 'boy', robot: { name: '', color: '', body: 0, move: '', sensors: [], funcs: [] } };
}
function migrate(st) {
  if (!st) return st;
  st.l1 = st.l1 || {}; st.l1.visited = st.l1.visited || []; st.l1.events = st.l1.events || [];
  if (st.l1.introSeen == null) st.l1.introSeen = !!st.l1.seenIntro;
  st.robot = st.robot || { body: 0, move: '', sensors: [], funcs: [] };
  return st;
}
const skey = (cls, no) => `s:${cls}:${no}`;

/* ---------- 수업 분량·게임 설정: 기본값(예전에 이 기기에서 바꾼 값이 있으면 그대로 따라요) ---------- */
const defSettings = () => ({ level: 'basic', locks: { 1: false }, games: true, sound: true, fx: 'full', play: 'normal' });
const Klass = {
  settings(cls) { const s = Object.assign(defSettings(), LS.get('cset:' + cls, {})); s.locks = Object.assign({ 1: false }, s.locks); return s; },
  level(cls) { const s = this.settings(cls); return D.levels[s.level] || D.levels.basic; }
};

/* ---------- 탐험 완료 조건 ---------- */
const V = {
  l1Need(lv) { return D.dex.filter(x => x.req && lv.spots.includes(x.spot)).map(x => x.id); },
  l1Ready(st, lv) { return st.l1.introSeen && lv.spots.every(s => st.l1.acts[s]) && V.l1Need(lv).every(id => st.l1.found.includes(id)) && lv.pieces.every(i => st.l1.pieces.includes(i)); },
  l1(st, lv) { return !!st.l1.done && V.l1Ready(st, lv); }
};

/* ---------- 지금 탐험대원 · 교사 시연(시연 기록은 저장하지 않아요) ---------- */
const Store = {
  st: null,
  local(cls, no) { return migrate(LS.get(skey(cls, no), null)); },
  use(st) { this.st = migrate(st); if (st.demo) return this.st; LS.set('cur', { cls: st.cls, no: st.no }); this.save(true); return this.st; },
  resume() { this.st = null; const c = LS.get('cur', null); if (c) { const st = this.local(c.cls, c.no); if (st) this.st = st; } return this.st; },
  logout() { this.st = null; LS.del('cur'); },
  save(silent) {
    const st = this.st; if (!st) return;
    if (st.demo) return;   // 교사 시연: 학생 기록·안개 상태에 남기지 않아요
    if (!silent) st.ver++;
    st.updated = Date.now();
    LS.set(skey(st.cls, st.no), st);
  }
};
/* ---------- 효과음 ---------- */
const SFX = {
  ctx: null, on: !LS.get('mute', false),
  toggle() { this.on = !this.on; LS.set('mute', !this.on); return this.on; },
  play(name) {
    if (!this.on || (window.Store && Store.st && window.Klass && Klass.settings(Store.st.cls).sound === false)) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const seq = { click: [[660, .05]], find: [[784, .08], [988, .08], [1319, .16]], ok: [[523, .1], [659, .1], [784, .1], [1047, .24]],
        fail: [[330, .12], [262, .22]], shutter: [[1800, .03], [900, .05]], snap: [[180, .04], [520, .07]], warn: [[440, .1], [349, .16]], pick: [[880, .06], [1175, .08]],
        over: [[392, .16], [330, .16], [262, .18], [196, .4]], clear: [[523, .09], [659, .09], [784, .09], [1047, .12], [1319, .3]], coin: [[988, .05], [1568, .12]],
        hit: [[150, .08], [110, .12]], tick: [[1200, .03]], go: [[523, .08], [1047, .22]], boost: [[440, .06], [660, .06], [880, .14]], danger: [[880, .08], [660, .08]] }[name] || [[440, .05]];
      let t = this.ctx.currentTime;
      seq.forEach(([f, d]) => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d + .02); t += d * .9; });
    } catch (e) {}
  }
};

/* ---------- 조작: 키보드 + 가상 조이스틱 ---------- */
const Input = {
  keys: {}, joy: { x: 0, y: 0 }, onAction: null, run: false,
  running() { return !!(this.keys.shift || this.run); },
  vec() {
    let x = this.joy.x, y = this.joy.y; const k = this.keys;
    if (k.arrowleft || k.a) x -= 1; if (k.arrowright || k.d) x += 1; if (k.arrowup || k.w) y -= 1; if (k.arrowdown || k.s) y += 1;
    const m = Math.hypot(x, y); return m > 1 ? { x: x / m, y: y / m } : { x, y };
  },
  reset() { this.keys = {}; this.joy = { x: 0, y: 0 }; this.run = false; }
};
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) { Input.keys[k] = true; if (k.startsWith('arrow')) e.preventDefault(); }
  if (k === 'shift') Input.keys.shift = true;
  if ((k === ' ' || k === 'e' || k === 'enter') && Input.onAction && !uiBlocked()) { e.preventDefault(); Input.onAction(); }
});
addEventListener('keyup', e => { Input.keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => Input.reset());
document.addEventListener('visibilitychange', () => { if (document.hidden) Input.reset(); });
function joystick(base) {
  const knob = base.querySelector('.knob'); let id = null;
  const set = (x, y) => { Input.joy = { x, y }; knob.style.transform = `translate(${x * 42}px,${y * 42}px)`; };
  const move = e => { const r = base.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (m < .12) { x = 0; y = 0; } set(x, y); };
  base.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; base.setPointerCapture(id); move(e); });
  base.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const end = e => { if (e.pointerId === id) { id = null; set(0, 0); } };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
}

/* ---------- 로봇 그림 (부품마다 독립 레이어) ---------- */
function robotSVG(r, opt = {}) {
  r = r || {}; const c = r.color || '#5bc0eb', s = r.sensors || [], f = r.funcs || [], m = r.move, st = 'stroke="#1e4a2c" stroke-width="4"';
  const L = (id, body) => `<g class="part p-${id}">${body}</g>`;
  let back = '', legs = '', ex = '';
  if (m === 'wings') back = L('wings', `<path d="M58 92 L6 64 L16 100 L2 118 L58 122Z" fill="#dff4fc" ${st}/><path d="M142 92 L194 64 L184 100 L198 118 L142 122Z" fill="#dff4fc" ${st}/>`);
  if (f.includes('trash')) back += L('trash', `<rect x="130" y="96" width="34" height="36" rx="6" fill="#7ccf6a" ${st}/><path d="M136 104h22" stroke="#1e4a2c" stroke-width="3"/>`);
  if (m === 'wheel') legs = L('move', `<circle cx="74" cy="164" r="17" fill="#3a3a3a" ${st}/><circle cx="74" cy="164" r="6" fill="#ffd84d"/><circle cx="126" cy="164" r="17" fill="#3a3a3a" ${st}/><circle cx="126" cy="164" r="6" fill="#ffd84d"/>`);
  if (m === 'legs') legs = L('move', `<rect x="70" y="146" width="16" height="32" rx="6" fill="#9aa" ${st}/><rect x="114" y="146" width="16" height="32" rx="6" fill="#9aa" ${st}/><rect x="60" y="176" width="32" height="12" rx="6" fill="#555" ${st}/><rect x="108" y="176" width="32" height="12" rx="6" fill="#555" ${st}/>`);
  if (m === 'track') legs = L('move', `<rect x="44" y="146" width="112" height="34" rx="17" fill="#444" ${st}/>${[62, 84, 106, 128, 142].map(x => `<circle cx="${x}" cy="163" r="6" fill="#ffd84d"/>`).join('')}`);
  if (m === 'wings' || !m) legs += `<rect x="80" y="148" width="40" height="12" rx="6" fill="#9aa" ${st}/>`;
  if (s.includes('camera')) ex += L('camera', `<rect x="34" y="44" width="30" height="22" rx="6" fill="#555" ${st}/><circle cx="43" cy="55" r="6" fill="#8fd0fa"/>`);
  if (s.includes('sound')) ex += L('sound', `<path d="M136 42 q18 13 0 26" fill="#ffd84d" ${st}/><path d="M146 36 q26 19 0 38" fill="none" ${st}/>`);
  if (s.includes('air')) ex += L('air', `<rect x="108" y="88" width="26" height="22" rx="5" fill="#fff" ${st}/><path d="M113 95h16M113 103h16" stroke="#1e4a2c" stroke-width="3"/>`);
  if (s.includes('water')) ex += L('water', `<path d="M74 88 q-10 14 0 20 q10 -6 0 -20z" fill="#5cc3ef" ${st}/>`);
  if (f.includes('peace')) ex += L('peace', `<line x1="40" y1="150" x2="40" y2="92" ${st}/><path d="M40 92 l24 8 l-24 8z" fill="#fff" ${st}/>`);
  if (f.includes('record')) ex += L('record', `<rect x="66" y="128" width="20" height="16" rx="3" fill="#ffd84d" ${st}/>`);
  if (f.includes('fire') || f.includes('danger')) ex += L('alarm', `<rect x="92" y="2" width="16" height="6" rx="3" fill="#ff5a5a"/>`);
  if (f.includes('animal')) ex += L('animal', `<path d="M112 132 h14 v-6 h6 v6 h6 v6 h-6 v6 h-6 v-6 h-14z" fill="#fff" stroke="#e33" stroke-width="2"/>`);
  const bulb = s.includes('heat') ? '#ff5a5a' : '#ffd84d';
  return `<svg viewBox="0 0 200 200" ${opt.cls ? `class="${opt.cls}"` : ''} role="img" aria-label="${esc(r.name || '로봇')} 그림">
  <ellipse cx="100" cy="190" rx="66" ry="7" fill="#0002"/>${back}${legs}
  <rect x="55" y="80" width="90" height="70" rx="18" fill="${c}" ${st}/>
  <circle cx="100" cy="118" r="13" fill="#fff" ${st}/><path d="M94 120 q6 -14 12 -6 q-4 10 -12 6z" fill="#3f9b4c"/>
  <line x1="100" y1="30" x2="100" y2="14" ${st}/>${L('heat', `<circle cx="100" cy="12" r="7" fill="${bulb}" ${st}/>`)}
  <rect x="62" y="28" width="76" height="54" rx="16" fill="#fff" ${st}/>
  <circle cx="86" cy="54" r="8" fill="#1e4a2c"/><circle cx="114" cy="54" r="8" fill="#1e4a2c"/><circle cx="89" cy="51" r="2.5" fill="#fff"/><circle cx="117" cy="51" r="2.5" fill="#fff"/>
  <path d="M90 68 q10 8 20 0" fill="none" stroke="#1e4a2c" stroke-width="3" stroke-linecap="round"/>
  <circle cx="76" cy="66" r="4" fill="#ff8fa8"/><circle cx="124" cy="66" r="4" fill="#ff8fa8"/>${ex}</svg>`;
}
/* ---------- 그림 에셋 (스프라이트) — 없으면 기본 SVG로 그려요 ---------- */
const Sprites = { ok: {} };
const imgCache = {};
function loadImg(k, src) { const im = new Image(); im.onload = () => { Sprites.ok[k] = true; for (const x in imgCache) delete imgCache[x]; document.dispatchEvent(new Event('sprites')); }; im.src = src; Sprites[k] = im; }
loadImg('ani', 'assets/ani.webp'); loadImg('parts', 'assets/parts.webp'); loadImg('hero', 'assets/hero.webp'); loadImg('hero2', 'assets/hero2.webp'); loadImg('props', 'assets/props.webp');
/* 미션 소품 (assets/props.webp, 128칸) */
const PROP = { bottle: 0, can: 1, glass: 2, vinyl: 3, binBlue: 4, binGreen: 5, binYellow: 6, binRed: 7, deck: 8, sign: 9, lampOff: 10, lampOn: 11, lampShade: 12, rescue: 13, smoke: 14, fog: 15, fog2: 16, tent: 17 };
function drawProp(g, k, x, y, s) { const i = PROP[k]; if (!Sprites.ok.props || i == null) return false; g.drawImage(Sprites.props, (i % 6) * 128, Math.floor(i / 6) * 128, 128, 128, x - s / 2, y - s, s, s); return true; }
const PART = { body: [0, 3, 1, 2], wheel: 4, legs: 5, track: 6, wings: 7, air: 8, camera: 9, heat: 10, sound: 11, water: 12, animal: 13, trash: 14, danger: 15, fire: 15, record: 16 };
function drawAni(g, a, x, y, s) { if (!Sprites.ok.ani || a == null) return false; g.drawImage(Sprites.ani, (a % 6) * 128, Math.floor(a / 6) * 128, 128, 128, x - s / 2, y - s, s, s); return true; }
function aniHTML(d, size = 48) {
  if (!d) return '';
  if (d.a == null) return `<span class="emo" style="font-size:${Math.round(size * .78)}px;width:${size}px;height:${size}px">${d.ic}</span>`;
  return `<span class="spr" role="img" aria-label="${esc(d.n)}" style="width:${size}px;height:${size}px;background-image:url(assets/ani.webp);background-size:${size * 6}px ${size * 4}px;background-position:-${(d.a % 6) * size}px -${Math.floor(d.a / 6) * size}px"></span>`;
}
function drawHero(g, x, y, dir, frame, h = 80, kind) { kind = kind || (Store.st && Store.st.hero === 'girl' ? 'hero2' : 'hero'); if (!Sprites.ok[kind]) kind = 'hero'; if (!Sprites.ok[kind]) return false; const w = h * 64 / 104; g.drawImage(Sprites[kind], frame * 64, dir * 104, 64, 104, x - w / 2, y - h, w, h); return true; }
function robotCanvas(r) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 250; const g = c.getContext('2d');
  const P = (i, x, y, w, h, flip) => { g.save(); if (flip) { g.translate(240, 0); g.scale(-1, 1); } g.drawImage(Sprites.parts, (i % 6) * 160, Math.floor(i / 6) * 160, 160, 160, x, y, w, h); g.restore(); };
  const s = r.sensors || [], f = r.funcs || [];
  g.fillStyle = '#0002'; g.beginPath(); g.ellipse(120, 240, 80, 9, 0, 0, 7); g.fill();
  if (r.move === 'wings') P(PART.wings, 0, -72, 240, 240);
  f.forEach((id, k) => { if (PART[id] != null) P(PART[id], -14, 92, 104, 104, k === 1); });
  if (r.move && r.move !== 'wings') P(PART[r.move], 40, 85, 160, 160);
  if (!r.move || r.move === 'wings') { g.fillStyle = '#9aa7b4'; g.fillRect(100, 150, 40, 18); }
  const body = document.createElement('canvas'); body.width = body.height = 160; const bg = body.getContext('2d');
  const bi = PART.body[r.body || 0]; bg.drawImage(Sprites.parts, (bi % 6) * 160, Math.floor(bi / 6) * 160, 160, 160, 0, 0, 160, 160);
  if (r.color) { bg.globalCompositeOperation = 'source-atop'; bg.globalAlpha = .38; bg.fillStyle = r.color; bg.fillRect(0, 0, 160, 160); }
  g.drawImage(body, 50, 14, 140, 140);
  s.forEach((id, k) => P(PART[id], 4, 0, 80, 80, k === 1));
  if (f.includes('peace')) { g.font = '44px serif'; g.textAlign = 'center'; g.fillText('🕊️', f.indexOf('peace') ? 200 : 40, 160); }
  return c;
}
function robotImage(r) {
  r = r || {}; const key = JSON.stringify([r.color, r.body, r.move, r.sensors, r.funcs, !!Sprites.ok.parts]);
  if (!imgCache[key]) {
    if (Sprites.ok.parts) imgCache[key] = robotCanvas(r);
    else { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(robotSVG(r).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ')); imgCache[key] = im; }
  }
  return imgCache[key];
}
/* ---------- 화면 도우미 ---------- */
function toast(t, ms = 2300) { const el = $('#toast'); if (!el) return; el.innerHTML = `<div class="toast" role="status">${t}</div>`; clearTimeout(toast.t); toast.t = setTimeout(() => el.innerHTML = '', ms); }
function modal(html, cls = '') { $('#modal').innerHTML = `<div class="ov" data-act="ovclose"><div class="dlg panel ${cls}" role="dialog" aria-modal="true">${html}</div></div>`; const b = $('#modal .dlg button, #modal .dlg input'); if (b) b.focus({ preventScroll: true }); }
function closeModal() { $('#modal').innerHTML = ''; }
function stars(n, max = 3) { return '<span class="stars" aria-label="별 ' + n + '개">' + '★'.repeat(n) + '<i>' + '★'.repeat(Math.max(0, max - n)) + '</i></span>'; }
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
window.Screens = window.Screens || {}; window.A = window.A || {}; window.IN = window.IN || {};
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.in; if (k && IN[k]) IN[k](e.target.value, e.target); });
Object.assign(window, { skey, CLS_MAX, $, $$, esc, find, clamp, LS, Life, Store, Klass, V, SFX, Input, joystick, robotSVG, robotImage, drawAni, aniHTML, drawHero, drawProp, Sprites, toast, modal, closeModal, stars, newStudent, migrate });
})();


/* ======================================================================
   v7 공통 게임 시스템 — 상태 · 카운트다운 · 일시 정지 · 효과 · 결과 화면
   ====================================================================== */
/* 일반 팝업(#modal)이나 결과 화면(#result)이 떠 있으면 게임 입력을 막아요 */
function uiBlocked() { return !!($('#modal') && $('#modal').innerHTML) || !!($('#result') && $('#result').innerHTML); }
/* 교사 설정: 효과음(sound) · 화면 효과(fx: full/less) · 조작 난이도(play: help/normal/challenge) */
const GameCfg = {
  set() { return Store.st ? Klass.settings(Store.st.cls) : {}; },
  fxLess() { return this.set().fx === 'less' || matchMedia('(prefers-reduced-motion: reduce)').matches; },
  level(game) { const own = Store.st && Store.st.play && Store.st.play[game]; return own || this.set().play || 'normal'; },
  setOwn(game, lv) { const s = Store.st; s.play = s.play || {}; s.play[game] = lv; Store.save(true); }
};
const PLAY_LV = { help: { n: '🤝 도움 모드', d: '느린 속도 · 넓은 통로 · 넉넉한 체력' }, normal: { n: '🙂 기본 모드', d: '표준 속도 · 알맞은 장애물' }, challenge: { n: '🔥 도전 모드', d: '빠른 속도 · 좁은 통로 · 최고 기록 도전' } };
/* 게임 상태: READY → COUNTDOWN → PLAYING ⇄ PAUSED → CLEAR / GAME_OVER (끝난 뒤에는 다시 시작할 때만 바뀌어요) */
function GameSM(onChange) {
  return { s: 'READY',
    set(n) { if (this.s === n) return false; if ((this.s === 'CLEAR' || this.s === 'GAME_OVER') && !['READY', 'COUNTDOWN'].includes(n)) return false; const o = this.s; this.s = n; onChange && onChange(n, o); return true; },
    is(...a) { return a.includes(this.s); }, get live() { return this.s === 'PLAYING'; }, get over() { return this.s === 'CLEAR' || this.s === 'GAME_OVER'; } };
}
/* 3·2·1·GO! (wrap 안에 겹쳐 그려요) */
function countdown(wrap, done) {
  const el = document.createElement('div'); el.className = 'cdown'; wrap.appendChild(el); let n = 3;
  const tick = () => { if (!el.isConnected) return; if (n > 0) { el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); SFX.play('tick'); n--; Life.timeout(tick, 650); }
    else { el.textContent = 'GO!'; el.classList.add('go'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); SFX.play('go'); Life.timeout(() => el.remove(), 550); done(); } };
  tick();
}
/* 일시 정지 버튼·P/Esc 키·다른 탭으로 가면 자동 정지 */
function pauseCtl(sm, wrap, opt = {}) {
  const show = () => { if (!sm.set('PAUSED')) return; Input.reset(); const d = document.createElement('div'); d.className = 'pausebox'; d.innerHTML = `<div class="panel center"><h2>⏸ 일시 정지</h2><p>${opt.note || '준비되면 계속해요.'}</p><div class="row center"><button class="btn green big" data-pz="go">▶ 계속하기</button>${opt.retry ? '<button class="btn white" data-pz="retry">↺ 처음부터</button>' : ''}<button class="btn white" data-pz="exit">${opt.exitLabel || '◀ 나가기'}</button></div></div>`; wrap.appendChild(d);
    d.addEventListener('click', e => { const b = e.target.closest('[data-pz]'); if (!b) return; d.remove(); if (b.dataset.pz === 'go') { sm.set('PLAYING'); opt.resume && opt.resume(); } else if (b.dataset.pz === 'retry') opt.retry(); else opt.exit(); }); };
  Life.on(document, 'visibilitychange', () => { if (document.hidden && sm.live) show(); });
  Life.on(window, 'keydown', e => { const k = e.key.toLowerCase(); if ((k === 'p' || k === 'escape') && sm.live && !uiBlocked()) { e.preventDefault(); show(); } });
  return show;
}
/* 화면 효과: 흔들림(짧게·약하게), 가장자리 경고, 파티클 (효과 줄이기 설정 반영) */
const Fx = {
  shake(el, amp = 6, ms = 220) { if (!el || GameCfg.fxLess()) return; el.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${amp}px,${-amp / 2}px)` }, { transform: `translate(${-amp}px,${amp / 2}px)` }, { transform: 'translate(0,0)' }], { duration: ms }); },
  edge(wrap, on, color = 'red') { let v = wrap.querySelector('.edgewarn'); if (!v) { v = document.createElement('div'); v.className = 'edgewarn'; wrap.appendChild(v); } v.dataset.c = color; v.classList.toggle('on', !!on); },
  burst(wrap, x, y, kind = 'spark', n = 10) { if (GameCfg.fxLess()) n = Math.min(n, 4); for (let i = 0; i < n; i++) { const p = document.createElement('i'); p.className = 'fxp ' + kind; const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 60; p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px'); wrap.appendChild(p); setTimeout(() => p.remove(), 800); } },
  float(wrap, x, y, text, cls = '') { const f = document.createElement('b'); f.className = 'fxf ' + cls; f.textContent = text; f.style.left = x + 'px'; f.style.top = y + 'px'; wrap.appendChild(f); setTimeout(() => f.remove(), 1000); },
  title(wrap, big, small = '') { wrap.querySelectorAll('.stitle').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'stitle'; t.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ''}`; wrap.appendChild(t); setTimeout(() => t.remove(), 2200); }
};
/* ---------- 결과 화면: 일반 팝업과 분리된 #result (바깥 클릭·Esc로 닫히지 않아요, 버튼으로만 진행) ---------- */
const GameResult = {
  el() { let r = $('#result'); if (!r) { r = document.createElement('div'); r.id = 'result'; document.body.appendChild(r); } return r; },
  open() { return !!($('#result') && $('#result').innerHTML); },
  hide() { const r = $('#result'); if (r) r.innerHTML = ''; },
  /* o: { type: 'over'|'clear'|'stage', title, sub, reason, rows:[[이름, 값]], tip, badge, best, meaning, stars, grade, buttons:[{t, act, v, cls}] , delay } */
  show(o) {
    if (Store.st && Store.st.demo && o.type !== 'stage') {   // 교사 시연: 다시 시연 · 전체 지도 · 교사용 자료
      const again = (o.buttons || []).find(b => b.fn && /다시|↺|새 카드/.test(b.t));
      o = Object.assign({}, o, { badge: '', best: '', buttons: [{ t: '↺ 다시 시연하기', fn: again ? again.fn : () => window.render() }, { t: '🗺️ 전체 탐험 지도로 돌아가기', act: 'go', v: 'explore' }, { t: '📘 교사용 자료로 돌아가기', act: 'exitDemo' }] });
    }
    const r = this.el(), over = o.type === 'over', d = o.delay != null ? o.delay : over ? 600 : 350, less = GameCfg.fxLess();
    r.innerHTML = `<div class="rs-dim ${over ? 'over' : 'clear'}"></div>`; SFX.play(over ? 'fail' : 'ok');
    setTimeout(() => { if (!r.innerHTML) return; SFX.play(over ? 'over' : 'clear');
      const stars = o.stars != null ? `<div class="rs-stars">${[1, 2, 3].map(i => `<span class="${i <= o.stars ? 'on' : ''}" style="animation-delay:${.15 * i}s">★</span>`).join('')}</div>` : '';
      r.innerHTML = `<div class="rs-dim ${over ? 'over' : 'clear'} on"></div>${!over && !less ? '<div class="rs-conf">' + Array.from({ length: 36 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .8}s;background:${['#ffd84d', '#7ccf6a', '#5bc0eb', '#ff8fa3', '#b28dff'][i % 5]}"></i>`).join('') + '</div>' : ''}
      <div class="rs-box ${over ? 'over' : 'clear'}" role="alertdialog" aria-modal="true" aria-label="${o.title}">
        <div class="rs-title">${o.title}</div>${o.sub ? `<div class="rs-sub">${o.sub}</div>` : ''}${stars}${o.grade ? `<div class="rs-grade">개인 등급 <b>${o.grade}</b></div>` : ''}
        ${o.reason ? `<p class="rs-reason">${over ? '❗ ' : ''}${o.reason}</p>` : ''}
        ${o.rows && o.rows.length ? `<table class="rs-rows">${o.rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>` : ''}
        ${o.best ? `<p class="rs-best">🏆 ${o.best}</p>` : ''}${o.badge ? `<p class="rs-badge">🏅 ${o.badge}</p>` : ''}
        ${o.meaning ? `<p class="rs-meaning">“${o.meaning}”</p>` : ''}${o.tip ? `<p class="rs-tip">💡 다음 도전 도움말: ${o.tip}</p>` : ''}${o.extra || ''}
        <div class="row center rs-btns">${(o.buttons || []).map((b, i) => `<button class="btn ${b.cls || (i === 0 ? (over ? 'orange' : 'green') : 'white')} ${i === 0 ? 'big' : ''}" data-rs="${i}">${b.t}</button>`).join('')}</div></div>`;
      r.querySelectorAll('[data-rs]').forEach(btn => btn.addEventListener('click', () => { const b = o.buttons[+btn.dataset.rs]; SFX.play('click'); GameResult.hide(); if (b.fn) b.fn(); else if (b.act) A[b.act](b.v); }));
      const f = r.querySelector('[data-rs="0"]'); if (f) f.focus();
    }, d);
  }
};
/* 개인 기록(학급 점수와 무관): 이전 성공 기록은 실패로 덮어쓰지 않아요 */
function gameRec(id) { const s = Store.st; s.l1.games = s.l1.games || {}; const g = s.l1.games[id] = Object.assign({ found: true, done: false, tries: 0, fails: 0 }, s.l1.games[id]); g.best = g.best || {}; return g; }

/* 저장소(localStorage)를 쓸 수 없는 브라우저인지 확인해요 → 쓸 수 없으면 이번 화면에서만 진행돼요 */
function storageOk() { try { const k = 'dmz2:__t'; localStorage.setItem(k, '1'); const ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); return ok; } catch (e) { return false; } }
