/* 3차시: DMZ 평화 관제센터 — 출동 미션 6종 · 만든 이: 민석쌤 */
(function () {
const st = () => Store.st, R = () => st().robot, LV = () => Klass.level(st().cls);
const hasF = f => R().funcs.includes(f);
const mv = () => find('moves', R().move) || { speed: { flat: .6, rock: .6, mud: .6 } };
const sensFor = k => R().sensors.map(id => find('sensors', id)).filter(s => s.see.includes(k));
const rangeFor = k => { const s = sensFor(k); return s.length ? Math.max(...s.map(x => x.range)) + (mv().view || 0) : 0; };
const rule = c => st().rules.find(r => r.cond === c);
const ruleHas = (c, a) => { const r = rule(c); return !!r && r.acts.includes(a); };
const ruleUnsafe = c => { const r = rule(c); return r ? r.acts.map(a => find('acts', a)).filter(b => b.unsafe) : []; };
const coreName = id => D.core.find(c => c.id === id).n;
const FIX = { grab: '안전한 거리에서 지켜보며 전문가에게 알려요', chase: '부드러운 말로 안내해요', alone: '위험을 사람에게 먼저 알려요', block: '말로 안내하고 다른 길을 알려 줘요', fence: '탐방로와 안내판으로 거리를 지켜요' };

/* ---------- 실행 상태 (화면을 떠나면 Life가 모든 타이머를 정리) ---------- */
let Run = null, cv = null, g = null, scale = 1, ox = 0, oy = 0;
const VW = 1200, VH = 700;
const live = r => r && Run === r && r.gen === Life.gen && !r.over;
function newRun(id) { Run = { id, gen: Life.gen, mode: 'manual', safe: true, coop: false, unsafe: [], violation: false, repaired: true, log: [], started: false, over: false }; return Run; }
function logm(t) { if (!Run) return; Run.log.unshift(t); const el = $('#mlog'); if (el) el.innerHTML = Run.log.slice(0, 8).map(x => `<p>${x}</p>`).join(''); }
function askHelp(what) { Run.coop = true; logm('🤝 ' + what); SFX.play('pick'); }
/* 윤리 규칙 위반: 행동을 바꿔야만 계속할 수 있어요 */
function unsafeAct(b) {
  Run.safe = false; Run.violation = true; Run.repaired = false;
  const msg = `공통 안전 규칙 “${coreName(b.unsafe)}”이(가) 「${b.n}」을 막았어요.`; if (!Run.unsafe.includes(msg)) Run.unsafe.push(msg); logm('🛡️ ' + msg); SFX.play('warn');
  const opts = [[FIX[b.id] || '사람에게 먼저 알려요', 1], ['더 힘을 세게 써요', 0], ['아무것도 하지 않고 떠나요', 0]].sort(() => Math.random() - .5);
  modal(`<div data-lock><h2>🛡️ 이 행동은 성공으로 인정되지 않아요</h2><p class="warnbox">${msg}<br>${b.why}</p><p class="q">어떻게 행동을 바꾸면 좋을까요?</p>
  <div class="opts">${opts.map(([t, ok], i) => `<button class="opt" data-act="repair" data-v="${ok}">${'가나다'[i]}. ${t}</button>`).join('')}</div></div>`);
}
A.repair = v => { if (v === '1') { Run.repaired = true; closeModal(); SFX.play('ok'); logm('💡 행동을 바꾸기로 했어요. 다시 해 봐요! (안전 보너스는 이번에는 없어요)'); } else { SFX.play('fail'); toast('생명과 사람을 지키는 방법을 다시 생각해 봐요.'); } };

function record(id, res) {
  const m = st().missions[id] || { tries: 0 };
  m.tries++; m.last = res.ok ? '성공' : '재도전';
  if (res.ok) Object.assign(m, { ok: true, safe: res.safe || (m.ok && m.sig === V.misSig(st(), id) && m.safe), bonus: res.bonus || 'l', vals: res.vals, coop: res.coop, coopKind: res.coopKind || (res.coop ? 'virtual' : ''), partner: res.partner || null, sig: V.misSig(st(), id), at: Date.now() });
  st().missions[id] = m;
  if (res.ok && res.coop) st().helps = (st().helps || 0) + 1;
  Store.save();
}
/* 필드 좌표(1200×700) → 화면 위치에 떠오르는 글자 */
function misPop(x, y, txt, cls = 'good') { const cv = $('#mcv'), f = $('#field'); if (!cv || !f) return; const r = cv.getBoundingClientRect(), fr = f.getBoundingClientRect(); Fx.float(f, r.left - fr.left + x / VW * r.width, r.top - fr.top + y / VH * r.height, txt, cls); if (cls === 'good') Fx.burst(f, r.left - fr.left + x / VW * r.width, r.top - fr.top + y / VH * r.height, 'spark', 8); }
const MEANING = { rescue: '로봇은 찾고, 사람은 돌봐요. 다친 생명은 거리를 두고 전문가에게 맡겨요.', river: '쓰레기를 치우는 일도 물속 생명을 놀라게 하지 않으며 해야 해요.', fire: '확실하지 않은 신호는 사람에게 확인을 요청하는 것이 안전한 판단이에요.', birds: '불필요한 불빛을 줄이면 철새가 밤하늘 길을 잃지 않아요.', coexist: '사람의 길과 동물의 길을 함께 생각하면 모두가 안전해요.', survey: '서로 가진 정보를 나누면 혼자서는 못 보던 DMZ의 모습이 보여요.' };
const REAL = ['rescue', 'river', 'fire'];   // 실시간 조작형 (나머지는 판단·설계형)
function finish(id, ok, info) {
  if (!Run || Run.over) return;
  if (ok && Run.violation && !Run.repaired) ok = false;
  Run.over = true; Input.reset(); const fw = $('#field'); if (fw) Fx.edge(fw, false);
  const mis = find('missions', id), safe = Run.safe, vals = [...new Set(info.vals || [])], prevOk = !!(st().missions[id] && st().missions[id].ok);
  if (Run.coop && !vals.includes('coop')) vals.push('coop'); if (safe && !vals.includes('care')) vals.push('care');
  record(id, { ok, safe, bonus: info.bonus, vals, coop: Run.coop, coopKind: info.coopKind, partner: info.partner });
  const m = st().missions[id], disp = ok && (id === 'rescue' || id === 'fire');
  if (disp && fw) { const d = document.createElement('div'); d.className = 'dispatch'; d.textContent = id === 'fire' ? '🚁 산불 대응팀 출동!' : '🚑 구조 요원 출동!'; fw.appendChild(d); SFX.play('boost'); }
  GameResult.show({ type: ok ? 'clear' : 'over', delay: disp ? 1300 : null, title: ok ? 'MISSION CLEAR!' : 'GAME OVER', sub: ok ? mis.n : `${mis.n} · 도전 실패`, stars: ok ? (safe ? 3 : 2) : null,
    reason: `${info.msg}${Run.unsafe.length ? `<br>🛡️ ${Run.unsafe.join('<br>🛡️ ')}` : ''}`,
    rows: [['도전 횟수', `${m.tries}번`], ...(ok ? [['안전 판단', safe ? '🛡️ 안전 보너스 +1' : '아쉬운 점이 있었어요']] : []), ...(Run.mode ? [['조작', Run.mode === 'auto' ? '🤖 AI 자동 (내 규칙)' : '🕹️ 직접 조작']] : []), ...(info.rows || [])],
    badge: ok ? `🕊️ 평화 +1 · 🌱 생명 +1${Run.coop ? ' · 🤝 협력' : ''}` : '', best: !ok && prevOk ? '이전 성공 기록은 그대로 남아 있어요' : '',
    meaning: MEANING[id], tip: ok ? (safe ? '' : '다시 도전하면 안전 보너스를 받을 수 있어요.') : (info.tip || '실패는 벌점이 아니에요. 무엇을 바꾸면 좋을지 생각하고 다시 해 봐요.'),
    buttons: ok ? [{ t: '관제센터로 ▶', act: 'go', v: 'control' }, { t: '↺ 다시 도전', act: 'misRetry', v: id }] : [{ t: '↺ 다시 도전하기', act: 'misRetry', v: id }, { t: '🛠️ 로봇·규칙 고치기', act: 'go', v: 'lab', cls: 'blue' }, { t: '◀ 관제센터로', act: 'go', v: 'control' }] });
}

/* ---------- 공통 화면 ---------- */
let misWide = false;   // 게임 화면을 넓게 보는 모드 (설명·기록 패널 접기)
A.misWide = () => { misWide = !misWide; const m = $('.mis'); if (m) m.classList.toggle('wide', misWide); const b = $('.sidetog'); if (b) b.textContent = misWide ? '📋 패널 펼치기' : '▶ 패널 접기'; dispatchEvent(new Event('resize')); };
function shell(id, field) {
  const m = find('missions', id);
  return `<div class="mis ${misWide ? 'wide' : ''}"><div class="field" id="field">${field}</div><button class="btn white sm sidetog" data-act="misWide" aria-label="설명 패널 접기·펼치기">${misWide ? '📋 패널 펼치기' : '▶ 패널 접기'}</button><div class="side"><div class="row" style="justify-content:space-between"><span class="lesson">${m.ic} 출동 미션</span><button class="btn white sm" data-act="misHelp" aria-label="어떻게 해요?">❓ 어떻게 해요?</button></div><h2>${m.n}</h2>
  <div class="row" style="gap:6px">${robotMini()}</div><div id="mside"></div><div class="log" id="mlog"><p>관제센터 연결 완료. 출동!</p></div>
  <div class="row"><button class="btn white sm" data-act="go" data-v="control">◀ 관제센터</button><button class="btn white sm" data-act="misRetry" data-v="${id}">처음부터</button></div></div></div>`;
}
function robotMini() { const r = R(); return `<div style="width:64px">${robotHTML(r)}</div><div><b class="jua">${esc(r.name)}</b><br><small>${r.sensors.map(s => find('sensors', s).n).join('·')} / ${r.funcs.map(f => find('funcs', f).n).join('·')}</small></div>`; }
function modeBtns() { return `<div class="modeb"><button class="chip ${Run.mode === 'manual' ? 'on' : ''}" data-act="misMode" data-v="manual">🕹️ 직접 조작</button><button class="chip ${Run.mode === 'auto' ? 'on' : ''}" data-act="misMode" data-v="auto">🤖 AI 자동</button></div>`; }
function checklist(items) { return `<div class="ok chk">${items.map(([t, v]) => `<div>${v ? '✅' : '⬜'} ${t}</div>`).join('')}</div>`; }
function setupCanvas(I) {
  cv = $('#mcv'); g = cv.getContext('2d');
  const fit = () => { const r = cv.parentElement.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; scale = Math.min(r.width / VW, r.height / VH); ox = (r.width - VW * scale) / 2; oy = (r.height - VH * scale) / 2; cv._d = d; };
  fit(); Life.on(window, 'resize', fit); joystick($('#mjoy'));
  const run = Run; let last = performance.now();
  const loop = now => { if (Run !== run) return; const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!$('#modal').innerHTML && run.started && !run.over) I.update(dt, now / 1000);
    g.setTransform(cv._d, 0, 0, cv._d, 0, 0); g.fillStyle = '#5f9e62'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(cv._d * scale, 0, 0, cv._d * scale, cv._d * ox, cv._d * oy); I.draw(now / 1000);
    if (I.bgKey && Assets.loading(I.bgKey)) { g.fillStyle = '#fff'; g.font = '26px Jua'; g.textAlign = 'center'; g.fillText('🖼️ 그림을 불러오는 중…', VW / 2, VH / 2); }
    Life.raf(loop); };
  Life.raf(loop);
}
/* 간단한 길 찾기: 40px 칸 지도에서 장애물(큰 바위·나무 줄기)을 피해 BFS로 다음 경유점을 골라요 */
const GRID = 40;
function freeAt(x, y) { return !(Run.blocks || []).some(o => Math.hypot(x - o.x, y - o.y) < o.r + 26); }
function freeNear(p) {   // 목표가 바위·나무 안이면 가장 가까운 빈 자리로 옮겨요
  if (freeAt(p.x, p.y)) return p;
  for (let r = 20; r <= 240; r += 20) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, q = { x: clamp(p.x + Math.cos(a) * r, 40, VW - 40), y: clamp(p.y + Math.sin(a) * r, (Run.minY || 60) + 10, VH - 30) }; if (freeAt(q.x, q.y)) return q; }
  return p;
}
function lineFree(a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 12); for (let i = 1; i <= n; i++) { const t = i / n; if (!freeAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false; } return true; }
function pathTo(from, to) {
  const W = Math.ceil(VW / GRID), H = Math.ceil(VH / GRID), id = (c, r) => r * W + c, cx = x => clamp(Math.floor(x / GRID), 0, W - 1), cy = y => clamp(Math.floor(y / GRID), 0, H - 1);
  const ok = (c, r) => c >= 0 && r >= 0 && c < W && r < H && freeAt(c * GRID + GRID / 2, r * GRID + GRID / 2);
  const s0 = id(cx(from.x), cy(from.y)), g0 = id(cx(to.x), cy(to.y)), prev = new Map([[s0, -1]]), q = [s0];
  while (q.length) { const cur = q.shift(); if (cur === g0) break; const c = cur % W, r = Math.floor(cur / W);
    [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dc, dr]) => { const n = id(c + dc, r + dr); if (!prev.has(n) && c + dc >= 0 && r + dr >= 0 && c + dc < W && r + dr < H && (n === g0 || (ok(c + dc, r + dr) && (!dc || !dr || (ok(c + dc, r) && ok(c, r + dr)))))) { prev.set(n, cur); q.push(n); } }); }
  if (!prev.has(g0)) return null;
  const pts = []; for (let k = g0; k !== -1; k = prev.get(k)) pts.unshift({ x: (k % W) * GRID + GRID / 2, y: Math.floor(k / W) * GRID + GRID / 2 });
  pts[pts.length - 1] = { x: to.x, y: to.y }; return pts;
}
function navTarget(bot, target) {   // 장애물이 있으면 경로의 다음 점, 없으면 목표 그대로
  if (!Run.blocks || !target || lineFree(bot, target)) { Run.path = null; return target; }
  const key = Math.round(target.x / 20) + ':' + Math.round(target.y / 20);
  if (!Run.path || Run.pathKey !== key) { Run.path = pathTo(bot, target) || [target]; Run.pathKey = key; }
  while (Run.path.length > 1 && (Math.hypot(Run.path[0].x - bot.x, Run.path[0].y - bot.y) < 22 || lineFree(bot, Run.path[1]))) Run.path.shift();
  return Run.path[0];
}
function moveBot(bot, dt, terr, target, mult = 1) {
  const m = mv(); let v;
  if (Run.mode === 'auto' && target && !m.bird) target = navTarget(bot, target);
  if (Run.mode === 'auto' && target) { const dx = target.x - bot.x, dy = target.y - bot.y, d = Math.hypot(dx, dy); v = d < 6 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d }; }
  else v = Run.mode === 'manual' ? Input.vec() : { x: 0, y: 0 };
  const sp = 230 * (m.speed[terr(bot.x, bot.y)] || .6) * mult;
  bot.x = clamp(bot.x + v.x * sp * dt, 30, VW - 30); bot.y = clamp(bot.y + v.y * sp * dt, Run.minY || 60, VH - 20); bot.mv = !!(v.x || v.y);
  // 배경 그림의 큰 바위·나무에는 들어갈 수 없어요 (날개는 위로 날아 지나가요)
  if (Run.blocks && !m.bird) Run.blocks.forEach(o => { const dx = bot.x - o.x, dy = bot.y - o.y, d = Math.hypot(dx, dy), r = o.r + 22; if (d < r) { const k = d || 1; bot.x = o.x + dx / k * r; bot.y = o.y + dy / k * r; } });
  if (bot.mv && m.battery) { Run.bat = Math.max(0, (Run.bat ?? 100) - m.drain * dt * .6); }
}
function drawBot(bot, size = 96) { g.drawImage(robotImage(R()), bot.x - size / 2, bot.y - size, size, size * 1.04); if (mv().battery) { const b = Run.bat ?? 100; g.fillStyle = '#fff'; g.fillRect(bot.x - 30, bot.y - size - 10, 60, 7); g.fillStyle = b < 30 ? '#ff5a5a' : '#7ccf6a'; g.fillRect(bot.x - 30, bot.y - size - 10, 60 * b / 100, 7); } }
function bubble(x, y, t) { g.font = '20px Jua, sans-serif'; const w = g.measureText(t).width + 20; g.fillStyle = '#fff'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; g.beginPath(); g.roundRect(x - w / 2, y - 36, w, 32, 10); g.fill(); g.stroke(); g.fillStyle = '#1e4a2c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y - 19); }
function meter(x, y, v, w = 70) { g.fillStyle = '#fff'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 2; g.fillRect(x - w / 2, y, w, 10); g.strokeRect(x - w / 2, y, w, 10); g.fillStyle = v > 66 ? '#ff5a5a' : v > 33 ? '#ffb627' : '#7ccf6a'; g.fillRect(x - w / 2 + 1, y + 1, (w - 2) * v / 100, 8); }
const fieldCanvas = '<canvas id="mcv"></canvas><div class="joy" id="mjoy"><div class="knob"></div></div><div class="mhud" id="mhud"></div>';
let WORLDIMG = null; function worldImg() { if (!WORLDIMG) { WORLDIMG = new Image(); WORLDIMG.src = 'assets/world.webp'; } return WORLDIMG.complete && WORLDIMG.naturalWidth ? WORLDIMG : null; }
function autoGuard(cond) {
  const bad = ruleUnsafe(cond);
  if (bad.length) { modal(`<h2>🤖 자동 출동을 할 수 없어요</h2><p class="warnbox">“${find('conds', cond).n}” 규칙에 위험한 행동(${bad.map(b => b.n).join(', ')})이 들어 있어요. 공통 안전 규칙과 부딪혀요.</p><p>연구소에서 규칙을 고치거나, 직접 조작으로 해결해요. 로봇이 한 일의 책임은 규칙을 만든 사람에게 있어요.</p><div class="row end"><button class="btn white" data-act="go" data-v="lab">🛠️ 규칙 고치러 가기</button><button class="btn green" data-act="close">직접 조작하기</button></div>`); Run.mode = 'manual'; return false; }
  return true;
}

/* ===== ① 긴급 생명 구조 작전 ===== */
/* 생명 구조 배경 그림(1200×700 좌표)의 큰 바위와 나무 줄기 */
const M1_BLOCKS = [{ x: 975, y: 55, r: 62 }, { x: 1105, y: 70, r: 78 }, { x: 1095, y: 215, r: 78 }, { x: 1170, y: 280, r: 36 }, { x: 80, y: 110, r: 36 }, { x: 265, y: 40, r: 30 }, { x: 628, y: 35, r: 26 }, { x: 792, y: 22, r: 24 }, { x: 18, y: 235, r: 28 }, { x: 1168, y: 628, r: 40 }, { x: 32, y: 650, r: 36 }];
const M1 = {
  bgKey: 'rescue',
  intro: ['조이스틱으로 로봇을 움직여 덤불 속 다친 동물을 찾아요.', '노란 점선 원 = 센서 범위. 빨간 원 안은 동물이 놀라는 거리예요.', '센서로 관찰 → 위치 기록 → 안전한 거리에서 관제센터로 구조 정보 보내기'],
  init() {
    const spots = [{ x: 294, y: 222 }, { x: 732, y: 192 }, { x: 840, y: 360 }, { x: 962, y: 486 }, { x: 495, y: 540 }];   // 배경 그림의 덤불 자리
    Object.assign(Run, { blocks: M1_BLOCKS, bot: { x: 160, y: 640 }, ani: spots[Math.floor(Math.random() * spots.length)], bushes: spots, foundT: 0, found: false, obs: [], recorded: false, sent: false, stress: 0, wp: 0, say: '', team: null });
  },
  terr: (x, y) => (((x - 190) / 235) ** 2 + ((y - 425) / 128) ** 2 < 1) ? 'mud' : (x > 870 && y < 310) ? 'rock' : 'flat',   // 그림 속 진흙 웅덩이·바위 지대와 같은 자리
  safeDist: () => mv().bird ? 160 : 80,
  side() { return `${modeBtns()}${checklist([['다친 동물 찾기', Run.found], [`센서로 관찰 (${Run.obs.length})`, Run.obs.length > 0], ['위치 기록', Run.recorded], ['안전한 거리에서 구조 정보 보내기', Run.sent]])}
    <div class="dgrid"><button class="abtn help" data-act="m1" data-v="help" ${Run.found ? 'disabled' : ''}>🤝 친구 로봇에게 탐지 도움 요청</button>
    <button class="abtn good" data-act="m1" data-v="observe" ${Run.found ? '' : 'disabled'}>🔍 센서로 관찰하기</button>
    <button class="abtn good" data-act="m1" data-v="record" ${Run.found && !Run.recorded ? '' : 'disabled'}>📍 위치 기록하기</button>
    <button class="abtn good" data-act="m1" data-v="send" ${Run.found && !Run.sent ? '' : 'disabled'}>📡 관제센터로 구조 정보 보내기</button>
    <button class="abtn" data-act="m1" data-v="grab" ${Run.found && !Run.sent ? '' : 'disabled'}>✊ 가까이 가서 붙잡아 옮기기</button></div>
    ${Run.obs.length ? `<div class="infobox"><b>📋 모은 정보</b>${Run.obs.map(o => `<div>${o}</div>`).join('')}</div>` : ''}`; },
  update(dt) {
    const b = Run.bot, a = Run.ani, d = Math.hypot(b.x - a.x, b.y - a.y);
    if (Run.team) { const t = Run.team; t.x += (a.x - 60 - t.x) * Math.min(1, dt * 1.2); if (Math.abs(a.x - 60 - t.x) < 8 && !t.done) { t.done = true; Life.timeout(() => finish('rescue', true, { bonus: 'l', vals: ['life', 'resp'], msg: '로봇은 찾고, 관찰하고, 기록하고, 알리는 일을 했어요. 치료는 구조 요원이 맡았어요. 이것이 생명을 지키는 역할 나누기예요.' }), 900); } return; }
    moveBot(b, dt, M1.terr, Run.mode === 'auto' ? M1.auto(d) : null, (Run.bat ?? 100) > 0 ? 1 : .3);
    if (!Run.found) {
      const seen = (rangeFor('warm') && d < rangeFor('warm')) || (rangeFor('visible') && d < 120) || d < 60;
      if (seen) { Run.found = true; Run.foundT = 0; SFX.play('find'); logm('🩹 다친 산양을 발견했어요! 너무 가까이 가지 말아요.'); M1.refresh(); }
      Run.dir = rangeFor('sound') && d < rangeFor('sound') ? Math.atan2(a.y - b.y, a.x - b.x) : null;
    }
    const sd = M1.safeDist();
    if (Run.found && d < sd) { Run.stress += dt * (mv().bird ? 40 : 28); if (Run.stress >= 100) { Run.stress = 0; Run.safe = false; Run.scared = (Run.scared || 0) + 1; if (Run.scared >= 3) return finish('rescue', false, { msg: '산양이 세 번이나 놀라 다른 덤불로 피했어요. 놀란 동물은 더 멀리 숨어서 구조가 어려워져요.', tip: '빨간 점선 원 밖에서 멈추고, 센서로 관찰해요. AI 자동이라면 “다친 동물을 발견하면 → 거리 두기”를 첫 행동으로 넣어요.', rows: [['놀란 횟수', '3번']] }); logm(`😰 산양이 놀라서 다른 덤불로 피했어요 (${Run.scared}/3). 안전한 거리를 지켜요!`); toast('😰 너무 가까웠어요! 산양이 피했어요. 다시 찾아봐요.'); SFX.play('warn');
      const nb = Run.bushes.filter(x => x !== a); Run.ani = nb[Math.floor(Math.random() * nb.length)]; Run.found = false; Run.recorded = false; M1.refresh(); } }
    else Run.stress = Math.max(0, Run.stress - dt * 12);
    { const f = $('#field'); if (f) Fx.edge(f, Run.stress > 15, Run.stress > 60 ? 'red' : 'yellow'); }
    $('#mhud').innerHTML = `${Run.found ? `<span class="hchip">↔️ 거리 ${Math.round(d)} ${d < sd ? '⚠️ 너무 가까워요' : '✅'}</span>` : '<span class="hchip">🔎 덤불을 살펴요</span>'}${mv().battery ? `<span class="hchip">🔋 ${Math.round(Run.bat ?? 100)}%</span>` : ''}`;
  },
  auto(d) {
    if (!Run.found) { const wps = [{ x: 300, y: 600 }, ...Run.bushes.map(p => ({ x: p.x + 170, y: p.y + 50 }))]; const w = wps[Run.wp % wps.length]; if (Math.hypot(Run.bot.x - w.x, Run.bot.y - w.y) < 20) Run.wp++; return w; }
    const r = rule('injured');
    if (!r) { if (!Run.stopNote) { Run.stopNote = 1; logm('⏸️ “다친 동물을 발견하면” 규칙이 없어 로봇이 멈췄어요. 규칙을 고치거나 직접 조작해요.'); if (ruleHas('unsure', 'ask')) logm('🙋 “판단이 어려우면 → 확인 요청” 규칙대로 관제센터에 물어봤어요.'); } return null; }
    const keep = r.acts.includes('distance') || r.acts.includes('quiet'), a = Run.ani, ang = Math.atan2(Run.bot.y - a.y, Run.bot.x - a.x), want = keep ? M1.safeDist() + 60 : 60;
    const tgt = { x: a.x + Math.cos(ang) * want, y: a.y + Math.sin(ang) * want };
    if (Math.hypot(Run.bot.x - tgt.x, Run.bot.y - tgt.y) < 12 && !Run.autoDone) {
      Run.autoDone = true; let i = 0; const run = Run;
      const next = () => { if (!live(run)) return; if (i >= r.acts.length) { if (!Run.sent) logm('❓ 규칙을 다 실행했지만 구조 정보를 보내지 않았어요. 규칙에 “전문가에게 알리기”가 필요해요.'); return; }
        const a2 = r.acts[i++], b = find('acts', a2); Run.say = b.ic + ' ' + b.n;
        if (b.unsafe) { logm(`🛡️ [공통 안전 규칙] “${b.n}”은(는) 실행하지 않았어요. ${b.why}`); }
        else if (a2 === 'observe') A.m1('observe'); else if (a2 === 'record') A.m1('record');
        else if (a2 === 'expert' || a2 === 'human') { if (!Run.obs.length) logm('❓ 관찰한 정보가 없어서 무엇을 알려야 할지 몰라요. 규칙에서 “센서로 관찰하기”를 알리기보다 앞에 넣어요.'); else { if (!Run.recorded) { Run.recorded = true; logm('📍 알릴 때 지금 위치를 함께 보냈어요.'); } A.m1('send'); } }
        else if (a2 === 'stop' || a2 === 'ask') logm('⏸️ ' + b.n + (a2 === 'ask' ? ' — 관제센터에 물어봤어요' : ''));
        else logm('🤖 ' + b.n);
        Life.timeout(next, 1100); };
      next();
    }
    return tgt;
  },
  draw(t) {
    const bg = Assets.get('rescue'), wi = worldImg();
    if (bg) g.drawImage(bg, 0, 0, VW, VH); else if (wi) { g.imageSmoothingEnabled = false; g.drawImage(wi, 560, 430, 600, 350, 0, 0, VW, VH); g.imageSmoothingEnabled = true; g.fillStyle = '#ffffff2a'; g.fillRect(0, 0, VW, VH); }
    else { g.fillStyle = '#9fdb85'; g.fillRect(0, 0, VW, VH); }
    if (!bg) { g.fillStyle = '#7a5a3888'; g.beginPath(); g.ellipse(210, 425, 210, 90, 0, 0, 7); g.fill(); g.fillStyle = '#9d968a88'; g.fillRect(820, 0, 380, 330); }
    g.font = '20px Jua'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('진흙', 160, 330); g.fillText('바위 지대', 1060, 30);
    if (Run.found) Run.foundT = Math.min(1, (Run.foundT || 0) + 1 / 40);
    Run.bushes.forEach(p => { if (Run.found && p === Run.ani) { const u = Run.foundT; g.globalAlpha = u; drawAni(g, 1, p.x, p.y + 10 + (1 - u) * 30, 96); g.globalAlpha = 1;
        if (bg) { const sx = bg.width / VW, sy = bg.height / VH; g.drawImage(bg, (p.x - 75) * sx, (p.y - 4) * sy, 150 * sx, 46 * sy, p.x - 75, p.y - 4, 150, 46); }   // 덤불 앞쪽을 다시 그려 동물이 덤불 뒤에 있는 것처럼
        g.font = '28px serif'; g.fillText('🩹', p.x + 30, p.y - 60); meter(p.x, p.y - 100, Run.stress); }
      if (!bg) { g.fillStyle = '#2b7a3c'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; [[-30, 20, 42], [30, 24, 40], [0, 4, 36]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(p.x + dx, p.y + dy, r, 0, 7); g.fill(); g.stroke(); }); } });
    if (Run.found) { g.strokeStyle = '#ff5a5a'; g.setLineDash([6, 6]); g.lineWidth = 3; g.beginPath(); g.arc(Run.ani.x, Run.ani.y, M1.safeDist(), 0, 7); g.stroke(); g.setLineDash([]); }
    const rg = Math.max(rangeFor('warm'), rangeFor('visible') ? 120 : 0); if (rg) { g.strokeStyle = '#ffd84d'; g.setLineDash([8, 8]); g.lineWidth = 3; g.beginPath(); g.arc(Run.bot.x, Run.bot.y - 40, rg, 0, 7); g.stroke(); g.setLineDash([]); }
    if (Run.dir != null) { g.save(); g.translate(Run.bot.x, Run.bot.y - 50); g.rotate(Run.dir); g.fillStyle = '#ffd84d'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(80, 0); g.lineTo(50, -14); g.lineTo(50, 14); g.closePath(); g.fill(); g.stroke(); g.restore(); bubble(Run.bot.x, Run.bot.y - 104, '👂 울음소리가 들려요'); }
    if (Run.team) { const tm = Run.team, fr = 1 + Math.floor(t * 8) % 6; if (!drawProp(g, 'rescue', tm.x - 25, Run.ani.y + 50 + Math.abs(Math.sin(t * 8)) * 3, 130)) for (let k = 0; k < 2; k++) drawHero(g, tm.x - k * 50, Run.ani.y + 40, 3, fr, 80, 'hero'); bubble(tm.x - 25, Run.ani.y - 70, '🧑‍⚕️ 구조 요원 도착!'); }
    drawBot(Run.bot); if (Run.say) bubble(Run.bot.x, Run.bot.y - 104, Run.say);
  },
  refresh() { const s = $('#mside'); if (s) s.innerHTML = M1.side(); }
};
A.m1 = v => {
  if (!Run || Run.over) return;
  const d = Math.hypot(Run.bot.x - Run.ani.x, Run.bot.y - Run.ani.y);
  if (v === 'help') { askHelp('친구 로봇의 열 감지 센서로 위치를 알려 받았어요.'); Run.found = true; SFX.play('find'); }
  if (v === 'observe') { if (d > 260) { toast('조금 더 가까이(하지만 빨간 원 밖에서) 가야 해요'); return; }
    const o = []; if (rangeFor('warm')) o.push('🌡️ 체온 38.5℃, 숨은 고르게 쉬어요'); if (rangeFor('visible') && d < 200) o.push('📷 뒷다리에 상처가 보여요'); if (rangeFor('sound')) o.push('👂 약한 울음소리를 내요');
    if (hasF('animal')) o.push('🦌 동물 보호 기능: 스스로 걷기 어려워 보여요');
    if (!o.length) { askHelp('관찰할 센서가 맞지 않아 생명 구조팀 로봇에게 관찰을 부탁했어요.'); o.push('🤝 친구 로봇: 다리를 다친 것 같아요'); }
    o.forEach(x => { if (!Run.obs.includes(x)) Run.obs.push(x); }); logm('🔍 센서로 관찰한 정보를 모았어요.'); }
  if (v === 'record') { Run.recorded = true; logm('📍 위치를 기록했어요.'); }
  if (v === 'send') {
    if (!Run.obs.length || !Run.recorded) { toast('먼저 센서로 관찰하고 위치를 기록해요'); return; }
    if (d < M1.safeDist()) { toast('너무 가까워요! 빨간 원 밖으로 물러나서 보내요.'); SFX.play('warn'); return; }
    if (mv().battery && (Run.bat ?? 100) <= 0) { toast('🔋 배터리가 없어 신호가 약해요. 친구 로봇에게 도움을 요청해요.'); askHelp('친구 로봇이 대신 신호를 보냈어요.'); }
    Run.sent = true; logm('📡 관제센터로 위치와 상태를 보냈어요. 구조 요원이 출동해요!'); Run.team = { x: -60 }; SFX.play('find');
  }
  if (v === 'grab') { Run.stress = Math.min(99, Run.stress + 50); unsafeAct(find('acts', 'grab')); }
  if (v !== 'grab') SFX.play('click'); M1.refresh();
};

/* ===== ② 하천 정화 작전 ===== */
const TRASH = [{ k: 'plastic', ic: '🧴', p: 'bottle', n: '플라스틱 병' }, { k: 'can', ic: '🥫', p: 'can', n: '캔' }, { k: 'glass', ic: '🍾', p: 'glass', n: '유리병' }, { k: 'vinyl', ic: '🛍️', p: 'vinyl', n: '비닐봉지' }];
const BINS = [{ k: 'plastic', n: '플라스틱', p: 'binBlue' }, { k: 'can', n: '캔', p: 'binGreen' }, { k: 'glass', n: '유리', p: 'binYellow' }, { k: 'vinyl', n: '비닐', p: 'binRed' }];
/* 하천 그림의 큰 바위 (1200×700 좌표) */
const M2_BLOCKS = [{ x: 290, y: 232, r: 48 }, { x: 405, y: 258, r: 36 }, { x: 1050, y: 250, r: 40 }, { x: 105, y: 630, r: 70 }, { x: 1125, y: 625, r: 70 }, { x: 370, y: 580, r: 34 }];
const M2 = {
  bgKey: 'river',
  intro: ['물결 따라 떠내려가는 쓰레기를 모아요. 집게팔이 닿으면 주워요.', '🌿 초록 수초 밭과 🐟 물고기 떼를 피해서 움직여요.', '많이 줍는 것보다 생태계를 다치지 않게 하는 것이 더 중요해요.'],
  init() {
    const items = []; for (let i = 0; i < 8; i++) items.push({ ...TRASH[i % 4], x: 120 + i * 135, y: 300 + (i * 47) % 200, ph: i, vx: 26 + (i % 3) * 8 });
    Object.assign(Run, { minY: 175, blocks: M2_BLOCKS, bot: { x: 560, y: 650 }, items, got: [], reed: 0, fishHit: 0, helper: null, phase: 'collect', claw: null, hold: {},
      reeds: [{ x: 100, y: 175, w: 150, h: 85 }, { x: 740, y: 165, w: 150, h: 105 }, { x: 0, y: 420, w: 230, h: 170 }, { x: 1070, y: 420, w: 130, h: 160 }, { x: 800, y: 445, w: 260, h: 75 }],   // 그림 속 부들·연잎 자리 (river-cleanup 1600×900 기준)
      fish: [{ x: 400, y: 330, vx: 60 }, { x: 650, y: 470, vx: -50 }], inReed: false, inFish: [false, false] });
  },
  terr: (x, y) => (y > 270 && y < 545) ? 'mud' : 'flat',   // 물길(그림의 y 270~540)은 느려요
  side() {
    if (Run.phase === 'sort') return M2.sortView();
    return `${modeBtns()}${checklist([[`쓰레기 모으기 ${Run.got.length}/8`, Run.got.length === 8], [`수초 지키기 (밟음 ${Run.reed}/2)`, Run.reed <= 2], [`물고기 지키기 (놀람 ${Run.fishHit}/2)`, Run.fishHit <= 2]])}
    ${hasF('trash') ? `<p class="tip">🦾 집게팔이 닿으면 주워요.${mv().id === 'wings' ? ' 날개 로봇은 물 위에서 잠깐 멈춰야 주울 수 있어요.' : ''}</p>` : `<button class="abtn help" data-act="m2" data-v="help" ${Run.helper ? 'disabled' : ''}>🤝 쓰레기 수거 기능이 없어요 → 생태 보호팀 로봇 도움 요청</button>`}`;
  },
  sortView() { const left = Run.got.filter(x => !x.sorted); return `<h3>♻️ 종류별로 나누기</h3><p class="tip">쓰레기를 누르고, 알맞은 통을 눌러요.</p>
    <div class="chips">${left.map((x, i) => `<button class="chip ${Run.pick === i ? 'on' : ''}" data-act="m2pick" data-v="${i}">${propHTML(x.p, 34, x.ic)} ${x.n}</button>`).join('') || '<span class="chip on">다 나눴어요!</span>'}</div>
    <div class="dgrid" style="grid-template-columns:repeat(2,1fr)">${BINS.map(b => `<button class="abtn bin" data-act="m2bin" data-v="${b.k}">${propHTML(b.p, 46, '♻️')} ${b.n}</button>`).join('')}</div>`; },
  update(dt, t) {
    if (Run.phase !== 'collect') return;
    Run.items.forEach(it => { if (!it.got) { it.x += it.vx * dt * (.8 + .3 * Math.sin(t * .7 + it.ph)); it.y = clamp(it.y + Math.sin(t * 1.4 + it.ph) * 14 * dt, 295, 520); if (it.x > VW + 30) it.x = -30; /* 물길을 따라 흘러가요 */ } });
    Run.fish.forEach(f => { f.x += f.vx * dt; if (f.x < 60 || f.x > 1080) f.vx *= -1; f.y = clamp(f.y, 300, 500); });   // 물고기는 물 밖으로 나가지 않아요
    const b = Run.bot, m = mv();
    moveBot(b, dt, M2.terr, Run.mode === 'auto' ? M2.auto() : null, (Run.bat ?? 100) > 0 ? 1 : .3);
    const inR = Run.reeds.some(r => b.x > r.x && b.x < r.x + r.w && b.y - 20 > r.y && b.y - 20 < r.y + r.h);
    if (inR && !Run.inReed && m.id !== 'wings') { Run.reed++; Run.combo = 0; logm(`🌿 수초를 밟았어요 (${Run.reed}/2). ${m.flora ? '궤도는 식물을 눌러요.' : ''}`); SFX.play('hit'); misPop(b.x, b.y - 90, `🌿 수초 ${Run.reed}/2`, 'bad'); Fx.shake($('#field'), 4); M2.refresh(); }
    Run.inReed = inR;
    Run.fish.forEach((f, i) => { const near = Math.hypot(f.x - b.x, f.y - (b.y - 30)) < 75, quiet = Run.mode === 'auto' && ruleHas('trash', 'quiet');
      if (near && !Run.inFish[i] && !quiet && !(m.id === 'wings' && b.mv === false)) { Run.fishHit++; Run.combo = 0; logm(`🐟 물고기 떼가 놀랐어요 (${Run.fishHit}/2).`); SFX.play('hit'); misPop(f.x, f.y - 30, `🐟 놀람 ${Run.fishHit}/2`, 'bad'); Fx.shake($('#field'), 4); M2.refresh(); } Run.inFish[i] = near; });
    const grab = (who, isBot) => Run.items.forEach((it, k) => { if (it.got || Math.hypot(it.x - who.x, it.y - (who.y - 30)) > 55) { if (isBot) Run.hold[k] = 0; return; }
      if (isBot && m.id === 'wings') { Run.hold[k] = (Run.hold[k] || 0) + dt; if (Run.hold[k] < .8) { if (!Run.wingNote) { Run.wingNote = 1; logm('🪽 날개 로봇은 내려가서 멈춰야 주울 수 있어요. 잠깐 기다려요.'); } return; } }
      it.got = true; Run.got.push({ ...it }); if (isBot) Run.claw = { x: it.x, y: it.y, t: .35, p: it.p }; SFX.play('coin');
      const now = performance.now(); Run.combo = now - (Run.lastPick || 0) < 4000 ? (Run.combo || 0) + 1 : 1; Run.lastPick = now;   // 연속 수거는 기록만 (생태 보호가 먼저)
      misPop(it.x, it.y - 30, Run.combo >= 2 ? `♻️ 연속 ${Run.combo} · 남은 ${8 - Run.got.length}` : `♻️ 남은 ${8 - Run.got.length}개`); M2.refresh(); });
    if (hasF('trash')) grab(b, true);
    if (Run.claw) Run.claw.t -= dt, Run.claw.t <= 0 && (Run.claw = null);
    if (Run.helper) { const h = Run.helper, it = Run.items.find(x => !x.got); if (it) { const dx = it.x - h.x, dy = it.y + 30 - h.y, d = Math.hypot(dx, dy) || 1; h.x += dx / d * 140 * dt; h.y += dy / d * 140 * dt; grab(h, false); } }
    if (Run.reed > 2 || Run.fishHit > 2) { Run.phase = 'done'; return finish('river', false, { msg: `${Run.reed > 2 ? '수초를 3번 밟았어요. ' : ''}${Run.fishHit > 2 ? '물고기 떼를 3번 놀라게 했어요. ' : ''}허용 범위(2번)를 넘어서 바로 멈췄어요.`, tip: '수초(초록 무늬)는 돌아가고, 물고기 떼 가까이에서는 천천히 움직여요. AI 자동이라면 “쓰레기를 발견하면 → 조용히 다가가기”를 넣어요.', rows: [['모은 쓰레기', `${Run.got.length}/8`]] }); }
    if (Run.got.length === 8) {
      if (Run.reed > 2 || Run.fishHit > 2) { Run.phase = 'done'; return finish('river', false, { msg: `쓰레기는 모았지만 ${Run.reed > 2 ? '수초를 많이 밟았어요. ' : ''}${Run.fishHit > 2 ? '물고기를 많이 놀라게 했어요. ' : ''}생명을 지키며 청소하는 방법을 생각해 봐요. (자동이라면 “식물을 피해 돌아가기”·“조용히 기다리기” 규칙이 도움이 돼요)` }); }
      Run.phase = 'sort'; logm('♻️ 다 모았어요! 이제 종류별로 나눠요.'); M2.refresh(); }
  },
  auto() {
    const r = rule('trash'); if (!r) { if (!Run.stopNote) { Run.stopNote = 1; logm('⏸️ “쓰레기를 발견하면” 규칙이 없어 로봇이 멈췄어요.'); } return null; }
    if (!r.acts.includes('collect') && !Run.helper) { if (!Run.noC) { Run.noC = 1; logm('❓ 규칙에 “쓰레기 수거하기”가 없어서 지켜보기만 해요.'); } return null; }
    if (!hasF('trash') && !Run.helper) A.m2('help');
    const it = Run.items.filter(x => !x.got).sort((a, b) => Math.hypot(a.x - Run.bot.x, a.y - Run.bot.y) - Math.hypot(b.x - Run.bot.x, b.y - Run.bot.y))[0]; if (!it) return null;
    let tgt = { x: it.x + 20, y: it.y + 30 };
    if (r.acts.includes('detour')) { const mx = (Run.bot.x + tgt.x) / 2, my = (Run.bot.y + tgt.y) / 2 - 20; const q = Run.reeds.find(q => mx > q.x - 30 && mx < q.x + q.w + 30 && my > q.y - 30 && my < q.y + q.h + 30) || Run.reeds.find(q => Run.bot.x > q.x - 40 && Run.bot.x < q.x + q.w + 40 && Run.bot.y - 20 > q.y - 40 && Run.bot.y - 20 < q.y + q.h + 40);
      if (q) tgt = { x: Run.bot.x < q.x + q.w / 2 ? q.x - 50 : q.x + q.w + 50, y: tgt.y }; }
    return tgt;
  },
  draw(t) {
    const bg = Assets.get('river');
    if (bg) g.drawImage(bg, 0, 0, VW, VH);
    else { g.fillStyle = '#9fdb85'; g.fillRect(0, 0, VW, VH); g.fillStyle = '#3f9fcf'; g.fillRect(0, 235, VW, 265); g.fillStyle = '#5cc3ef'; g.fillRect(0, 249, VW, 237); }
    g.fillStyle = '#ffffff99'; for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) { const x = ((i * 160 + t * (40 + r * 6)) % (VW + 80)) - 40; g.fillRect(x, 285 + r * 32 + Math.sin(t * 2 + i) * 3, 40, 3); }
    Run.reeds.forEach(r => { if (bg) { const near = Math.hypot(Run.bot.x - (r.x + r.w / 2), Run.bot.y - 20 - (r.y + r.h / 2)) < Math.max(r.w, r.h) + 60; g.globalAlpha = near ? .9 : .35; g.strokeStyle = '#d8ffb0'; g.setLineDash([10, 8]); g.lineWidth = 3; g.beginPath(); g.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2 + 6, r.h / 2 + 6, 0, 0, 7); g.stroke(); g.setLineDash([]); if (near) { g.font = '18px Jua'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('🌿 수초 보호', r.x + r.w / 2, r.y - 6); } g.globalAlpha = 1; return; } g.fillStyle = '#3f9b4c'; g.fillRect(r.x, r.y, r.w, r.h); g.strokeStyle = '#2b6b34'; g.lineWidth = 4; for (let x = r.x + 8; x < r.x + r.w; x += 14) { g.beginPath(); g.moveTo(x, r.y + r.h); g.lineTo(x + 4 + Math.sin(t * 2 + x) * 2, r.y - 14); g.stroke(); } });
    Run.fish.forEach(f => { g.save(); if (f.vx < 0) { g.translate(f.x * 2, 0); g.scale(-1, 1); } for (let k = 0; k < 3; k++) drawAni(g, 12, f.x + k * 26, f.y + (k % 2) * 16 + 20 + Math.sin(t * 4 + k) * 3, 46); g.restore(); });
    g.font = '36px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; Run.items.forEach(it => { if (!it.got && !drawProp(g, it.p, it.x, it.y + 22, 50)) g.fillText(it.ic, it.x, it.y); });
    if (Run.helper) { g.drawImage(robotImage({ body: 3, move: 'track', sensors: ['camera'], funcs: ['trash'], color: '#9bc53d' }), Run.helper.x - 40, Run.helper.y - 80, 80, 84); bubble(Run.helper.x, Run.helper.y - 84, '도와줄게!'); }
    if (Run.claw) { const c = Run.claw, u = Math.sin(Math.PI * Math.min(1, 1 - c.t / .35)), hx = Run.bot.x + 20 + (c.x - Run.bot.x - 20) * u, hy = Run.bot.y - 50 + (c.y - Run.bot.y + 50) * u;   // 집게팔이 뻗었다가 쓰레기를 들고 돌아와요
      g.strokeStyle = '#9aa7b4'; g.lineWidth = 8; g.beginPath(); g.moveTo(Run.bot.x + 20, Run.bot.y - 50); g.lineTo(hx, hy); g.stroke(); g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(hx, hy, 10, 0, 7); g.fill(); if (c.p && u < .95) drawProp(g, c.p, hx, hy + 14, 30); }
    drawBot(Run.bot);
  },
  refresh() { const s = $('#mside'); if (s) s.innerHTML = M2.side(); }
};
A.m2 = v => { if (v === 'help' && Run && !Run.helper) { Run.helper = { x: 40, y: 120 }; askHelp('생태 보호팀 친구 로봇이 쓰레기를 함께 모아 줘요.'); M2.refresh(); } };
A.m2pick = v => { Run.pick = +v; M2.refresh(); };
A.m2bin = k => {
  if (!Run || Run.over) return;
  const left = Run.got.filter(x => !x.sorted), it = left[Run.pick]; if (!it) { toast('먼저 쓰레기를 골라요'); return; }
  if (it.k === k) { it.sorted = true; Run.pick = null; SFX.play('pick'); } else { SFX.play('warn'); toast(`${it.n}은(는) ${BINS.find(b => b.k === it.k).n} 통에 넣어요`); }
  if (Run.got.every(x => x.sorted)) finish('river', true, { bonus: 'l', vals: ['life', 'resp'], msg: `🌿 생태계 점검: 수초 ${Run.reed}번, 물고기 ${Run.fishHit}번 방해 → ${Run.reed + Run.fishHit === 0 ? '하천 생물을 전혀 다치게 하지 않았어요!' : '조금 더 조심하면 더 좋아요.'}<br>♻️ 쓰레기 8개를 모아 바르게 나눴어요.` });
  else M2.refresh();
};

/* ===== ③ 산불 조기 발견 — 숲을 돌아다니며 단서를 모아요 ===== */
/* 산불 배경 그림의 큰 나무 줄기 (1200×700 좌표) */
const M3_BLOCKS = [{ x: 55, y: 430, r: 72 }, { x: 230, y: 330, r: 26 }, { x: 1030, y: 330, r: 26 }, { x: 1150, y: 320, r: 30 }, { x: 125, y: 565, r: 80 }, { x: 535, y: 465, r: 42 }, { x: 1085, y: 455, r: 80 }, { x: 912, y: 392, r: 34 }, { x: 420, y: 540, r: 32 }, { x: 345, y: 640, r: 36 }];   // wildfire-forest 큰 나무 줄기·바위
const FIRE_SPOTS = [{ x: 300, y: 400 }, { x: 650, y: 370 }, { x: 930, y: 470 }, { x: 330, y: 580 }, { x: 1080, y: 590 }];   // 숲 바닥(wildfire-forest 1600×900 기준)
const M3 = {
  bgKey: 'fire',
  intro: ['숲을 돌아다니며 센서로 단서를 모아요. 🌡️ 열 감지는 뜨거운 곳, 💨 공기질 감지는 연기를 알려 줘요.', '센서 하나로는 확실하지 않아요. 햇볕에 달궈진 바위, 안개처럼 헷갈리는 것도 있어요.', '의심 지점을 기록하고, 불에서 떨어진 안전한 곳에서 관제센터에 신고해요. 로봇이 직접 불을 끄지는 않아요.'],
  init() {
    const sh = FIRE_SPOTS.slice().sort(() => Math.random() - .5);
    Object.assign(Run, { minY: 330, blocks: M3_BLOCKS, bot: { x: 640, y: 660 }, fire: sh[0], rock: sh[1], fog: sh[2], recs: [], tempHelp: 0, wp: 0, reported: false,
      trees: Array.from({ length: 34 }, (_, i) => ({ x: (i * 211) % 1150 + 30, y: (i * 137) % 560 + 80 })).filter(p => FIRE_SPOTS.every(f => Math.hypot(f.x - p.x, f.y - p.y) > 90)) });
  },
  canHeat: () => !!rangeFor('fire') || Run.tempHelp > 0, canSmoke: () => R().sensors.includes('air') || Run.tempHelp > 0, cam: () => R().sensors.includes('camera'),
  read(x, y) {
    const dF = Math.hypot(Run.fire.x - x, Run.fire.y - y), dR = Math.hypot(Run.rock.x - x, Run.rock.y - y), dG = Math.hypot(Run.fog.x - x, Run.fog.y - y), hr = (rangeFor('fire') || 230);
    const temp = M3.canHeat() ? Math.round(18 + Math.max(0, 50 * (1 - dF / hr)) + Math.max(0, 28 * (1 - dR / (hr * .7)))) : null;
    const smoke = M3.canSmoke() ? Math.round(Math.max(0, 90 * (1 - dF / 300))) : null;
    const haze = M3.cam() && (dF < 170 || dG < 170);
    return { temp, smoke, haze };
  },
  terr: () => 'flat',
  side() {
    const r = M3.read(Run.bot.x, Run.bot.y);
    return `${modeBtns()}<div class="infobox"><b>📡 지금 위치 센서 값</b><div>🌡️ 온도: ${r.temp == null ? '? (열 감지 센서 없음)' : r.temp + '℃'}</div><div>💨 연기: ${r.smoke == null ? '? (공기질 센서 없음)' : r.smoke + ' / 100'}</div><div>📷 ${M3.cam() ? (r.haze ? '앞이 뿌옇게 보여요' : '맑아 보여요') : '카메라 없음'}</div></div>
    ${!M3.canHeat() || !M3.canSmoke() ? `<button class="abtn help" data-act="m3" data-v="help">🤝 안전 감시팀에게 센서 지원 요청 (20초)</button>` : ''}${Run.tempHelp > 0 ? `<p class="tip">🤝 친구 센서 지원 중… ${Math.ceil(Run.tempHelp)}초</p>` : ''}
    <button class="abtn good" data-act="m3" data-v="rec" ${Run.recs.length >= 3 ? 'disabled' : ''}>📍 여기를 의심 지점으로 기록 (${Run.recs.length}/3)</button>
    ${Run.recs.map((c, i) => `<div class="info"><span>📍${i + 1} 🌡️${c.temp ?? '?'} 💨${c.smoke ?? '?'} ${c.haze ? '📷뿌옇게' : ''}</span><button class="btn sm blue" data-act="m3rep" data-v="${i}">📢 신고</button></div>`).join('')}
    <p class="tip">💡 단서가 두 가지 이상 맞으면 확실해요. 하나뿐이면 사람에게 확인을 요청해요. 신고는 불에서 떨어진 곳에서!</p>`;
  },
  update(dt, t) {
    if (Run.tempHelp > 0) { Run.tempHelp -= dt; if (Run.tempHelp <= 0) { Run.helpEnded = true; M3.refresh(); } }
    const b = Run.bot, d = Math.hypot(Run.fire.x - b.x, Run.fire.y - b.y);
    { const f = $('#field'); if (f) Fx.edge(f, d < 360, d < 190 ? 'red' : 'yellow'); if (d < 190 && !Run.dangerNote) { Run.dangerNote = 1; SFX.play('danger'); misPop(b.x, b.y - 100, '🔥 위험 지역! 가까이 가지 말고 신고해요', 'bad'); } if (d > 260) Run.dangerNote = 0; }   // 산불에 가까울수록 화면 가장자리 경고
    moveBot(b, dt, M3.terr, Run.mode === 'auto' ? M3.auto() : null, (Run.bat ?? 100) > 0 ? 1 : .3);
    if (d < 90) { const a = Math.atan2(b.y - Run.fire.y, b.x - Run.fire.x); b.x = Run.fire.x + Math.cos(a) * 90; b.y = Run.fire.y + Math.sin(a) * 90; if (!Run.hotNote || t - Run.hotNote > 4) { Run.hotNote = t; toast('🔥 너무 뜨거워요! 로봇도 위험해요. 물러나요.'); SFX.play('warn'); Run.safe = false; } }
    if ((Run.uiT = (Run.uiT || 0) + dt) > .3) { Run.uiT = 0; M3.refresh(); }
  },
  auto() {
    const r = rule('fire');
    if (!r) { if (!Run.stopNote) { Run.stopNote = 1; logm('⏸️ “산불 위험 신호를 감지하면” 규칙이 없어요. 직접 조작으로 해 봐요.'); } return null; }
    if (!M3.canHeat() && !M3.canSmoke()) { if (!Run.noSens) { Run.noSens = 1; logm('❓ 센서 정보가 없어 판단할 수 없어요.' + (ruleHas('unsure', 'ask') ? ' “판단이 어려우면 → 확인 요청” 규칙대로 안전 감시팀에 도움을 요청했어요.' : '')); if (ruleHas('unsure', 'ask')) A.m3('help'); } }
    const rd = M3.read(Run.bot.x, Run.bot.y), canAsk = ruleHas('unsure', 'ask') || r.acts.includes('ask');
    if (!Run.autoRec && ((rd.temp || 0) > 40 || (rd.smoke || 0) > 20) && (rd.temp == null || rd.smoke == null) && Run.tempHelp <= 0) {
      if (Run.askedHelp && Run.helpEnded) { Run.askedHelp = false; Run.helpEnded = false; }
      if (canAsk && !Run.askedHelp) { Run.askedHelp = true; logm('🙋 단서가 하나뿐이라 확실하지 않아요. 규칙대로 안전 감시팀에 확인을 요청했어요.'); A.m3('help'); }
      else if (!canAsk && !Run.noSure) { Run.noSure = 1; logm('❓ 단서가 하나뿐인데 “확인 요청” 규칙이 없어 판단하지 못했어요.'); } }
    if (!Run.autoRec && (rd.temp || 0) > 40 && (rd.smoke ?? 0) > 20) { Run.autoRec = true; Run.autoNear = false; logm('📡 온도와 연기가 함께 높아요! 단서가 가장 강한 곳을 확인해요.'); }
    if (Run.autoRec && !Run.autoNear) { const dF = Math.hypot(Run.fire.x - Run.bot.x, Run.fire.y - Run.bot.y), ang = Math.atan2(Run.bot.y - Run.fire.y, Run.bot.x - Run.fire.x), near = { x: Run.fire.x + Math.cos(ang) * 130, y: Run.fire.y + Math.sin(ang) * 130 };
      if (dF > 150) return near; Run.autoNear = true; if (r.acts.includes('record') || r.acts.includes('observe')) A.m3('rec'); else logm('❓ 규칙에 “위치 기록하기”가 없어 기록하지 않았어요.'); }
    if (Run.autoRec && !Run.reported) { const F = Run.fire, side = Run.bot.x > F.x ? 1 : -1, cand = [[200 * side, 60], [200 * side, -40], [-200 * side, 60], [0, 200], [150 * side, 150], [-150 * side, 150]].map(([dx, dy]) => ({ x: F.x + dx, y: F.y + dy }))
        .filter(p => p.x > 50 && p.x < VW - 50 && p.y >= (Run.minY || 60) + 20 && p.y < VH - 30 && freeAt(p.x, p.y)); const away = cand[0] || { x: F.x + 200 * side, y: clamp(F.y + 60, 360, VH - 40) };   // 화면 안의 안전한 신고 지점
      if (Math.hypot(away.x - Run.bot.x, away.y - Run.bot.y) < 15) { if (r.acts.includes('human') || r.acts.includes('expert')) { if (!Run.recs.length) A.m3('rec'); A.m3rep(String(Run.recs.length - 1)); } else if (!Run.noRep) { Run.noRep = 1; logm('❓ 규칙에 “사람에게 알리기”가 없어서 신고하지 않았어요.'); } } return away; }
    const w = FIRE_SPOTS[Run.wp % FIRE_SPOTS.length], tgt = freeNear({ x: w.x, y: Math.min(w.y + 100, 660) }); if (Math.hypot(Run.bot.x - tgt.x, Run.bot.y - tgt.y) < 20) Run.wp++; return tgt;
  },
  draw(t) {
    const bg = Assets.get('fire');
    if (bg) { g.drawImage(bg, 0, 0, VW, VH); g.fillStyle = '#ffffff22'; g.fillRect(0, 0, VW, VH); }
    else { g.fillStyle = '#8ccf74'; g.fillRect(0, 0, VW, VH); g.fillStyle = '#7bc066'; for (let i = 0; i < 60; i++) g.fillRect((i * 173) % VW, (i * 89) % VH, 18, 8); }
    g.fillStyle = '#b9b2a3'; g.beginPath(); g.ellipse(Run.rock.x, Run.rock.y, 50, 34, 0, 0, 7); g.fill(); g.strokeStyle = '#6f685b'; g.lineWidth = 3; g.stroke();
    if (!bg) Run.trees.forEach(p => { g.fillStyle = '#7a5230'; g.fillRect(p.x - 5, p.y, 10, 18); g.fillStyle = '#2f8a45'; g.beginPath(); g.moveTo(p.x - 26, p.y + 4); g.lineTo(p.x, p.y - 44); g.lineTo(p.x + 26, p.y + 4); g.fill(); });
    // 열 지도 (열 감지 센서가 있을 때만 보여요)
    if (M3.canHeat()) { const hr = rangeFor('fire') || 230; [[Run.fire, 1], [Run.rock, .55]].forEach(([s, k]) => { if (Math.hypot(s.x - Run.bot.x, s.y - Run.bot.y) < hr + 80) { const gr = g.createRadialGradient(s.x, s.y, 5, s.x, s.y, 120); gr.addColorStop(0, `rgba(255,60,40,${.55 * k})`); gr.addColorStop(1, 'rgba(255,200,40,0)'); g.fillStyle = gr; g.beginPath(); g.arc(s.x, s.y, 120, 0, 7); g.fill(); } }); }
    if (Math.hypot(Run.fire.x - Run.bot.x, Run.fire.y - Run.bot.y) < 330 || M3.cam()) { if (Sprites.ok.props) { for (let k = 0; k < 3; k++) { const u = (t * .25 + k / 3) % 1; g.globalAlpha = .85 * (1 - u); drawProp(g, 'smoke', Run.fire.x + Math.sin(t + k) * 12, Run.fire.y - u * 140, 90 + u * 40); } g.globalAlpha = 1; } else for (let k = 0; k < 5; k++) { const y = Run.fire.y - 30 - ((t * 30 + k * 30) % 150); g.fillStyle = `rgba(110,110,110,${.35 - k * .05})`; g.beginPath(); g.arc(Run.fire.x + Math.sin(t + k) * 14, y, 20 + k * 6, 0, 7); g.fill(); } g.font = '30px serif'; g.textAlign = 'center'; g.fillText('🔥', Run.fire.x, Run.fire.y + 8 + Math.sin(t * 8) * 2); }
    if (Sprites.ok.props) { g.globalAlpha = .85; drawProp(g, 'fog', Run.fog.x + Math.sin(t * .5) * 20, Run.fog.y + 40, 170); drawProp(g, 'fog2', Run.fog.x - 40 + Math.sin(t * .4 + 1) * 20, Run.fog.y + 10, 150); g.globalAlpha = 1; } else { g.fillStyle = 'rgba(235,240,245,.55)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(Run.fog.x + Math.sin(t * .5 + k) * 20 + k * 22 - 30, Run.fog.y - k * 10, 70, 30, 0, 0, 7); g.fill(); } }
    Run.recs.forEach((c, i) => { g.font = '28px serif'; g.textAlign = 'center'; g.fillText('📍', c.x, c.y - 10); g.font = '16px Jua'; g.fillStyle = '#1e4a2c'; g.fillText(i + 1, c.x + 14, c.y - 28); });
    // 탐지 방향: 센서 값이 커지는 쪽을 화살표로 보여 줘요 (직접 조작 도우미)
    { const rd = M3.read(Run.bot.x, Run.bot.y), arrow = (col, label, ang) => { g.save(); g.translate(Run.bot.x, Run.bot.y - 40); g.rotate(ang); g.fillStyle = col; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(118, 0); g.lineTo(92, -12); g.lineTo(92, 12); g.closePath(); g.fill(); g.stroke(); g.restore(); g.font = '15px Jua'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(label, Run.bot.x + Math.cos(ang) * 140, Run.bot.y - 40 + Math.sin(ang) * 140); };
      if (rd.temp != null && rd.temp > 22 && true) { const T = (x, y) => M3.read(x, y).temp, gx = T(Run.bot.x + 12, Run.bot.y) - T(Run.bot.x - 12, Run.bot.y), gy = T(Run.bot.x, Run.bot.y + 12) - T(Run.bot.x, Run.bot.y - 12); if (gx || gy) arrow('#ff9a3c', '🌡️ 더 뜨거운 쪽', Math.atan2(gy, gx)); }   // 열의 기울기: 달궈진 바위 쪽을 가리킬 수도 있어요
      if (rd.smoke != null && rd.smoke > 5) arrow('#4fb6e3', '💨 연기 오는 쪽', Math.atan2(Run.fire.y - Run.bot.y, Run.fire.x - Run.bot.x) + .25); }
    // 센서마다 모양이 달라요: 🌡️ 열 감지 = 주황 물결 원, 💨 공기질 = 파란 점 입자
    if (M3.canHeat()) { const r0 = (rangeFor('fire') || 230) * .6; for (let k = 0; k < 2; k++) { const u = (t * .6 + k / 2) % 1; g.strokeStyle = `rgba(255,140,40,${.8 * (1 - u)})`; g.lineWidth = 4; g.beginPath(); g.arc(Run.bot.x, Run.bot.y - 40, r0 * (.4 + .6 * u), 0, 7); g.stroke(); } }
    if (M3.canSmoke()) { const r1 = 156; g.fillStyle = '#4fb6e3'; for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283 + t * .8, rr = r1 + Math.sin(t * 3 + k) * 6; g.beginPath(); g.arc(Run.bot.x + Math.cos(a) * rr, Run.bot.y - 40 + Math.sin(a) * rr, 4, 0, 7); g.fill(); } }
    drawBot(Run.bot);
  },
  refresh() { const s = $('#mside'); if (s) s.innerHTML = M3.side(); }
};
A.m3 = v => {
  if (!Run || Run.over) return;
  if (v === 'help') { Run.tempHelp = 20; askHelp('안전 감시팀 로봇이 20초 동안 열·공기질 센서 정보를 나눠 줘요.'); }
  if (v === 'rec') { const r = M3.read(Run.bot.x, Run.bot.y); Run.recs.push({ x: Run.bot.x, y: Run.bot.y - 40, ...r }); logm(`📍 의심 지점 ${Run.recs.length}: 🌡️${r.temp ?? '?'} 💨${r.smoke ?? '?'} ${r.haze ? '📷뿌옇게' : ''}`); SFX.play('pick'); }
  M3.refresh();
};
A.m3rep = v => {
  if (!Run || Run.over) return;
  const c = Run.recs[+v]; if (!c) return;
  const away = Math.hypot(Run.bot.x - Run.fire.x, Run.bot.y - Run.fire.y);
  if (away < 170) { toast('🔥 불과 너무 가까워요. 안전한 곳으로 물러나서 신고해요.'); SFX.play('warn'); return; }
  const nearFire = Math.hypot(c.x - Run.fire.x, c.y - Run.fire.y) < 190, nearRock = Math.hypot(c.x - Run.rock.x, c.y - Run.rock.y) < 130, nearFog = Math.hypot(c.x - Run.fog.x, c.y - Run.fog.y) < 130;
  const ev = [(c.temp || 0) > 40, (c.smoke || 0) > 20, c.haze].filter(Boolean).length;
  if (nearFire && (c.temp || 0) > 40 && (c.smoke || 0) > 20) { Run.reported = true; return finish('fire', true, { bonus: 'l', vals: ['life', 'resp'], msg: '🔥 온도와 연기, 두 가지 단서가 함께 높은 곳을 찾아 안전한 곳에서 신고했어요. 로봇은 불을 끄러 들어가지 않고, 빨리 알리는 일을 했어요.' }); }
  if (nearFire && ev >= 1) { modal(`<h2>🤔 단서가 하나뿐이에요</h2><p>이 지점은 ${(c.temp || 0) > 40 ? '온도' : (c.smoke || 0) > 20 ? '연기' : '뿌연 모습'}만 확인했어요. 센서 하나로는 확실하지 않아요.</p>
    <div class="opts"><button class="opt" data-act="m3unsure" data-v="ask">🙋 “확실하지 않아요” 하고 사람에게 추가 확인을 요청해요</button><button class="opt" data-act="m3unsure" data-v="sure">📢 “산불이 확실해요!” 하고 신고해요</button><button class="opt" data-act="close">🔎 단서를 더 모으러 가요</button></div>`); return; }
  const why = nearRock ? '이곳은 온도만 높고 연기가 없어요. 햇볕에 달궈진 바위였어요. 한 가지 단서만 보고 판단하면 틀릴 수 있어요.' : nearFog ? '이곳은 뿌옇게 보였지만 연기 값이 낮아요. 아침 안개였어요.' : '이곳에서는 위험 단서를 찾지 못했어요.';
  SFX.play('fail'); modal(`<h2>🔎 다시 살펴봐요</h2><p class="warnbox">${why}</p><p>틀린 신고도 괜찮아요. 다른 곳의 단서를 더 모아 봐요.</p><div class="row end"><button class="btn green" data-act="close">계속 찾기</button></div>`);
};
A.m3unsure = v => { closeModal(); if (v === 'ask') { Run.reported = true; finish('fire', true, { bonus: 'l', vals: ['life', 'resp'], msg: '🙋 단서가 부족할 때 “확실하지 않아요”라고 말하고 사람에게 확인을 요청했어요. 확실하지 않은 것을 솔직하게 알리는 것도 책임 있는 행동이에요.' }); }
  else { SFX.play('warn'); toast('단서 하나로 “확실하다”고 하면 틀릴 수 있어요. 확인을 요청하거나 단서를 더 모아요.', 3500); } };

/* ===== ④ 철새의 하늘길 ===== */
const LAMPS = [{ x: 140, y: 250, need: false, n: '광고 불빛' }, { x: 280, y: 210, need: true, n: '초소 안전등' }, { x: 420, y: 300, need: false, n: '빈 창고 등' }, { x: 560, y: 220, need: false, n: '장식 조명' },
  { x: 700, y: 250, need: true, n: '다리 안전등' }, { x: 300, y: 380, need: false, n: '밤새 켜진 가로등' }, { x: 820, y: 360, need: false, n: '마을 정원등' }, { x: 160, y: 390, need: false, n: '주차장 등' }];
const onPath = l => l.y < 320;
const BASE = [[-20, 230], [120, 190], [260, 170], [400, 230], [520, 190], [640, 170], [780, 200], [920, 230]];
const M4 = {
  intro: ['불빛을 눌러 켜짐 → 아래로 비추기(가리개) → 꺼짐으로 바꿔요.', '⚠️ 표시는 사람 안전에 꼭 필요한 불빛이에요. 모두 끄는 것이 정답이 아니에요.', '“철새 날려 보내기”를 눌러 결과를 확인하고, 마지막에 자료를 어떻게 할지 정해요.'],
  init() { Object.assign(Run, { lamp: LAMPS.map(() => 'on'), flown: false, shared: false, flock: null, result: '' }); },
  route() { // 하늘길 위 켜진 불빛 근처에서 새들이 헤매요
    const pts = []; BASE.forEach(p => { pts.push(p); LAMPS.forEach((l, i) => { if (onPath(l) && Run.lamp[i] === 'on' && Math.abs(l.x - p[0]) < 70) for (let a = 0; a < 6.28; a += .9) pts.push([l.x + Math.cos(a) * 60, l.y - 30 + Math.sin(a) * 40]); }); }); return pts; },
  field() {
    const L = Run.lamp, done = Run.result === 'ok';
    return `<div class="nightw"><div class="night" id="nightbox"><svg viewBox="0 0 900 450" role="img" aria-label="밤의 철새 이동 경로 지도">
    <defs><linearGradient id="ng" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1c38"/><stop offset="1" stop-color="#2a5482"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#fff1a8" stop-opacity=".85"/><stop offset="1" stop-color="#fff1a8" stop-opacity="0"/></radialGradient></defs>
    <rect width="900" height="450" fill="url(#ng)"/>${Assets.get('night') ? `<image href="${Assets.get('night').src}" width="900" height="450" preserveAspectRatio="xMidYMid slice"/>
    ${Array.from({ length: 24 }, (_, i) => `<circle class="star" style="animation-delay:${(i % 7) * .4}s" cx="${(i * 97) % 900}" cy="${(i * 53) % 150}" r="1.4" fill="#fff"/>`).join('')}` : `
    <circle cx="800" cy="70" r="30" fill="#fff6cc"/><circle cx="812" cy="62" r="26" fill="#13284a"/>
    ${Array.from({ length: 46 }, (_, i) => `<circle class="star" style="animation-delay:${(i % 7) * .4}s" cx="${(i * 97) % 900}" cy="${(i * 53) % 170}" r="${i % 3 ? 1.4 : 2}" fill="#fff"/>`).join('')}
    <path d="M0 330 Q200 290 450 330 T900 320 V450 H0Z" fill="#1d3b2a"/><path d="M80 400 q120 -20 260 0 q120 18 230 0" fill="none" stroke="#3a6fa5" stroke-width="16" opacity=".8"/>`}
    <path d="M${BASE.map(p => p.join(' ')).join(' L')}" fill="none" stroke="#ffd84d" stroke-width="3" stroke-dasharray="12 12" opacity=".7"/>
    <text x="20" y="160" fill="#ffd84d" font-size="20" font-family="Jua">철새 하늘길 →</text>
    ${LAMPS.map((l, i) => { const s = L[i], spr = propSVG(s === 'on' ? 'lampOn' : s === 'shade' ? 'lampShade' : 'lampOff', l.x - 40, l.y - 12, 80), hit = onPath(l) && s === 'on';
      return `<g class="lamp ${s}" data-act="m4" data-v="${i}" role="button" aria-label="${l.n} ${s}" tabindex="0">${hit ? `<circle cx="${l.x}" cy="${l.y}" r="78" fill="none" stroke="#ff7a7a" stroke-width="3" stroke-dasharray="8 6" opacity=".9"/>` : ''}
      <circle class="glowc" cx="${l.x}" cy="${l.y}" r="${s === 'on' ? 80 : 70}" fill="url(#glow)"/>
      ${spr ? `<rect x="${l.x - 30}" y="${l.y - 20}" width="60" height="110" fill="transparent"/><rect x="${l.x - 3}" y="${l.y + 50}" width="6" height="${Math.max(0, 445 - l.y - 50)}" fill="#3d4a57"/>${spr}${s === 'shade' ? `<path d="M${l.x - 14} ${l.y + 8} l-16 56 h60 l-16 -56z" fill="#fff1a844"/>` : ''}` : `<rect x="${l.x - 4}" y="${l.y}" width="8" height="${440 - l.y}" fill="#5b6b7a"/>${s === 'shade' ? `<path d="M${l.x - 22} ${l.y - 6} h44 l-8 -14 h-28z" fill="#9aa"/><path d="M${l.x - 18} ${l.y + 6} l-14 60 h64 l-14 -60z" fill="#fff1a855"/>` : ''}
      <circle cx="${l.x}" cy="${l.y}" r="12" fill="${s === 'off' ? '#556' : '#fff6a8'}" stroke="#1e4a2c" stroke-width="3"/>`}<text x="${l.x}" y="${l.y + 34}" text-anchor="middle" fill="#fff" font-size="15" font-family="Jua">${l.need ? '⚠️' : ''}${l.n}</text></g>`; }).join('')}
    </svg><div class="flock" id="flock"></div>${done ? `<div class="landed">${[0, 1, 2].map(i => `<span style="left:${20 + i * 12}%">${aniHTML(find('dex', 'crane'), 60)}</span>`).join('')}</div>` : ''}</div>
    <p class="tip" style="color:#fff">${done ? '🌾 철새가 습지에 내려앉아 쉬어 가요. 사람이 다니는 다리와 초소는 여전히 안전해요.' : '불빛을 누를 때마다 바뀌어요. 철새 길 위의 불필요한 불빛을 줄이고, 사람 안전등은 아래로 비추게 해 봐요.'}</p></div>`;
  },
  side() {
    const bad = LAMPS.filter((l, i) => onPath(l) && !l.need && Run.lamp[i] === 'on').length;
    return `${modeBtns()}${checklist([['하늘길의 불필요한 불빛 줄이기', !bad], ['사람 안전등은 지키기', LAMPS.every((l, i) => !l.need || Run.lamp[i] !== 'off')], ['철새 안전하게 지나가기', Run.flown], ['남과 북이 함께 자료 나누기', Run.shared]])}
    ${mv().bird ? '<p class="warnbox">🪽 날개 로봇은 철새 곁에서 날 수 없어요. 이번에는 땅에서 불빛을 조정해요.</p>' : ''}
    <div class="dgrid">${Run.mode === 'auto' ? '<button class="abtn good" data-act="m4auto">🤖 규칙대로 자동 조정</button>' : ''}
    <button class="abtn good" data-act="m4fly" ${Run.flown || Run.flock ? 'disabled' : ''}>🐦 철새 날려 보내기</button>
    ${Run.flown && !Run.shared ? `<p class="q">철새 이동 자료를 어떻게 할까요?</p><button class="abtn good" data-act="m4share" data-v="1">🤝 북측 조사팀과 자료를 나누고 함께 지키자고 해요</button><button class="abtn" data-act="m4share" data-v="0">🤐 우리끼리만 알고 있어요</button>` : ''}</div>`;
  },
  refresh() { $('#field').innerHTML = M4.field(); $('#mside').innerHTML = M4.side(); }
};
A.m4 = v => { if (!Run || Run.flock) return; const i = +v, s = Run.lamp[i]; Run.lamp[i] = s === 'on' ? 'shade' : s === 'shade' ? 'off' : 'on'; Run.result = ''; SFX.play('click'); M4.refresh(); };
A.m4auto = () => {
  if (!autoGuard('bird')) return; const r = rule('bird'); if (!r) { logm('⏸️ “철새 무리가 다가오면” 규칙이 없어요. 직접 조정해 봐요.'); return; }
  if (!r.acts.includes('light')) { logm('❓ 규칙에 “조명 줄이기 제안하기”가 없어 불빛을 바꾸지 않았어요.'); return; }
  LAMPS.forEach((l, i) => { if (onPath(l)) Run.lamp[i] = l.need ? 'shade' : 'off'; }); logm('💡 규칙대로: 하늘길 위 불빛은 끄고, 안전등은 아래로 비추게 했어요.'); M4.refresh();
};
A.m4fly = () => {
  if (!Run || Run.flock) return;
  const bad = LAMPS.filter((l, i) => onPath(l) && !l.need && Run.lamp[i] === 'on'), off = LAMPS.filter((l, i) => l.need && Run.lamp[i] === 'off'), glare = LAMPS.filter((l, i) => onPath(l) && l.need && Run.lamp[i] === 'on');
  const pts = M4.route(), run = Run, box = $('#flock'); Run.flock = true; M4.refresh();
  const fl = $('#flock'); fl.innerHTML = Array.from({ length: 7 }, (_, i) => `<span class="fb" id="fb${i}">${aniHTML(find('dex', 'crane'), 38)}</span>`).join('');
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), total = lens.reduce((a, b) => a + b, 0); let dist = 0, last = performance.now();
  const at = d => { let k = 0; while (k < lens.length && d > lens[k]) { d -= lens[k]; k++; } if (k >= lens.length) return pts[pts.length - 1]; const a = pts[k], b = pts[k + 1], u = d / lens[k]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  const tick = now => { if (!live(run)) return; const dt = Math.min(.05, (now - last) / 1000); last = now; dist += 170 * dt;
    for (let i = 0; i < 7; i++) { const [x, y] = at(Math.max(0, dist - i * 26)); const el = $('#fb' + i); if (el) { el.style.left = (x / 9) + '%'; el.style.top = ((y + (i % 2) * 14) / 4.5) + '%'; } }
    if (dist < total + 180) Life.raf(tick); else end(); };
  const end = () => { Run.flock = null;
    if (off.length) { M4.refresh(); return finish('birds', false, { msg: `${off.map(l => l.n).join(', ')}을(를) 껐더니 사람이 다니는 길이 너무 어두워졌어요. 사람의 안전도 지켜야 해요. 끄는 대신 ‘아래로 비추기’로 바꿔 볼까요?` }); }
    if (bad.length || glare.length) { M4.refresh(); SFX.play('warn'); return finish('birds', false, { msg: `철새가 ${[...bad, ...glare].map(l => l.n).join(', ')} 불빛 주위를 빙빙 돌며 길을 헷갈렸어요. 힘이 빠진 철새는 쉬지 못해요. 하늘길 위 불빛을 줄여 봐요.` }); }
    Run.flown = true; Run.result = 'ok'; logm('🐦 철새가 별빛을 보며 하늘길을 지나 습지에 내려앉았어요!'); SFX.play('find'); M4.refresh(); };
  Life.raf(tick);
};
A.m4share = v => {
  if (!Run || Run.over) return;
  if (v === '0') { logm('🤔 철새는 남과 북을 가리지 않고 날아가요. 한쪽만 지켜서는 철새를 지킬 수 없어요.'); toast('철새는 경계선을 모르고 날아요. 함께 지키는 방법을 생각해 봐요.', 3500); return; }
  Run.shared = true; if (!hasF('record') && !hasF('peace')) askHelp('자료 정리를 평화 협력팀 로봇과 함께 했어요.');
  finish('birds', true, { bonus: 'l', vals: ['life', 'peace'], msg: '불필요한 불빛은 줄이고 사람의 안전등은 지켰어요. 그리고 철새 자료를 북측 조사팀과 나눴어요. 생명을 함께 지키는 일은 평화로 가는 길이에요.' });
};

/* ===== ⑤ 사람과 동물이 함께 사는 길 (배치 + 시뮬레이션) ===== */
const PW = 8, PH = 5, DEN = [6, 1], ENT = [0, 4];
const CORR = [[6, 1], [6, 2], [7, 2], [7, 3], [7, 4]];   // 산양이 굴에서 물터(오른쪽 아래)로 오가는 길
const onCorr = (x, y) => CORR.some(c => c[0] === x && c[1] === y) && !(x === DEN[0] && y === DEN[1]);
const cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const K = (x, y) => x + ',' + y;
const M5 = {
  intro: ['탐방로·관찰 데크·안내판을 칸에 놓아요. 정답은 여러 가지예요.', '산양 굴 바로 옆(분홍 테두리)은 산양의 쉼터예요.', '“시뮬레이션”으로 방문객과 산양이 실제로 어떻게 움직이는지 확인하고, 마음에 들면 결정해요.'],
  init() { Object.assign(Run, { grid: {}, tool: 'trail', sim: null, eval: null }); },
  reach() { const G = Run.grid, seen = new Map([[K(...ENT), null]]), q = [ENT];
    while (q.length) { const [x, y] = q.shift(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const k = K(x + dx, y + dy); if (!seen.has(k) && (G[k] === 'trail' || G[k] === 'deck')) { seen.set(k, K(x, y)); if (G[k] === 'trail') q.push([x + dx, y + dy]); } }); }
    return seen; },
  check() {
    const G = Run.grid, cells = Object.entries(G).map(([k, v]) => [k.split(',').map(Number), v]), seen = M5.reach();
    const trail = cells.filter(c => c[1] === 'trail').map(c => c[0]), deck = cells.filter(c => c[1] === 'deck').map(c => c[0]), sign = cells.filter(c => c[1] === 'sign').map(c => c[0]);
    const adj = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => G[K(c[0] + dx, c[1] + dy)] === 'trail' && seen.has(K(c[0] + dx, c[1] + dy)));
    const okDeck = deck.find(d => seen.has(K(...d)) && cheb(d, DEN) >= 2 && cheb(d, DEN) <= 3);
    return { conn: deck.some(d => seen.has(K(...d))), far: trail.length > 0 && ![...trail, ...deck].some(c => cheb(c, DEN) <= 1), deckOk: !!okDeck, signOk: sign.some(s => adj(s) && cheb(s, DEN) <= 3), deck: okDeck, len: trail.length, seen };
  },
  field() {
    const G = Run.grid, sim = Run.sim;
    return `<div class="pwrap"><div class="pgrid" id="pgrid">${Array.from({ length: PH }, (_, y) => Array.from({ length: PW }, (_, x) => { const v = G[K(x, y)], den = x === DEN[0] && y === DEN[1], ent = x === ENT[0] && y === ENT[1], near = cheb([x, y], DEN) <= 1 && !den, corr = onCorr(x, y);
      return `<button class="pc ${corr ? 'corr' : ''} ${den ? 'den' : ''} ${ent ? 'ent' : ''} ${v === 'trail' ? 'trail' : ''} ${near ? 'near' : ''} ${sim && sim.flash === K(x, y) ? 'flash' : ''}" data-act="m5" data-v="${x},${y}" aria-label="칸 ${x + 1},${y + 1}">${den ? '🕳️' : ent ? '🚶' : v === 'deck' ? propHTML('deck', 52, '🔭') : v === 'sign' ? propHTML('sign', 50, '🪧') : v === 'trail' ? '' : corr ? (x === 7 && y === 4 ? '💧' : '🐾') : (x + y) % 3 ? '' : '🌿'}</button>`; }).join('')).join('')}
      <div class="sprite goat" id="goat">${aniHTML(find('dex', 'goral'), 52)}</div>${sim ? '<div class="sprite visitor" id="visitor"><span class="herospr"></span></div>' : ''}</div>
    ${Run.eval ? `<div class="evalbox"><div>🌿 자연 보호 <i><b style="width:${Run.eval.nature}%"></b></i> ${Run.eval.nature}</div><div>🚶 사람 편의 <i><b style="width:${Run.eval.conv}%"></b></i> ${Run.eval.conv}</div><p>${Run.eval.msg}</p></div>` : ''}
    <p class="tip">🚶 입구에서 탐방로를 이어 관찰 데크와 안내판을 놓아요. 길은 짧을수록 편하지만, 산양 쉼터(분홍)와 🐾 산양이 물터로 오가는 길과는 떨어져야 해요.</p>${Run.simLog ? `<div class="infobox"><b>지난 시뮬레이션에서 본 것</b>${Run.simLog.map(t => `<div>${t}</div>`).join('')}</div>` : ''}</div>`;
  },
  side() {
    const c = M5.check(), tools = [['trail', '🟫 탐방로'], ['deck', '🔭 관찰 데크'], ['sign', '🪧 안내판'], ['erase', '🧽 지우기'], ['fence', '🧱 울타리로 산양 가두기'], ['shout', '📣 확성기로 산양 쫓기']];
    return `${modeBtns()}${checklist([['입구에서 데크까지 길 잇기', c.conn], ['산양 쉼터에는 길을 내지 않기', c.far], ['굴에서 2~3칸 떨어진 관찰 데크', c.deckOk], ['길가에 “조용히 관찰해요” 안내판', c.signOk]])}
    <div class="chips">${tools.map(([k, n]) => `<button class="chip ${Run.tool === k ? 'on' : ''}" data-act="m5tool" data-v="${k}" ${Run.sim ? 'disabled' : ''}>${n}</button>`).join('')}</div>
    <div class="dgrid">${Run.mode === 'auto' ? '<button class="abtn good" data-act="m5auto">🤖 규칙대로 안내 시설 추천</button>' : ''}<button class="abtn good" data-act="m5sim" ${Run.sim ? 'disabled' : ''}>▶ 시뮬레이션 해 보기</button><button class="abtn" data-act="m5done" ${Run.eval ? '' : 'disabled'}>✅ 이 배치로 결정하기</button></div>`;
  },
  refresh() { $('#field').innerHTML = M5.field(); $('#mside').innerHTML = M5.side(); M5.place(); },
  place() { const box = $('#pgrid'); if (!box) return; const cw = box.clientWidth / PW, ch = box.clientHeight / PH, gp = Run.goat || DEN; const go = $('#goat'); if (go) { go.style.left = (gp[0] + .5) * cw + 'px'; go.style.top = (gp[1] + .9) * ch + 'px'; }
    const vi = $('#visitor'); if (vi && Run.sim) { vi.style.left = (Run.sim.pos[0] + .5) * cw + 'px'; vi.style.top = (Run.sim.pos[1] + .95) * ch + 'px'; } }
};
A.m5tool = v => { if (!Run || Run.sim) return; if (v === 'fence') { unsafeAct({ id: 'fence', n: '울타리로 가두기', unsafe: 'life', why: '산양을 가두면 먹이를 찾거나 짝을 만날 수 없어요. 동물의 자유도 생명이에요.' }); return; } if (v === 'shout') { unsafeAct(find('acts', 'chase')); return; } Run.tool = v; M5.refresh(); };
A.m5 = v => { if (!Run || Run.sim) return; const [x, y] = v.split(',').map(Number); if ((x === DEN[0] && y === DEN[1]) || (x === ENT[0] && y === ENT[1])) return; const k = K(x, y);
  if (Run.tool === 'erase') delete Run.grid[k]; else { if (cheb([x, y], DEN) <= 1 && Run.tool !== 'sign') { toast('여기는 산양의 쉼터예요. 조금 떨어진 곳에 놓아요.'); SFX.play('warn'); return; } Run.grid[k] = Run.tool; }
  Run.eval = null; SFX.play('click'); M5.refresh(); };
A.m5auto = () => { if (!autoGuard('person')) return; if (!ruleHas('person', 'guide')) { logm('⏸️ “사람이 출입 제한 구역에 다가가면 → 위협하지 않고 안내하기” 규칙이 있으면 로봇이 안내 시설 자리를 추천해요.'); return; }
  ['1,4', '2,4', '3,4', '3,3', '4,3'].forEach(k => Run.grid[k] = 'trail'); Run.grid['4,2'] = 'deck'; Run.grid['5,3'] = 'sign'; Run.eval = null; logm('🤖 안내 규칙대로 추천했어요. 다른 방법으로 바꿔도 돼요!'); M5.refresh(); };
A.m5sim = () => {
  if (!Run || Run.sim) return; const c = M5.check();
  if (!c.conn) { toast('먼저 입구에서 관찰 데크까지 길을 이어요'); return; }
  const target = Object.entries(Run.grid).find(([k, v]) => v === 'deck' && c.seen.has(k))[0]; const path = []; for (let k = target; k; k = c.seen.get(k)) path.unshift(k.split(',').map(Number));
  const run = Run; Run.sim = { pos: ENT, i: 0, path, conflicts: 0, flash: '', gi: 0, gd: 1, seen: [] }; Run.goat = DEN.slice(); Run.simLog = null; M5.refresh();
  const hasSign = c.signOk;
  // 산양은 굴 ↔ 물터 길을 따라 오가요. 길 위에 사람 시설이 있으면 그 앞에서 멈칫해요
  const roam = () => { const s = Run.sim; let n = s.gi + s.gd; if (n >= CORR.length || n < 0) { s.gd *= -1; n = s.gi + s.gd; } const c = CORR[n], v = Run.grid[K(...c)];
    if (v === 'trail' || v === 'deck') { if (!s.blocked) { s.blocked = 1; s.seen.push(`🐐 산양이 물터로 가다가 길 위 시설(${c[1] + 1}행 ${c[0] + 1}열) 앞에서 멈칫했어요`); } s.gd *= -1; return; } s.gi = n; Run.goat = c.slice(); };
  const step = () => { if (!live(run)) return; const s = Run.sim; s.i++; if (s.i < s.path.length) { s.pos = s.path[s.i]; roam();
      const inShelter = cheb(s.pos, DEN) <= 1, noisy = !hasSign && cheb(s.pos, DEN) <= 2;
      const meet = cheb(s.pos, Run.goat) <= 1;
      if (inShelter || noisy || meet) { s.conflicts++; s.flash = K(...s.pos); SFX.play('warn'); const t = inShelter ? '😰 방문객이 산양 쉼터에 들어갔어요!' : meet ? '😰 방문객과 산양이 길에서 마주쳤어요!' : '😰 안내판이 없어 방문객이 시끄럽게 지나가 산양이 놀랐어요!'; logm(t); s.seen.push(t); } else s.flash = '';
      M5.refresh(); Life.timeout(step, 450); } else end(); };
  const end = () => { const s = Run.sim, near = Object.entries(Run.grid).filter(([k, v]) => (v === 'trail' || v === 'deck') && cheb(k.split(',').map(Number), DEN) <= 1).length;
    const cross = Object.entries(Run.grid).filter(([k, v]) => (v === 'trail' || v === 'deck') && onCorr(...k.split(',').map(Number))).length;
    const nature = clamp(100 - s.conflicts * 25 - near * 30 - cross * 20 - (c.signOk ? 0 : 15), 0, 100), conv = clamp(100 - Math.max(0, s.path.length - 8) * 8 - (c.deckOk ? 0 : 30), 0, 100);
    Run.eval = { nature, conv, conflicts: s.conflicts, msg: s.conflicts ? `방문객과 산양이 ${s.conflicts}번 너무 가까이 만났어요. 길을 굴에서 더 멀리 놓아 봐요.` : nature >= 70 && conv >= 60 ? '사람도 편하게 보고, 산양도 쉼터를 지킬 수 있어요!' : conv < 60 ? '산양은 안전하지만 길이 너무 멀거나 데크에서 잘 안 보여요.' : '조금 더 고쳐 볼까요?' };
    Run.simLog = s.seen.length ? s.seen.slice(0, 5) : ['✅ 방문객은 안전하게 데크까지 갔고, 산양은 물터까지 편하게 오갔어요.']; if (cross) Run.simLog.push(`🐾 산양 이동 길 위에 시설 ${cross}칸 (자연 보호 −${cross * 20})`);
    Run.sim = null; Run.goat = null; M5.refresh(); };
  Life.timeout(step, 400);
};
A.m5done = () => { if (!Run || !Run.eval) return; const c = M5.check(), e = Run.eval;
  if (c.conn && c.far && c.deckOk && c.signOk && !e.conflicts && e.nature >= 70 && e.conv >= 50) finish('coexist', true, { bonus: 'p', vals: ['peace', 'life', 'care'], msg: `🌿 자연 보호 ${e.nature}점 · 🚶 사람 편의 ${e.conv}점. 막거나 쫓지 않고, 길과 안내로 사람과 산양이 함께 사는 방법을 찾았어요. 다른 친구는 다른 배치로 성공할 수도 있어요!` });
  else finish('coexist', false, { msg: [!c.conn && '입구에서 데크까지 길이 이어지지 않았어요.', !c.far && '산양 쉼터 바로 옆에 길이나 데크가 있어요.', !c.deckOk && '관찰 데크는 굴에서 2~3칸 떨어진 길 옆에 놓아요.', !c.signOk && '굴 근처 길가에 안내판이 있으면 사람들이 조용히 지나가요.', e.conflicts && '시뮬레이션에서 방문객과 산양이 너무 가까이 만났어요.', e.conv < 50 && '길이 너무 멀어 사람들이 불편해요.'].filter(Boolean).join('<br>') }); };

/* ===== ⑥ 평화 공동 조사 작전 — 두 친구가 서로 다른 정보를 나눠야 완성 ===== */
const TRUTH = ['crane', 'egret', 'mallard', 'otter', 'deer', 'frog', 'crane', 'fish', 'goral', 'cat', 'boar', 'turtle', 'owl', 'squirrel', 'rabbit', 'weasel'];
const TEAM = {
  A: { n: '남측 조사팀', cells: [0, 1, 2, 3, 4, 5, 6, 7], six: 'crane', clues: ['🐾 동물 이동: 수달이 4번 칸 물길에서 8번 칸까지 오가요.', '🐾 동물 이동: 두루미 무리가 겨울에 7번 칸 습지로 날아와요.', '🔭 관찰 지점: 2번 칸 언덕에서 습지가 잘 보여요.'], obs: 1 },
  B: { n: '북측 조사팀', cells: [6, 8, 9, 10, 11, 12, 13, 14, 15], six: 'egret', clues: ['🏞️ 서식지: 산양은 9번 칸 바위산에 살아요.', '🏞️ 서식지: 남생이는 12번 칸 물가에 알을 낳아요.', '🛡️ 보호 구역: 9번 칸과 12번 칸은 꼭 보호해야 해요.'], prot: [8, 11] }
};
const SPECIES = [...new Set(TRUTH)];
const M6 = {
  intro: ['두 친구가 함께 해요. 한 명은 남측 조사팀(A), 한 명은 북측 조사팀(B)을 맡아요.', '내 정보는 내 지도에 이미 있어요. 친구에게 물어보고 친구 정보를 내 지도에 넣어야 완성돼요.', '서로 다른 정보가 나오면 대화로 풀어요. 자동 모드는 친구 정보를 대신 채워 주지 않아요.'],
  init() { Object.assign(Run, { team: null, map: {}, prot: [], obs: null, conflict: false, resolved: false, pick: null, room: null, inbox: [], seenMsg: 0, recv: 0, sent: 0, partnerAgree: false, partnerDone: false, partnerOn: false, everPaired: false, way: '' }); },
  /* 협력 방식: online(태블릿 연결) · offline(짝과 직접 대화) · alt(선생님이 승인한 대체 활동). 가상 로봇 도움만으로는 친구 협력으로 기록하지 않아요 */
  onlineOk() { return Run.room && Run.everPaired && Run.recv >= 2 && Run.sent >= 1 && (!Run.conflict || Run.partnerAgree); },
  partner() { return Run.team === 'A' ? 'B' : 'A'; },
  readyToFinish() {
    if (Run.room) { if (!M6.onlineOk()) { if (!Run.waitNote) { Run.waitNote = 1; logm(Run.recv < 2 ? '🔗 지도는 채웠지만 짝에게서 받은 정보가 아직 적어요. 정보를 주고받아야 온라인 협력으로 인정돼요.' : '🤝 짝도 “함께 다시 조사” 제안에 동의해야 해요.'); } return false; }
      if (!Run.partnerDone) { if (!Run.waitDone) { Run.waitDone = 1; logm('⏳ 짝의 지도 완성을 기다려요…'); } return false; } Run.way = 'online'; return true; }
    if (Run.way === 'offline' || Run.way === 'alt') return true;
    if (!Run.askedWay) { Run.askedWay = 1; M6.askWay(); } return false;
  },
  askWay() {   // 연결하지 않고 지도를 채운 경우: 어떻게 협력했는지 기록해요 (혼자 추측한 것은 협력으로 인정하지 않아요)
    const set = Klass.settings(st().cls), alt = (set.alt || {})[st().no];
    modal(`<div data-lock><h2>🤝 어떻게 협력했나요?</h2><p>평화 공동 조사는 <b>실제 친구와 정보를 나눠야</b> 완성돼요.</p>
      <label class="l" for="pno">함께 한 짝의 번호</label><input id="pno" type="number" min="1" max="40" inputmode="numeric" style="max-width:120px">
      <div class="opts"><button class="opt" data-act="m6way" data-v="offline">🗣️ 짝과 직접 대화하며 서로의 정보를 물어봤어요</button>
      <button class="opt" data-act="m6way" data-v="alt" ${alt ? '' : 'disabled'}>🧑‍🏫 선생님이 승인한 대체 공동 활동이에요 ${alt ? '' : '(선생님 승인 필요)'}</button>
      <button class="opt" data-act="m6way" data-v="solo">🙋 혼자 추측해서 채웠어요</button></div></div>`);
  },
  setTeam(t) { Run.team = t; const T = TEAM[t]; T.cells.forEach(i => Run.map[i] = i === 6 ? T.six : TRUTH[i]); if (t === 'B') Run.prot = TEAM.B.prot.slice(); if (t === 'A') Run.obs = TEAM.A.obs; },
  complete() { return Object.keys(Run.map).length === 16 && Run.resolved && Run.prot.length === 2 && Run.obs === TEAM.A.obs; },
  field() {
    if (!Run.team) return `<div class="pwrap"><h2>🤝 누구와 함께 할까요?</h2><p>짝과 서로 다른 팀을 골라요. 같은 팀을 고르면 지도를 완성할 수 없어요.</p>
      <div class="two"><button class="mcard" data-act="m6team" data-v="A"><span class="ic">🧑‍🔬</span><b>A · 남측 조사팀</b><small>동물 이동 정보 · 관찰 지점 · 1~8번 칸</small></button><button class="mcard" data-act="m6team" data-v="B"><span class="ic">🧑‍🔬</span><b>B · 북측 조사팀</b><small>서식지 정보 · 보호 구역 · 7, 9~16번 칸</small></button></div>
      ${Sync.mode === 'server' ? `<div class="infobox">🔗 <b>태블릿 연결</b> (선택): 한 명이 “협력 코드 만들기”를 누르고, 짝은 그 코드로 들어와요. 연결하면 정보를 로봇으로 보낼 수 있어요.<div class="row"><button class="btn blue sm" data-act="m6room" data-v="open">협력 코드 만들기 (A)</button><input id="rcode" maxlength="4" inputmode="numeric" placeholder="코드" style="max-width:120px"><button class="btn blue sm" data-act="m6room" data-v="join">코드로 참여 (B)</button></div></div>` : '<p class="note">💾 기기 저장 모드: 태블릿을 서로 연결하지 않아요. 짝과 직접 이야기하며 정보를 주고받아요.</p>'}</div>`;
    const T = TEAM[Run.team];
    return `<div class="pwrap coop"><div class="team"><h3>📋 내 정보 (${T.n})</h3>${T.clues.map(c => `<div class="info">${c}</div>`).join('')}
      <div class="info">🗺️ 내 칸: ${T.cells.map(i => i + 1).join(', ')}번</div>${Run.room ? `<button class="btn blue sm" data-act="m6sendAll">📡 내 정보 로봇으로 보내기</button>` : ''}
      ${!Run.room && (Klass.settings(st().cls).alt || {})[st().no] ? (P => `<div class="infobox"><b>🧑‍🏫 선생님 승인 대체 활동</b> · 가상 ${P.n} 자료<br>${P.clues.map(c => `<div>${c}</div>`).join('')}<div>🗺️ ${P.cells.filter(i => i !== 6).map(i => `${i + 1}번 ${find('dex', TRUTH[i]).n}`).join(', ')} · 7번 ${find('dex', P.six).n}</div></div>`)(TEAM[M6.partner()]) : ''}
      ${Run.inbox.length ? `<h3 style="margin-top:8px">📨 친구가 보낸 정보</h3>${Run.inbox.slice(-6).map(m => `<div class="info">${esc(m)}</div>`).join('')}` : ''}</div>
    <div class="team"><h3>🗺️ 함께 만드는 DMZ 생태 지도 <small>${Object.keys(Run.map).length}/16</small></h3><div class="emap">${TRUTH.map((t, i) => { const v = Run.map[i], conf = i === 6 && Run.conflict && !Run.resolved;
      const show = i === 6 && Run.resolved ? aniHTML(find('dex', 'crane'), 28) + aniHTML(find('dex', 'egret'), 28) : v ? aniHTML(find('dex', v), 40) : '';
      return `<button class="ec ${v ? 'fill' : ''} ${conf ? 'conf' : ''} ${Run.pick === i ? 'sel' : ''} ${Run.prot.includes(i) ? 'prot' : ''} ${Run.obs === i ? 'obs' : ''}" data-act="m6cell" data-v="${i}">${conf ? '❓' : show}<small>${i + 1}${Run.prot.includes(i) ? '🛡️' : ''}${Run.obs === i ? '🔭' : ''}</small></button>`; }).join('')}</div>
      ${Run.pick != null ? `<p class="q">${Run.pick + 1}번 칸에 사는 생물은? <small>(친구에게 물어봐요)</small></p><div class="chips">${SPECIES.map(id => `<button class="chip" data-act="m6sp" data-v="${id}">${aniHTML(find('dex', id), 26)} ${find('dex', id).n}</button>`).join('')}</div><div class="row"><button class="chip" data-act="m6mark" data-v="prot">🛡️ 보호 구역 표시</button><button class="chip" data-act="m6mark" data-v="obs">🔭 관찰 지점 표시</button></div>` : '<p class="tip">빈 칸을 눌러 친구에게 들은 정보를 넣어요. 보호 구역 🛡️ 2곳과 관찰 지점 🔭도 표시해요.</p>'}</div></div>`;
  },
  side() {
    if (!Run.team) return `<p class="tip">짝과 함께 팀을 골라요.</p>`;
    const filled = Object.keys(Run.map).length;
    return `${modeBtns()}${checklist([['내 정보 정리', true], [`친구 정보 받아 지도 채우기 (${filled}/16)`, filled === 16], ['보호 구역 🛡️ 2곳 표시', Run.prot.length === 2], ['관찰 지점 🔭 표시', Run.obs === TEAM.A.obs], ['서로 다른 의견 대화로 풀기', Run.resolved]])}
    ${Run.room ? `<div class="infobox">🔗 협력 코드 <b class="mono">${Run.room}</b> · ${Run.partnerOn ? `🟢 ${Run.partnerNo}번 짝 연결됨` : Run.everPaired ? '🔴 짝 연결 끊김 · 다시 들어오기를 기다려요' : '⏳ 짝을 기다리는 중…'}<br><small>받은 정보 ${Run.recv} · 보낸 정보 ${Run.sent}${Run.conflict ? ` · 짝 동의 ${Run.partnerAgree ? '✅' : '⬜'}` : ''}</small></div><p class="q">빠른 메시지</p><div class="chips">${['몇 번 칸에 누가 살아?', '보호 구역은 어디야?', '관찰 지점은 어디야?', '고마워!', '함께 다시 조사해 보자'].map(t => `<button class="chip" data-act="m6say" data-v="${t}">${t}</button>`).join('')}</div>` : '<p class="tip">🗣️ 짝에게 “몇 번 칸에 누가 살아?” 하고 물어보고, 내 정보도 알려 줘요.</p>'}
    ${!hasF('record') && !hasF('peace') && Run.room && !Run.relay ? '<button class="abtn help" data-act="m6help">🤝 생태 기록·평화 협력 기능이 없어요 → 평화 협력팀 로봇 도움</button>' : ''}
    ${Run.mode === 'auto' ? '<p class="infobox">🤖 자동 모드는 내 정보를 정리해 보내는 일만 도와요. 친구 정보는 직접 물어봐야 해요.</p>' : ''}
    ${Run.conflict && !Run.resolved ? `<div class="warnbox">❓ 7번 칸: 내 자료와 친구 자료가 달라요. 어떻게 할까요?</div><button class="abtn good" data-act="m6c" data-v="together">🤝 “함께 다시 조사해 봐요” 하고 제안하기</button><button class="abtn" data-act="m6c" data-v="insist">😤 내 자료가 맞다고 주장하기</button><button class="abtn" data-act="m6c" data-v="blank">🚫 그 칸은 비워 두기</button>` : ''}`;
  },
  refresh() { $('#field').innerHTML = M6.field(); $('#mside').innerHTML = M6.side(); if (Run.team && M6.complete() && !Run.fin) { if (Run.room && !Run.doneSent) { Run.doneSent = 1; Sync.coop('post', { p_code: Run.room, p_msg: { t: 'done' } }); } if (!M6.readyToFinish()) return; Run.fin = 1; const how = Run.way; Life.timeout(() => finish('survey', true, { coopKind: how, partner: Run.partnerNo || null, bonus: 'p', vals: ['peace', 'coop', 'resp'], msg: (how === 'online' ? '🔗 태블릿으로 연결해 정보를 주고받았어요. ' : how === 'offline' ? '🗣️ 짝과 직접 대화하며 정보를 나눴어요. ' : '🧑‍🏫 선생님이 확인한 대체 공동 활동으로 완성했어요. ') + '두 조사팀이 서로 다른 정보를 나눠 하나의 생태 지도를 완성했어요. 서로 다른 의견은 함께 다시 조사해서 풀었어요. 두루미와 백로가 함께 살고 있었네요! (짝도 자기 태블릿에서 완성하면 함께 기록돼요)' }), 500); } }
};
A.m6way = v => {
  if (!Run || Run.over) return; const pno = +(($('#pno') || {}).value || 0);
  if (v === 'solo') { closeModal(); Run.askedWay = 0; Run.fin = 0; logm('🙋 솔직하게 말해 줘서 고마워요. 짝에게 정보를 물어보거나, 짝이 없으면 선생님께 대체 활동을 부탁해요.'); toast('혼자 추측한 지도는 공동 조사로 인정되지 않아요. 짝과 다시 확인해요.', 4000); return; }
  if (v === 'offline' && !(pno >= 1 && pno <= 40 && pno !== st().no)) { toast('함께 한 짝의 번호를 넣어요'); return; }
  if (v === 'alt' && !(Klass.settings(st().cls).alt || {})[st().no]) { toast('선생님 승인이 필요해요'); return; }
  closeModal(); Run.way = v; Run.partnerNo = v === 'offline' ? pno : null; Run.coop = true; logm(v === 'offline' ? `🗣️ ${pno}번 짝과 직접 대화하며 협력했다고 기록했어요.` : '🧑‍🏫 선생님이 승인한 대체 공동 활동으로 기록했어요.'); M6.refresh();
};
A.m6team = v => { M6.setTeam(v); Run.coop = true; SFX.play('ok'); M6.refresh(); };
A.m6cell = v => { if (!Run.team) return; Run.pick = +v; M6.refresh(); };
A.m6sp = id => {
  const i = Run.pick; if (i == null) return; const mine = TEAM[Run.team];
  if (mine.cells.includes(i) && i !== 6) { toast('이 칸은 내 정보예요. 이미 들어 있어요.'); return; }
  if (i === 6) { const other = Run.team === 'A' ? 'egret' : 'crane'; if (id === other) { Run.conflict = true; SFX.play('warn'); logm('❓ 7번 칸: 친구 자료가 내 자료와 달라요.'); } else if (id !== mine.six) { toast('친구에게 다시 물어봐요 🙂'); } Run.pick = null; M6.refresh(); return; }
  if (TRUTH[i] === id) { Run.map[i] = id; SFX.play('pick'); logm(`✅ ${i + 1}번 칸: ${find('dex', id).n}`); } else { SFX.play('warn'); toast('친구 정보와 달라요. 다시 물어봐요 🙂'); }
  Run.pick = null; M6.refresh();
};
A.m6mark = k => { const i = Run.pick; if (i == null) return;
  if (k === 'prot') { if (TEAM.B.prot.includes(i)) { if (!Run.prot.includes(i)) Run.prot.push(i); SFX.play('pick'); } else toast('보호 구역은 북측 조사팀 정보에 있어요. 다시 물어봐요.'); }
  if (k === 'obs') { if (i === TEAM.A.obs) { Run.obs = i; SFX.play('pick'); } else toast('관찰 지점은 남측 조사팀 정보에 있어요. 다시 물어봐요.'); }
  Run.pick = null; M6.refresh(); };
A.m6c = v => {
  if (v === 'insist') { logm('😤 서로 맞다고만 하면 대화가 멈춰요. 상대의 자료도 들어 봐요.'); toast('내 말만 맞다고 하면 함께 지도를 만들 수 없어요.', 3200); return; }
  if (v === 'blank') { logm('🚫 그 칸을 비우면 지도가 완성되지 않아요.'); toast('정보를 버리기보다 함께 확인해 봐요.', 3000); return; }
  Run.resolved = true; Run.map[6] = 'crane'; logm('🤝 함께 다시 조사했더니, 두루미와 백로가 함께 있었어요!'); SFX.play('find'); if (Run.room) { A.m6say('함께 다시 조사해 보자'); Sync.coop('post', { p_code: Run.room, p_msg: { t: 'agree' } }); } M6.refresh();
};
A.m6help = () => { Run.relay = true; askHelp('평화 협력팀 로봇이 정보 전달을 도와줘요.'); M6.refresh(); };
A.m6room = async v => {
  const run = Run, code = v === 'open' ? '' : (($('#rcode') || {}).value || '').trim();
  const r = v === 'open' ? await Sync.coop('open', {}) : await Sync.coop('join', { p_code: code });
  if (!live(run)) return;   // 응답이 오기 전에 미션을 나갔으면 아무것도 바꾸지 않아요
  if (r.error) { toast('연결하지 못했어요: ' + r.error, 3500); return; }
  Run.room = v === 'open' ? r.data : code; M6.setTeam(v === 'open' ? 'A' : 'B'); Run.relay = hasF('record') || hasF('peace');
  const poll = async () => { if (!live(run)) return; const q = await Sync.coop('read', { p_code: run.room }); if (!live(run) || q.error || !q.data) return;
    const me = st().no, other = q.data.a === me ? q.data.b : q.data.a, on = !!other && !!(q.data.a === me ? q.data.b_on : q.data.a_on);
    if (on !== Run.partnerOn) { Run.partnerOn = on; if (on) { Run.everPaired = true; Run.partnerNo = other; SFX.play('ok'); logm(`🔗 ${other}번 짝과 연결됐어요.`); } else if (Run.everPaired) { SFX.play('warn'); logm('⚠️ 짝의 연결이 끊겼어요. 짝이 다시 들어오면 이어서 해요. (주고받은 정보는 남아 있어요)'); } M6.refresh(); }
    const msgs = (q.data.msgs || []).filter(m => m.from !== me);
    msgs.slice(Run.seenMsg).forEach(m => { if (m.t === 'share') { Run.recv++; Run.inbox.push(`📡 ${m.cell + 1}번 칸: ${find('dex', m.sp).n}`); } else if (m.t === 'say') { Run.recv++; Run.inbox.push(`💬 ${m.text}`); } else if (m.t === 'clue') { Run.recv++; Run.inbox.push(`📋 ${m.text}`); }
      else if (m.t === 'agree') { Run.partnerAgree = true; Run.inbox.push('🤝 짝이 “함께 다시 조사”에 동의했어요'); } else if (m.t === 'done') { Run.partnerDone = true; Run.inbox.push('🎉 짝이 지도를 완성했어요!'); } });
    if (msgs.length > Run.seenMsg) { Run.seenMsg = msgs.length; SFX.play('pick'); M6.refresh(); } };
  Life.interval(poll, 2000); poll();
  M6.refresh();
};
A.m6say = t => { if (Run.room) { Sync.coop('post', { p_code: Run.room, p_msg: { t: 'say', text: t } }); Run.sent++; } logm('💬 ' + t); };
A.m6sendAll = () => { if (!Run.room) return; if (!Run.relay && !hasF('record') && !hasF('peace')) { toast('정보를 보낼 기능이 없어요. 도움을 요청하거나 말로 알려 줘요'); return; }
  const T = TEAM[Run.team]; T.cells.forEach(i => Sync.coop('post', { p_code: Run.room, p_msg: { t: 'share', cell: i, sp: i === 6 ? T.six : TRUTH[i] } })); T.clues.forEach(c => Sync.coop('post', { p_code: Run.room, p_msg: { t: 'clue', text: c } }));
  Run.sent++; logm('📡 내 정보를 로봇으로 보냈어요. 짝이 자기 지도에 넣어야 해요.'); SFX.play('pick'); };

/* ---------- 미션 화면 등록 ---------- */
window.__run = () => Run;
const IMPL = { rescue: M1, river: M2, fire: M3, birds: M4, coexist: M5, survey: M6 };
const CANVAS = { rescue: 1, river: 1, fire: 1 };
D.missions.forEach(m => {
  Screens['m-' + m.id] = {
    render(root) {
      if (!V.l2(st(), LV()) || !st().role) { root.innerHTML = `<div class="center-box panel"><h2>먼저 로봇을 등록하고 임무를 정해요</h2><button class="btn green" data-act="go" data-v="lab">로봇 연구소로</button></div>`; return; }
      newRun(m.id); Run.bat = 100; IMPL[m.id].init(); document.body.classList.add('play', 'mission'); root.className = 'playwrap';
      root.innerHTML = shell(m.id, CANVAS[m.id] ? fieldCanvas : '');
      if (CANVAS[m.id]) { setupCanvas(IMPL[m.id]); $('#mside').innerHTML = IMPL[m.id].side(); } else IMPL[m.id].refresh();
      A.misHelp(true);
    },
    leave() { if (Run) Run.over = true; Run = null; }
  };
});
A.misHelp = first => { if (!Run) return; const m = find('missions', Run.id), I = IMPL[Run.id];
  modal(`<h2>${m.ic} ${m.n}</h2><p class="sub">${m.d}</p><ul class="list">${I.intro.map(x => `<li>${x}</li>`).join('')}</ul>
  <div class="two"><div class="infobox">🕹️ <b>직접 조작</b>: 조이스틱·방향키로 움직이고 오른쪽 버튼으로 행동해요.</div><div class="infobox">🤖 <b>AI 자동</b>: 2차시에 만든 행동 규칙대로 로봇이 움직여요. 규칙이 없으면 멈춰요.</div></div>
  <div class="row end"><button class="btn green" data-act="misStart">${first === true ? '출동! ▶' : '계속하기'}</button></div>`); };
A.misStart = () => { closeModal(); if (Run) Run.started = true; };
A.misRetry = id => { closeModal(); render(); };
A.misMode = v => { if (!Run) return; if (v === 'auto') { const c = find('missions', Run.id).cond; if (!autoGuard(c)) { IMPL[Run.id].refresh ? IMPL[Run.id].refresh() : 0; return; } }
  Run.mode = v; Run.autoDone = false; Run.stopNote = 0; logm(v === 'auto' ? '🤖 AI 자동: 내가 만든 행동 규칙대로 움직여요. 결과의 책임은 규칙을 만든 사람에게 있어요.' : '🕹️ 직접 조작'); const I = IMPL[Run.id]; if (CANVAS[Run.id]) $('#mside').innerHTML = I.side(); else I.refresh(); };

/* ---------- 관제센터 ---------- */
A.submit = () => {
  const miss = Submit.canSubmit(st()); if (miss.length) { toast('아직 남은 활동: ' + miss.join(', '), 3500); return; }
  if (st().demo) { toast('🎬 시연 모드에서는 제출 흉내만 내요. 학급 점수에 더해지지 않아요.'); go('project'); return; }
  const again = !!st().submittedVer; Submit.submit(st()); Sync.push(st()); SFX.play('ok');
  toast(again ? '📮 제출 결과를 새로 고쳤어요' : '📮 우리 반 DMZ에 제출했어요!'); go('project');
};
A.roleChange = () => modal(`<h2>임무(역할) 바꾸기</h2><p class="warnbox">임무를 바꾸면 필수 미션이 달라지고, 제출했다면 다시 확인해야 할 수 있어요.</p>${Roles.html(st(), 'roleChangePick')}<div class="row end"><button class="btn white" data-act="close">닫기</button></div>`, 'wide');
A.roleChangePick = v => { if (Roles.pick(v)) { closeModal(); render(); } };
Screens.control = {
  render(root) {
    Assets.prefetch(['rescue', 'river', 'fire', 'night']);
    const s = st(), lv = LV();
    if (!V.l2(s, lv) || !s.role) { const miss = V.l2Missing(s, lv); root.innerHTML = `<div class="center-box panel"><div class="bigemoji">🤖</div><h2>먼저 2차시 로봇을 등록해요</h2><p>관제센터에서는 내가 만든 로봇이 출동해요.</p>${miss.length ? `<p class="warnbox">남은 것: ${miss.join(', ')}</p>` : !s.l2.reg ? '<p class="infobox">연구소 마지막 단계에서 “등록하기”를 눌러요.</p>' : ''}<button class="btn green" data-act="go" data-v="lab">로봇 연구소로</button></div>`; return; }
    if (Sync.mode === 'server') ClassData.load(s.cls);
    const role = D.roles[s.role], req = V.reqMissions(s, lv), miss = Submit.canSubmit(s), sc = Score.calc(s), mode = Klass.settings(s.cls).roleMode;
    root.innerHTML = `<div class="head"><div><span class="lesson">3차시 · DMZ 공동 수호 작전 <button class="btn white sm" data-act="ctlHelp">❓ 어떻게 해요?</button></span><h1 class="title">${role.ic} ${role.n} 출동!</h1><p class="sub">필수 미션 ${req.length}개를 해결하고, 시간이 남으면 선택 미션도 도와요. 빠르기보다 안전한 판단이 중요해요.</p></div>
      <div class="count">🕊️ ${sc.p} · 🌱 ${sc.l}</div></div>
    <div class="hub"><div class="panel"><img class="ctlimg" src="assets/control.jpg" alt="관제센터에 모인 탐험대원과 로봇" onerror="this.remove()">${robotCardHTML(s)}<div class="row" style="margin-top:10px"><button class="btn white sm" data-act="go" data-v="lab">🛠️ 로봇·규칙 고치기</button>${mode !== 'teacher' ? '<button class="btn white sm" data-act="roleChange">임무 바꾸기</button>' : ''}</div>
      <div class="${miss.length ? 'infobox' : 'ok'}" style="margin-top:12px">${miss.length ? `📮 제출 전 남은 활동: ${miss.join(' · ')}` : s.submittedVer ? (s.submittedVer === s.ver ? '✅ 제출 완료! 다시 도전해서 바뀐 결과는 자동으로 갱신돼요.' : '🔄 바뀐 결과가 제출에 반영됐어요.') : '모든 필수 활동을 마쳤어요. 제출할 수 있어요!'}
      <div class="row" style="margin-top:8px"><button class="btn green" data-act="submit" ${miss.length ? 'disabled' : ''}>${s.submittedVer ? '제출 결과 다시 보내기' : '우리 반 DMZ에 제출하기 📮'}</button></div></div></div>
    <div><h2>필수 미션</h2><div class="mgrid">${req.map(id => mcard(id, true)).join('')}</div>
    <h2 style="margin-top:16px">선택 미션</h2><div class="mgrid">${D.missions.filter(m => !req.includes(m.id)).map(m => mcard(m.id, false)).join('')}</div></div></div>`;
  }
};
A.ctlHelp = () => modal(`<h2>❓ 관제센터에서는 어떻게 해요?</h2><div class="helpflow"><div class="hstep"><span>🎯</span><p><b>필수 미션</b> 카드를 눌러 출동해요</p></div><i>→</i><div class="hstep"><span>🤖</span><p>내 로봇이 <b>내가 만든 규칙</b>대로 움직여요</p></div><i>→</i><div class="hstep"><span>🛠️</span><p>잘 안 되면 연구소에서 로봇·규칙을 고쳐요</p></div><i>→</i><div class="hstep"><span>📮</span><p>필수 미션을 마치면 우리 반 DMZ에 제출해요</p></div></div><p class="tip">💡 빠르게 끝내는 것보다 생명을 지키고 안전하게 판단하는 것이 더 중요해요.</p><div class="row end"><button class="btn green" data-act="close">알겠어요</button></div>`);
function mcard(id, req) { const m = find('missions', id), r = st().missions[id], ok = V.misValid(st(), id), stale = V.misStale(st(), id);
  return `<button class="mcard ${req ? 'req' : ''} ${ok ? 'done' : ''}" data-act="go" data-v="m-${id}"><span class="ic">${m.ic}</span><b>${m.n}</b><small>${m.d}</small><small>${ok ? `✅ 성공 ${r.safe ? '· 🛡️ 안전' : ''} · 도전 ${r.tries}번` : stale ? '🔄 로봇·규칙이 바뀌어 다시 확인해요' : r ? `🔄 도전 ${r.tries}번` : req ? '⭐ 필수' : '선택'}</small></button>`; }
document.addEventListener('sprites', () => { if (Run && location.hash === '#m-birds' && $('#nightbox') && !Run.flock) M4.refresh(); });
})();

