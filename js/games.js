/* 1차시 선택 미니게임: 두루미의 긴 여행 · 두 마음을 잇는 다리 — 만든 이: 민석쌤
   · 1차시 필수 조건과 학급 점수에는 들어가지 않아요 (기록·배지만 남겨요)
   · 선생님이 교사 화면에서 끄면 보이지 않아요 */
(function () {
const st = () => Store.st;
const G = () => { const s = st(); s.l1.games = s.l1.games || {}; return s.l1.games; };
const gamesOn = () => Klass.settings(st().cls).games !== false;
const GAME_INFO = {
  crane: { n: '두루미의 긴 여행', ic: '🦢', where: '습지', d: '두루미를 조종해 안전한 습지까지 날아가요.', unlock: s => !!s.l1.acts.wetland },
  bridge: { n: '두 마음을 잇는 다리', ic: '🌉', where: '평화 전망대', d: '두 탐험가가 서로 도와 다리를 이어요.', unlock: s => !!s.l1.acts.tower }
};
window.GAME_INFO = GAME_INFO;
/* 탐험 지도에서 발견한 게임 (현장에서 처음 시작하면 '발견') */
function found(id) { const g = G(); return !!(g[id] && g[id].found); }
function markFound(id) { const g = G(); g[id] = Object.assign({ found: true, done: false, tries: 0 }, g[id], { found: true }); Store.save(true); }
window.Games = { on: gamesOn, found, markFound, info: GAME_INFO,
  available: id => gamesOn() && GAME_INFO[id].unlock(st()),
  menuHTML() { if (!gamesOn()) return ''; const list = Object.keys(GAME_INFO).filter(id => found(id)); if (!list.length) return '';
    return `<button class="btn white sm" data-act="gamesMenu">🎮 미니게임</button>`; } };
A.gamesMenu = () => { const g = G();
  modal(`<h2>🎮 선택 미니게임</h2><p class="sub">탐험 지도에서 발견한 게임을 다시 할 수 있어요. (꼭 하지 않아도 돼요)</p>
  <div class="mgrid">${Object.entries(GAME_INFO).map(([id, x]) => found(id) ? `<button class="mcard ${g[id] && g[id].done ? 'done' : ''}" data-act="gameGo" data-v="${id}"><span class="ic">${x.ic}</span><b>${x.n} ${g[id] && g[id].done ? '🏅' : ''}</b><small>${x.d}</small></button>`
    : `<div class="mcard" style="opacity:.55"><span class="ic">❔</span><b>아직 발견하지 않았어요</b><small>${x.where} 활동을 마치면 그곳에 나타나요</small></div>`).join('')}</div>
  <div class="row end"><button class="btn white" data-act="close">닫기</button></div>`); };
A.gameGo = id => { closeModal(); markFound(id); go(id); };

/* ================= 두루미의 긴 여행 (횡스크롤 비행) ================= */
const VH = 600, L = 9000;
const C = {
  thermals: [{ x0: 900, x1: 1060 }, { x0: 2200, x1: 2380 }, { x0: 4300, x1: 4480 }, { x0: 6900, x1: 7080 }],
  winds: [{ x0: 2600, x1: 3500, yMax: 260 }, { x0: 4700, x1: 5300, yMax: 230 }, { x0: 6800, x1: 8000, yMax: 140 }],
  wetlands: [{ x0: 0, x1: 300 }, { x0: 3650, x1: 3950 }, { x0: 7150, x1: 7400 }],
  goal: { x0: 8600, x1: 9000 },
  corridor: [{ x0: 5400, x1: 6800, y0: 150, y1: 270 }],
  lights: [{ x: 5650, y: 330 }, { x: 5900, y: 380 }, { x: 6150, y: 320 }, { x: 6400, y: 390 }, { x: 6650, y: 340 }, { x: 3200, y: 420 }]
};
const SEC = [{ x: 0, n: '1구간 · 비행 연습' }, { x: 1800, n: '2구간 · 기류와 쉼터' }, { x: 5000, n: '3구간 · 안전한 길 고르기' }];
let F = null;
function craneInit() {
  F = { x: 120, y: 420, vy: 0, hp: 100, check: 120, fails: 0, t: 0, tut: 0, msg: '', msgT: 0, done: false, paused: true, up: false, down: false, dragY: null, warnT: 0, rest: 0 };
}
function inside(a) { return F.x >= a.x0 && F.x <= a.x1; }
function craneStep(dt) {
  if (F.paused || F.done) return;
  F.t += dt; const v = Input.vec(), up = F.up || v.y < -.3, down = F.down || v.y > .3;
  let target = up ? -230 : down ? 230 : 25;
  if (F.dragY != null) target = clamp((F.dragY - F.y) * 3, -230, 230);
  const th = C.thermals.some(inside), wind = C.winds.find(w => inside(w) && F.y < w.yMax), wet = C.wetlands.find(inside), cor = C.corridor.find(c => inside(c) && F.y >= c.y0 && F.y <= c.y1);
  if (th) target -= 160;                      // 상승 기류: 쉽게 올라가요
  F.vy += (target - F.vy) * Math.min(1, dt * 4); F.y = clamp(F.y + F.vy * dt, 60, 500);
  let speed = 150, drain = 1.2;
  if (up && !th) drain += 2.4;                // 힘으로 올라가면 지쳐요
  if (wind) { speed *= .45; drain += 7; }     // 강한 맞바람
  if (cor) drain = 0;                         // 안전한 비행 통로
  const resting = wet && F.y > 455;
  if (resting) { speed *= .35; drain = -22; F.check = Math.max(F.check, wet.x0 + 40); if (F.hp < 100 && F.rest++ % 40 === 0) say('🌾 습지에서 쉬는 중… 체력이 차올라요'); }
  // 인공조명·시설물: 가까이 가면 눈부셔서 방향을 바꾸도록 안내
  C.lights.forEach(l => { const d = Math.hypot(l.x - F.x, l.y - F.y); if (d < 120) { drain += 9; if (F.t - F.warnT > 2.5) { F.warnT = F.t; say('💡 불빛이 눈부셔요! 높이를 바꿔 불빛을 피해요'); SFX.play('warn'); } }
    if (Math.abs(l.x - F.x) < 18 && F.y > l.y + 10) { F.y = l.y + 10; F.vy = Math.min(0, F.vy); } });
  F.hp = clamp(F.hp - drain * dt, 0, 100); F.x += speed * dt;
  if (F.x >= C.goal.x0 && F.y > 430) return craneWin();
  if (F.x >= C.goal.x0 && F.x > C.goal.x1 - 40) { F.x = C.goal.x1 - 40; say('⬇️ 목적지 습지예요! 아래로 내려가 내려앉아요'); }
  if (F.hp <= 0) { F.fails++; F.paused = true; G().crane.tries = (G().crane.tries || 0) + 1; Store.save(true);
    modal(`<div class="center"><h2>🌾 잠깐 쉬어 가요</h2><p>두루미가 많이 지쳤어요. 가까운 쉼터에서 힘을 되찾고 다시 날아요.</p>${F.fails >= 2 ? '<p class="infobox">💡 도움말: 노란 화살표가 <b>상승 기류</b>와 <b>안전한 비행 통로</b>를 알려 줘요. 맞바람이 부는 높은 곳은 피하고, 지치면 습지로 내려가 쉬어요.</p>' : ''}<button class="btn green" data-act="craneResume">쉼터에서 다시 날기 ▶</button></div>`); }
  // 튜토리얼 (처음 10~15초)
  if (F.tut === 0 && F.t > .5) { F.tut = 1; say('▲ 버튼(또는 ↑·W)을 눌러 높이 올라가 봐요'); }
  if (F.tut === 1 && up) { F.tut = 2; say('좋아요! 이번엔 ▼ 버튼(↓·S)으로 내려가요'); }
  if (F.tut === 2 && down) { F.tut = 3; say('잘했어요! 회오리 무늬(상승 기류)에 들어가면 쉽게 올라가요'); }
  if (F.tut === 3 && th) { F.tut = 4; say('🌀 상승 기류! 힘을 덜 쓰고 올라가요'); }
  const sec = SEC.filter(s => F.x >= s.x).pop(); if (sec && sec !== F.sec) { F.sec = sec; if (sec.x) say('📍 ' + sec.n); }
  if (F.msgT > 0) F.msgT -= dt;
}
function say(t) { F.msg = t; F.msgT = 3.2; }
function craneWin() {
  F.done = true; SFX.play('ok'); const g = G(); g.crane = Object.assign(g.crane || {}, { found: true, done: true, at: Date.now(), badge: true }); Store.save();
  Life.timeout(() => modal(`<div class="center"><div style="font-size:54px">🦢🦢🦢</div><h2>🏅 두루미가 안전한 습지에 도착했어요!</h2><p class="big">“철새가 먼 길을 안전하게 이동하려면 쉴 곳과 깨끗한 자연이 필요해요. DMZ의 습지는 철새에게 소중한 쉼터가 될 수 있어요.”</p><p class="ok">📖 탐험 수첩에 <b>두루미 여행 배지</b>가 생겼어요.</p><div class="row center"><button class="btn white" data-act="craneAgain">다시 하기</button><button class="btn green" data-act="go" data-v="explore">탐험으로 돌아가기 ▶</button></div></div>`), 2200);
}
A.craneResume = () => { closeModal(); F.x = F.check; F.y = 470; F.vy = 0; F.hp = 100; F.paused = false; say('쉼터에서 다시 출발! 🦢'); };
A.craneAgain = () => { closeModal(); craneInit(); F.paused = false; };
A.craneStart = () => { closeModal(); F.paused = false; G().crane.tries = (G().crane.tries || 0); Store.save(true); };

function drawCrane(g, x, y, t, s = 1, land = false) {
  const flap = land ? .1 : Math.sin(t * 9) * .7;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = '#1e2a33'; g.save(); g.rotate(-.15 + flap); g.beginPath(); g.ellipse(-4, -6, 34, 9, -.3, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(4, -4, 22, 7, -.3, 0, 7); g.fill(); g.restore();  // 뒤 날개
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 26, 11, 0, 0, 7); g.fill();                       // 몸
  g.strokeStyle = '#1e2a33'; g.lineWidth = 5; g.beginPath(); g.moveTo(20, -3); g.lineTo(40, -10); g.stroke();   // 검은 목
  g.fillStyle = '#fff'; g.beginPath(); g.arc(43, -11, 5, 0, 7); g.fill(); g.fillStyle = '#e8332f'; g.beginPath(); g.arc(44, -14, 2.5, 0, 7); g.fill(); // 머리·붉은 정수리
  g.strokeStyle = '#7d6b4c'; g.lineWidth = 3; g.beginPath(); g.moveTo(47, -11); g.lineTo(56, -9); g.stroke();   // 부리
  g.strokeStyle = '#333'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-22, 2); g.lineTo(-44, land ? 22 : 5); g.stroke();          // 다리
  g.fillStyle = '#1e2a33'; g.save(); g.rotate(.1 - flap); g.beginPath(); g.ellipse(-2, -2, 32, 8, .3, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(6, -1, 20, 6, .3, 0, 7); g.fill(); g.restore(); // 앞 날개
  g.restore();
}
function craneDraw(g, W, H, t) {
  const sc = H / VH, vw = W / sc, cx = F.x - vw * .25;   // 두루미는 화면 왼쪽 1/4 지점
  g.setTransform(sc, 0, 0, sc, 0, 0); g.imageSmoothingEnabled = false;
  const sky = g.createLinearGradient(0, 0, 0, VH); sky.addColorStop(0, '#7fc8f8'); sky.addColorStop(1, '#d9f1ff'); g.fillStyle = sky; g.fillRect(0, 0, vw, VH);
  // 패럴랙스: 먼 산(0.15) · 숲 언덕(0.45) · 가까운 땅(1)
  const ridge = (k, base, amp, col, step) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, VH); for (let sx = 0; sx <= vw + step; sx += step) { const wx = sx + cx * k; g.lineTo(sx, base - Math.abs(Math.sin(wx / 260) * amp) - Math.abs(Math.sin(wx / 97)) * amp * .3); } g.lineTo(vw, VH); g.fill(); };
  ridge(.15, 420, 120, '#9cc4dd', 24); ridge(.45, 470, 70, '#5fa863', 16);
  for (let i = Math.floor(cx * .45 / 120) - 1; i < (cx * .45 + vw) / 120 + 1; i++) { const sx = i * 120 - cx * .45; g.fillStyle = '#2f8a45'; g.fillRect(sx, 455 - (i * 37 % 25), 14, 30); g.beginPath(); g.arc(sx + 7, 450 - (i * 37 % 25), 22, 0, 7); g.fill(); }
  g.fillStyle = '#7fbf5f'; g.fillRect(0, 500, vw, 100);
  // 강과 습지 (가까운 땅)
  g.fillStyle = '#4fb6e3'; g.fillRect(0, 540, vw, 18);
  C.wetlands.concat([C.goal]).forEach(w => { const sx = w.x0 - cx; if (sx > vw || sx + (w.x1 - w.x0) < 0) return; g.fillStyle = '#6fc3e8'; g.fillRect(sx, 505, w.x1 - w.x0, 60); g.fillStyle = '#3f9b4c'; for (let k = 0; k < (w.x1 - w.x0) / 14; k++) g.fillRect(sx + k * 14, 495 - (k % 3) * 6, 4, 18 + (k % 3) * 6);
    g.font = '18px Jua'; g.fillStyle = '#1e4a2c'; g.textAlign = 'center'; g.fillText(w === C.goal ? '🏁 목적지 습지' : '🌾 쉼터 습지', sx + (w.x1 - w.x0) / 2, 590); });
  // 상승 기류 · 맞바람 · 안전 통로 · 불빛
  C.thermals.forEach(a => { const sx = a.x0 - cx; if (sx > vw || sx + 200 < 0) return; g.strokeStyle = '#ffffffaa'; g.lineWidth = 3; for (let k = 0; k < 6; k++) { const yy = (VH - ((t * 90 + k * 90) % 520)); g.beginPath(); g.ellipse(sx + (a.x1 - a.x0) / 2, yy, 40 + k * 3, 10, 0, 0, 7); g.stroke(); } if (F.fails >= 2) hint(g, sx + (a.x1 - a.x0) / 2, 120, '상승 기류'); });
  C.winds.forEach(w => { const sx = w.x0 - cx; if (sx > vw || sx + (w.x1 - w.x0) < 0) return; g.fillStyle = '#ffffff22'; g.fillRect(sx, 0, w.x1 - w.x0, w.yMax); g.strokeStyle = '#ffffffcc'; g.lineWidth = 3; for (let k = 0; k < 14; k++) { const yy = 30 + (k * 47) % (w.yMax - 20), xx = sx + ((k * 173 - t * 260) % (w.x1 - w.x0) + (w.x1 - w.x0)) % (w.x1 - w.x0); g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + 40, yy); g.stroke(); } g.fillStyle = '#1e4a2c'; g.font = '16px Jua'; g.fillText('⬅️ 강한 맞바람', sx + 70, 24); });
  C.corridor.forEach(c => { const sx = c.x0 - cx; if (sx > vw || sx + (c.x1 - c.x0) < 0) return; g.fillStyle = '#fff6b866'; g.fillRect(sx, c.y0, c.x1 - c.x0, c.y1 - c.y0); g.setLineDash([12, 10]); g.strokeStyle = '#ffd84d'; g.lineWidth = 3; g.strokeRect(sx, c.y0, c.x1 - c.x0, c.y1 - c.y0); g.setLineDash([]); g.fillStyle = '#1e4a2c'; g.font = '16px Jua'; g.fillText('✨ 안전한 비행 통로', sx + 90, c.y0 - 8); if (F.fails >= 2) hint(g, sx + 60, (c.y0 + c.y1) / 2, '이 길로!'); });
  C.lights.forEach(l => { const sx = l.x - cx; if (sx < -100 || sx > vw + 100) return; g.fillStyle = '#5b6b7a'; g.fillRect(sx - 4, l.y, 8, 500 - l.y); const gl = g.createRadialGradient(sx, l.y, 4, sx, l.y, 110); gl.addColorStop(0, '#fff6a8ee'); gl.addColorStop(1, '#fff6a800'); g.fillStyle = gl; g.beginPath(); g.arc(sx, l.y, 110, 0, 7); g.fill(); g.fillStyle = '#fff6a8'; g.beginPath(); g.arc(sx, l.y, 10, 0, 7); g.fill(); });
  // 두루미 (도착하면 무리와 함께 내려앉아요)
  if (F.done) { [[-90, -40], [-50, 20], [60, -30], [100, 10]].forEach(([dx, dy], i) => drawCrane(g, vw * .25 + dx + 200, Math.min(500, 300 + dy + (t % 4) * 50), t + i, .9, true)); }
  drawCrane(g, vw * .25, F.y, t, 1.1, F.done || (C.wetlands.some(inside) && F.y > 455));
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
}
function hint(g, x, y, t) { g.fillStyle = '#ffd84d'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + 30); g.lineTo(x - 14, y + 8); g.lineTo(x + 14, y + 8); g.closePath(); g.fill(); g.stroke(); g.font = '16px Jua'; g.fillStyle = '#1e4a2c'; g.textAlign = 'center'; g.fillText(t, x, y); }
window.__crane = () => F;
Screens.crane = {
  render(root) {
    if (!gamesOn()) { root.innerHTML = '<div class="center-box panel"><h2>선생님이 미니게임을 꺼 두었어요</h2><button class="btn green" data-act="go" data-v="explore">탐험으로</button></div>'; return; }
    markFound('crane'); craneInit(); document.body.classList.add('play'); root.className = 'playwrap';
    root.innerHTML = `<div class="gwrap"><canvas id="gcv"></canvas><div class="ghud"><span class="hchip">💪 체력 <i class="bar"><b id="hpb"></b></i></span><span class="hchip">🏁 <i class="bar"><b id="dsb"></b></i></span><span class="hchip" id="secb"></span></div>
      <div class="gmsg" id="gmsg"></div><div class="updown"><button class="ud" id="btnUp" aria-label="위로">▲</button><button class="ud" id="btnDn" aria-label="아래로">▼</button></div>
      <div class="ctop"><button class="btn white sm" data-act="craneHelp">❓ 어떻게 해요?</button><button class="btn white sm" data-act="go" data-v="explore">◀ 탐험</button></div></div>`;
    const cv = $('#gcv'), g = cv.getContext('2d'); let d = 1;
    const fit = () => { const r = cv.parentElement.getBoundingClientRect(); d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; }; fit(); Life.on(window, 'resize', fit);
    const hold = (el, k) => { Life.on(el, 'pointerdown', e => { e.preventDefault(); F[k] = true; el.setPointerCapture(e.pointerId); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => Life.on(el, ev, () => { F[k] = false; })); };
    hold($('#btnUp'), 'up'); hold($('#btnDn'), 'down');
    // 화면 세로 드래그로도 높이를 바꿔요
    Life.on(cv, 'pointerdown', e => { cv.setPointerCapture(e.pointerId); const r = cv.getBoundingClientRect(); F.dragY = (e.clientY - r.top) / r.height * VH; });
    Life.on(cv, 'pointermove', e => { if (F.dragY == null) return; const r = cv.getBoundingClientRect(); F.dragY = (e.clientY - r.top) / r.height * VH; });
    ['pointerup', 'pointercancel'].forEach(ev => Life.on(cv, ev, () => { F.dragY = null; }));
    let last = performance.now();
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!$('#modal').innerHTML) craneStep(dt); craneDraw(g, cv.width, cv.height, now / 1000);
      const hp = $('#hpb'); if (hp) { hp.style.width = F.hp + '%'; hp.style.background = F.hp < 30 ? '#ff5a5a' : '#7ccf6a'; $('#dsb').style.width = Math.min(100, F.x / L * 100) + '%'; $('#secb').textContent = (F.sec || SEC[0]).n; const m = $('#gmsg'); m.textContent = F.msgT > 0 ? F.msg : ''; m.classList.toggle('on', F.msgT > 0); }
      Life.raf(loop); };
    Life.raf(loop); A.craneHelp(true);
  },
  leave() { F = null; }
};
A.craneHelp = first => modal(`<h2>🦢 두루미의 긴 여행</h2><p>두루미는 앞으로 저절로 날아가요. 여러분은 <b>높이</b>만 정해 주면 돼요.</p>
  <div class="helpflow"><div class="hstep"><span>⬆️⬇️</span><p>▲▼ 버튼, ↑↓·W/S 키, 화면을 위아래로 끌기</p></div><i>→</i><div class="hstep"><span>🌀</span><p>상승 기류에서는 쉽게 올라가요</p></div><i>→</i><div class="hstep"><span>🌾</span><p>지치면 습지로 내려가 쉬어요</p></div><i>→</i><div class="hstep"><span>💡</span><p>불빛과 맞바람은 피해요</p></div></div>
  <div class="row end"><button class="btn green" data-act="${first === true ? 'craneStart' : 'close'}">${first === true ? '출발! ▶' : '닫기'}</button></div>`);

/* ================= 두 마음을 잇는 다리 (두 탐험가 협력 퍼즐) ================= */
/* 기호: # 벽 · ~ 물 · . 땅 · P 발판 · L 손잡이 · C/D 단서 · K/M 잠금 장치 · G 문 · a b x y 다리 · T 도착 · S/R 장치 · 1 2 시작 */
const STAGES = [
  { n: '스테이지 1 · 서로 도와주기', tip: '탐험가 A가 발판(⬜)을 밟고 있으면 B 쪽 다리가 나타나요. B는 건너가서 손잡이를 당겨 A의 길을 열어 줘요.', map: [
    '#############',
    '#....~~..~.T#',
    '#.1..~~.2~.T#',
    '#.P..aa..b..#',
    '#....~~..~.L#',
    '#############'] },
  { n: '스테이지 2 · 서로 다른 정보', tip: '두 탐험가는 서로 다른 단서(📜)를 갖고 있어요. 단서를 읽고, 잠금 장치(🔒)에는 친구가 본 그림을 넣어요. 캐릭터를 바꿔 가며 확인해요.', map: [
    '#############',
    '#1.C..#..D.2#',
    '#.....#.....#',
    '#..K..#..M..#',
    '###GG###GG###',
    '#.....TT....#',
    '#############'] },
  { n: '스테이지 3 · 함께 완성하기', tip: 'A가 먼저 장치(⚙️)를 작동해 다리 앞부분을 만들면, B가 이어서 장치를 작동해 다리를 완성해요. 가운데 섬에서 만나요.', map: [
    '#############',
    '#1...~~~~..2#',
    '#...xxTyy...#',
    '#.S.~~T~~.R.#',
    '#....~~~~...#',
    '#############'] }];
const SYMS = ['🌿', '💧', '⭐'];
let B = null;
function bridgeInit(k) {
  const S = STAGES[k], grid = S.map.map(r => r.split('')), pos = {};
  grid.forEach((row, y) => row.forEach((c, x) => { if (c === '1' || c === '2') { pos[c] = { x, y }; row[x] = '.'; } }));
  B = { k, S, grid, A: pos['1'], B: pos['2'], cur: 'A', lever: false, clueA: false, clueB: false, setK: false, setM: false, s1: false, s2: false, grow: {}, msg: S.tip, done: false, symA: SYMS[0], symB: SYMS[1], stepT: 0, t: 0 };
}
const tile = (x, y) => (B.grid[y] || [])[x] || '#';
function bridgeOn(c) {
  if (c === 'a') return B.lever; if (c === 'b') return B.lever || onPlate();
  if (c === 'x') return B.s1; if (c === 'y') return B.s2; return false;
}
const onPlate = () => tile(B.A.x, B.A.y) === 'P' || tile(B.B.x, B.B.y) === 'P';
function walkable(x, y, who) {
  const c = tile(x, y), other = who === 'A' ? B.B : B.A;
  if (other.x === x && other.y === y) return false;
  if (c === '#' || c === '~' || c === 'K' || c === 'M' || c === 'L' || c === 'S' || c === 'R' || c === 'C' || c === 'D') return false;
  if (c === 'G') return B.setK && B.setM;
  if ('abxy'.includes(c)) return bridgeOn(c);
  return true;
}
function bMove(dx, dy) {
  if (B.done) return; const p = B[B.cur], nx = p.x + dx, ny = p.y + dy;
  if (walkable(nx, ny, B.cur)) { const wasOn = onPlate(); p.x = nx; p.y = ny; SFX.play('click'); if (onPlate() !== wasOn) { SFX.play(onPlate() ? 'snap' : 'click'); if (onPlate()) bMsg('⬜ 발판을 밟았어요! 건너편에 다리가 나타났어요.'); } bCheck(); }
  else if ('abxy'.includes(tile(nx, ny))) bMsg('아직 다리가 없어요. 친구가 도와줘야 해요.');
}
function near(p, ch) { for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (tile(p.x + dx, p.y + dy) === ch) return true; return false; }
function bAct() {
  if (B.done) return; const p = B[B.cur], me = B.cur;
  if (near(p, 'L')) { if (!B.lever) { B.lever = true; B.grow.a = B.t; SFX.play('ok'); bMsg('🔧 손잡이를 당겼어요! 두 다리가 단단히 고정됐어요.'); } return; }
  if (near(p, 'C') && me === 'A') { B.clueA = true; SFX.play('find'); bMsg(`📜 A의 단서: 그림 ${B.symA} 이(가) 그려져 있어요. 친구 쪽 잠금 장치에 필요해요!`); return; }
  if (near(p, 'D') && me === 'B') { B.clueB = true; SFX.play('find'); bMsg(`📜 B의 단서: 그림 ${B.symB} 이(가) 그려져 있어요. 친구 쪽 잠금 장치에 필요해요!`); return; }
  if (near(p, 'K') && me === 'A') return lockPick('K');
  if (near(p, 'M') && me === 'B') return lockPick('M');
  if (near(p, 'S') && me === 'A') { if (!B.s1) { B.s1 = true; B.grow.x = B.t; SFX.play('ok'); bMsg('⚙️ 다리 앞부분이 펼쳐졌어요! 이제 친구가 이어서 작동해요.'); } return; }
  if (near(p, 'R') && me === 'B') { if (!B.s1) { SFX.play('warn'); bMsg('⚙️ 아직 작동하지 않아요. 먼저 친구(A)가 자기 장치를 작동해야 해요.'); return; } if (!B.s2) { B.s2 = true; B.grow.y = B.t; SFX.play('ok'); bMsg('🌉 다리가 이어졌어요! 가운데 섬에서 함께 만나요.'); } return; }
  bMsg('가까이에 작동할 장치가 없어요.');
}
function lockPick(which) {
  const need = which === 'K' ? 'clueB' : 'clueA', mine = which === 'K' ? 'A' : 'B';
  if (!B[need]) { SFX.play('warn'); bMsg(`🔒 이 잠금 장치에는 친구(${mine === 'A' ? 'B' : 'A'})가 가진 단서의 그림이 필요해요. 캐릭터를 바꿔 친구의 단서를 먼저 읽어요.`); return; }
  modal(`<h2>🔒 잠금 장치 (${mine})</h2><p>친구가 읽은 단서의 그림을 넣어요.</p><div class="row center">${SYMS.map(s => `<button class="btn white big" data-act="lockSet" data-v="${which}:${s}" style="font-size:40px">${s}</button>`).join('')}</div>`);
}
A.lockSet = v => { const [w, s] = v.split(':'), ok = s === (w === 'K' ? B.symB : B.symA); closeModal();
  if (!ok) { SFX.play('warn'); bMsg('🤔 그림이 달라요. 친구의 단서를 다시 확인해 봐요.'); return; }
  B[w === 'K' ? 'setK' : 'setM'] = true; SFX.play('ok'); bMsg(B.setK && B.setM ? '🚪 두 잠금 장치가 모두 풀려 문이 열렸어요!' : '🔓 한쪽 잠금 장치가 풀렸어요. 다른 쪽도 풀어야 문이 열려요.'); if (B.setK && B.setM) B.grow.G = B.t; };
function bSwitch() { B.cur = B.cur === 'A' ? 'B' : 'A'; B.camT = B.t; SFX.play('pick'); bMsg(`🔄 이제 탐험가 ${B.cur}을(를) 움직여요`); }
function bMsg(t) { B.msg = t; const el = $('#bmsg'); if (el) el.textContent = t; }
function bCheck() {
  if (tile(B.A.x, B.A.y) === 'T' && tile(B.B.x, B.B.y) === 'T' && !B.done) { B.done = true; B.doneT = B.t; SFX.play('ok');
    Life.timeout(() => { if (B.k < 2) modal(`<div class="center"><h2>🎉 ${B.S.n} 성공!</h2><p>두 탐험가가 함께 도착했어요.</p><button class="btn green" data-act="bridgeNext">다음 스테이지 ▶</button></div>`);
      else { const g = G(); g.bridge = Object.assign(g.bridge || {}, { found: true, done: true, at: Date.now(), badge: true }); Store.save();
        modal(`<div class="center"><div style="font-size:54px">🧑‍🤝‍🧑💛</div><h2>🏅 두 마음을 잇는 다리 완성!</h2><p class="big">“혼자서는 건너기 어려웠지만 서로 도와주니 함께 도착할 수 있었어요. 평화는 서로를 이해하고 협력하는 데서 시작해요.”</p><p class="note">이 게임은 혼자서 두 탐험가를 번갈아 움직이는 퍼즐이에요. 짝과 함께 방법을 의논해 보세요.</p><div class="row center"><button class="btn white" data-act="bridgeRetry" data-v="0">처음부터</button><button class="btn green" data-act="go" data-v="explore">탐험으로 돌아가기 ▶</button></div></div>`); } }, 1400); }
}
A.bridgeNext = () => { closeModal(); bridgeInit(B.k + 1); bMsg(B.S.tip); Screens.bridge.paint(); };
A.bridgeRetry = v => { closeModal(); bridgeInit(+v || 0); bMsg(B.S.tip); Screens.bridge.paint(); };
A.bridgeRestage = () => A.bridgeRetry(B ? B.k : 0);
A.bSwitch = () => bSwitch(); A.bAct = () => bAct();
function bridgeDraw(g, W, H) {
  const rows = B.grid.length, cols = B.grid[0].length, ts = Math.floor(Math.min(W / cols, H / rows)), ox = (W - ts * cols) / 2, oy = (H - ts * rows) / 2, t = B.t;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#5f9e62'; g.fillRect(0, 0, W, H);
  const at = (x, y) => [ox + x * ts, oy + y * ts];
  B.grid.forEach((row, y) => row.forEach((c, x) => { const [px, py] = at(x, y);
    g.fillStyle = (x + y) % 2 ? '#9fdb85' : '#93d17a'; g.fillRect(px, py, ts, ts);
    if (c === '#') { g.fillStyle = '#6f7d6a'; g.fillRect(px, py, ts, ts); g.fillStyle = '#8a9a84'; g.fillRect(px + 3, py + 3, ts - 6, ts / 2 - 4); }
    if (c === '~' || 'abxy'.includes(c)) { g.fillStyle = '#3f9fcf'; g.fillRect(px, py, ts, ts); g.fillStyle = '#bfeeff'; g.fillRect(px + ((t * 30 + y * 17) % ts), py + ts * .3, ts * .3, 3); g.fillRect(px + ((t * 22 + x * 29) % ts), py + ts * .7, ts * .25, 3); }
    if ('abxy'.includes(c) && bridgeOn(c)) { const k = Math.min(1, (t - (B.grow[c] || (c === 'b' ? (B.plateT || 0) : 0))) * 3); g.fillStyle = '#b07a43'; g.fillRect(px, py + ts * .15, ts * Math.max(.2, k), ts * .7); g.strokeStyle = '#7a5230'; g.lineWidth = 2; for (let k2 = 1; k2 < 4; k2++) { g.beginPath(); g.moveTo(px + k2 * ts / 4, py + ts * .15); g.lineTo(px + k2 * ts / 4, py + ts * .85); g.stroke(); } }
    if (c === 'G' && !(B.setK && B.setM)) { g.fillStyle = '#8a6a3a'; for (let k = 0; k < 4; k++) g.fillRect(px + k * ts / 4 + 3, py, 6, ts); }
    const em = { P: onPlate() ? '🟩' : '⬜', L: B.lever ? '✅' : '🔧', C: '📜', D: '📜', K: B.setK ? '🔓' : '🔒', M: B.setM ? '🔓' : '🔒', T: '🚩', S: B.s1 ? '✅' : '⚙️', R: B.s2 ? '✅' : '⚙️' }[c];
    if (em) { g.font = `${ts * .6}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(em, px + ts / 2, py + ts / 2); }
  }));
  // 두 탐험가 (지금 움직이는 쪽에 노란 고리)
  [['A', 'hero'], ['B', 'hero2']].forEach(([k, kind]) => { const p = B[k], [px, py] = at(p.x, p.y);
    if (B.cur === k && !B.done) { const r = ts * .55 + Math.sin(t * 5) * 3; g.strokeStyle = '#ffd84d'; g.lineWidth = 4; g.beginPath(); g.ellipse(px + ts / 2, py + ts * .85, r, r * .4, 0, 0, 7); g.stroke(); }
    if (!drawHero(g, px + ts / 2, py + ts * .95, 0, B.done ? 1 + Math.floor(t * 8) % 6 : 0, ts * 1.15, kind)) { g.font = `${ts * .7}px serif`; g.fillText(k === 'A' ? '🧒' : '👧', px + ts / 2, py + ts / 2); }
    g.font = `bold ${ts * .28}px Jua`; g.fillStyle = '#fff'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; g.strokeText(k, px + ts / 2, py + 4); g.fillText(k, px + ts / 2, py + 4); });
  if (B.done) { const [ax, ay] = at(B.A.x, B.A.y), [bx, by] = at(B.B.x, B.B.y); g.font = `${ts * .6}px serif`; g.fillText('💛', (ax + bx) / 2 + ts / 2, Math.min(ay, by) - ((t - B.doneT) * 40 % 40)); }
}
window.__bridge = () => B;
Screens.bridge = {
  render(root) {
    if (!gamesOn()) { root.innerHTML = '<div class="center-box panel"><h2>선생님이 미니게임을 꺼 두었어요</h2><button class="btn green" data-act="go" data-v="explore">탐험으로</button></div>'; return; }
    markFound('bridge'); bridgeInit(0); document.body.classList.add('play'); root.className = 'playwrap';
    root.innerHTML = `<div class="gwrap"><canvas id="bcv"></canvas><div class="ghud"><span class="hchip" id="bst"></span><span class="hchip" id="bcur"></span></div><div class="bmsg" id="bmsg">${B.msg}</div>
      <div class="joy" id="bjoy"><div class="knob"></div></div><div class="cbtns"><button class="btn blue" id="bsw">🔄 캐릭터 바꾸기 <small>(Tab)</small></button><button class="btn green" id="bact">✋ 작동하기 <small>(E)</small></button></div>
      <div class="ctop"><button class="btn white sm" data-act="bridgeHelp">❓ 어떻게 해요?</button><button class="btn white sm" data-act="bridgeRestage">↺ 이 스테이지 다시</button><button class="btn white sm" data-act="go" data-v="explore">◀ 탐험</button></div></div>`;
    const cv = $('#bcv'), g = cv.getContext('2d'); let d = 1;
    const fit = () => { const r = cv.parentElement.getBoundingClientRect(); d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; }; fit(); Life.on(window, 'resize', fit);
    joystick($('#bjoy'));
    Life.on($('#bsw'), 'pointerdown', e => { e.preventDefault(); bSwitch(); }); Life.on($('#bact'), 'pointerdown', e => { e.preventDefault(); bAct(); });
    Life.on(window, 'keydown', e => { if ($('#modal').innerHTML || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase();
      if (k === 'tab') { e.preventDefault(); bSwitch(); } else if (k === 'e' || k === ' ') { e.preventDefault(); bAct(); }
      else { const dir = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] }[k]; if (dir && !e.repeat) { e.preventDefault(); bMove(...dir); B.stepT = .28; } } });
    let last = performance.now();
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; B.t += dt;
      // 조이스틱·키를 누르고 있으면 한 칸씩 이어서 움직여요
      const v = Input.vec(); B.stepT -= dt; if ((Math.abs(v.x) > .5 || Math.abs(v.y) > .5) && B.stepT <= 0 && !$('#modal').innerHTML) { Math.abs(v.x) > Math.abs(v.y) ? bMove(Math.sign(v.x), 0) : bMove(0, Math.sign(v.y)); B.stepT = .2; }
      if (onPlate() && !B.plateWas) B.plateT = B.t; B.plateWas = onPlate();
      bridgeDraw(g, cv.width, cv.height); const s1 = $('#bst'); if (s1) { s1.textContent = B.S.n; $('#bcur').textContent = `지금 움직이는 탐험가: ${B.cur}`; }
      Life.raf(loop); };
    Life.raf(loop); A.bridgeHelp(true);
  },
  paint() { const s1 = $('#bst'); if (s1) s1.textContent = B.S.n; },
  leave() { B = null; }
};
A.bridgeHelp = first => modal(`<h2>🌉 두 마음을 잇는 다리</h2><p>평화 전망대에 마련된 <b>가상 협력 체험장</b>이에요. 두 탐험가를 번갈아 움직여 서로 도와요.</p>
  <div class="helpflow"><div class="hstep"><span>🕹️</span><p>조이스틱·방향키·WASD로 움직여요</p></div><i>→</i><div class="hstep"><span>🔄</span><p>캐릭터 바꾸기(Tab)로 친구를 움직여요</p></div><i>→</i><div class="hstep"><span>✋</span><p>장치 옆에서 작동하기(E)</p></div><i>→</i><div class="hstep"><span>🚩</span><p>두 사람 모두 깃발에 도착!</p></div></div>
  <p class="tip">💡 ${B ? B.S.tip : ''}</p><div class="row end"><button class="btn green" data-act="close">${first === true ? '시작! ▶' : '닫기'}</button></div>`);
})();
