/* 2차시: 직접 조작하는 종합 성능 시험장 — 만든 이: 민석쌤 */
(function () {
const st = () => Store.st, R = () => st().robot;
const WW = 2600, WH = 600;
const ZONES = [
  { id: 'start', x0: 0, x1: 330, n: '출발', terr: 'flat', col: '#cdeebd' }, { id: 'flat', x0: 330, x1: 750, n: '평지', terr: 'flat', col: '#a6dd8f' },
  { id: 'rock', x0: 750, x1: 1120, n: '바위 지형', terr: 'rock', col: '#c9c2b2' }, { id: 'mud', x0: 1120, x1: 1500, n: '진흙 지형', terr: 'mud', col: '#a98a62' },
  { id: 'sensor', x0: 1500, x1: 1900, n: '센서 탐지 구역', terr: 'flat', col: '#7fbf78' }, { id: 'protect', x0: 1900, x1: 2300, n: '보호 식물·생물 구역', terr: 'flat', col: '#b8e6a2' },
  { id: 'goal', x0: 2300, x1: 2600, n: '도착', terr: 'flat', col: '#ffe08a' }];   // 배경 그림(robot-test-course)의 구역 경계와 맞춤
const zoneAt = x => ZONES.find(z => x >= z.x0 && x < z.x1) || ZONES[ZONES.length - 1];
let cv, g, scale = 1, cam = 0, S = null, last = 0;

function init() {
  const rocks = Array.from({ length: 14 }, (_, i) => ({ x: 780 + (i * 53) % 320, y: 140 + (i * 97) % 360, r: 24 + (i % 3) * 6 }));
  const flowers = [{ x: 1980, y: 240, r: 55 }, { x: 2100, y: 420, r: 60 }, { x: 2230, y: 250, r: 52 }, { x: 2010, y: 500, r: 40 }];
  const critters = [{ a: 13, x: 2000, y: 360, vx: 25 }, { a: 23, x: 2160, y: 330, vx: -18 }, { a: 13, x: 2250, y: 470, vx: 20 }];
  const targets = [{ k: 'warm', a: 4, n: '덤불 속 삵', x: 1560, y: 200 }, { k: 'visible', a: 5, n: '노루', x: 1620, y: 470 }, { k: 'sound', ic: '🎵', n: '새소리', x: 1720, y: 150 },
    { k: 'smoke', ic: '💨', n: '희미한 연기', x: 1800, y: 360 }, { k: 'pollution', ic: '🛢️', n: '기름 섞인 물', x: 1860, y: 510 }];
  S = { bot: { x: 140, y: 300 }, bat: 100, time: 0, zt: {}, hits: 0, flowerHits: 0, disturb: 0, trace: [], rocks, flowers, critters, targets, done: false, warnT: 0, started: false, slow: false, practice: 0, moved: 0, vx: 0, vy: 0, sm: GameSM(), batWarn: 0, charged: 0, dust: [], pad: easyMode() ? { x: 1460, y: 590, r: 70 } : null };
}
// 조건과 행동이 연결된 규칙만 실행해요 (다른 상황에 넣은 행동은 여기서 쓰지 않아요)
const ruleOf = c => st().rules.find(r => r.cond === c);
const firstAct = (c, list) => { const r = ruleOf(c); return r ? r.acts.find(a => list.includes(a)) : null; };
const unsafeIn = c => { const r = ruleOf(c); return r ? r.acts.map(a => find('acts', a)).filter(b => b.unsafe) : []; };
function need() {   // 수업 난이도별 통과 조건 (내 센서로 찾을 수 없는 대상은 강제하지 않아요)
  const lv = Klass.level(st().cls), sens = R().sensors.map(id => find('sensors', id)), can = S.targets.filter(o => sens.some(x => x.see.includes(o.k))).length;
  return Object.assign({ lv: lv.strict, can }, V.courseNeed(lv, can, S.targets.length));
}
function missing() {
  const n = need(), seen = S.targets.filter(o => o.seen && !o.byHelp), m = [];
  ['flat', 'rock', 'mud', 'sensor', 'protect'].forEach(z => { if (!(S.zt[z] > 0)) m.push(`${ZONES.find(x => x.id === z).n} 지나가기`); });
  if (seen.length < n.find) m.push(`내 센서로 숨은 대상 ${n.find}개 찾기 (지금 ${seen.length}개)`);
  if (n.can === 0 && !S.helped) m.push('내 센서로는 찾을 수 있는 대상이 없어요 → 🤝 도움 요청하기');
  if (n.record && !S.targets.some(o => o.rec)) m.push('찾은 대상을 📍 기록·보고하기');
  if (n.help && !S.helped) m.push('내 센서로 못 찾는 대상은 🤝 친구 로봇·전문가에게 도움 요청하기');
  return m;
}
function traceAdd(row) { if (S.trace.some(r => r.key === row.key)) return; S.trace.push(row); const el = $('#ctrace'); if (el) el.innerHTML = traceHTML(S.trace.slice(-5)); }

/* 간편 수업 분량이거나 도움 모드면 충전 지점·충전 요청을 줘요 (통과에 불이익 없음) */
function easyMode() { const s = st(); return Klass.level(s.cls).id === 'easy' || GameCfg.level('course') === 'help'; }
const SPEED = { help: 280, normal: 330, challenge: 350 };   // v7: 260 → 330 (도움 280 · 도전 350)
function update(dt) {
  if (!S.started || S.done || !S.sm.live) return;
  const m = find('moves', R().move), b = S.bot, z = zoneAt(b.x), v = Input.vec();
  let sp = (SPEED[GameCfg.level('course')] || 330) * m.speed[z.terr];
  if (z.id === 'protect') sp *= .7;   // 보호 구역: 빨라도 안전이 먼저 (자동 감속)
  // 규칙에 따른 자동 반응: 생물 가까이에서 속도 줄이기
  const nearC = S.critters.find(c => Math.hypot(c.x - b.x, c.y - b.y) < 140);
  if (S.practice < 2) { S.moved += Math.hypot(v.x, v.y) * dt; if (S.practice === 0 && S.moved > 1.2) { S.practice = 2; SFX.play('ok'); toast('✅ 연습 끝! 이제 출발선을 넘어 평지로 가요 ▶', 2600); } }
  S.slow = false;
  if (nearC) { const fa = firstAct('flora', ['quiet', 'distance', 'stop', 'observe']), bad = unsafeIn('flora');
    if (bad.length) traceAdd({ key: 'unsafe', sense: '🐸 작은 생물이 가까이 있어요', rule: `${bad[0].ic} ${bad[0].n}`, act: '🛡️ [공통 안전 규칙] 위험한 행동이라 실행하지 않았어요', bad: true });
    if (fa) { sp *= fa === 'stop' ? .2 : .35; S.slow = true; const b0 = find('acts', fa); traceAdd({ key: 'slow', sense: '🐸 작은 생물이 가까이 있어요', rule: `🌸 가까워지면 → ${b0.ic} ${b0.n}`, act: '🐢 속도를 줄였어요' }); } }
  const k = Math.min(1, dt * ((v.x || v.y) ? 10 : 14)); S.vx += (v.x * sp - S.vx) * k; S.vy += (v.y * sp - S.vy) * k;   // 짧은 가속·감속
  if (Math.abs(S.vx) + Math.abs(S.vy) > 3) { b.x = clamp(b.x + S.vx * dt, 30, WW - 30); b.y = clamp(b.y + S.vy * dt, 110, WH - 60); if (v.x || v.y) S.bat = Math.max(0, S.bat - m.drain * dt); if (Math.random() < dt * 10 && !m.bird) S.dust.push({ x: b.x - Math.sign(S.vx || 1) * 30, y: b.y - 4, t: .4 }); }
  S.dust = S.dust.filter(d => (d.t -= dt) > 0);
  if (S.pad && Math.hypot(S.pad.x - b.x, S.pad.y - b.y) < S.pad.r && S.bat < 100) { S.bat = Math.min(100, S.bat + 30 * dt); if (!S.padNote) { S.padNote = 1; toast('⚡ 안전한 충전 지점! 배터리를 채우는 중이에요', 2200); SFX.play('coin'); } }
  // 배터리 경고: 30% 노랑 · 10% 빨강 + 효과음 · 0% 시험 중단
  const bw = S.bat <= 10 ? 2 : S.bat <= 30 ? 1 : 0; if (bw !== S.batWarn) courseBtnsSoon(); if (bw > S.batWarn) { SFX.play(bw === 2 ? 'danger' : 'warn'); toast(bw === 2 ? '🪫 배터리 10%! 곧 멈춰요' + (easyMode() ? ' — ⚡ 충전 지점이나 충전 요청 버튼을 써요' : '') : '🔋 배터리 30% 남았어요', 2600); } S.batWarn = bw;
  Fx.edge($('.cwrap') || $('#app'), bw > 0, bw === 2 ? 'red' : 'yellow');
  if (S.bat <= 0) return courseFail('battery');
  S.time += dt; S.zt[z.id] = (S.zt[z.id] || 0) + dt;
  // 보호 식물
  S.flowers.forEach((f, i) => { const d = Math.hypot(f.x - b.x, f.y - b.y);
    if (d < f.r) { const fa = firstAct('flora', ['detour', 'stop', 'distance']); if (fa && fa !== 'detour') { const a = Math.atan2(b.y - f.y, b.x - f.x); b.x = f.x + Math.cos(a) * (f.r + 2); b.y = f.y + Math.sin(a) * (f.r + 2); traceAdd({ key: 'fstop', sense: '🌸 보호 식물 구역', rule: `🌸 가까워지면 → ${find('acts', fa).n}`, act: '구역 앞에서 멈췄어요. 직접 돌아가요' }); }
      else if (fa === 'detour') { const a = Math.atan2(b.y - f.y, b.x - f.x); b.x = f.x + Math.cos(a) * (f.r + 2); b.y = f.y + Math.sin(a) * (f.r + 2); traceAdd({ key: 'detour', sense: '🌸 보호 식물 구역', rule: '🌸 가까워지면 → ↪️ 식물을 피해 돌아가기', act: '로봇이 스스로 옆으로 비켜 갔어요' }); }
      else if (m.id !== 'wings' && !f.hit) { f.hit = true; S.flowerHits++; S.hits++; SFX.play('warn'); toast(m.flora ? '🌸 궤도가 보호 식물을 눌렀어요!' : '🌸 보호 식물을 밟았어요!'); } } });
  S.critters.forEach(c => { c.x += c.vx * dt; if (c.x < 1930 || c.x > 2280) c.vx *= -1; const d = Math.hypot(c.x - b.x, c.y - b.y);
    if (m.bird && d < 130 && !c.dist) { c.dist = true; S.disturb++; S.hits++; SFX.play('warn'); toast('🪽 날개 소리에 생물이 놀랐어요!'); }
    if (d < 46) { const a = Math.atan2(b.y - c.y, b.x - c.x); b.x = c.x + Math.cos(a) * 46; b.y = c.y + Math.sin(a) * 46;   // 공통 안전 규칙: 생물과 부딪히지 않게 멈춤
      if (!c.hit) { c.hit = true; S.hits++; SFX.play('warn'); toast('🛡️ 공통 안전 규칙이 로봇을 멈췄어요. 생물 곁에서는 천천히!'); traceAdd({ key: 'core' + S.hits, sense: '🐸 생물과 너무 가까워요', rule: '🛡️ 공통 안전 규칙 (내 규칙 아님)', act: '로봇을 멈췄어요', bad: true }); } } });
  // 센서 탐지
  const sens = R().sensors.map(id => find('sensors', id)), range = Math.max(0, ...sens.map(s => s.range)) + (m.view || 0);
  S.targets.forEach(o => { if (!o.seen && Math.hypot(o.x - b.x, o.y - b.y) < range * .7) { const by = sens.filter(s => s.see.includes(o.k)); if (by.length) { o.seen = true; SFX.play('pick');
    const fa = o.k === 'smoke' ? firstAct('fire', ['record', 'human', 'expert']) : null;
    if (fa) o.rec = true;
    traceAdd({ key: o.n, sense: `📡 ${o.n} (${by.map(s => s.n).join('·')})`, rule: o.k === 'smoke' ? (fa ? `🔥 산불 위험 신호 → ${find('acts', fa).n}` : '— (산불 규칙에 알리기·기록 없음)') : '—', act: fa ? (fa === 'record' ? '위치를 기록했어요' : '관제센터에 알렸어요') : '찾았어요 → 📍 버튼으로 기록할 수 있어요' }); courseBtns(); } } });
  if (S.hits > need().hits) return courseFail('hits');   // 허용 횟수를 넘으면 바로 알려요 (끝까지 가지 않아도 돼요)
  if (S.practice < 2 && b.x > 310) b.x = 310;   // 연습을 마치기 전에는 출발 구역 안에서만 움직여요
  if (b.x > 2320 && !S.done && !S.goalWarn) { const m = missing(); if (!m.length) finish(); else { S.goalWarn = true; SFX.play('warn');
    modal(`<h2>🏁 도착했지만 아직 남은 활동이 있어요</h2><ul class="list">${m.map(x => `<li>${x}</li>`).join('')}</ul><p class="tip">처음부터 다시 하지 않아도 돼요. 뒤로 돌아가서 남은 활동을 하고 다시 도착해요.</p><div class="row end"><button class="btn green" data-act="close">계속하기</button></div>`); } }
  if (b.x < 2240) S.goalWarn = false;
  const un = S.targets.filter(o => !sens.some(x => x.see.includes(o.k)) && !o.seen && Math.hypot(o.x - b.x, o.y - b.y) < 420), hbtn = $('#cbtns [data-act=courseHelpReq]');
  if (hbtn) hbtn.classList.toggle('pulse', un.length > 0);
  const nx = S.practice < 2 ? '🎮 연습: 조이스틱(방향키)으로 로봇을 조금 움직여 봐요' : un.length ? '🤝 내 센서로는 못 찾는 대상이 근처에 있어요 → 도움 요청 버튼' : (missing()[0] || '🏁 도착 지점으로 가요');
  const nh = $('#cnext'); if (nh && nh.textContent !== '👉 다음: ' + nx) nh.textContent = '👉 다음: ' + nx;
  const hb = $('#chud'); if (hb) hb.innerHTML = `<span class="hchip">📍 ${zoneAt(b.x).n}</span><span class="hchip">🔋 ${Math.round(S.bat)}%</span><span class="hchip">📡 ${S.targets.filter(o => o.seen && !o.byHelp).length}/${need().can} (찾을 수 있는 것)</span><span class="hchip">📍 ${S.targets.filter(o => o.rec).length}</span><span class="hchip">🌸 보호 ${S.hits ? '⚠️ ' + S.hits : '✅'}</span>${S.slow ? '<span class="hchip on">🐢 규칙대로 천천히</span>' : ''}`;
}

function draw(t) {
  const W = cv.width / cv._d, H = cv.height / cv._d; scale = H / WH; const vw = W / scale;
  cam = clamp(S.bot.x - vw * .35, 0, Math.max(0, WW - vw));
  g.setTransform(cv._d * scale, 0, 0, cv._d * scale, -cam * cv._d * scale, 0);
  // 구역별 그림 7장이 모두 있으면 구역마다, 아니면 한 장짜리 그림을 써요 (5200×1200처럼 비율이 맞으면 화면 전체, 가는 띠 그림이면 가운데 띠)
  const TILE = ['courseStart', 'courseFlat', 'courseRock', 'courseMud', 'courseSensor', 'courseProtect', 'courseGoal'], tiles = TILE.map(k => Assets.get(k));
  const bg = tiles.every(Boolean) ? 'tiles' : Assets.get('course');
  if (bg === 'tiles') { ZONES.forEach((z, i) => { const ov = i ? 24 : 0; g.drawImage(tiles[i], z.x0 - ov, 0, z.x1 - z.x0 + ov, WH); }); }   // 경계를 24px 겹쳐 이어지게
  else if (bg) { ZONES.forEach(z => { g.fillStyle = z.col; g.fillRect(z.x0, 0, z.x1 - z.x0, WH); }); const r = bg.width / bg.height; g.imageSmoothingEnabled = false; if (r > 3.5 && r < 5.5) g.drawImage(bg, 0, 0, WW, WH); else g.drawImage(bg, 0, 90, WW, 470); g.imageSmoothingEnabled = true; }
  else { ZONES.forEach(z => { g.fillStyle = z.col; g.fillRect(z.x0, 0, z.x1 - z.x0, WH); });
    g.fillStyle = '#e8d29a'; g.fillRect(200, 270, 450, 60);
    S.rocks.forEach(r => { g.fillStyle = '#9d968a'; g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * .75, 0, 0, 7); g.fill(); g.fillStyle = '#d5cfc2'; g.beginPath(); g.ellipse(r.x - 5, r.y - 5, r.r * .45, r.r * .3, 0, 0, 7); g.fill(); });
    for (let i = 0; i < 10; i++) { g.fillStyle = '#7a5a38'; g.beginPath(); g.ellipse(1100 + (i * 41) % 330, 150 + (i * 83) % 380, 40, 18, 0, 0, 7); g.fill(); }
    g.fillStyle = '#2f8a45'; [[1520, 190], [1700, 300], [1580, 420]].forEach(([x, y]) => { g.beginPath(); g.arc(x - 20, y, 34, 0, 7); g.arc(x + 20, y + 4, 32, 0, 7); g.fill(); }); }
  ZONES.forEach(z => { g.fillStyle = '#1e4a2c'; g.globalAlpha = .85; g.beginPath(); g.roundRect(z.x0 + 12, WH - 50, Math.min(230, z.x1 - z.x0 - 24), 38, 12); g.fill(); g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = '21px Jua, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(z.n, z.x0 + 24, WH - 31); });
  g.textAlign = 'center';
  S.flowers.forEach(f => { g.fillStyle = f.hit ? '#c8b7a0aa' : bg ? '#ffd1dc66' : '#ffd1dc'; g.strokeStyle = '#ff8fa8'; g.lineWidth = 4; g.setLineDash([10, 8]); g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); g.fill(); g.stroke(); g.setLineDash([]); g.font = '26px serif'; for (let k = 0; k < 5; k++) g.fillText(f.hit ? '🥀' : '🌸', f.x + Math.cos(k * 1.3) * f.r * .55, f.y + Math.sin(k * 1.3) * f.r * .55); });
  S.critters.forEach(c => drawAni(g, c.a, c.x, c.y + 18, 46));
  S.targets.forEach(o => { g.globalAlpha = o.seen ? 1 : .15; if (o.a != null) drawAni(g, o.a, o.x, o.y + 26, 60); else { g.font = '36px serif'; g.fillText(o.ic, o.x, o.y); } g.globalAlpha = 1; if (o.seen) { g.font = '17px Jua, sans-serif'; g.fillStyle = '#1e4a2c'; g.fillText(o.n, o.x, o.y - 40); } });
  if (!bg) { g.fillStyle = '#fff'; g.fillRect(2320, 100, 10, 460); }
  const m = find('moves', R().move), sens = R().sensors.map(id => find('sensors', id)), range = (Math.max(0, ...sens.map(s => s.range)) + (m.view || 0)) * .7;
  g.strokeStyle = '#ffd84d'; g.setLineDash([8, 8]); g.lineWidth = 3; g.beginPath(); g.arc(S.bot.x, S.bot.y - 30, range, 0, 7); g.stroke(); g.setLineDash([]);
  if (S.pad) { const p = S.pad; g.fillStyle = '#ffe36688'; g.strokeStyle = '#ffb000'; g.lineWidth = 5; g.setLineDash([12, 8]); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.stroke(); g.setLineDash([]); g.font = '36px serif'; g.fillText('⚡', p.x, p.y + 12); g.font = '18px Jua, sans-serif'; g.fillStyle = '#1e4a2c'; g.fillText('충전 지점', p.x, p.y - p.r - 8); }
  S.dust.forEach(d => { g.globalAlpha = d.t * 1.8; g.fillStyle = '#d8c49a'; const r = 6 + (.4 - d.t) * 24; g.beginPath(); g.arc(d.x, d.y - (.4 - d.t) * 20, r, 0, 7); g.fill(); }); g.globalAlpha = 1;
  if (Math.hypot(S.vx, S.vy) > 250) { g.strokeStyle = '#ffffffaa'; g.lineWidth = 3; for (let k = 0; k < 4; k++) { const yy = S.bot.y - 70 + k * 18; g.beginPath(); g.moveTo(S.bot.x - Math.sign(S.vx) * (55 + k * 6), yy); g.lineTo(S.bot.x - Math.sign(S.vx) * (95 + k * 10), yy); g.stroke(); } }
  const wob = m.speed[zoneAt(S.bot.x).terr] < .35 ? Math.sin(t * 20) * 2 : 0;
  g.drawImage(robotImage(R()), S.bot.x - 45, S.bot.y - 90 + wob, 90, 94);
  g.fillStyle = '#fff'; g.fillRect(S.bot.x - 30, S.bot.y - 100, 60, 8); g.fillStyle = S.bat <= 10 ? '#ff5a5a' : S.bat <= 30 ? '#ffc24d' : '#7ccf6a'; g.fillRect(S.bot.x - 30, S.bot.y - 100, 60 * S.bat / 100, 8);
}

function finish() { courseEnd(true); }
function courseFail(why) { courseEnd(false, why); }
function courseEnd(passGoal, why) {
  if (S.done) return; S.done = true; S.sm.set(passGoal ? 'CLEAR' : 'GAME_OVER'); Input.reset(); S.vx = S.vy = 0; Fx.edge($('.cwrap') || $('#app'), false);
  const s = st(), m = find('moves', R().move), seen = S.targets.filter(o => o.seen);
  const hard = ['rock', 'mud'].filter(k => (S.zt[k] || 0) > 400 / 260 / (m.speed[k] > .6 ? 1 : .6) * 1.6 && m.speed[k] < .5).map(k => k === 'rock' ? '바위 지형' : '진흙 지형');
  const n = need(), ok = passGoal && S.hits <= n.hits && !missing().length, star = !ok ? 0 : S.hits === 0 ? 3 : S.hits <= 1 ? 2 : 1;
  const good = []; if (!S.hits) good.push('보호 구역의 생물과 식물을 하나도 다치게 하지 않았어요'); if (seen.length >= 2) good.push(`숨은 대상 ${seen.length}개를 센서로 찾았어요`); if (S.trace.some(r => r.key === 'slow' || r.key === 'detour')) good.push('행동 규칙대로 로봇이 스스로 조심했어요');
  if (S.helped) good.push('혼자 찾기 어려운 대상은 도움을 요청했어요'); if (S.targets.some(o => o.rec)) good.push('찾은 대상을 기록·보고했어요');
  const fixes = [], fixBtn = []; if (S.flowerHits) { fixes.push(`보호 식물을 ${S.flowerHits}번 밟았어요 → “식물을 피해 돌아가기” 규칙을 넣거나 천천히 움직여요`); fixBtn.push('rule'); }
  if (S.disturb) { fixes.push('날개 소리에 생물이 놀랐어요 → 생물 근처에서는 땅으로 다니는 장치가 알맞아요'); fixBtn.push('move'); }
  if (why === 'battery') { fixes.push(`배터리가 다 됐어요 → ${m.n}은(는) 배터리를 많이 써요. 배터리를 덜 쓰는 이동 장치를 고르거나 짧은 길로 가요`); fixBtn.push('move'); }
  if (hard.length) { fixes.push(`${hard.join(', ')}에서 오래 걸렸어요 → 그 지형에 강한 이동 장치로 바꿔 봐요`); fixBtn.push('move'); }
  if (seen.length < 2) { fixes.push('센서로 찾은 것이 적어요 → 임무에 맞는 센서를 골라요'); fixBtn.push('sensor'); }
  const bestT = Object.entries(m.speed).sort((a, b) => b[1] - a[1])[0][0], tname = { flat: '평지', rock: '바위', mud: '진흙' };
  const prev = s.tests.course || { hist: [] }, attempt = { star, ok, hit: S.hits, lv: Klass.lkey(s.cls), strict: n.lv, found: S.targets.filter(o => o.seen && !o.byHelp).length, can: n.can, total: S.targets.length,
    rec: S.targets.some(o => o.rec), helped: !!S.helped, hits: S.hits, zones: ['flat', 'rock', 'mud', 'sensor', 'protect'].every(z => S.zt[z] > 0), notes: [ok ? '✅ 종합 시험 통과!' : why === 'battery' ? '🪫 배터리 소진으로 시험 중단' : why === 'hits' ? `🛑 보호 구역 부딪힘 ${S.hits}번 (허용 ${n.hits}번)` : '🔄 남은 활동이 있어요', `⏱️ ${Math.round(S.time)}초 · 🔋 ${Math.round(S.bat)}% · 📡 ${seen.length}/5 · 🌸 부딪힘 ${S.hits}번`],
    trace: S.trace.map(({ key, ...r }) => r), sig: V.testSig(s, 'course') };
  // 이전에 같은 로봇으로 통과한 기록은 새 실패로 덮어쓰지 않아요 (도전 횟수·최근 결과만 더해요)
  const keepPrev = !ok && prev.ok && prev.sig === attempt.sig;
  s.tests.course = Object.assign({}, keepPrev ? prev : attempt, { hist: [...(prev.hist || []), star].slice(-6), tries: (prev.tries || 0) + 1, fails: (prev.fails || 0) + (ok ? 0 : 1), last: { ok, why: why || null, at: Date.now() } });
  Store.save();
  const rows = [['이동 장치', `${m.ic || ''} ${m.n} · ${tname[bestT]}에서 가장 잘 달려요`], ['어려웠던 지형', hard.join(', ') || '없었어요'], ['센서 탐지', `${seen.length}개 ${seen.length ? '(' + seen.map(o => o.n).join(', ') + ')' : ''}`], ['안전 행동', S.hits ? `부딪힘 ${S.hits}번 (허용 ${n.hits}번)` : '부딪힘 0번 👍'], ['배터리', `${Math.round(S.bat)}%${S.charged ? ` (충전 ${S.charged}번)` : ''}`], ['시간', `${Math.round(S.time)}초`]];
  const extra = `<div class="rs-two"><div class="ok"><b>👍 잘한 점</b><ul class="list">${good.map(x => `<li>${x}</li>`).join('') || '<li>끝까지 도전했어요!</li>'}</ul></div><div class="infobox"><b>🛠️ 고칠 부분</b><ul class="list">${fixes.map(x => `<li>${x}</li>`).join('') || '<li>지금 설계가 임무에 잘 맞아요</li>'}</ul></div></div>${S.trace.length ? `<details class="rs-det"><summary>🔍 로봇이 판단한 기록 보기</summary>${traceHTML(S.trace.slice(-6))}</details>` : ''}`;
  const fixLabel = { rule: '🧩 규칙 고치기', move: '🛞 이동 장치 고치기', sensor: '📡 센서 고치기' }, fb = [...new Set(fixBtn)].slice(0, 2).map(k => ({ t: fixLabel[k], cls: 'blue', fn: () => { st().l2.step = Math.max(st().l2.step, 5); st().l2.back = 'course'; Store.save(true); go('lab'); setTimeout(() => k === 'rule' ? A.fixRule() : A.fixGo(k), 60); } }));
  if (ok) GameResult.show({ type: 'clear', title: 'TEST CLEAR!', sub: '종합 성능 시험 통과', stars: star, rows, extra, best: prev.ok ? '' : '첫 통과!', meaning: '빠른 로봇보다 생명을 지키며 임무를 끝까지 해내는 로봇이 좋은 로봇이에요.',
    buttons: [{ t: '연구소로 ▶', act: 'courseBack' }, { t: '↺ 다시 시험하기', act: 'courseRetry' }] });
  else GameResult.show({ type: 'over', title: why === 'battery' ? 'GAME OVER' : 'TEST FAILED', sub: why === 'battery' ? '배터리 소진 · 시험 중단' : why === 'hits' ? '보호 구역 안전 기준을 넘었어요' : '도전 실패',
    reason: why === 'battery' ? '배터리가 0%가 되어 로봇이 멈췄어요.' : why === 'hits' ? `보호 구역에서 생물·식물과 ${S.hits}번 부딪혔어요. (이 수업은 ${n.hits}번까지 괜찮아요) 끝까지 가지 않아도 결과를 알 수 있어요.` : '', rows, extra,
    tip: why === 'battery' ? (easyMode() ? '노란 ⚡ 충전 지점(진흙 구역 끝)에 잠시 서 있거나, 배터리 10% 이하에서 🔋 충전 요청을 눌러요.' : '배터리를 덜 쓰는 이동 장치(바퀴·다리·궤도)를 쓰거나, 필요 없는 길로 돌아다니지 않아요.') : '보호 구역(분홍 점선)에서는 조이스틱을 살짝만 기울여 천천히 움직이고, 생물 둘레를 크게 돌아가요.',
    buttons: [{ t: '↺ 다시 시험하기', act: 'courseRetry' }, ...fb, { t: '◀ 연구소로', act: 'courseBack' }] });
}
A.courseZone = () => { if (!S || !S.started) return; const z = zoneAt(S.bot.x); S.bot.x = z.x0 + 40; S.bot.y = 300; S.goalWarn = false; SFX.play('click'); toast(`↺ ${z.n} 처음으로 돌아왔어요. (안전 기록은 그대로 남아요)`, 2600); };
A.courseRetry = () => { closeModal(); GameResult.hide(); render(); };
A.courseBack = () => { closeModal(); GameResult.hide(); st().l2.step = Math.max(st().l2.step, 5); Store.save(true); go('lab'); };
A.courseStart = () => { closeModal(); if (S.started) { S.sm.live || S.sm.set('PLAYING'); return; } S.started = true; courseBtns(); S.sm.set('COUNTDOWN'); countdown($('.cwrap'), () => S.sm.set('PLAYING')); };
let cbT = 0; function courseBtnsSoon() { clearTimeout(cbT); cbT = setTimeout(courseBtns, 0); }
function courseBtns() { const el = $('#cbtns'); if (!el || !S) return; const sens = R().sensors.map(id => find('sensors', id)), un = S.targets.filter(o => !sens.some(x => x.see.includes(o.k)) && !o.seen);
  el.innerHTML = `<button class="btn green sm" data-act="courseRec">📍 기록·보고</button>${un.length ? `<button class="btn blue sm" data-act="courseHelpReq">🤝 도움 요청</button>` : ''}${easyMode() && S.bat <= 10 ? '<button class="btn orange sm" data-act="courseCharge">🔋 충전 요청</button>' : ''}`; }
A.courseCharge = () => { if (!S || !easyMode() || S.bat > 10 || S.done) return; S.bat = 50; S.charged++; S.batWarn = 0; SFX.play('coin'); toast('🚁 관제센터가 충전 드론을 보냈어요! (통과에 불이익 없어요)', 2600); traceAdd({ key: 'charge' + S.charged, sense: '🪫 배터리 부족', rule: '내가 직접 판단', act: '🔋 충전을 요청했어요' }); courseBtns(); };
A.courseRec = () => { const b = S.bot, near = S.targets.filter(o => o.seen && !o.rec && Math.hypot(o.x - b.x, o.y - b.y) < 360);
  if (!near.length) { toast(S.targets.some(o => o.seen && !o.rec) ? '찾은 대상 가까이에서 눌러요' : '먼저 센서로 대상을 찾아요'); return; }
  near.forEach(o => { o.rec = true; traceAdd({ key: 'rec' + o.n, sense: `📡 ${o.n}`, rule: '내가 직접 판단', act: '📍 위치를 기록해 관제센터에 보고했어요' }); }); SFX.play('pick'); toast(`📍 ${near.length}곳을 기록했어요`); };
A.courseHelpReq = () => { const b = S.bot, sens = R().sensors.map(id => find('sensors', id)), un = S.targets.filter(o => !sens.some(x => x.see.includes(o.k)) && !o.seen && Math.hypot(o.x - b.x, o.y - b.y) < 420);
  if (!un.length) { toast('🤝 내 센서로 못 찾는 대상 가까이에서 요청해요 (센서 탐지 구역)'); return; }
  S.helped = true; un.forEach(o => { o.seen = true; o.byHelp = true; o.rec = true; traceAdd({ key: 'help' + o.n, sense: `🤝 친구 로봇(가상)·전문가: ${o.n}`, rule: '내가 도움을 요청함', act: '알려 준 위치를 함께 기록했어요' }); });
  SFX.play('ok'); toast(`🤝 가상 친구 로봇이 ${un.map(o => o.n).join(', ')}을(를) 알려 줬어요`); courseBtns(); };

window.__courseS = () => S;
Screens.course = {
  render(root) {
    if (!R().move || !R().sensors.length) { root.innerHTML = `<div class="center-box panel"><h2>먼저 로봇을 조립해요</h2><button class="btn green" data-act="go" data-v="lab">연구소로</button></div>`; return; }
    init(); document.body.classList.add('play', 'mission'); root.className = 'playwrap';
    root.innerHTML = `<div class="cwrap"><canvas id="ccv"></canvas><div class="mhud" id="chud"></div><div class="ctrace" id="ctrace"></div>
      <div class="joy" id="mjoy"><div class="knob"></div></div><div class="cbtns" id="cbtns"></div><div class="cnext" id="cnext"></div><div class="ctop"><button class="btn white sm" id="cpz">⏸ 멈춤</button><button class="btn white sm" data-act="courseHelp">❓ 어떻게 해요?</button><button class="btn white sm" data-act="courseZone">↺ 이 구역 다시</button><button class="btn white sm" data-act="go" data-v="lab">◀ 연구소</button></div></div>`;
    cv = $('#ccv'); g = cv.getContext('2d');
    const fit = () => { const r = cv.parentElement.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; cv._d = d; };
    fit(); Life.on(window, 'resize', fit); joystick($('#mjoy'));
    last = performance.now();
    const pause = pauseCtl({ get live() { return S.sm.live; }, set: x => S.sm.set(x) }, $('.cwrap'), { retry: () => A.courseRetry(), exit: () => A.courseBack(), exitLabel: '◀ 연구소로' });
    Life.on($('#cpz'), 'click', pause);
    const loop = now => { let dt = Math.min(.1, (now - last) / 1000); last = now; if (!uiBlocked()) { while (dt > 0) { const h = Math.min(dt, 1 / 60); update(h); dt -= h; } } draw(now / 1000); Life.raf(loop); };   // 1/60초씩 나눠 계산: 30fps에서도 같은 속도·충돌
    Life.raf(loop); A.courseHelp(true);
  }
};
A.courseHelp = first => modal(`<h2>🕹️ 종합 성능 시험장</h2><p>내 로봇을 직접 몰아서 <b>평지 → 바위 → 진흙 → 센서 탐지 → 보호 식물 구역 → 도착</b>까지 가요. (2~3분)</p>
  <ul class="list"><li>조이스틱 또는 방향키·WASD로 움직여요.</li><li>노란 점선 원이 센서 탐지 범위예요. 숨은 대상을 <b>내 센서로 찾고</b> 📍 버튼으로 기록·보고해요.</li><li>내 센서로 찾을 수 없는 것은 🤝 도움 요청(가상 친구 로봇·전문가)을 해요.</li><li>🌸 분홍 점선 구역은 보호 식물이에요. 밟지 않게 돌아가요. 작은 생물 곁에서는 천천히!</li><li>“🌸 보호 식물·작은 생물에 가까워지면” 규칙에 넣은 행동만 로봇이 스스로 해요. 다른 조건에 넣은 행동은 여기서 쓰이지 않아요.</li><li>도착했는데 남은 활동이 있으면 알려 줘요. 처음부터 다시 하지 않아도 돼요.</li></ul>
  <div class="row end"><button class="btn green" data-act="${first === true ? 'courseStart' : 'close'}">${first === true ? '출발! ▶' : '닫기'}</button></div>`);
})();
