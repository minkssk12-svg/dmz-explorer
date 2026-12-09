/* 탐험편 선택 미니게임: 두루미의 긴 여행 · 두 마음을 잇는 다리 (v7)
   · 탐험 필수 조건과 학급 점수에는 들어가지 않아요 (개인 기록·배지만 남겨요)
   · 선생님이 교사 화면에서 끄면 보이지 않아요
   · v7: 공통 상태(READY→COUNTDOWN→PLAYING⇄PAUSED→CLEAR/GAME_OVER), 잠긴 결과 화면, 고정 시간 간격 시뮬레이션 */
(function () {
const st = () => Store.st;
const G = () => { const s = st(); s.l1.games = s.l1.games || {}; return s.l1.games; };
const gamesOn = () => Klass.settings(st().cls).games !== false;
/* 결과 화면의 의미 문장 (교사용 모범 답안에도 그대로 보여 줘요) */
const GAME_MEANING = window.GAME_MEANING = { crane: '철새가 먼 길을 안전하게 이동하려면 쉴 곳과 깨끗한 자연이 필요해요. DMZ의 습지는 철새에게 소중한 쉼터가 될 수 있어요.', bridge: ['서로의 발판이 되어 주면 혼자서는 갈 수 없는 길이 열려요.', '서로 다른 정보를 나누면 함께 문을 열 수 있어요.'], bridgeEnd: '혼자서는 건너기 어려웠지만 서로 도와주니 함께 도착할 수 있었어요. 평화는 서로를 이해하고 협력하는 데서 시작해요.', signal: '평화는 서로를 존중하는 작은 행동에서 시작돼요. 생명을 아끼고 안전을 지키는 것도 평화를 만드는 일이에요.' };
const GAME_INFO = {
  crane: { n: '두루미의 긴 여행', ic: '🦢', where: '습지', d: '두루미를 조종해 안전한 습지까지 날아가요.', unlock: s => !!s.l1.acts.wetland },
  bridge: { n: '두 마음을 잇는 다리', ic: '🌉', where: '평화 전망대', d: '두 탐험가가 서로 도와 다리를 이어요.', unlock: s => !!s.l1.acts.tower },
  signal: { n: '평화 신호등', ic: '🚦', where: '평화 전망대', d: '상황을 보고 ✔ GO 또는 ✖ STOP을 빠르게 골라요.', unlock: s => !!s.l1.acts.tower || !!s.l1.acts.miniSignal }
};
window.GAME_INFO = GAME_INFO;
/* 그림 파일을 받으면 여기에 경로를 적어요 (비어 있으면 코드로 그린 그림을 써요 → 없는 파일을 찾지 않아 화면이 깨지지 않아요) */
const GAME_ART = { craneSprite: 'assets/games/crane-sprite.webp', craneDay: 'assets/games/crane-bg-day.webp', craneDusk: 'assets/games/crane-bg-dusk.webp', cloud: 'assets/games/cloud.webp' };
/* 그림을 못 불러와도 코드로 그린 그림으로 대신해요 (화면이 깨지지 않아요) */
const ART = {};
function art(k) { if (ART[k]) return ART[k]; const im = new Image(); im.onload = () => { im.ok = true; }; im.onerror = () => { im.bad = true; }; if (GAME_ART[k]) im.src = GAME_ART[k]; return ART[k] = im; }
let DARKCLOUD = null;
function darkCloud() { const c = art('cloud'); if (!c.ok) return null; if (DARKCLOUD) return DARKCLOUD; const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const g = k.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(52,58,84,.72)'; g.fillRect(0, 0, k.width, k.height); return DARKCLOUD = k; }
function found(id) { if (st().demo) return true; const g = G(); return !!(g[id] && g[id].found) || (id === 'signal' && !!st().l1.acts.miniSignal); }
function markFound(id) { gameRec(id); Store.save(true); }
const available = id => gamesOn() && (!!st().demo || GAME_INFO[id].unlock(st()));   // 교사 시연: 모든 미니게임 바로 열기
window.Games = { on: gamesOn, found, markFound, info: GAME_INFO, available, art: GAME_ART,
  menuHTML() { if (!gamesOn()) return ''; if (!Object.keys(GAME_INFO).some(found)) return ''; return `<button class="btn white sm" data-act="gamesMenu">🎮 미니게임</button>`; } };
A.gamesMenu = () => { sigCompat(); const g = G();
  modal(`<h2>🎮 선택 미니게임</h2><p class="sub">탐험 지도에서 발견한 게임을 다시 할 수 있어요. (꼭 하지 않아도 돼요)</p>
  <div class="mgrid">${Object.entries(GAME_INFO).map(([id, x]) => found(id) && available(id) ? `<button class="mcard ${g[id] && g[id].done ? 'done' : ''}" data-act="gameGo" data-v="${id}"><span class="ic">${x.ic}</span><b>${x.n} ${g[id] && g[id].done ? '🏅' : ''}</b><small>${x.d}</small>${g[id] && g[id].best && g[id].best.stars ? `<small>🏆 최고 ${'★'.repeat(g[id].best.stars)}${g[id].best.grade ? ' · ' + g[id].best.grade : ''}</small>` : ''}</button>`
    : `<div class="mcard" style="opacity:.55"><span class="ic">❔</span><b>아직 발견하지 않았어요</b><small>${x.where} 활동을 마치면 그곳에 나타나요</small></div>`).join('')}</div>
  <div class="row end"><button class="btn white" data-act="close">닫기</button></div>`); };
A.gameGo = id => { closeModal(); if (!available(id)) return; markFound(id); go(id); };
/* 주소로 바로 들어와도 잠금 조건을 다시 확인해요 */
function gate(root, id) {
  if (!gamesOn()) { root.innerHTML = '<div class="center-box panel"><h2>선생님이 미니게임을 꺼 두었어요</h2><button class="btn green" data-act="go" data-v="explore">탐험으로</button></div>'; return false; }
  if (!available(id)) { root.innerHTML = `<div class="center-box panel"><div class="bigemoji">🔒</div><h2>아직 열리지 않은 게임이에요</h2><p>탐험 지도에서 <b>${GAME_INFO[id].where}</b> 활동을 먼저 마쳐요.</p><button class="btn green" data-act="go" data-v="explore">탐험으로</button></div>`; return false; }
  return true;
}
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LVTXT = lv => PLAY_LV[lv] ? PLAY_LV[lv].n : PLAY_LV.normal.n;
function lvPicker(game, onPick) {
  const cur = GameCfg.level(game);
  return `<div class="lvpick">${Object.entries(PLAY_LV).map(([k, x]) => `<button class="chip ${k === cur ? 'on' : ''}" data-lv="${k}" data-game="${game}">${x.n}<small>${x.d}</small></button>`).join('')}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-lv][data-game]'); if (!b) return; GameCfg.setOwn(b.dataset.game, b.dataset.lv); b.parentElement.querySelectorAll('[data-lv]').forEach(x => x.classList.toggle('on', x === b)); SFX.play('pick'); });

/* =====================================================================
   🦢 두루미의 긴 여행 — 횡스크롤 비행
   아무것도 안 하면 서서히 내려가 맨 아래로, 위만 누르면 맨 위로 가요.
   안전 통로(관문)의 빈틈은 언제나 맨 위·맨 아래를 피해 있어서 직접 높이를 맞춰야만 통과할 수 있어요.
   ===================================================================== */
const VH = 600, YMIN = 40, YMAX = 520, GAPTOP = 92, GAPBOT = 468, LAND = 470;
const SECS = [{ x0: 0, x1: 6000, sp: 220, n: '1구간 · 비행 연습', drain: .6, gapAdd: 40, step: 1150 },
  { x0: 6000, x1: 17500, sp: 270, n: '2구간 · 바람의 계곡', drain: 1.3, gapAdd: 0, step: 950 },
  { x0: 17500, x1: 29400, sp: 330, n: '3구간 · 마지막 습지', drain: 1.8, gapAdd: -15, step: 800 }];
const WET = [{ x0: 0, x1: 520, cp: 120 }, { x0: 6000, x1: 6600, cp: 6080 }, { x0: 17500, x1: 18100, cp: 17580 }];
const GOAL = { x0: 29400, x1: 30500 }, L = GOAL.x0;
const LVP = { help: { sp: .85, gap: 260, dmg: .55, drain: .7, ring: 78 }, normal: { sp: 1, gap: 190, dmg: 1, drain: 1, ring: 58 }, challenge: { sp: 1.12, gap: 150, dmg: 1.25, drain: 1.15, ring: 48 } };
function craneLevel(lv, seed) {
  const P = LVP[lv] || LVP.normal, R = rng(seed), gates = [], rings = [], winds = [], lights = [];
  let prev = 300, i = 0;
  SECS.forEach((S, si) => {
    for (let x = S.x0 + (si ? 900 : 1500); x < S.x1 - 450; x += S.step) {
      const gh = P.gap + S.gapAdd, lo = GAPTOP + gh / 2, hi = GAPBOT - gh / 2, mid = (lo + hi) / 2;
      const reach = .5 * 260 * (S.step / (S.sp * P.sp));          // 실제로 올라가고 내려갈 수 있는 높이만큼만 바꿔요
      let c = i % 2 ? mid + R() * (hi - mid) : lo + R() * (mid - lo);
      c = clamp(clamp(c, prev - reach, prev + reach), lo, hi);
      gates.push({ x, c, gh, si, id: i++ }); prev = c;
    }
  });
  gates.forEach((g, k) => { const n = gates[k + 1]; if (!n || n.si !== g.si) return; const mx = (g.x + n.x) / 2, my = clamp((g.c + n.c) / 2 + (R() - .5) * 60, GAPTOP + 30, GAPBOT - 30);
    if (k % 2 === 0 || g.si === 0) rings.push({ x: mx, y: my, r: P.ring, si: g.si });
    if (g.si === 1 && k % 3 !== 2) { const both = Math.min(g.c, n.c); if (both > 300) winds.push({ x0: g.x + 60, x1: n.x - 60, y0: YMIN - 10, y1: 230, s: 'top' }); else if (Math.max(g.c, n.c) < 300) winds.push({ x0: g.x + 60, x1: n.x - 60, y0: 380, y1: YMAX + 10, s: 'low' }); }
    if (g.si === 2) lights.push({ x: mx + 120, y: my < 280 ? 430 : 150, r: 64 }); });
  // 마지막 가속: 목적지 앞 상승 기류 3개
  [28200, 28650, 29100].forEach((x, k) => rings.push({ x, y: 300 + k * 50, r: P.ring + 10, si: 2, fin: true }));
  return { P, gates, rings, winds, lights, seed };
}
let F = null;
function craneInit(keepLevel) {
  const lv = GameCfg.level('crane'), seed = keepLevel && F ? F.lvl.seed : (Date.now() & 0xffff) + 7;
  const lvl = keepLevel && F && F.lv === lv ? F.lvl : craneLevel(lv, seed);
  F = { lv, lvl, x: 120, y: 470, vy: 0, hp: 100, cp: 120, t: 0, msg: '', msgT: 0, up: false, down: false, dragY: null, boostT: 0, safeT: 0, combo: 0, bestCombo: 0,
    passed: 0, missed: 0, ringsGot: 0, hurtT: {}, dmg: { gate: 0, light: 0, wind: 0, tired: 0 }, lastHurt: '', sec: null, acc: 0, fx: [], speedNow: 0,
    sm: GameSM(), sessFails: F ? F.sessFails || 0 : 0, tut: 0 };
  F.lvl.gates.forEach(g => { g.done = null; }); F.lvl.rings.forEach(r => { r.done = null; });
}
function say(t, sec = 3) { F.msg = t; F.msgT = sec; }
const secAt = x => SECS.filter(s => x >= s.x0).pop();
function hurt(kind, amount, label) {
  amount *= F.lvl.P.dmg; F.hp = Math.max(0, F.hp - amount); F.dmg[kind] = (F.dmg[kind] || 0) + amount; F.lastHurt = kind; F.combo = 0;
  F.fx.push({ k: 'hit', t: .35 }); SFX.play('hit'); const w = $('.gwrap'); Fx.shake(w, 5, 200); if (label) say(label, 2);
}
/* 한 번의 작은 시간 간격(1/120초)만큼 진행 — 화면이 30fps든 60fps든 결과가 같아요 */
function craneTick(dt) {
  const S = secAt(F.x), P = F.lvl.P, v = Input.vec(); F.sec = S;
  const up = F.up || v.y < -.3, down = F.down || v.y > .3;
  let target = up ? -270 : down ? 270 : 55;                    // 놓으면 천천히 내려가요
  if (F.dragY != null) target = clamp((F.dragY - F.y) * 4, -270, 270);
  F.vy += (target - F.vy) * Math.min(1, dt * 9);
  const py = F.y; F.y = clamp(F.y + F.vy * dt, YMIN, YMAX);
  const wet = WET.find(w => F.x >= w.x0 && F.x <= w.x1), inGoal = F.x >= GOAL.x0;
  const wind = F.lvl.winds.find(w => F.x >= w.x0 && F.x <= w.x1 && F.y >= w.y0 && F.y <= w.y1);
  let sp = S.sp * P.sp, drain = S.drain * P.drain;
  if (F.boostT > 0) { F.boostT -= dt; sp *= 1.4; }
  if (F.safeT > 0) { F.safeT -= dt; drain *= .2; }
  if (up && F.boostT <= 0 && !F.dragY) drain += 1;              // 힘껏 날갯짓하면 조금 더 지쳐요
  if (wind) { sp *= .6; drain += 6; F.dmg.wind += 6 * dt; F.lastHurt = 'wind'; if (!F.hurtT.w || F.t - F.hurtT.w > 2.5) { F.hurtT.w = F.t; say('🌬️ 강한 맞바람! 높이를 바꿔 바람을 피해요', 2); SFX.play('warn'); } }
  const resting = wet && F.y >= LAND;
  if (resting) { sp *= .35; drain = -30; }
  if (wet && F.cp < wet.cp) { F.cp = wet.cp; if (wet.cp > 200) { say('🚩 체크포인트! 쉼터 습지에 도착했어요', 2.5); SFX.play('coin'); } }
  if (inGoal) sp = Math.min(sp, 200);
  F.hp = clamp(F.hp - drain * dt, 0, 100); if (drain > 0) F.dmg.tired += S.drain * P.drain * dt;
  F.speedNow = sp; const px = F.x; F.x += sp * dt;
  // 관문(안전 통로): 지나간 순간을 놓치지 않도록 이전 위치~지금 위치 사이를 검사해요
  for (const g of F.lvl.gates) { if (g.done || px > g.x || F.x < g.x) continue;
    const yy = py + (F.y - py) * ((g.x - px) / Math.max(1e-6, F.x - px));
    if (Math.abs(yy - g.c) <= g.gh / 2 - 6) { g.done = 'ok'; F.passed++; F.combo++; F.bestCombo = Math.max(F.bestCombo, F.combo); F.safeT = 2; F.hp = Math.min(100, F.hp + 2); F.fx.push({ k: 'gate', t: .5 }); SFX.play('pick'); }
    else { g.done = 'miss'; F.missed++; hurt('gate', 16, yy < g.c ? '⛈️ 먹구름에 부딪혔어요! 노란 안전 통로로 지나가요' : '💡 조명 기둥에 부딪혔어요! 노란 안전 통로로 지나가요'); } }
  for (const r of F.lvl.rings) { if (r.done || px > r.x || F.x < r.x) continue;
    const yy = py + (F.y - py) * ((r.x - px) / Math.max(1e-6, F.x - px));
    if (Math.abs(yy - r.y) <= r.r) { r.done = 'ok'; F.ringsGot++; F.combo++; F.bestCombo = Math.max(F.bestCombo, F.combo); F.boostT = 2.5; F.hp = Math.min(100, F.hp + 6); F.fx.push({ k: 'ring', t: .6 }); SFX.play('boost'); }
    else r.done = 'miss'; }
  // 인공조명: 닿는 순간 한 번, 계속 닿아 있으면 1초마다 조금씩 (매 프레임 깎이지 않아요)
  for (const l of F.lvl.lights) { if (Math.hypot(l.x - F.x, l.y - F.y) < l.r) { const k = 'l' + l.x; if (!F.hurtT[k] || F.t - F.hurtT[k] > 1) { hurt('light', F.hurtT[k] && F.t - F.hurtT[k] < 1.2 ? 5 : 10, '💡 불빛 때문에 눈이 부셔요! 높이를 바꿔요'); F.hurtT[k] = F.t; } } }
  if (inGoal && F.y >= LAND) return craneEnd(true);
  if (F.x > GOAL.x1 - 60) { F.x = GOAL.x1 - 60; if (F.msgT <= 0) say('⬇️ 목적지 습지예요! 아래로 내려가 내려앉아요', 2); }
  if (F.hp <= 0) return craneEnd(false);
  // 튜토리얼 (처음 10~15초)
  if (F.tut === 0 && F.t > .3) { F.tut = 1; say('▲ 버튼(↑·W)을 누르고 있으면 올라가요'); }
  if (F.tut === 1 && up) { F.tut = 2; say('좋아요! 손을 떼면 천천히 내려가요. ▼(↓·S)는 빨리 내려가요'); }
  if (F.tut === 2 && F.t > 5) { F.tut = 3; say('노란 테두리 안전 통로를 지나면 COMBO! 빙글빙글 상승 기류 링은 힘을 줘요', 4); }
  if (F.msgT > 0) F.msgT -= dt;
  F.t += dt;
}
function craneStep(dt) {
  if (!F || !F.sm.live) return;
  F.acc += Math.min(dt, .1); const h = 1 / 120;
  while (F.acc >= h && F.sm.live) { craneTick(h); F.acc -= h; }
  if (F.sec !== F.shownSec && F.sec) { F.shownSec = F.sec; const w = $('.gwrap'); if (w) Fx.title(w, F.sec.n.split(' · ')[1], F.sec.n.split(' · ')[0]); }
}
window.__craneSim = (policy, opt = {}) => { // 테스트용: 그림 없이 같은 규칙으로 끝까지 시뮬레이션
  const keep = F; GameCfg.setOwn('crane', opt.lv || 'normal'); F = null; craneInit(); if (opt.seed) { F.lvl = craneLevel(F.lv, opt.seed); }
  F.sm.set('PLAYING'); const dt = opt.dt || 1 / 60; let n = 0; const fn = new Function('F', 'return (' + policy + ')(F)');
  const saveEnd = craneEndHook; craneEndHook = ok => { F.endOk = ok; F.sm.set(ok ? 'CLEAR' : 'GAME_OVER'); };
  while (F.sm.live && n < 60 * 400) { const c = fn(F) || {}; F.up = !!c.up; F.down = !!c.down; craneStep(dt); n++; }
  craneEndHook = saveEnd; const r = { ok: !!F.endOk, t: +F.t.toFixed(1), x: Math.round(F.x), hp: +F.hp.toFixed(1), passed: F.passed, missed: F.missed, rings: F.ringsGot, combo: F.bestCombo, gates: F.lvl.gates.length, dmg: F.dmg }; F = keep; return r;
};
let craneEndHook = null;
function craneEnd(ok) {
  if (craneEndHook) return craneEndHook(ok);
  if (!F.sm.set(ok ? 'CLEAR' : 'GAME_OVER')) return;    // 성공·실패 처리는 한 번만
  Input.reset(); F.up = F.down = false; F.dragY = null;
  const g = gameRec('crane'); g.tries++;
  const total = F.lvl.gates.length, rate = F.passed / Math.max(1, F.passed + F.missed), time = Math.round(F.t);
  const rows = [['비행 거리', `${Math.min(100, Math.round(F.x / L * 100))}%`], ['통과한 안전 통로', `${F.passed} / ${total}`], ['상승 기류 링', `${F.ringsGot}개`], ['최고 COMBO', F.bestCombo], ['비행 시간', `${time}초`], ['조작 난이도', LVTXT(F.lv)]];
  if (ok) {
    const stars = F.hp >= 55 && rate >= .9 ? 3 : rate >= .7 ? 2 : 1, grade = stars === 3 ? (F.bestCombo >= 15 && F.missed === 0 ? 'S' : 'A') : stars === 2 ? 'B' : 'C';
    const prev = g.best || {}, better = !prev.stars || stars > prev.stars || (stars === prev.stars && time < (prev.time || 1e9));
    g.done = true; g.badge = true; g.at = Date.now(); if (better) g.best = { stars, grade, time, combo: Math.max(F.bestCombo, prev.combo || 0), lv: F.lv, at: Date.now() }; else g.best.combo = Math.max(F.bestCombo, prev.combo || 0);
    Store.save();
    F.landT = F.t;
    GameResult.show({ type: 'clear', title: 'MISSION CLEAR!', sub: '두루미가 안전한 습지에 도착했어요', stars, grade, rows,
      best: better ? (prev.stars ? '개인 최고 기록 갱신!' : '첫 기록이 저장됐어요!') : `개인 최고 기록: ${'★'.repeat(prev.stars)} · ${prev.time}초`,
      badge: '두루미 여행 배지 (탐험 수첩)', meaning: GAME_MEANING.crane,
      buttons: [{ t: '탐험으로 돌아가기 ▶', act: 'go', v: 'explore' }, { t: '↺ 다시 비행하기', fn: () => craneRestart(false) }] });
  } else {
    g.fails = (g.fails || 0) + 1; F.sessFails++; Store.save(true);
    const main = Object.entries(F.dmg).sort((a, b) => b[1] - a[1])[0][0];
    const why = { gate: '안전 통로 밖으로 날다가 먹구름·조명 기둥에 여러 번 부딪혔어요.', light: '인공조명 가까이 날아 눈이 부셔 힘이 빠졌어요.', wind: '강한 맞바람 속에서 오래 날아 힘이 다 빠졌어요.', tired: '쉬지 않고 오래 날아 힘이 다 빠졌어요.' }[main];
    const tip = { gate: '노란 테두리 안전 통로가 화면 오른쪽에 보이면 미리 그 높이로 올라가거나 내려가요. 손을 떼면 천천히 내려가는 것도 기억해요.', light: '불빛은 둥근 노란 빛 범위만 피하면 돼요. 불빛과 반대쪽 높이로 날아요.', wind: '하얀 바람 줄무늬가 보이면 바람이 없는 높이로 옮겨요.', tired: '빙글빙글 상승 기류 링을 지나면 힘이 차고 빨라져요. 링 가운데를 노려요.' }[main];
    const btns = [{ t: '↺ 다시 도전하기', fn: () => craneRestart(false) }];
    if (F.cp > 200) btns.push({ t: '🚩 체크포인트에서 시작', fn: () => craneRestart(true) });
    if (F.sessFails >= 2 && F.lv !== 'help') btns.push({ t: '🤝 도움 모드로 다시', cls: 'blue', fn: () => { GameCfg.setOwn('crane', 'help'); craneRestart(false); } });
    btns.push({ t: '◀ 탐험으로', act: 'go', v: 'explore' });
    GameResult.show({ type: 'over', title: 'GAME OVER', sub: '도전 실패', reason: why, rows, tip: F.sessFails >= 2 && F.lv !== 'help' ? tip + ' 어렵다면 도움 모드(넓은 통로·느린 속도)도 있어요. 도움 모드로 성공해도 배지는 똑같아요.' : tip, buttons: btns });
  }
}
function craneRestart(fromCp) {
  const cp = F.cp, keepLv = fromCp;
  craneInit(keepLv);
  if (fromCp) { F.x = cp; F.cp = cp; F.y = LAND; F.hp = 80; F.lvl.gates.forEach(g => { if (g.x < cp) g.done = 'skip'; }); F.lvl.rings.forEach(r => { if (r.x < cp) r.done = 'skip'; }); F.tut = 9; }
  craneCount();
}
function craneCount() { const w = $('.gwrap'); F.sm.set('COUNTDOWN'); countdown(w, () => { F.sm.set('PLAYING'); }); }

/* ---------- 그림: 하늘·구름(0.05) · 먼 산(0.15) · 숲(0.4) · 습지(1) · 앞 갈대(1.3) ---------- */
let CR = null;   // 두루미 픽셀 스프라이트 (코드로 만든 6장)
function craneSprites() {
  if (CR) return CR; CR = [];
  for (let f = 0; f < 6; f++) {
    const c = document.createElement('canvas'); c.width = 48; c.height = 32; const g = c.getContext('2d'); const ph = Math.sin(f / 6 * Math.PI * 2);
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const wing = (back) => { const wy = Math.round(13 - ph * 9), col = back ? '#b9c3c9' : '#ffffff'; for (let k = 0; k < 7; k++) { const yy = Math.round(13 + (wy - 13) * (k / 6)); px(14 + k * 2 - (back ? 2 : 0), Math.min(13, yy), 3, Math.abs(yy - 13) + 3, col); }
      const ty = Math.round(13 + (wy - 13)); px(24 - (back ? 2 : 0), Math.min(13, ty) - 1, 6, 3, back ? '#2a3640' : '#1e2a33'); };
    wing(true);
    px(12, 12, 16, 6, '#ffffff'); px(10, 13, 4, 4, '#ffffff'); px(6, 14, 5, 2, '#1e2a33');      // 몸·꼬리깃
    px(27, 10, 3, 4, '#1e2a33'); px(29, 8, 3, 3, '#1e2a33'); px(31, 6, 3, 3, '#1e2a33');       // 검은 목
    px(33, 5, 4, 3, '#ffffff'); px(34, 4, 2, 1, '#e8332f'); px(37, 6, 5, 1, '#8b7a55');        // 머리·붉은 정수리·부리
    px(4, 17, 8, 1, '#3b3b3b');                                                                  // 다리
    wing(false); px(12, 18, 16, 1, '#c9d3d8');
    CR.push(c);
  }
  return CR;
}
const FLAP = [0, 5, 1, 2, 3, 5];   // 받은 그림 6장의 날갯짓 순서
function drawCraneSpr(g, x, y, t, scale, ang, flapHz, land) {
  const sp = art('craneSprite');
  if (sp.ok) { const fr = land ? 5 : FLAP[Math.floor(t * flapHz * 6) % 6], w = 117 * scale / 2.6 * 1.25, h = w * 222 / 234;
    g.save(); g.translate(x, y); g.rotate(ang); g.imageSmoothingEnabled = false; g.drawImage(sp, fr * 234, 0, 234, 222, -w * .5, -h * .52, w, h); g.restore(); return; }
  const fr = land ? 0 : Math.floor(t * flapHz * 6) % 6, im = craneSprites()[fr];
  g.save(); g.translate(x, y); g.rotate(ang); g.imageSmoothingEnabled = false; g.drawImage(im, -24 * scale, -16 * scale, 48 * scale, 32 * scale); g.restore();
}
function craneDraw(g, W, H, now) {
  const t = now / 1000, sc = H / VH, vw = W / sc, cx = F.x - vw * .25;
  g.setTransform(sc, 0, 0, sc, 0, 0); g.imageSmoothingEnabled = false;
  const S = F.sec || SECS[0], dusk = S === SECS[2] ? 1 : 0, bd = art('craneDay'), bk = art('craneDusk');
  if (bd.ok) {   // 받은 배경(가로 반복): 하늘·먼 산·습지 (원경, 0.2배 속도)
    const k = VH / bd.height, tw = bd.width * k, off = (cx * .2) % tw, mix = clamp((F.x - 16500) / 1500, 0, 1);
    g.imageSmoothingEnabled = true;
    for (let x = -off; x < vw; x += tw - 1) { g.drawImage(bd, x, 0, tw, VH); if (bk.ok && mix > 0) { g.globalAlpha = mix; g.drawImage(bk, x, 0, tw, VH); g.globalAlpha = 1; } }
    g.imageSmoothingEnabled = false;
  } else {
  const sky = g.createLinearGradient(0, 0, 0, VH); sky.addColorStop(0, dusk ? '#f7a76b' : '#6fbaf2'); sky.addColorStop(.6, dusk ? '#fcd9a8' : '#bfe5ff'); sky.addColorStop(1, '#e8f7ff'); g.fillStyle = sky; g.fillRect(0, 0, vw, VH);
  // 구름 (아주 멀리)
  g.fillStyle = '#ffffffcc'; for (let i = -1; i < vw / 420 + 2; i++) { const wx = Math.floor((cx * .05) / 420) + i, sx = wx * 420 - cx * .05, yy = 50 + (wx * 97 % 120); for (let k = 0; k < 4; k++) g.fillRect(Math.round(sx + k * 22), Math.round(yy - (k % 2) * 10), 44, 18); }
  const ridge = (k, base, amp, col, step, f1, f2) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, VH); for (let sx = 0; sx <= vw + step; sx += step) { const wx = sx + cx * k; g.lineTo(sx, Math.round((base - Math.abs(Math.sin(wx / f1) * amp) - Math.abs(Math.sin(wx / f2)) * amp * .35) / 4) * 4); } g.lineTo(vw, VH); g.fill(); };
  ridge(.15, 430, 150, dusk ? '#b38fb6' : '#8fb9d6', 16, 300, 110); ridge(.15, 455, 90, dusk ? '#8e7aa8' : '#7aa6c4', 16, 190, 70);
  ridge(.4, 485, 70, '#4f9a55', 12, 140, 51);
  for (let i = Math.floor(cx * .4 / 90) - 1; i < (cx * .4 + vw) / 90 + 1; i++) { const sx = Math.round(i * 90 - cx * .4), hh = 30 + (i * 37 % 26); g.fillStyle = '#2f7d3f'; g.fillRect(sx + 10, 470 - hh, 8, hh); g.fillStyle = '#3c9a4c'; g.fillRect(sx, 450 - hh, 28, 22); g.fillRect(sx + 4, 438 - hh, 20, 14); }
  }
  // 가까운 땅·강
  if (!bd.ok) {
  g.fillStyle = '#7fbf5f'; g.fillRect(0, 500, vw, 100); g.fillStyle = '#6aae4d'; for (let i = Math.floor(cx / 40); i < (cx + vw) / 40; i++) g.fillRect(Math.round(i * 40 - cx), 500 + (i * 13 % 3) * 4, 20, 4);
  g.fillStyle = '#4fb6e3'; g.fillRect(0, 548, vw, 16); g.fillStyle = '#bfeeff'; for (let i = Math.floor(cx / 70); i < (cx + vw) / 70; i++) g.fillRect(Math.round(i * 70 - cx + (t * 40 % 70)), 553, 16, 3);
  }
  WET.concat([GOAL]).forEach(w => { const sx = w.x0 - cx, ww = w.x1 - w.x0; if (sx > vw || sx + ww < 0) return; g.fillStyle = '#5fb8de'; g.fillRect(sx, 505, ww, 60); g.fillStyle = '#9fdcf5'; for (let k = 0; k < ww / 60; k++) g.fillRect(sx + k * 60 + (t * 20 % 30), 520 + (k % 3) * 12, 24, 3);
    g.fillStyle = '#3f8f45'; for (let k = 0; k < ww / 16; k++) g.fillRect(Math.round(sx + k * 16), 492 - (k % 3) * 6, 4, 22 + (k % 3) * 6); g.fillStyle = '#8a5a2b'; for (let k = 0; k < ww / 48; k++) g.fillRect(Math.round(sx + k * 48 + 6), 486 - (k % 3) * 6, 4, 8);
    g.font = '18px Jua'; g.textAlign = 'center'; g.fillStyle = '#1e4a2c'; g.fillText(w === GOAL ? '🏁 목적지 습지 · 내려앉기' : w.cp > 200 ? '🚩 체크포인트 습지' : '🌾 출발 습지', sx + ww / 2, 590); });
  // 맞바람
  F.lvl.winds.forEach(w => { const sx = w.x0 - cx, ww = w.x1 - w.x0; if (sx > vw || sx + ww < 0) return; g.fillStyle = '#ffffff26'; g.fillRect(sx, w.y0, ww, w.y1 - w.y0); g.fillStyle = '#ffffffd0'; for (let k = 0; k < ww / 30; k++) { const yy = w.y0 + 20 + (k * 53) % Math.max(20, w.y1 - w.y0 - 40), xx = sx + (((k * 173 - t * 380) % ww) + ww) % ww; g.fillRect(Math.round(xx), Math.round(yy), 34, 3); } g.fillStyle = '#1e4a2c'; g.font = '16px Jua'; g.textAlign = 'left'; g.fillText('⬅️ 강한 맞바람', sx + 10, w.s === 'top' ? w.y1 - 8 : w.y0 + 18); });
  // 인공조명
  F.lvl.lights.forEach(l => { const sx = l.x - cx; if (sx < -120 || sx > vw + 120) return; g.fillStyle = '#5b6b7a'; g.fillRect(Math.round(sx - 4), l.y, 8, Math.max(0, 500 - l.y)); const gl = g.createRadialGradient(sx, l.y, 4, sx, l.y, l.r); gl.addColorStop(0, '#fff6a8ee'); gl.addColorStop(1, '#fff6a800'); g.fillStyle = gl; g.beginPath(); g.arc(sx, l.y, l.r, 0, 7); g.fill(); g.fillStyle = '#fff6a8'; g.fillRect(Math.round(sx - 8), l.y - 6, 16, 12); });
  // 관문: 위는 먹구름(기상 변화 구역), 아래는 조명 기둥 · 가운데 빈틈이 안전 통로
  F.lvl.gates.forEach(gt => { const sx = gt.x - cx; if (sx < -80 || sx > vw + 80) return; const top = gt.c - gt.gh / 2, bot = gt.c + gt.gh / 2, near = sx < vw * .25 + 900;
    const dc = darkCloud();
    if (dc) { for (let yy = top - 52; yy > -60; yy -= 46) { const ww = 118 + ((gt.id * 13 + yy) % 3) * 8; g.drawImage(dc, sx - ww / 2 + ((yy / 46) % 2 ? 8 : -8), yy, ww, ww * dc.height / dc.width); } }
    else { g.fillStyle = '#5d6378'; g.fillRect(Math.round(sx - 26), 0, 52, top); g.fillStyle = '#767d94'; for (let k = 0; k < top / 26; k++) g.fillRect(Math.round(sx - 34 + (k % 2) * 8), k * 26, 34, 18); }
    g.fillStyle = '#9fb7ff'; for (let k = 0; k < 4; k++) g.fillRect(Math.round(sx - 18 + k * 12), Math.round(top - 6 + ((t * 120 + k * 17) % 30)), 2, 8);
    g.fillStyle = '#4d5866'; g.fillRect(Math.round(sx - 10), bot, 20, Math.max(0, 500 - bot)); g.fillStyle = '#fff3a0'; g.fillRect(Math.round(sx - 16), bot, 32, 10); const gl = g.createRadialGradient(sx, bot + 5, 2, sx, bot + 5, 46); gl.addColorStop(0, '#fff6a8aa'); gl.addColorStop(1, '#fff6a800'); g.fillStyle = gl; g.fillRect(sx - 46, bot - 41, 92, 92);
    if (gt.done !== 'miss' && near) { g.strokeStyle = gt.done === 'ok' ? '#7ccf6a' : '#ffd84d'; g.lineWidth = 4; g.setLineDash([10, 6]); g.lineDashOffset = -t * 30; g.strokeRect(Math.round(sx - 30), top + 4, 60, gt.gh - 8); g.setLineDash([]); }
    if (!gt.done && F.lv === 'help') { g.fillStyle = '#ffd84d'; g.beginPath(); g.moveTo(sx - 44, gt.c); g.lineTo(sx - 60, gt.c - 10); g.lineTo(sx - 60, gt.c + 10); g.fill(); } });
  // 상승 기류 링
  F.lvl.rings.forEach(r => { const sx = r.x - cx; if (sx < -100 || sx > vw + 100 || r.done === 'ok') return; g.save(); g.translate(sx, r.y); const s = 1 + Math.sin(t * 6) * .06; g.scale(.42 * s, s);
    g.strokeStyle = r.done === 'miss' ? '#ffffff55' : '#7df3ff'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, r.r, 0, 7); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r.r - 8, t * 4, t * 4 + 4); g.stroke(); g.restore();
    g.fillStyle = '#ffffffcc'; for (let k = 0; k < 3; k++) g.fillRect(Math.round(sx - 3), Math.round(r.y + r.r - ((t * 90 + k * 30) % (r.r * 2))), 6, 10); });
  // 두루미 + 효과
  const bx = vw * .25, ang = clamp(F.vy / 700, -.45, .45), land = F.sm.s === 'CLEAR' || (WET.some(w => F.x >= w.x0 && F.x <= w.x1) && F.y >= LAND);
  if (F.boostT > 0) { g.fillStyle = '#ffffffaa'; for (let k = 0; k < 6; k++) g.fillRect(Math.round(bx - 80 - ((t * 900 + k * 41) % 160)), Math.round(F.y - 30 + k * 12), 50, 2); }
  if (F.sm.s === 'CLEAR') [[-90, -30], [-40, 25], [70, -25], [120, 15]].forEach(([dx, dy], i) => drawCraneSpr(g, bx + dx + 160, Math.min(500, 330 + dy + Math.min(1, (t - (F.landT || 0)) / 2) * 140), t + i, 2.2, 0, 1, true));
  const hurtNow = F.fx.some(f => f.k === 'hit');
  if (!hurtNow || Math.floor(t * 20) % 2) drawCraneSpr(g, bx, F.y, t, 2.6, ang, land ? 0 : 1.2 + F.speedNow / 260 + (F.vy < -100 ? 1 : 0), land);
  F.fx = F.fx.filter(f => (f.t -= 1 / 60) > 0); F.fx.forEach(f => { if (f.k === 'gate' || f.k === 'ring') { g.strokeStyle = f.k === 'ring' ? '#7df3ff' : '#ffd84d'; g.lineWidth = 4; g.beginPath(); g.arc(bx, F.y, 30 + (1 - f.t) * 70, 0, 7); g.stroke(); } });
  // 다음 안전 통로 미리 알림 (화면 오른쪽 끝)
  const nx = F.lvl.gates.find(gt => !gt.done && gt.x > F.x); if (nx && nx.x - cx > vw - 10) { g.fillStyle = '#ffd84d'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(vw - 8, nx.c); g.lineTo(vw - 30, nx.c - 14); g.lineTo(vw - 30, nx.c + 14); g.closePath(); g.fill(); g.stroke(); }
  // 앞 갈대 (가장 빠른 층)
  for (let i = Math.floor(cx * 1.3 / 38); i < (cx * 1.3 + vw) / 38; i++) { const sx = Math.round(i * 38 - cx * 1.3), h = 34 + (i * 29 % 4) * 9, sway = Math.round(Math.sin(t * 2 + i) * 2);
    g.fillStyle = i % 3 ? '#2f6e36' : '#3f8a3c'; g.fillRect(sx, VH - h, 4, h); g.fillRect(sx + 6 + sway, VH - h + 12, 3, h - 12);
    if (i % 4 === 0) { g.fillStyle = '#8a5a2b'; g.fillRect(sx - 1 + sway, VH - h - 12, 6, 14); } }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
let lastHud = '';
function craneHud() {
  const hp = $('#hpb'); if (!hp) return; hp.style.width = F.hp + '%'; hp.style.background = F.hp < 30 ? '#ff5a5a' : F.hp < 55 ? '#ffc24d' : '#7ccf6a';
  $('#dsb').style.width = Math.min(100, F.x / L * 100) + '%';
  const sec = (F.sec || SECS[0]).n; if (lastHud !== sec) { lastHud = sec; $('#secb').textContent = sec; }
  const m = $('#gmsg'); if (m.textContent !== (F.msgT > 0 ? F.msg : '')) m.textContent = F.msgT > 0 ? F.msg : ''; m.classList.toggle('on', F.msgT > 0);
  const c = $('#combo'); const ct = F.combo >= 2 ? `COMBO ×${F.combo}` : ''; if (c.textContent !== ct) { c.textContent = ct; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
  Fx.edge($('.gwrap'), F.sm.live && F.hp < 30, 'red');
}
Screens.crane = {
  render(root) {
    if (!gate(root, 'crane')) return;
    markFound('crane'); Object.keys(GAME_ART).forEach(art); F = null; craneInit(); document.body.classList.add('play'); root.className = 'playwrap';
    root.innerHTML = `<div class="gwrap"><canvas id="gcv"></canvas><div class="ghud"><span class="hchip">💪 체력 <i class="gbar"><b id="hpb"></b></i></span><span class="hchip">🏁 <i class="gbar"><b id="dsb" style="background:#5bc0eb"></b></i></span><span class="hchip" id="secb"></span></div>
      <div class="combo" id="combo"></div><div class="gmsg" id="gmsg"></div><div class="updown"><button class="ud" id="btnUp" aria-label="위로">▲</button><button class="ud" id="btnDn" aria-label="아래로">▼</button></div>
      <div class="ctop"><button class="btn white sm" id="pzb" aria-label="일시 정지">⏸ 멈춤</button><button class="btn white sm" data-act="craneHelp">❓ 어떻게 해요?</button><button class="btn white sm" data-act="go" data-v="explore">◀ 탐험</button></div></div>`;
    const cv = $('#gcv'), g = cv.getContext('2d'), wrap = $('.gwrap');
    const fit = () => { const r = cv.parentElement.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; }; fit(); Life.on(window, 'resize', fit);
    const hold = (el, k) => { Life.on(el, 'pointerdown', e => { e.preventDefault(); F[k] = true; el.setPointerCapture(e.pointerId); el.classList.add('on'); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => Life.on(el, ev, () => { F[k] = false; el.classList.remove('on'); })); };
    hold($('#btnUp'), 'up'); hold($('#btnDn'), 'down');
    const ry = e => { const r = cv.getBoundingClientRect(); return (e.clientY - r.top) / r.height * VH; };
    Life.on(cv, 'pointerdown', e => { if (!F.sm.live) return; cv.setPointerCapture(e.pointerId); F.dragY = ry(e); });
    Life.on(cv, 'pointermove', e => { if (F.dragY != null) F.dragY = ry(e); });
    ['pointerup', 'pointercancel'].forEach(ev => Life.on(cv, ev, () => { F.dragY = null; }));
    const pause = pauseCtl({ get live() { return F.sm.live; }, set: s => F.sm.set(s) }, wrap, { retry: () => craneRestart(false), exit: () => go('explore'), exitLabel: '◀ 탐험으로' });
    Life.on($('#pzb'), 'click', pause);
    let last = performance.now();
    const loop = now => { const dt = (now - last) / 1000; last = now; if (!uiBlocked()) craneStep(dt); craneDraw(g, cv.width, cv.height, now); craneHud(); Life.raf(loop); };
    Life.raf(loop); A.craneHelp(true);
  },
  leave() { F = null; Fx.edge && $('.gwrap') && Fx.edge($('.gwrap'), false); }
};
window.__crane = () => F;
A.craneHelp = first => { if (F && F.sm.live) F.sm.set('PAUSED');
  modal(`<h2>🦢 두루미의 긴 여행</h2><p>두루미는 앞으로 날아가요. 여러분은 <b>높이</b>를 정해요. 손을 떼면 천천히 내려가요.</p>
  <div class="helpflow"><div class="hstep"><span>⬆️⬇️</span><p>▲▼ 버튼을 누르고 있거나 ↑↓·W/S, 화면을 위아래로 끌기</p></div><i>→</i><div class="hstep"><span>🟨</span><p>노란 테두리 <b>안전 통로</b>로 지나가요 (먹구름·조명 기둥은 피하기)</p></div><i>→</i><div class="hstep"><span>🌀</span><p>상승 기류 링 가운데를 지나면 힘이 차고 빨라져요</p></div><i>→</i><div class="hstep"><span>🌾</span><p>목적지 습지에서 아래로 내려앉으면 성공!</p></div></div>
  ${first === true ? `<p class="l">조작 난이도 (언제든 바꿀 수 있어요 · 배지는 똑같아요)</p>${lvPicker('crane')}` : ''}
  <div class="row end"><button class="btn green big" data-act="${first === true ? 'craneStart' : 'craneHelpClose'}">${first === true ? '출발! ▶' : '계속하기'}</button></div>`); };
A.craneHelpClose = () => { closeModal(); if (F && F.sm.s === 'PAUSED') F.sm.set('PLAYING'); };
A.craneStart = () => { closeModal(); if (GameCfg.level('crane') !== F.lv) craneInit(); craneCount(); };

/* =====================================================================
   🌉 두 마음을 잇는 다리 — 두 탐험가 협력 퍼즐 (평화 전망대 가상 협력 체험장)
   격자로 판정하고 화면에서는 부드럽게 걸어가요.
   ===================================================================== */
/* 기호: # 나무·바위 · ~ 물 · . 풀밭 · P 발판 · L 손잡이 · C/D 단서 · K/M 잠금 장치 · G 문 · a b 다리 · y 시간 다리 · T 도착 · S/R 장치 · 1 2 시작 */
const STAGES = window.BRIDGE_STAGES = [
  { n: '스테이지 1 · 서로 도와주기', tip: 'A가 발판을 밟고 있는 동안 B 쪽 다리가 펼쳐져요. B는 건너가 손잡이를 당겨 두 다리를 단단히 고정해요.', map: [
    '#############',
    '#....~~..~.T#',
    '#.1..~~.2~.T#',
    '#.P..aa..b..#',
    '#....~~..~.L#',
    '#############'] },
  { n: '스테이지 2 · 서로 다른 정보', tip: '두 사람은 서로 다른 단서를 가지고 있어요. 내 잠금 장치에는 친구가 본 그림을 넣어야 해요. 캐릭터를 바꿔 친구의 단서를 확인해요.', map: [
    '#############',
    '#1.C..#..D.2#',
    '#.....#.....#',
    '#..K..#..M..#',
    '###GG###GG###',
    '#.....TT....#',
    '#############'] },
  { n: '스테이지 3 · 함께 완성하기', tip: 'A가 장치를 켜면 잠시 동안 시간 다리가 나타나요. 그동안 B가 건너가 B 전용 장치를 켜면 다리가 고정돼요. 시간 안에 서둘러요!', map: [
    '###############',
    '#1.S...~~~..2.#',
    '#......~~~....#',
    '#....R.yyy....#',
    '#......~~~..TT#',
    '#......~~~....#',
    '###############'] }];
const SYMPOOL = ['🌿', '💧', '⭐', '🌸', '🍄', '🪶'];
const TIMED = { help: 22, normal: 15, challenge: 11 }, STEP = { help: .2, normal: .15, challenge: .13 };
let B = null;
function bridgeInit(k) {
  const S = STAGES[k], grid = S.map.map(r => r.split('')), pos = {};
  grid.forEach((row, y) => row.forEach((c, x) => { if (c === '1' || c === '2') { pos[c] = { x, y }; row[x] = '.'; } }));
  const ch = (p, kind) => ({ x: p.x, y: p.y, rx: p.x, ry: p.y, fx: p.x, fy: p.y, mv: 0, dir: 0, kind, safe: { x: p.x, y: p.y } });
  const sh = SYMPOOL.slice().sort(() => Math.random() - .5);          // 단서 그림은 플레이마다 바뀌어요
  const keep = B && B.run ? B.run : { t0: performance.now(), moves: 0, switches: 0, fails: 0 };
  B = { k, S, grid, A: ch(pos['1'], 'hero'), B: ch(pos['2'], 'hero2'), cur: 'A', lever: false, clueA: false, clueB: false, setK: false, setM: false, s1: false, s2: false, grow: {}, msg: S.tip, t: 0, symA: sh[0], symB: sh[1], choices: sh.slice(0, 3),
    timer: 0, tmax: TIMED[GameCfg.level('bridge')] || 15, run: keep, sm: GameSM(), swT: -9, plateWas: false, lv: GameCfg.level('bridge') };
  B.bidx = {}; const cnt = {}; grid.forEach((row, y) => row.forEach((c, x) => { if (isBridge(c)) { cnt[c] = cnt[c] || 0; B.bidx[x + ',' + y] = cnt[c]++; } }));
  B.sm.set('PLAYING');
}
const tile = (x, y) => (B.grid[y] || [])[x] || '#';
const onPlate = () => tile(B.A.x, B.A.y) === 'P' || tile(B.B.x, B.B.y) === 'P';
function bridgeOn(c) { if (c === 'a') return B.lever; if (c === 'b') return B.lever || onPlate(); if (c === 'y') return B.s2 || B.timer > 0; return false; }
const isBridge = c => 'aby'.includes(c);
function walkable(x, y, who) {
  const c = tile(x, y), o = who === 'A' ? B.B : B.A;
  if ((o.x === x && o.y === y)) return false;
  if ('#~KMLSRCD'.includes(c)) return false;
  if (c === 'G') return B.setK && B.setM;
  if (isBridge(c)) return bridgeOn(c);
  return true;
}
function tryMove(dx, dy) {
  if (!B.sm.live) return; const p = B[B.cur]; if (p.mv > 0) { B.q = B.q || []; if (B.q.length < 3) B.q.push([dx, dy]); return; }
  p.dir = dy > 0 ? 0 : dy < 0 ? 1 : dx < 0 ? 2 : 3;
  const nx = p.x + dx, ny = p.y + dy;
  if (!walkable(nx, ny, B.cur)) { if (isBridge(tile(nx, ny))) bMsg('아직 다리가 없어요. 친구가 도와줘야 해요.'); return; }
  const wasOn = onPlate(); p.fx = p.x; p.fy = p.y; p.x = nx; p.y = ny; p.mv = 1; B.run.moves++;
  if (!isBridge(tile(nx, ny))) p.safe = { x: nx, y: ny };
  if (onPlate() !== wasOn) { SFX.play(onPlate() ? 'snap' : 'click'); if (onPlate()) { B.grow.b = B.t; bMsg('⬜ 발판을 밟았어요! 건너편에 다리가 펼쳐져요.'); } }
  bCheck();
}
function near(p, ch) { for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (tile(p.x + dx, p.y + dy) === ch) return true; return false; }
function bAct(fromQ) {
  if (!B.sm.live) return; const p = B[B.cur], me = B.cur, w = $('.gwrap');
  if (!fromQ && (p.mv > 0 || (B.q && B.q.length))) { B.q = B.q || []; if (B.q.length < 3) B.q.push('act'); return; }
  const pop = (txt) => { const r = w.getBoundingClientRect(); Fx.float(w, r.width / 2, r.height * .3, txt, 'good'); };
  if (near(p, 'L')) { if (!B.lever) { B.lever = true; B.grow.a = B.t; SFX.play('ok'); pop('철컥!'); bMsg('🔧 손잡이를 당겼어요! 두 다리가 단단히 고정됐어요.'); } return; }
  if (near(p, 'C')) { if (me !== 'A') return bMsg('📜 이 단서는 A의 것이에요. 캐릭터를 바꿔 A로 읽어요.'); B.clueA = true; SFX.play('find'); return bMsg(`📜 A의 단서: 그림 ${B.symA} — 이 그림은 친구(B)의 잠금 장치에 필요해요!`); }
  if (near(p, 'D')) { if (me !== 'B') return bMsg('📜 이 단서는 B의 것이에요. 캐릭터를 바꿔 B로 읽어요.'); B.clueB = true; SFX.play('find'); return bMsg(`📜 B의 단서: 그림 ${B.symB} — 이 그림은 친구(A)의 잠금 장치에 필요해요!`); }
  if (near(p, 'K') && me === 'A') return lockPick('K');
  if (near(p, 'M') && me === 'B') return lockPick('M');
  if (near(p, 'S')) { if (me !== 'A') return bMsg('⚙️ 이 장치는 A만 켤 수 있어요.'); if (B.s2) return; B.timer = B.tmax; B.grow.y = B.t; SFX.play('ok'); pop('시간 다리!'); return bMsg(`⏱️ 시간 다리가 ${B.tmax}초 동안 나타났어요! 캐릭터를 바꿔(Tab) B가 건너가 장치를 켜요.`); }
  if (near(p, 'R')) { if (me !== 'B') { SFX.play('warn'); return bMsg('⚙️ 이 장치는 B 전용이에요. B가 시간 다리를 건너와서 켜야 해요. 먼저 A가 장치를 켜요.'); }
    if (!B.s2) { B.s2 = true; B.timer = 0; SFX.play('ok'); pop('고정!'); bMsg('🌉 다리가 고정됐어요! 이제 둘 다 건너가 깃발에서 만나요.'); } return; }
  bMsg('가까이에 작동할 장치가 없어요.');
}
function lockPick(which) {
  const need = which === 'K' ? 'clueB' : 'clueA', mine = which === 'K' ? 'A' : 'B';
  if (!B[need]) { SFX.play('warn'); return bMsg(`🔒 이 잠금 장치에는 친구(${mine === 'A' ? 'B' : 'A'})의 단서 그림이 필요해요. 캐릭터를 바꿔 친구의 단서를 먼저 읽어요.`); }
  modal(`<h2>🔒 잠금 장치 (${mine})</h2><p>친구가 읽은 단서의 그림을 넣어요.</p><div class="row center">${B.choices.map(s => `<button class="btn white big" data-act="lockSet" data-v="${which}:${s}" style="font-size:40px">${s}</button>`).join('')}</div><div class="row end"><button class="btn white sm" data-act="close">닫기</button></div>`);
}
A.lockSet = v => { const [w, s] = v.split(':'), ok = s === (w === 'K' ? B.symB : B.symA); closeModal();
  if (!ok) { SFX.play('warn'); return bMsg('🤔 그림이 달라요. 친구의 단서를 다시 확인해 봐요.'); }
  B[w === 'K' ? 'setK' : 'setM'] = true; SFX.play('ok'); bMsg(B.setK && B.setM ? '🚪 두 잠금 장치가 모두 풀려 문이 열렸어요!' : '🔓 한쪽 잠금 장치가 풀렸어요. 다른 쪽도 풀어야 문이 열려요.'); if (B.setK && B.setM) B.grow.G = B.t; };
function bSwitch() { if (!B.sm.live) return; B.q = []; B.cur = B.cur === 'A' ? 'B' : 'A'; B.swT = B.t; B.run.switches++; SFX.play('pick'); bMsg(`🔄 이제 탐험가 ${B.cur}을(를) 움직여요`); }
function bMsg(t) { B.msg = t; const el = $('#bmsg'); if (el) { el.textContent = t; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
/* 다리가 사라지면 그 위에 있던 탐험가는 안전한 땅으로 돌아와요 (물 위에 갇히지 않아요) */
function rescueCheck() {
  ['A', 'B'].forEach(k => { const p = B[k], c = tile(p.x, p.y); if (isBridge(c) && !bridgeOn(c)) { p.x = p.safe.x; p.y = p.safe.y; p.rx = p.x; p.ry = p.y; p.mv = 0; SFX.play('warn'); bMsg(`💦 다리가 사라져서 탐험가 ${k}이(가) 안전한 땅으로 돌아왔어요.`); } });
}
function bCheck() {
  if (tile(B.A.x, B.A.y) === 'T' && tile(B.B.x, B.B.y) === 'T' && B.sm.set('CLEAR')) {
    B.doneT = B.t; Input.reset(); SFX.play('ok');
    Life.timeout(() => {
      if (B.k < 2) GameResult.show({ type: 'stage', title: 'STAGE CLEAR!', sub: B.S.n, meaning: GAME_MEANING.bridge[B.k], buttons: [{ t: '다음 스테이지 ▶', fn: () => { bridgeInit(B.k + 1); bridgeStage(); } }, { t: '◀ 탐험으로', act: 'go', v: 'explore' }] });
      else bridgeWin();
    }, 1100);
  }
}
function bridgeWin() {
  const g = gameRec('bridge'), time = Math.round((performance.now() - B.run.t0) / 1000), stars = time <= 180 && B.run.fails === 0 ? 3 : time <= 300 ? 2 : 1;
  const prev = g.best || {}, better = !prev.stars || stars > prev.stars || (stars === prev.stars && time < (prev.time || 1e9));
  g.tries++; g.done = true; g.badge = true; g.at = Date.now(); if (better) g.best = { stars, time, lv: B.lv, at: Date.now() }; Store.save();
  GameResult.show({ type: 'clear', title: 'MISSION CLEAR!', sub: '두 마음을 잇는 다리 완성!', stars, rows: [['걸린 시간', `${time}초`], ['캐릭터 바꾸기', `${B.run.switches}번`], ['시간 장치 다시 도전', `${B.run.fails}번`], ['조작 난이도', LVTXT(B.lv)]],
    best: better ? (prev.stars ? '개인 최고 기록 갱신!' : '첫 기록이 저장됐어요!') : `개인 최고 기록: ${'★'.repeat(prev.stars)} · ${prev.time}초`, badge: '마음의 다리 배지 (탐험 수첩)',
    meaning: GAME_MEANING.bridgeEnd,
    tip: '이 게임은 혼자서 두 탐험가를 번갈아 움직이는 퍼즐이에요. 짝과 함께 방법을 의논해 보세요.',
    buttons: [{ t: '탐험으로 돌아가기 ▶', act: 'go', v: 'explore' }, { t: '↺ 처음부터 다시', fn: () => { B = null; bridgeInit(0); bridgeStage(); } }] });
}
function timedFail() {
  if (!B.sm.set('GAME_OVER')) return; Input.reset(); B.run.fails++; const g = gameRec('bridge'); g.fails = (g.fails || 0) + 1; Store.save(true);
  rescueCheck();
  GameResult.show({ type: 'over', title: 'GAME OVER', sub: '시간 다리가 닫혔어요', reason: 'B가 건너가 장치를 켜기 전에 시간이 다 됐어요. 다리 위의 탐험가는 안전한 땅으로 돌아왔어요.', rows: [['스테이지', B.S.n], ['시간 장치', `${B.tmax}초`]],
    tip: 'A가 장치를 켜자마자 🔄 캐릭터 바꾸기(Tab)를 누르고, B를 미리 다리 앞에 세워 두면 쉬워요.' + (B.run.fails >= 2 && B.lv !== 'help' ? ' 어렵다면 도움 모드(시간 22초)로 바꿀 수 있어요.' : ''),
    buttons: [{ t: '↺ 이 스테이지 다시', fn: () => { bridgeInit(B.k); bridgeStage(); } }].concat(B.run.fails >= 2 && B.lv !== 'help' ? [{ t: '🤝 도움 모드로 다시', cls: 'blue', fn: () => { GameCfg.setOwn('bridge', 'help'); bridgeInit(B.k); bridgeStage(); } }] : []).concat([{ t: '◀ 탐험으로', act: 'go', v: 'explore' }]) });
}
function bridgeStage() { const w = $('.gwrap'); if (!w) return; bMsg(B.S.tip); const s1 = $('#bst'); if (s1) s1.textContent = B.S.n; Fx.title(w, B.S.n.split(' · ')[1], B.S.n.split(' · ')[0]); }
function bTick(dt) {
  B.t += dt;
  const v = Input.vec(), p = B[B.cur];
  ['A', 'B'].forEach(k => { const q = B[k]; if (q.mv > 0) { q.mv = Math.max(0, q.mv - dt / (STEP[B.lv] || .15)); const e = 1 - q.mv; q.rx = q.fx + (q.x - q.fx) * e; q.ry = q.fy + (q.y - q.fy) * e; } else { q.rx = q.x; q.ry = q.y; } });
  if (B.q && B.q.length && p.mv <= 0) { const q = B.q.shift(); q === 'act' ? bAct(true) : tryMove(...q); }
  else if (B.sm.live && p.mv <= 0 && !uiBlocked() && (Math.abs(v.x) > .45 || Math.abs(v.y) > .45)) Math.abs(v.x) >= Math.abs(v.y) ? tryMove(Math.sign(v.x), 0) : tryMove(0, Math.sign(v.y));
  if (onPlate() && !B.plateWas) B.grow.b = B.t; B.plateWas = onPlate();
  if (B.timer > 0 && B.sm.live) { const was = B.timer; B.timer -= dt; if (Math.ceil(was) !== Math.ceil(B.timer) && B.timer <= 5 && B.timer > 0) SFX.play('tick'); if (B.timer <= 0) { B.timer = 0; timedFail(); } }
  if (B.sm.live) rescueCheck();
  Fx.edge($('.gwrap'), B.sm.live && B.timer > 0 && B.timer <= 5, 'yellow');
}
/* ---------- 픽셀 타일 (코드로 그린 16×16) ---------- */
let TL = null;
function tiles() {
  if (TL) return TL; TL = {};
  const mk = (name, f) => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); const p = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }; f(p); TL[name] = c; };
  mk('grass', p => { p(0, 0, 16, 16, '#8fd06f'); [[2, 3], [9, 2], [5, 9], [12, 11], [1, 13], [13, 5]].forEach(([x, y]) => { p(x, y, 1, 2, '#5fa84a'); p(x + 1, y - 1, 1, 2, '#6cba52'); }); p(7, 6, 1, 1, '#fff7a0'); });
  mk('grass2', p => { p(0, 0, 16, 16, '#86c968'); [[4, 4], [11, 8], [2, 11], [8, 13]].forEach(([x, y]) => { p(x, y, 1, 2, '#5fa84a'); p(x + 1, y - 1, 1, 2, '#6cba52'); }); p(12, 3, 1, 1, '#ff9fb2'); });
  mk('tree', p => { p(0, 0, 16, 16, '#7cbf5e'); p(6, 10, 4, 6, '#7a5230'); p(2, 2, 12, 9, '#2f7d3f'); p(1, 4, 14, 5, '#2f7d3f'); p(4, 1, 8, 3, '#3c9a4c'); p(3, 3, 4, 3, '#4fb05c'); p(9, 5, 3, 2, '#4fb05c'); });
  mk('rock', p => { p(0, 0, 16, 16, '#7cbf5e'); p(2, 5, 12, 9, '#8a9198'); p(3, 3, 9, 3, '#a2a9b0'); p(4, 6, 4, 2, '#c3c9ce'); p(2, 13, 12, 1, '#5b6168'); });
  for (let f = 0; f < 4; f++) mk('water' + f, p => { p(0, 0, 16, 16, '#3f9fcf'); p(0, 0, 16, 2, '#358cba'); [[(f * 4) % 16, 5], [(f * 4 + 8) % 16, 11]].forEach(([x, y]) => { p(x, y, 5, 1, '#bfeeff'); p((x + 6) % 16, y + 2, 3, 1, '#8fd8ff'); }); });
  mk('plank', p => { p(0, 2, 16, 12, '#b07a43'); for (let x = 0; x < 16; x += 4) p(x, 2, 1, 12, '#7a5230'); p(0, 2, 16, 1, '#d29a5c'); p(0, 13, 16, 1, '#6a4526'); p(0, 1, 16, 1, '#5a3a20'); p(0, 14, 16, 1, '#5a3a20'); });
  mk('tplank', p => { p(0, 2, 16, 12, '#7fd3ff'); for (let x = 0; x < 16; x += 4) p(x, 2, 1, 12, '#3f8fcf'); p(0, 2, 16, 1, '#d8f4ff'); p(0, 13, 16, 1, '#2f6f9f'); });
  mk('plate0', p => { p(0, 0, 16, 16, '#8fd06f'); p(2, 3, 12, 10, '#9aa3ab'); p(3, 4, 10, 8, '#c8ced3'); p(3, 12, 10, 1, '#6b737a'); });
  mk('plate1', p => { p(0, 0, 16, 16, '#8fd06f'); p(2, 4, 12, 10, '#7ccf6a'); p(3, 5, 10, 8, '#b8f5a8'); p(3, 13, 10, 1, '#3d8a3a'); });
  mk('lever0', p => { p(0, 0, 16, 16, '#8fd06f'); p(4, 11, 8, 3, '#5b6168'); p(7, 3, 2, 9, '#8a5a2b'); p(5, 2, 6, 3, '#e8332f'); });
  mk('lever1', p => { p(0, 0, 16, 16, '#8fd06f'); p(4, 11, 8, 3, '#5b6168'); p(9, 4, 2, 8, '#8a5a2b'); p(9, 2, 6, 3, '#7ccf6a'); });
  mk('sign', p => { p(0, 0, 16, 16, '#8fd06f'); p(7, 9, 2, 6, '#7a5230'); p(2, 2, 12, 8, '#d9a066'); p(3, 3, 10, 6, '#f4d7a1'); p(4, 5, 8, 1, '#8a6a3a'); p(4, 7, 5, 1, '#8a6a3a'); });
  mk('lock0', p => { p(0, 0, 16, 16, '#8fd06f'); p(3, 6, 10, 8, '#c9a227'); p(5, 2, 6, 5, '#8a8f96'); p(6, 3, 4, 4, '#8fd06f'); p(7, 8, 2, 3, '#5a4510'); });
  mk('lock1', p => { p(0, 0, 16, 16, '#8fd06f'); p(3, 6, 10, 8, '#7ccf6a'); p(5, 1, 6, 4, '#8a8f96'); p(6, 2, 4, 3, '#8fd06f'); p(10, 4, 1, 3, '#8a8f96'); });
  mk('gate', p => { p(0, 0, 16, 16, '#8fd06f'); for (let x = 1; x < 16; x += 4) p(x, 1, 3, 15, '#8a6a3a'); p(0, 4, 16, 2, '#6a4a22'); p(0, 11, 16, 2, '#6a4a22'); });
  mk('flag', p => { p(0, 0, 16, 16, '#d6f5a0'); p(4, 2, 2, 13, '#5b4a3a'); p(6, 2, 8, 6, '#ff6b6b'); p(6, 5, 8, 1, '#ffd84d'); p(2, 14, 6, 1, '#5fa84a'); });
  mk('dev0', p => { p(0, 0, 16, 16, '#8fd06f'); p(2, 4, 12, 10, '#6c7a89'); p(3, 5, 10, 6, '#9fb0c2'); p(6, 7, 4, 3, '#ff9f1c'); p(2, 13, 12, 1, '#454f5a'); });
  mk('dev1', p => { p(0, 0, 16, 16, '#8fd06f'); p(2, 4, 12, 10, '#6c7a89'); p(3, 5, 10, 6, '#b8f5a8'); p(6, 7, 4, 3, '#2fbf4f'); p(2, 13, 12, 1, '#454f5a'); });
  return TL;
}
function bridgeDraw(g, W, H) {
  const T = tiles(), rows = B.grid.length, cols = B.grid[0].length, ts = Math.floor(Math.min(W / cols, (H - 40) / rows)), ox = Math.round((W - ts * cols) / 2), oy = Math.round((H - ts * rows) / 2), t = B.t;
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = '#2f7d3f'; g.fillRect(0, 0, W, H);
  const at = (x, y) => [ox + x * ts, oy + y * ts], dt = (name, x, y, s = 1) => { const [px, py] = at(x, y); g.drawImage(T[name], px + ts * (1 - s) / 2, py + ts * (1 - s) / 2, ts * s, ts * s); };
  B.grid.forEach((row, y) => row.forEach((c, x) => {
    const wf = 'water' + (Math.floor(t * 4 + x) % 4);
    if (c === '#') dt((x * 7 + y * 3) % 5 === 0 ? 'rock' : 'tree', x, y);
    else if (c === '~' || isBridge(c)) { dt(wf, x, y);
      if (isBridge(c) && bridgeOn(c)) { const t0 = B.grow[c] != null ? B.grow[c] : -9, k = B.bidx[x + ',' + y] || 0, s = clamp((t - t0) * 4 - k * .5, 0, 1);  // 한 칸씩 펼쳐져요
        if (s > 0) dt(c === 'y' && !B.s2 ? 'tplank' : 'plank', x, y, .4 + .6 * s); }
      else if (isBridge(c)) { const [px, py] = at(x, y); g.strokeStyle = '#ffffff55'; g.setLineDash([4, 4]); g.strokeRect(px + 3, py + ts * .2, ts - 6, ts * .6); g.setLineDash([]); } }
    else { dt((x + y) % 3 ? 'grass' : 'grass2', x, y);
      const name = { P: onPlate() ? 'plate1' : 'plate0', L: B.lever ? 'lever1' : 'lever0', C: 'sign', D: 'sign', K: B.setK ? 'lock1' : 'lock0', M: B.setM ? 'lock1' : 'lock0', T: 'flag', S: B.timer > 0 || B.s2 ? 'dev1' : 'dev0', R: B.s2 ? 'dev1' : 'dev0', G: B.setK && B.setM ? null : 'gate' }[c];
      if (name) dt(name, x, y);
      if ((c === 'C' && B.clueA) || (c === 'D' && B.clueB)) { const [px, py] = at(x, y); g.font = `${ts * .42}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c === 'C' ? B.symA : B.symB, px + ts / 2, py + ts * .38); }
      if (c === 'S' || c === 'R') { const [px, py] = at(x, y); g.fillStyle = '#fff'; g.font = `bold ${ts * .26}px Jua`; g.textAlign = 'center'; g.fillText(c === 'S' ? 'A' : 'B', px + ts / 2, py + ts * .92); } }
  }));
  if (B.timer > 0) { const xs = []; B.grid.forEach((row, y) => row.forEach((c, x) => { if (c === 'y') xs.push([x, y]); })); const [px, py] = at(xs[0][0], xs[0][1]); const wbar = ts * xs.length; g.fillStyle = '#00000066'; g.fillRect(px, py - 16, wbar, 10); g.fillStyle = B.timer <= 5 ? '#ff5a5a' : '#ffd84d'; g.fillRect(px, py - 16, wbar * B.timer / B.tmax, 10); g.font = `bold ${Math.max(14, ts * .3)}px Jua`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(`⏱️ ${Math.ceil(B.timer)}`, px + wbar / 2, py - 22); }
  [['A', 'hero'], ['B', 'hero2']].forEach(([k, kind]) => { const p = B[k], [px, py] = [ox + p.rx * ts, oy + p.ry * ts], cur = B.cur === k && B.sm.live;
    g.fillStyle = '#0000003a'; g.beginPath(); g.ellipse(px + ts / 2, py + ts * .9, ts * .32, ts * .1, 0, 0, 7); g.fill();
    if (cur) { const r = ts * .52 + Math.sin(t * 6) * 3; g.strokeStyle = '#ffd84d'; g.lineWidth = 4; g.beginPath(); g.ellipse(px + ts / 2, py + ts * .88, r, r * .38, 0, 0, 7); g.stroke();
      const sw = Math.max(0, 1 - (t - B.swT) * 2); if (sw > 0) { g.strokeStyle = `rgba(255,216,77,${sw})`; g.lineWidth = 6; g.beginPath(); g.arc(px + ts / 2, py + ts / 2, ts * (1.6 - sw), 0, 7); g.stroke(); } }
    const walking = p.mv > 0, fr = B.sm.s === 'CLEAR' ? 1 + Math.floor(t * 8) % 6 : walking ? 1 + Math.floor(t * 12) % 6 : 0;
    if (!drawHero(g, px + ts / 2, py + ts * .95, B.sm.s === 'CLEAR' ? 0 : p.dir, fr, ts * 1.2, kind)) { g.font = `${ts * .7}px serif`; g.textAlign = 'center'; g.fillText(k === 'A' ? '🧒' : '👧', px + ts / 2, py + ts / 2); }
    g.font = `bold ${ts * .3}px Jua`; g.textAlign = 'center'; g.fillStyle = cur ? '#ffd84d' : '#fff'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; const ly = py - ts * .3 + (cur ? Math.sin(t * 6) * 3 : 0); g.strokeText(cur ? `▼ ${k}` : k, px + ts / 2, ly); g.fillText(cur ? `▼ ${k}` : k, px + ts / 2, ly); });
  if (B.sm.s === 'CLEAR') { const ax = ox + (B.A.rx + B.B.rx) / 2 * ts + ts / 2, ay = oy + Math.min(B.A.ry, B.B.ry) * ts; for (let k = 0; k < 6; k++) { const a = t * 2 + k, d = ((t - B.doneT) * 60 + k * 14) % 90; g.font = `${ts * .4}px serif`; g.fillText(k % 2 ? '💛' : '✨', ax + Math.cos(a) * d, ay - d * .6); } }
}
Screens.bridge = {
  render(root) {
    if (!gate(root, 'bridge')) return;
    markFound('bridge'); B = null; bridgeInit(0); document.body.classList.add('play'); root.className = 'playwrap';
    root.innerHTML = `<div class="gwrap bgame"><canvas id="bcv"></canvas><div class="ghud"><span class="hchip" id="bst"></span><span class="hchip" id="bcur"></span></div><div class="bmsg" id="bmsg">${B.msg}</div>
      <div class="joy" id="bjoy"><div class="knob"></div></div><div class="cbtns"><button class="btn blue big" id="bsw">🔄 캐릭터 바꾸기 <small>(Tab)</small></button><button class="btn green big" id="bact">✋ 작동하기 <small>(E)</small></button></div>
      <div class="ctop"><button class="btn white sm" data-act="bridgeHelp">❓ 어떻게 해요?</button><button class="btn white sm" data-act="bridgeRestage">↺ 이 스테이지 다시</button><button class="btn white sm" data-act="go" data-v="explore">◀ 탐험</button></div></div>`;
    const cv = $('#bcv'), g = cv.getContext('2d');
    const fit = () => { const r = cv.parentElement.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; }; fit(); Life.on(window, 'resize', fit);
    joystick($('#bjoy'));
    Life.on($('#bsw'), 'pointerdown', e => { e.preventDefault(); if (!uiBlocked()) bSwitch(); }); Life.on($('#bact'), 'pointerdown', e => { e.preventDefault(); if (!uiBlocked()) bAct(); });
    Life.on(window, 'keydown', e => { if (uiBlocked() || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase();
      if (k === 'tab') { e.preventDefault(); bSwitch(); } else if ((k === 'e' || k === ' ') && !e.repeat) { e.preventDefault(); bAct(); }
      else { const d = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] }[k]; if (d) { e.preventDefault(); tryMove(...d); } } });
    let last = performance.now();
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; bTick(dt); bridgeDraw(g, cv.width, cv.height); const s1 = $('#bcur'); if (s1) s1.textContent = `지금 움직이는 탐험가: ${B.cur}`; Life.raf(loop); };
    Life.raf(loop); A.bridgeHelp(true);
  },
  leave() { B = null; }
};
window.__bridge = () => B;
A.bridgeRestage = () => { if (!B) return; GameResult.hide(); bridgeInit(B.k); bridgeStage(); };
A.bSwitch = () => bSwitch(); A.bAct = () => bAct();
A.bridgeHelp = first => modal(`<h2>🌉 두 마음을 잇는 다리</h2><p>평화 전망대에 마련된 <b>가상 협력 체험장</b>이에요. 두 탐험가를 번갈아 움직여 서로 도와요.</p>
  <div class="helpflow"><div class="hstep"><span>🕹️</span><p>조이스틱·방향키·WASD로 걸어가요 (누르고 있으면 계속 걸어요)</p></div><i>→</i><div class="hstep"><span>🔄</span><p>캐릭터 바꾸기(Tab)로 친구를 움직여요</p></div><i>→</i><div class="hstep"><span>✋</span><p>장치 옆에서 작동하기(E)</p></div><i>→</i><div class="hstep"><span>🚩</span><p>두 사람 모두 깃발에 도착!</p></div></div>
  <p class="tip">💡 ${B ? B.S.tip : ''}</p>${first === true ? `<p class="l">조작 난이도 (스테이지 3 시간 다리: 도움 22초 · 기본 15초 · 도전 11초)</p>${lvPicker('bridge')}` : ''}
  <div class="row end"><button class="btn green big" data-act="${first === true ? 'bridgeGo' : 'close'}">${first === true ? '시작! ▶' : '닫기'}</button></div>`);
A.bridgeGo = () => { closeModal(); if (B) { B.lv = GameCfg.level('bridge'); B.tmax = TIMED[B.lv] || 15; bridgeStage(); } };

/* =====================================================================
   🚦 평화 신호등 (PEACE SIGNAL) — 순발력·상황 판단 아케이드
   상황 그림과 짧은 문장을 보고 🔴 STOP(← · A) 또는 🟢 GO(→ · D)를 골라요.
   · 카드가 나타나는 동안과 설명을 읽는 동안에는 시간이 멈춰요
   · 키를 누르고 있어도 다음 문제로 넘어가지 않아요 (키를 뗀 뒤에만 다시 입력)
   · 연습 모드: 시간 제한·체력 감소 없음, 18장 모두 / 일반: 10장 · 하트 3 · 10→8→6초 / 도전: 10장 · 하트 3 · 7→5초
   · 학급 점수와 무관 (개인 기록·배지만), 인터넷 없이 동작 (그림은 내장 스프라이트·캔버스, 소리는 Web Audio)
   ===================================================================== */
const SIG_CARDS = window.SIG_CARDS = [
  // 평화
  { area: 'peace', go: true, t: '친구의 다른 생각을 끝까지 듣고, 차분히 내 생각을 말해요.', why: '끝까지 들으면 서로를 이해할 수 있어요. 존중하는 대화가 평화의 시작이에요.', sc: { bg: 'class', a: [['hero', 220, 3, '💬'], ['hero2', 420, 2, '👂']] } },
  { area: 'peace', go: false, t: '의견이 다른 친구에게 큰 소리로 화를 내요.', why: '화내는 말은 마음을 다치게 해요. 잠깐 멈추고 차분하게 말해요.', sc: { bg: 'class', a: [['hero', 230, 3, '💢'], ['hero2', 420, 2, '😢']] } },
  { area: 'peace', go: true, t: '다툰 친구와 서로 이야기를 듣고 해결 방법을 찾아요.', why: '서로의 이야기를 들으면 함께 풀 방법이 보여요.', sc: { bg: 'field', a: [['hero', 270, 3, '🤝'], ['hero2', 370, 2, '💡']] } },
  { area: 'peace', go: false, t: '나와 생각이 다르다고 친구를 따돌려요.', why: '생각이 다른 건 틀린 게 아니에요. 따돌림은 큰 상처를 줘요.', sc: { bg: 'class', a: [['hero', 160, 3, ''], ['hero2', 240, 2, ''], ['hero', 500, 2, '😢']] } },
  { area: 'peace', go: true, t: '서로 다른 생각을 존중하며 자연을 보호할 방법을 찾아요.', why: '서로의 생각을 존중하고 대화로 문제를 해결하면 평화와 생명을 지키는 데 도움이 돼요.', sc: { bg: 'fence', a: [['hero', 230, 3, '🌱'], ['hero2', 410, 2, '🕊️']] } },
  { area: 'peace', go: false, t: '갈등이 생기면 힘으로 상대를 이기려고 해요.', why: '힘으로 이기면 다툼이 더 커져요. 말로 풀어야 진짜 평화예요.', sc: { bg: 'field', a: [['hero', 270, 3, '💪'], ['hero2', 380, 2, '😣']] } },
  // 생명 존중
  { area: 'life', go: true, t: '산양을 발견하고 조용히 멀리서 관찰해요.', why: '멀리서 조용히 보면 산양이 놀라지 않고 편히 지낼 수 있어요.', sc: { bg: 'field', a: [['hero', 130, 3, '🤫'], ['ani:goral', 500, 2, '']] } },
  { area: 'life', go: false, t: '철새를 가까이 보려고 큰 소리를 내며 쫓아가요.', why: '쫓아가면 철새가 놀라 쉼터를 떠나요. 철새는 쉬러 DMZ에 와요.', sc: { bg: 'river', a: [['hero', 220, 3, '📢'], ['ani:crane', 470, 2, '💦']] } },
  { area: 'life', go: true, t: '보호 식물을 밟지 않고 정해진 길로 돌아가요.', why: '작은 식물도 소중한 생명이에요. 정해진 길로 다니면 자연을 지킬 수 있어요.', sc: { bg: 'path', a: [['ani:flower', 330, 0, ''], ['hero', 200, 3, '↪️']] } },
  { area: 'life', go: false, t: '강에 쓰레기를 버려요.', why: '쓰레기는 물고기와 새에게 위험해요. 쓰레기는 가방에 넣어 가져와요.', sc: { bg: 'river', a: [['hero', 200, 3, ''], ['prop:bottle', 340, 0, ''], ['ani:fish', 480, 0, '😵']] } },
  { area: 'life', go: true, t: '다친 야생동물을 보면 안전한 거리에서 어른이나 전문가에게 알려요.', why: '직접 만지면 서로 위험해요. 거리를 두고 알리면 전문가가 안전하게 도와요.', sc: { bg: 'field', a: [['hero', 140, 3, '📞'], ['ani:deer', 480, 2, '🩹']] } },
  { area: 'life', go: false, t: '야생동물이 귀엽다고 억지로 붙잡아요.', why: '붙잡으면 동물이 무섭고 다칠 수 있어요. 야생동물은 자연에서 살아야 해요.', sc: { bg: 'field', a: [['hero', 280, 3, '✋'], ['ani:rabbit', 380, 2, '😨']] } },
  // 안전
  { area: 'safe', go: true, t: '철책 너머의 새를 정해진 관찰 장소에서 망원경으로 봐요.', why: '정해진 관찰 장소는 안전하고, 망원경으로 보면 새도 편해요.', sc: { bg: 'fence', a: [['prop:deck', 200, 0, ''], ['hero', 200, 3, '🔭'], ['ani:crane', 520, 2, '']] } },
  { area: 'safe', go: false, t: '처음 보는 위험한 물건을 손으로 만져 봐요.', why: '모르는 물건은 위험할 수 있어요. 만지지 말고 멀리 떨어져요.', sc: { bg: 'field', a: [['hero', 260, 3, '✋'], ['prop:can', 400, 0, '⚠️']] } },
  { area: 'safe', go: true, t: '출입 제한 표시가 있는 곳에는 들어가지 않아요.', why: '출입 제한 구역은 위험해서 막아 둔 곳이에요. 표시를 지키는 것이 안전이에요.', sc: { bg: 'fence', a: [['prop:sign', 380, 0, '🚫'], ['hero', 200, 3, '🙅']] } },
  { area: 'safe', go: false, t: '친구가 가자고 해서 출입 제한 구역에 들어가요.', why: '친구가 가자고 해도 위험한 곳은 안 돼요. “같이 돌아가자”라고 말해요.', sc: { bg: 'fence', a: [['prop:sign', 300, 0, '🚫'], ['hero', 430, 1, ''], ['hero2', 500, 1, '']] } },
  { area: 'safe', go: true, t: '위험한 물건을 보면 다가가지 않고, 안전한 곳에서 어른에게 알려요.', why: '가까이 가지 않고 알리는 것이 나와 친구를 지키는 가장 좋은 방법이에요.', sc: { bg: 'field', a: [['hero', 130, 3, '📢'], ['prop:can', 520, 0, '⚠️']] } },
  { area: 'safe', go: false, t: '사진을 찍으려고 안전한 관찰 길을 벗어나요.', why: '길 밖은 위험하고 생물도 다칠 수 있어요. 사진은 길 위에서 찍어요.', sc: { bg: 'path', a: [['hero', 330, 0, '📷'], ['ani:flower', 470, 0, '']] } }
];
SIG_CARDS.forEach((c, i) => c.id = i);
const SIG_TIMES = { normal: [10, 10, 10, 8, 8, 8, 8, 6, 6, 6], challenge: [7, 7, 6, 6, 6, 6, 5, 5, 5, 5] };
const SIG_MODES = { practice: { n: '📘 연습 모드', d: '시간 제한 없음 · 하트가 줄지 않음 · 18장 모두' }, normal: { n: '🙂 일반 모드', d: '10장 · 하트 3개 · 10→8→6초' }, challenge: { n: '🔥 도전 모드', d: '10장 · 하트 3개 · 7→5초 · 최고 기록' } };
const SIG_AREA = { peace: '🕊️ 평화', life: '🌱 생명 존중', safe: '🛡️ 안전' };
const comboBonus = c => c >= 5 ? 100 : c === 4 ? 60 : c === 3 ? 40 : c === 2 ? 20 : 0;
/* 10장 뽑기: GO 5 · STOP 5, 영역마다 3장 이상, 같은 답 4번 연속 없음, 번갈아 나오는 패턴 없음 */
function sigDeck(mode) {
  const sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const okSeq = d => { let run = 1, alt = 0; for (let i = 1; i < d.length; i++) { run = d[i].go === d[i - 1].go ? run + 1 : 1; if (run > 3) return false; if (d[i].go !== d[i - 1].go) alt++; } return alt < d.length - 1; };
  if (mode === 'practice') { for (let k = 0; k < 200; k++) { const d = sh(SIG_CARDS); if (okSeq(d)) return d; } return sh(SIG_CARDS); }
  for (let k = 0; k < 500; k++) {
    const go = sh(SIG_CARDS.filter(c => c.go)).slice(0, 5), stop = sh(SIG_CARDS.filter(c => !c.go)).slice(0, 5), d = sh(go.concat(stop));
    const per = { peace: 0, life: 0, safe: 0 }; d.forEach(c => per[c.area]++);
    if (Object.values(per).every(n => n >= 3) && okSeq(d)) return d;
  }
  return sh(SIG_CARDS).slice(0, 10);
}
let SG2 = null;
function sigCompat() { const s = st(); if (s.l1.acts.miniSignal) { const g = gameRec('signal'); if (!g.done) { g.done = true; g.badge = true; } } }   // 이전 기록(l1.acts.miniSignal) 호환
function sigInit(mode) {
  mode = mode || (SG2 && SG2.mode) || (GameCfg.level('signal') === 'challenge' ? 'challenge' : 'normal');
  const deck = sigDeck(mode);
  SG2 = { mode, deck, n: deck.length, i: 0, hearts: 3, score: 0, ok: 0, combo: 0, best: 0, phase: 'ready', left: 0, tmax: 0, revealT: 0, last: null, held: new Set(), sm: GameSM(), sessFails: SG2 ? SG2.sessFails : 0, t0: performance.now(), warnS: 99 };
}
function sigTime(S) { if (S.mode === 'practice') return 0; const c = S.deck[S.i], base = SIG_TIMES[S.mode][Math.min(S.i, 9)]; return base + clamp((c.t.length - 20) * .06, 0, 1.5); }   // 긴 문장은 조금 더
/* ---------- 상황 그림 (픽셀 스프라이트 + 캔버스 배경) ---------- */
function sigScene(cv, c) {
  const g = cv.getContext('2d'), r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.max(1, r.width * d); cv.height = Math.max(1, r.height * d); const k = cv.width / 640; g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = false;
  const H = cv.height / k, px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h)); };
  const bg = c.sc.bg, gy = H * .62;
  if (bg === 'class') { px(0, 0, 640, gy, '#f6e7c8'); for (let x = 0; x < 640; x += 32) px(x, 0, 2, gy, '#ead6ae'); px(60, 40, 180, 90, '#2f6e4a'); px(66, 46, 168, 78, '#3d8a5c'); px(420, 50, 120, 70, '#9fd3f0'); px(476, 50, 6, 70, '#fff'); px(0, gy, 640, H - gy, '#c99a62'); for (let x = 0; x < 640; x += 40) px(x, gy, 2, H - gy, '#b3844f'); }
  else { const sky = g.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, '#8fd0f7'); sky.addColorStop(1, '#d9f1ff'); g.fillStyle = sky; g.fillRect(0, 0, 640, gy);
    px(40, 40, 70, 16, '#fff'); px(56, 30, 40, 12, '#fff'); px(470, 56, 80, 16, '#fff'); px(490, 46, 40, 12, '#fff');
    for (let x = 0; x < 640; x += 16) { const h = 30 + Math.abs(Math.sin(x / 90)) * 40; px(x, gy - h, 16, h, '#7fb0cf'); }
    px(0, gy, 640, H - gy, '#8fd06f'); for (let x = 8; x < 640; x += 28) { px(x, gy + 14 + (x * 7 % 30), 3, 6, '#5fa84a'); px(x + 4, gy + 10 + (x * 7 % 30), 3, 8, '#6cba52'); }
    if (bg === 'river') { px(0, gy + 40, 640, 46, '#4fa9d6'); for (let x = 0; x < 640; x += 60) px(x + 10, gy + 56, 26, 3, '#bfeeff'); }
    if (bg === 'path') { g.fillStyle = '#d8bf8a'; g.beginPath(); g.moveTo(80, H); g.lineTo(260, gy); g.lineTo(330, gy); g.lineTo(230, H); g.fill(); }
    if (bg === 'fence') { const fy = gy - 6; for (let x = 270; x < 640; x += 34) px(x, fy - 70, 6, 76, '#6b6f73'); for (let k2 = 0; k2 < 4; k2++) px(270, fy - 62 + k2 * 16, 370, 2, '#8a8f94'); } }
  const fall = (x, y, ch, size) => { g.font = `${size}px serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(ch, x, y); };
  c.sc.a.forEach(([kind, x, dir, emo]) => {
    let top = gy - 10;
    if (kind === 'hero' || kind === 'hero2') { if (!drawHero(g, x, gy + 30, dir, 0, 130, kind)) fall(x, gy + 20, kind === 'hero' ? '🧒' : '👧', 80); top = gy - 110; }
    else if (kind.startsWith('ani:')) { const a = find('dex', kind.slice(4)); const s = kind === 'ani:crane' ? 120 : kind === 'ani:flower' ? 70 : 100; if (!(a && drawAni(g, a.a, x, gy + 34, s))) fall(x, gy + 20, '🐾', 60); top = gy + 34 - s; }
    else if (kind.startsWith('prop:')) { if (!drawProp(g, kind.slice(5), x, gy + 30, 90)) fall(x, gy + 20, '📦', 50); top = gy - 50; }
    if (emo) { const bx = x + 34, by = top - 6; px(bx - 26, by - 44, 52, 44, '#fff'); px(bx - 30, by - 40, 60, 36, '#fff'); g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; g.strokeRect(Math.round(bx - 28), Math.round(by - 44), 56, 42); px(bx - 14, by - 2, 8, 8, '#fff'); fall(bx, by - 12, emo, 30); }
  });
}
/* ---------- 화면 ---------- */
function sigHUD() {
  const S = SG2; if (!S) return '';
  return `<div class="pshud"><span class="hchip ps-hearts" id="pshearts">${S.mode === 'practice' ? '📘 연습' : '❤️'.repeat(S.hearts) + '<span class="lost">' + '🤍'.repeat(3 - S.hearts) + '</span>'}</span>
    <span class="hchip">⭐ <b id="psscore">${S.score}</b></span><span class="hchip ps-combo" id="pscombo">${S.combo >= 2 ? `COMBO ×${S.combo}` : 'COMBO -'}</span>
    <span class="hchip">🃏 ${Math.min(S.i + 1, S.n)} / ${S.n}</span>${S.mode === 'practice' ? '' : '<span class="pstime"><b id="psbar"></b></span>'}</div>`;
}
function sigStage() {
  const S = SG2, c = S.deck[S.i];
  return `${sigHUD()}<div class="psmain"><div class="pslight" aria-hidden="true"><i class="pl r" id="plr"><span>✖</span></i><i class="pl g" id="plg"><span>✔</span></i></div>
    <div class="pscard" id="pscard"><div class="psarea">${SIG_AREA[c.area]}</div><canvas id="pscv"></canvas><p class="pstext">${c.t}</p>
      <div class="psfb" id="psfb" hidden></div></div></div>
    <div class="psbtns"><button class="psbtn stop" id="psstop" aria-label="STOP 멈춰요"><span class="big">✖ STOP</span><small>멈춰요 · ← / A</small></button><button class="psbtn go" id="psgo" aria-label="GO 좋아요"><span class="big">✔ GO</span><small>좋아요 · → / D</small></button></div>`;
}
function sigShow() {
  const S = SG2, root = $('#sigroot'); if (!root || !S) return;
  root.innerHTML = sigStage(); S.phase = 'reveal'; S.revealT = .8; S.tmax = sigTime(S); S.left = S.tmax; S.warnS = 99; S.answered = false;   // 카드가 나타나는 동안(0.8초)은 시간이 멈춰요
  sigScene($('#pscv'), S.deck[S.i]); $('#pscard').classList.add('in');
  Life.on($('#psstop'), 'pointerdown', e => { e.preventDefault(); sigAnswer(false); }); Life.on($('#psgo'), 'pointerdown', e => { e.preventDefault(); sigAnswer(true); });
}
function sigLight(go, on) { const r = $('#plr'), g = $('#plg'); if (!r) return; r.classList.toggle('on', on && go === false); g.classList.toggle('on', on && go === true); }
function sigAnswer(go, timeout) {
  const S = SG2; if (!S || !S.sm.live || S.phase !== 'answer' || S.answered || uiBlocked()) return;   // 한 문제에 한 번만
  S.answered = true; S.phase = 'feedback'; const c = S.deck[S.i], right = !timeout && go === c.go, card = $('#pscard'), w = $('.gwrap');
  sigLight(c.go, true); const fb = $('#psfb'); let gain = 0;
  if (right) { S.ok++; S.combo++; S.best = Math.max(S.best, S.combo); gain = 100 + comboBonus(S.combo); S.score += gain; SFX.play(S.combo >= 3 ? 'boost' : 'coin');
    fb.innerHTML = `<b class="psword good">${S.combo >= 3 ? 'GREAT!' : 'GOOD!'}</b><span class="psgain">+${gain}</span><p>${c.go ? '✔ GO' : '✖ STOP'} — ${c.why}</p>`; card.classList.add('good'); Fx.burst(card, card.clientWidth / 2, 70, 'spark', 12); }
  else { S.combo = 0; if (S.mode !== 'practice') S.hearts--; SFX.play('hit'); Fx.shake(card, 4, 200);
    fb.innerHTML = `<b class="psword bad">${timeout ? 'TIME UP!' : 'MISS!'}</b><p>정답은 <b>${c.go ? '✔ GO' : '✖ STOP'}</b> — ${c.why}</p>`; card.classList.add('bad'); const h = $('#pshearts'); if (h && S.mode !== 'practice') { h.classList.remove('hurt'); void h.offsetWidth; h.classList.add('hurt'); } }
  S.last = { c, right, timeout: !!timeout, go };
  const last = S.hearts <= 0 || S.i + 1 >= S.n;
  fb.innerHTML += `<button class="btn white sm psnext" id="psnext">${last ? '결과 보기 ▶' : '다음 ▶'} <small>(Space)</small></button>`; fb.hidden = false;
  Life.on($('#psnext'), 'click', () => sigNext());
  const sc = $('#psscore'); if (sc) { sc.textContent = S.score; sc.classList.remove('pop'); void sc.offsetWidth; sc.classList.add('pop'); }
  const cb = $('#pscombo'); if (cb) cb.textContent = S.combo >= 2 ? `COMBO ×${S.combo}` : 'COMBO -';
  if (S.mode !== 'practice') $('#pshearts').innerHTML = '❤️'.repeat(Math.max(0, S.hearts)) + '<span class="lost">' + '🤍'.repeat(3 - Math.max(0, S.hearts)) + '</span>';
  Fx.edge(w, S.hearts === 1 && S.mode !== 'practice', 'red');
  if (S.hearts <= 0) { S.phase = 'end'; Life.timeout(() => sigEnd(false), 1300); return; }   // 체력이 0이면 바로 멈추고 결과로 (마지막 답과 이유는 결과 화면에도 보여요)
  S.autoT = right ? 2.6 : 4.2;   // 설명을 읽는 시간 (이동 시간은 멈춰 있어요) · 다음 ▶ 으로 바로 넘어갈 수 있어요
}
function sigNext() { const S = SG2; if (!S || S.phase !== 'feedback') return; S.phase = 'wait'; if (S.i + 1 >= S.n) return sigEnd(true); S.i++; sigShow(); }
function sigEnd(ok) {
  const S = SG2; if (!S.sm.set(ok ? 'CLEAR' : 'GAME_OVER')) return; S.phase = 'end'; Input.reset(); Fx.edge($('.gwrap'), false);
  const g = gameRec('signal'), rate = Math.round(S.ok / Math.max(1, S.i + 1) * 100), mode = S.mode; g.tries++; g.bestBy = g.bestBy || {};
  const prev = g.bestBy[mode], better = !prev || S.score > prev.score;   // 연습 · 일반 · 도전 기록은 따로 (각각 가장 좋은 값)
  g.bestBy[mode] = { score: Math.max(S.score, (prev && prev.score) || 0), combo: Math.max(S.best, (prev && prev.combo) || 0), rate: Math.max(rate, (prev && prev.rate) || 0), at: better ? Date.now() : prev.at };
  const pb = g.bestBy[mode] || {};
  const lastHTML = S.last ? `<div class="pslast">🔁 마지막 문제: ${S.last.c.t}<br><b>정답 ${S.last.c.go ? '✔ GO' : '✖ STOP'}</b> — ${S.last.c.why}</div>` : '';
  const toMenu = { t: '🎮 미니게임 메뉴', fn: () => { go('explore'); setTimeout(() => { closeModal(); A.gamesMenu(); }, 700); } };
  if (ok) {
    const stars = rate === 100 ? 3 : rate >= 80 ? 2 : 1;
    if (mode !== 'practice') { g.done = true; g.badge = true; g.at = Date.now(); const ob = g.best || {}; if (!ob.stars || stars > ob.stars || S.score > (ob.score || 0)) g.best = { stars: Math.max(stars, ob.stars || 0), score: Math.max(S.score, ob.score || 0), combo: Math.max(S.best, ob.combo || 0), rate: Math.max(rate, ob.rate || 0), lv: mode, at: Date.now() }; }
    Store.save();
    GameResult.show({ type: 'clear', title: mode === 'practice' ? 'PRACTICE CLEAR!' : 'MISSION CLEAR!', sub: `${SIG_MODES[mode].n} · ${S.n}장 완주`, stars,
      rows: [['최종 점수', `${S.score}점`], ['정답률', `${rate}% (${S.ok}/${S.n})`], ['최고 COMBO', S.best], ...(mode === 'practice' ? [] : [['남은 체력', '❤️'.repeat(S.hearts)]])],
      best: better ? (prev ? '🎉 개인 최고 기록 갱신!' : '첫 기록이 저장됐어요!') : `${SIG_MODES[mode].n} 개인 최고: ${pb.score}점 · COMBO ${pb.combo}`,
      badge: mode === 'practice' ? '' : '평화 지킴이 배지 (탐험 수첩)', meaning: GAME_MEANING.signal,
      tip: mode === 'practice' ? '연습을 마쳤어요! 이제 일반 모드에 도전해 봐요. (배지는 일반·도전 모드에서 받아요)' : '',
      buttons: [{ t: '탐험으로 돌아가기 ▶', act: 'go', v: 'explore' }, { t: '↺ 새 카드로 다시', fn: () => sigRestart(mode) }, ...(mode === 'practice' ? [{ t: '🙂 일반 모드 도전', cls: 'blue', fn: () => sigRestart('normal') }] : []), toMenu] });
  } else {
    g.fails = (g.fails || 0) + 1; S.sessFails++; Store.save(true);
    GameResult.show({ type: 'over', title: 'GAME OVER', sub: '도전 실패', reason: '하트를 모두 썼어요. 게임은 여기서 멈췄어요.', extra: lastHTML,
      rows: [['이번 점수', `${S.score}점`], ['맞힌 문제', `${S.ok} / ${S.i + 1}`], ['최고 COMBO', S.best], ['개인 최고', pb.score != null ? `${pb.score}점` : '아직 없음']],
      tip: S.sessFails >= 2 ? '📘 연습 모드에서는 시간 제한도, 하트 감소도 없어요. 18장 상황을 천천히 익혀 보고 다시 도전해요!' : '서두르지 말고 문장을 끝까지 읽어요. 빠르게 누르는 것보다 바르게 판단하는 게 점수가 높아요.',
      buttons: [{ t: '↺ 다시 도전하기', fn: () => sigRestart(mode) }, { t: '📘 연습 모드로 도전', cls: S.sessFails >= 2 ? 'green' : 'blue', fn: () => sigRestart('practice') }, toMenu] });
  }
}
function sigRestart(mode) { sigInit(mode); sigShowStart(true); }
/* 시작 화면 → 3·2·1·GO! → 첫 카드 */
function sigShowStart(skipIntro) {
  const S = SG2, root = $('#sigroot'); if (!root) return;
  const go = () => { S.sm.set('COUNTDOWN'); root.innerHTML = `${sigHUD()}<div class="psready">🚦</div>`; countdown($('.gwrap'), () => { if (SG2 !== S) return; S.sm.set('PLAYING'); S.t0 = performance.now(); sigShow(); }); };
  if (skipIntro) return go();
  root.innerHTML = `<div class="psintro"><h2>🚦 평화 신호등 <small>PEACE SIGNAL</small></h2><p>상황을 보고 좋은 행동이면 <b class="g">✔ GO</b>, 멈추고 다시 생각해야 하면 <b class="r">✖ STOP</b>!</p>
    <div class="psctl"><div class="psbtn stop demo"><span class="big">✖ STOP</span><small>← 또는 A · 왼쪽 버튼</small></div><div class="psbtn go demo"><span class="big">✔ GO</span><small>→ 또는 D · 오른쪽 버튼</small></div></div>
    <p class="tip">💡 카드가 나타나는 동안과 설명을 읽는 동안에는 시간이 멈춰요. 빠르게 누르는 것보다 <b>바르게 판단</b>하는 게 중요해요. 정답 100점 + COMBO 보너스!</p>
    <div class="psmodes">${Object.entries(SIG_MODES).map(([k, x]) => `<button class="chip ${k === S.mode ? 'on' : ''}" data-psmode="${k}">${x.n}<small>${x.d}</small>${(gameRec('signal').bestBy || {})[k] ? `<small>🏆 ${gameRec('signal').bestBy[k].score}점</small>` : ''}</button>`).join('')}</div>
    <button class="btn green big" id="psstart">시작! ▶</button></div>`;
  root.querySelectorAll('[data-psmode]').forEach(b => Life.on(b, 'click', () => { S.mode = b.dataset.psmode; sigInit(S.mode); SG2.sessFails = S.sessFails; sigShowStart(); SFX.play('pick'); }));
  Life.on($('#psstart'), 'click', go);
}
Screens.signal = {
  render(root) {
    if (!gate(root, 'signal')) return;
    sigCompat(); markFound('signal'); SG2 = null; sigInit(); document.body.classList.add('play'); root.className = 'playwrap';
    root.innerHTML = `<div class="gwrap psgame"><div id="sigroot"></div><div class="ctop"><button class="btn white sm" id="sigpz">⏸ 멈춤</button><button class="btn white sm" data-act="sigHelp">❓ 어떻게 해요?</button><button class="btn white sm" data-act="go" data-v="explore">◀ 탐험</button></div></div>`;
    sigShowStart();
    const pause = pauseCtl({ get live() { return SG2 && SG2.sm.live; }, set: x => SG2.sm.set(x) }, $('.gwrap'), { retry: () => sigRestart(SG2.mode), exit: () => go('explore'), exitLabel: '◀ 탐험으로' });
    Life.on($('#sigpz'), 'click', pause);
    // 키보드: 누르고 있어도 한 번만 (키를 떼야 다시 입력돼요)
    Life.on(window, 'keydown', e => { const S = SG2; if (!S || uiBlocked()) return; const k = e.key.toLowerCase();
      const ans = { arrowleft: false, a: false, arrowright: true, d: true }[k];
      if (ans !== undefined) { e.preventDefault(); if (e.repeat || S.held.has(k)) return; S.held.add(k); sigAnswer(ans); }
      else if ((k === ' ' || k === 'enter') && S.phase === 'feedback' && !e.repeat) { e.preventDefault(); sigNext(); } });
    Life.on(window, 'keyup', e => { if (SG2) SG2.held.delete(e.key.toLowerCase()); });
    Life.on(window, 'resize', () => { const cv = $('#pscv'); if (cv && SG2 && SG2.deck[SG2.i]) sigScene(cv, SG2.deck[SG2.i]); });
    Life.on(document, 'sprites', () => { const cv = $('#pscv'); if (cv && SG2 && SG2.deck[SG2.i]) sigScene(cv, SG2.deck[SG2.i]); });
    let last = performance.now();
    const loop = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; const S = SG2;
      if (S && S.sm.live && !uiBlocked()) {
        if (S.phase === 'reveal') { S.revealT -= dt; if (S.revealT <= 0) S.phase = 'answer'; }
        else if (S.phase === 'answer' && S.mode !== 'practice') { S.left -= dt; const sec = Math.ceil(S.left); if (S.left <= 3 && sec < S.warnS && S.left > 0) { S.warnS = sec; SFX.play('tick'); } if (S.left <= 0) { S.left = 0; sigAnswer(null, true); } }
        else if (S.phase === 'feedback' && S.autoT != null) { S.autoT -= dt; if (S.autoT <= 0) { S.autoT = null; sigNext(); } }
      }
      const b = $('#psbar'); if (b && S && S.tmax) { const p = S.phase === 'reveal' ? 1 : S.left / S.tmax; b.style.width = clamp(p, 0, 1) * 100 + '%'; b.style.background = p < .3 ? '#ff5a5a' : p < .6 ? '#ffc24d' : '#7ccf6a'; b.parentElement.classList.toggle('low', p < .3 && S.phase === 'answer'); }
      Life.raf(loop); };
    Life.raf(loop);
  },
  leave() { SG2 = null; }
};
window.__signal = () => SG2; window.sigDeckTest = () => sigDeck("normal");   // 테스트용
A.sigHelp = () => { const S = SG2; if (S && S.sm.live) S.sm.set('PAUSED');
  modal(`<h2>🚦 평화 신호등</h2><div class="helpflow"><div class="hstep"><span>👀</span><p>상황 그림과 문장을 읽어요</p></div><i>→</i><div class="hstep"><span>✔</span><p>좋은 행동이면 <b>GO</b> (→ · D · 오른쪽)</p></div><div class="hstep"><span>✖</span><p>멈추고 생각해야 하면 <b>STOP</b> (← · A · 왼쪽)</p></div></div>
  <p class="tip">💡 틀리거나 시간이 다 되면 ❤️가 하나 줄어요. 연습 모드는 시간 제한도 하트 감소도 없어요.</p><div class="row end"><button class="btn green" data-act="sigHelpClose">계속하기</button></div>`); };
A.sigHelpClose = () => { closeModal(); if (SG2 && SG2.sm.s === 'PAUSED') SG2.sm.set('PLAYING'); };
/* 평화 전망대: 다리 게임과 평화 신호등 중에서 골라요 */
A.towerGames = () => {
  const g = G(), list = ['bridge', 'signal'].filter(available);
  modal(`<h2>🔭 평화 전망대 미니게임</h2><p class="sub">하고 싶은 게임을 골라요. (선택 활동이에요)</p><div class="mgrid">${list.map(id => { const x = GAME_INFO[id], r = g[id] || {}; return `<button class="mcard ${r.done ? 'done' : ''}" data-act="gameGo" data-v="${id}"><span class="ic">${x.ic}</span><b>${x.n} ${r.done ? '🏅' : ''}</b><small>${x.d}</small></button>`; }).join('')}</div><div class="row end"><button class="btn white" data-act="close">닫기</button></div>`);
};
})();
