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
  S = { bot: { x: 140, y: 300 }, bat: 100, time: 0, zt: {}, hits: 0, flowerHits: 0, disturb: 0, trace: [], rocks, flowers, critters, targets, done: false, warnT: 0, started: false, slow: false, practice: 0, moved: 0 };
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

function update(dt) {
  if (!S.started || S.done) return;
  const m = find('moves', R().move), b = S.bot, z = zoneAt(b.x), v = Input.vec();
  let sp = 260 * m.speed[z.terr] * (S.bat > 0 ? 1 : .3);
  // 규칙에 따른 자동 반응: 생물 가까이에서 속도 줄이기
  const nearC = S.critters.find(c => Math.hypot(c.x - b.x, c.y - b.y) < 140);
  if (S.practice < 2) { S.moved += Math.hypot(v.x, v.y) * dt; if (S.practice === 0 && S.moved > 1.2) { S.practice = 2; SFX.play('ok'); toast('✅ 연습 끝! 이제 출발선을 넘어 평지로 가요 ▶', 2600); } }
  S.slow = false;
  if (nearC) { const fa = firstAct('flora', ['quiet', 'distance', 'stop', 'observe']), bad = unsafeIn('flora');
    if (bad.length) traceAdd({ key: 'unsafe', sense: '🐸 작은 생물이 가까이 있어요', rule: `${bad[0].ic} ${bad[0].n}`, act: '🛡️ [공통 안전 규칙] 위험한 행동이라 실행하지 않았어요', bad: true });
    if (fa) { sp *= fa === 'stop' ? .2 : .35; S.slow = true; const b0 = find('acts', fa); traceAdd({ key: 'slow', sense: '🐸 작은 생물이 가까이 있어요', rule: `🌸 가까워지면 → ${b0.ic} ${b0.n}`, act: '🐢 속도를 줄였어요' }); } }
  if (v.x || v.y) { b.x = clamp(b.x + v.x * sp * dt, 30, WW - 30); b.y = clamp(b.y + v.y * sp * dt, 110, WH - 60); S.bat = Math.max(0, S.bat - m.drain * dt); }
  S.time += dt; S.zt[z.id] = (S.zt[z.id] || 0) + dt;
  if (S.bat === 0 && !S.batNote) { S.batNote = 1; toast('🔋 배터리가 다 됐어요! 아주 천천히 움직여요.', 3000); }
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
  const wob = m.speed[zoneAt(S.bot.x).terr] < .35 ? Math.sin(t * 20) * 2 : 0;
  g.drawImage(robotImage(R()), S.bot.x - 45, S.bot.y - 90 + wob, 90, 94);
  g.fillStyle = '#fff'; g.fillRect(S.bot.x - 30, S.bot.y - 100, 60, 8); g.fillStyle = S.bat < 30 ? '#ff5a5a' : '#7ccf6a'; g.fillRect(S.bot.x - 30, S.bot.y - 100, 60 * S.bat / 100, 8);
}

function finish() {
  S.done = true; const s = st(), m = find('moves', R().move), seen = S.targets.filter(o => o.seen);
  const ideal = { flat: 1.9, rock: 1.6, mud: 1.6 };
  const hard = ['rock', 'mud'].filter(k => (S.zt[k] || 0) > 400 / 260 / (m.speed[k] > .6 ? 1 : .6) * 1.6 && m.speed[k] < .5).map(k => k === 'rock' ? '바위 지형' : '진흙 지형');
  const n = need(), ok = S.hits <= n.hits && !missing().length, star = !ok ? 0 : S.hits === 0 ? 3 : S.hits <= 1 ? 2 : 1;
  const good = []; if (!S.hits) good.push('보호 구역의 생물과 식물을 하나도 다치게 하지 않았어요'); if (seen.length >= 2) good.push(`숨은 대상 ${seen.length}개를 센서로 찾았어요`); if (S.trace.some(r => r.key === 'slow' || r.key === 'detour')) good.push('행동 규칙대로 로봇이 스스로 조심했어요'); if (S.bat > 30) good.push('배터리를 아껴 썼어요');
  const fixes = []; if (S.flowerHits) fixes.push(`보호 식물을 ${S.flowerHits}번 밟았어요 → 천천히 돌아가거나 “식물을 피해 돌아가기” 규칙을 넣어요`); if (S.disturb) fixes.push('날개 소리에 생물이 놀랐어요 → 생물 근처에서는 땅으로 다니는 장치가 알맞아요');
  if (hard.length) fixes.push(`${hard.join(', ')}에서 오래 걸렸어요 → 임무에 그 지형이 많다면 이동 장치를 바꿔 봐요`); if (seen.length < 2) fixes.push('센서로 찾은 것이 적어요 → 임무에 맞는 센서를 골라요');
  if (S.helped) good.push('혼자 찾기 어려운 대상은 도움을 요청했어요'); if (S.targets.some(o => o.rec)) good.push('찾은 대상을 기록·보고했어요');
  const notes = [ok ? '✅ 종합 시험 통과!' : `🔄 보호 구역에서 부딪힘이 ${S.hits}번이에요 (${n.hits}번까지 괜찮아요). 천천히 다시 도전해요.`, `⏱️ ${Math.round(S.time)}초 · 🔋 ${Math.round(S.bat)}% · 📡 ${seen.length}/5 · 🌸 부딪힘 ${S.hits}번`];
  const prev = s.tests.course || { hist: [] };
  // 시험 당시 기록을 남겨, 수업 분량이 바뀌면 새 조건과 다시 비교해요
  s.tests.course = { star, ok, hit: S.hits, lv: Klass.lkey(s.cls), strict: n.lv, found: S.targets.filter(o => o.seen && !o.byHelp).length, can: n.can, total: S.targets.length,
    rec: S.targets.some(o => o.rec), helped: !!S.helped, hits: S.hits, zones: ['flat', 'rock', 'mud', 'sensor', 'protect'].every(z => S.zt[z] > 0), notes, trace: S.trace.map(({ key, ...r }) => r), sig: V.testSig(s, 'course'), hist: [...(prev.hist || []), star].slice(-6), tries: (prev.tries || 0) + 1 };
  Store.save(); SFX.play(ok ? 'ok' : 'warn');
  modal(`<h2>${ok ? '🏁 종합 시험 결과' : '🔄 다시 도전해 봐요'}</h2><p class="sub">순위나 최고 기록이 아니라 임무에 맞는지, 안전한지, 생명을 지켰는지 봐요.</p>
  <div class="two"><div class="ok"><b>👍 잘한 점</b><ul class="list">${good.map(x => `<li>${x}</li>`).join('') || '<li>끝까지 도착했어요!</li>'}</ul></div>
  <div class="warnbox"><b>⛰️ 어려웠던 지형</b><ul class="list">${hard.map(x => `<li>${x}</li>`).join('') || '<li>크게 어려운 곳은 없었어요</li>'}</ul></div>
  <div class="infobox"><b>📡 알맞았던 센서·기능</b><ul class="list">${seen.map(o => `<li>${o.n}</li>`).join('') || '<li>찾은 대상이 없어요</li>'}<li>기능: ${R().funcs.map(f => find('funcs', f).n).join(', ')}</li></ul></div>
  <div class="infobox"><b>🛠️ 개선하면 좋을 부분</b><ul class="list">${fixes.map(x => `<li>${x}</li>`).join('') || '<li>지금 설계가 임무에 잘 맞아요</li>'}</ul></div></div>
  <div class="core"><b>🛡️ 지켜야 할 윤리 규칙</b> ${D.core.map(c => `<span class="badge">${c.ic} ${c.n}</span>`).join('')}</div>
  ${S.trace.length ? traceHTML(S.trace.slice(-6)) : ''}
  <div class="row end"><button class="btn white" data-act="courseRetry">다시 시험</button><button class="btn green" data-act="courseBack">연구소로 ▶</button></div>`, 'wide');
}
A.courseZone = () => { if (!S || !S.started) return; const z = zoneAt(S.bot.x); S.bot.x = z.x0 + 40; S.bot.y = 300; S.goalWarn = false; SFX.play('click'); toast(`↺ ${z.n} 처음으로 돌아왔어요. (안전 기록은 그대로 남아요)`, 2600); };
A.courseRetry = () => { closeModal(); render(); };
A.courseBack = () => { closeModal(); st().l2.step = Math.max(st().l2.step, 5); Store.save(true); go('lab'); };
A.courseStart = () => { closeModal(); S.started = true; SFX.play('ok'); courseBtns(); };
function courseBtns() { const el = $('#cbtns'); if (!el || !S) return; const sens = R().sensors.map(id => find('sensors', id)), un = S.targets.filter(o => !sens.some(x => x.see.includes(o.k)) && !o.seen);
  el.innerHTML = `<button class="btn green sm" data-act="courseRec">📍 기록·보고</button>${un.length ? `<button class="btn blue sm" data-act="courseHelpReq">🤝 도움 요청</button>` : ''}`; }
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
      <div class="joy" id="mjoy"><div class="knob"></div></div><div class="cbtns" id="cbtns"></div><div class="cnext" id="cnext"></div><div class="ctop"><button class="btn white sm" data-act="courseHelp">❓ 어떻게 해요?</button><button class="btn white sm" data-act="courseZone">↺ 이 구역 다시</button><button class="btn white sm" data-act="go" data-v="lab">◀ 연구소</button></div></div>`;
    cv = $('#ccv'); g = cv.getContext('2d');
    const fit = () => { const r = cv.parentElement.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; cv._d = d; };
    fit(); Life.on(window, 'resize', fit); joystick($('#mjoy'));
    last = performance.now();
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!$('#modal').innerHTML || !S.started) update(dt); draw(now / 1000); Life.raf(loop); };
    Life.raf(loop); A.courseHelp(true);
  }
};
A.courseHelp = first => modal(`<h2>🕹️ 종합 성능 시험장</h2><p>내 로봇을 직접 몰아서 <b>평지 → 바위 → 진흙 → 센서 탐지 → 보호 식물 구역 → 도착</b>까지 가요. (2~3분)</p>
  <ul class="list"><li>조이스틱 또는 방향키·WASD로 움직여요.</li><li>노란 점선 원이 센서 탐지 범위예요. 숨은 대상을 <b>내 센서로 찾고</b> 📍 버튼으로 기록·보고해요.</li><li>내 센서로 찾을 수 없는 것은 🤝 도움 요청(가상 친구 로봇·전문가)을 해요.</li><li>🌸 분홍 점선 구역은 보호 식물이에요. 밟지 않게 돌아가요. 작은 생물 곁에서는 천천히!</li><li>“🌸 보호 식물·작은 생물에 가까워지면” 규칙에 넣은 행동만 로봇이 스스로 해요. 다른 조건에 넣은 행동은 여기서 쓰이지 않아요.</li><li>도착했는데 남은 활동이 있으면 알려 줘요. 처음부터 다시 하지 않아도 돼요.</li></ul>
  <div class="row end"><button class="btn green" data-act="${first === true ? 'courseStart' : 'close'}">${first === true ? '출발! ▶' : '닫기'}</button></div>`);
})();
