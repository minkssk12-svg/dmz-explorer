/* 탐험편: DMZ의 비밀을 발견하라 — 탑뷰 RPG 탐험 */
(function () {
const G = window.WORLD_GRID, SC = G.scale, CW = G.cell * SC, W = G.w * SC, H = G.h * SC, CELL = 80, COLS = Math.ceil(W / CELL), ROWS = Math.ceil(H / CELL), SPEED = 290, RUN = 380;   // v7: 걷기 240→290, 달리기(Shift·🏃 버튼) 380
const walkAt = (x, y) => { const r = G.walk[Math.floor(y / CW)]; return !!r && r[Math.floor(x / CW)] === '1'; };
const isRestricted = (x, y) => { const r = G.restrict[Math.floor(y / CW)]; return !!r && r[Math.floor(x / CW)] === '1'; };
function snap(ix, iy) { // 그림 좌표 → 가장 가까운 걸을 수 있는 월드 좌표
  const x0 = ix * SC, y0 = iy * SC; if (walkAt(x0, y0)) return [x0, y0];
  for (let r = CW / 2; r < 400; r += CW / 2) for (let a = 0; a < 6.28; a += .3) { const x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r; if (walkAt(x, y) && walkAt(x + 10, y) && walkAt(x - 10, y)) return [x, y]; }
  return [x0, y0];
}
D.spots.forEach(s => { [s.wx, s.wy] = snap(s.x, s.y); });
const CAMP = (([x, y]) => ({ x, y }))(snap(860, 880));
const TRAIL = [[1100, 305], [1065, 318], [1030, 330], [995, 338], [960, 342], [925, 336]].map(p => snap(...p));
const GORAL = { x: 965 * SC, y: 268 * SC, ix: 940 * SC, iy: 336 * SC };
const PIECES = [[560, 520], [760, 640], [1010, 560], [1250, 330], [700, 860], [1450, 830]].map(p => snap(...p));
const ITEMS = [['deer', 905, 640], ['boar', 770, 770], ['woodpecker', 700, 520], ['owl', 1170, 250], ['squirrel', 620, 600], ['flower', 1205, 232],
  ['rabbit', 1000, 455], ['hedgehog', 940, 830], ['butterfly', 745, 605], ['fish', 1060, 780], ['salamander', 1210, 715], ['frog', 470, 700],
  ['turtle', 440, 770], ['kingfisher', 520, 560], ['dragonfly', 420, 640], ['ribbon', 1300, 280]].map(([id, x, y]) => { const [wx, wy] = snap(x, y); return { id, x: wx, y: wy }; });

function blocked(x, y) {
  if (x < 14 || y < 14 || x > W - 14 || y > H - 14) return true;
  return !walkAt(x, y) || !walkAt(x + 10, y) || !walkAt(x - 10, y) || !walkAt(x, y + 6);
}
let WORLD = null;
function drawBG() { WORLD = new Image(); WORLD.src = 'assets/world.webp'; }

/* 상태 */
let cv, ctx, mm, mctx, last = 0, P, guide = [], guideT = 0, ev = null, evT = 0, moveT = 0, tipT = 0, cam = { x: 0, y: 0 }, bot = { x: 0, y: 0 }, fog, fogDirty = false, saveT = 0, near = null, dpr = 1, msgT = '';
const st = () => Store.st;
const done = id => !!st().l1.acts[id];
const has = id => st().l1.found.includes(id);
const LV = () => Klass.level(st().cls);
const needSpots = () => LV().spots, needPieces = () => LV().pieces;

/* 획득 카드: 화면 가운데에 잠깐 튀어나왔다가 수첩 쪽으로 날아가요 */
function getCard(pic, name, sub, kind = 'dex') { const w = $('#app'); if (!w) return; w.querySelectorAll('.getcard').forEach(x => x.remove()); const c = document.createElement('div'); c.className = 'getcard ' + kind; c.innerHTML = `<div class="gpic">${pic}</div><b>${name}</b><small>${sub}</small>`; w.appendChild(c); setTimeout(() => c.classList.add('fly'), 1500); setTimeout(() => c.remove(), 2200); }
function addFound(id, silent) {
  if (has(id)) return false;
  st().l1.found.push(id); Store.save(); SFX.play('find');
  const d = find('dex', id); if (!silent) { getCard(`${aniHTML(d, 64)}`, d.n, '탐험 수첩에 기록!'); }
  hud(); return true;
}

function reveal(x, y) {
  const r = 250, c0 = Math.max(0, Math.floor((x - r) / CELL)), c1 = Math.min(COLS - 1, Math.floor((x + r) / CELL)), r0 = Math.max(0, Math.floor((y - r) / CELL)), r1 = Math.min(ROWS - 1, Math.floor((y + r) / CELL));
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { const i = cy * COLS + cx; if (!fog[i] && Math.hypot(cx * CELL + 40 - x, cy * CELL + 40 - y) < r) { fog[i] = 1; fogDirty = true; } }
}

/* 선택 미니게임: 습지(철새 촬영 완료 뒤)와 평화 전망대(활동 완료 뒤)에 나타나요 */
function gameSpots() { if (!window.Games) return []; return [['crane', 'wetland', 150, -40], ['tower', 'tower', -150, 60]].filter(([id]) => id === 'tower' ? Games.available('bridge') || Games.available('signal') : Games.available(id)).map(([id, sp, dx, dy]) => { const s = D.spots.find(x => x.id === sp); const [x, y] = snap(s.x + dx / 2, s.y + dy / 2); return { id, x, y }; }); }
function nearest() {
  let best = null;
  D.spots.forEach(s => { const d = Math.hypot(s.wx - P.x, s.wy - P.y); if (d < 120 && (!best || d < best.d)) best = { d, kind: 'spot', s }; });
  if (SECRET.on && Math.hypot(SECRET.x - P.x, SECRET.y - P.y) < 110) best = { d: 0, kind: 'secret' };
  gameSpots().forEach(gs => { const d = Math.hypot(gs.x - P.x, gs.y - P.y); if (d < 90 && (!best || d < best.d)) best = { d, kind: 'game', g: gs }; });
  if (st().l1.acts.forestTrail >= TRAIL.length && !has('goral')) { const d = Math.hypot(GORAL.ix - P.x, GORAL.iy - P.y); if (d < 170) best = { d, kind: 'goral' }; }
  return best;
}

let dust = [], lastDt = .016;
function step(dt) {
  lastDt = dt;
  const v = Input.vec(), run = Input.running(), top = run ? RUN : SPEED;
  // 짧은 가속·감속 (출발 약 0.1초, 멈춤 약 0.08초)
  const k = Math.min(1, dt * ((v.x || v.y) ? 11 : 14)); P.vx = (P.vx || 0) + (v.x * top - (P.vx || 0)) * k; P.vy = (P.vy || 0) + (v.y * top - (P.vy || 0)) * k;
  if (Math.abs(P.vx) < 4) P.vx = 0; if (Math.abs(P.vy) < 4) P.vy = 0;
  const spd = Math.hypot(P.vx, P.vy);
  if (spd > 0) {
    // 빠르게 움직여도 벽을 뚫지 않도록 8px 이하로 나눠서 검사해요
    const n = Math.max(1, Math.ceil(spd * dt / 8)), sx = P.vx * dt / n, sy = P.vy * dt / n;
    for (let i = 0; i < n; i++) {
      const nx = P.x + sx, ny = P.y + sy;
      if (!blocked(nx, P.y)) P.x = nx; else { P.vx = 0; if (isRestricted(nx + Math.sign(sx) * 20, P.y)) warnRestrict(); }
      if (!blocked(P.x, ny)) P.y = ny; else { P.vy = 0; if (isRestricted(P.x, ny + Math.sign(sy) * 20)) warnRestrict(); }
    }
  }
  if (v.x || v.y) {
    if (v.x) P.face = v.x > 0 ? 1 : -1; P.dir = Math.abs(v.x) > Math.abs(v.y) ? (v.x < 0 ? 2 : 3) : (v.y < 0 ? 1 : 0);
    P.walk += dt * (run ? 15 : 10); P.moving = true; P.running = run;
    if (run && Math.random() < dt * 14) dust.push({ x: P.x - P.vx * .03 + (Math.random() - .5) * 16, y: P.y + 6, t: .45 });
  } else { P.moving = spd > 20; P.running = false; }
  dust = dust.filter(d => (d.t -= dt) > 0);
  if (v.x || v.y) {
    reveal(P.x, P.y);
  }
  // 동반 로봇
  const tx = P.x - P.face * 46, ty = P.y + 10; bot.x += (tx - bot.x) * Math.min(1, dt * 4); bot.y += (ty - bot.y) * Math.min(1, dt * 4);
  // 줍기
  PIECES.forEach(([x, y], i) => { if (!st().l1.pieces.includes(i) && Math.hypot(x - P.x, y - P.y) < 46) { st().l1.pieces.push(i); Store.save(); SFX.play('coin'); getCard('📜', `「${D.story[i].t}」`, `평화 이야기 조각${needPieces().includes(i) ? '' : ' (추가)'} ${st().l1.pieces.length}개째!`, 'story'); hud(); } });
  ITEMS.forEach(o => { if (!has(o.id) && Math.hypot(o.x - P.x, o.y - P.y) < 52) addFound(o.id); });
  // 발자국
  const t = st().l1.acts.forestTrail;
  if (t != null && t < TRAIL.length) { const [x, y] = TRAIL[t]; if (Math.hypot(x - P.x, y - P.y) < 46) { st().l1.acts.forestTrail = t + 1; Store.save(); SFX.play('pick'); toast(t + 1 < TRAIL.length ? `🐾 발자국 ${t + 1}/${TRAIL.length} — 다음 발자국을 찾아요` : '🐾 바위 위에 무언가가 있어요! 가까이 가서 조용히 관찰해요.'); } }
  D.spots.forEach(sp => { if (!st().l1.visited.includes(sp.id) && Math.hypot(sp.wx - P.x, sp.wy - P.y) < 170) { st().l1.visited.push(sp.id); Store.save(true); hud(); const w = $('#app'); if (w) Fx.title(w, `${sp.ic} ${sp.n}`, '새로운 장소 발견!'); SFX.play('find'); } });
  if (P.moving) moveT += dt; events(dt);
  guideT -= dt; if (guideT <= 0) { guideT = .4; guide = findPath(nextTarget()); }
  near = nearest();
  const btn = $('#actbtn');
  if (btn) {
    let label = '';
    if (near && near.kind === 'spot') label = done(near.s.id) ? `${near.s.ic} ${near.s.n} 다시 보기` : `${near.s.ic} ${near.s.act}`;
    if (near && near.kind === 'goral') label = '🤫 조용히 관찰하기';
    if (near && near.kind === 'secret') label = '✨ 숨은 관찰 지점 살피기';
    if (near && near.kind === 'game') label = near.g.id === 'tower' ? '🎮 미니게임 고르기 (다리 · 평화 신호등)' : `🎮 ${GAME_INFO[near.g.id].n} 도전하기`;
    btn.disabled = !label; btn.textContent = label || '가까이 가면 활동할 수 있어요';
  }
  saveT += dt; if (saveT > 3) { saveT = 0; if (me !== st()) return; if (fogDirty) { st().l1.fog = fog.join(''); fogDirty = false; } st().l1.pos = { x: Math.round(P.x), y: Math.round(P.y) }; Store.save(true); }
}
let warnT = 0; function warnRestrict() { const n = performance.now(); if (n - warnT > 4000) { warnT = n; SFX.play('warn'); toast('🚧 출입 제한 구역이에요. 약속을 지켜 다른 길로 가요.'); } }

function draw(now) {
  const w = cv.width / dpr, h = cv.height / dpr, z = w < 700 ? .8 : 1, vw = w / z, vh = h / z;
  // 카메라: 진행 방향을 조금 앞서 보면서 부드럽게 따라가요
  const tx = clamp(P.x + (P.vx || 0) * .18 - vw / 2, 0, Math.max(0, W - vw)), ty = clamp(P.y + (P.vy || 0) * .12 - vh / 2, 0, Math.max(0, H - vh));
  if (!cam.init) { cam.x = tx; cam.y = ty; cam.init = true; } else { const ck = Math.min(1, lastDt * 7); cam.x += (tx - cam.x) * ck; cam.y += (ty - cam.y) * ck; }
  ctx.setTransform(dpr * z, 0, 0, dpr * z, 0, 0); ctx.imageSmoothingEnabled = false;
  if (WORLD && WORLD.complete && WORLD.naturalWidth) ctx.drawImage(WORLD, cam.x / SC, cam.y / SC, vw / SC, vh / SC, 0, 0, vw, vh);
  else { ctx.fillStyle = '#93d77d'; ctx.fillRect(0, 0, vw, vh); ctx.fillStyle = '#3f7d3f88'; for (let y = Math.floor(cam.y / CW); y * CW < cam.y + vh; y++) for (let x = Math.floor(cam.x / CW); x * CW < cam.x + vw; x++) if (!walkAt(x * CW + 1, y * CW + 1)) ctx.fillRect(x * CW - cam.x, y * CW - cam.y, CW, CW); }
  ctx.imageSmoothingEnabled = true;
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  const tt = now / 1000;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  D.spots.forEach(s => {
    const ok = done(s.id), pulse = 1 + Math.sin(tt * 3) * .08;
    ctx.fillStyle = ok ? '#ffd84d' : '#ffffffee'; ctx.strokeStyle = '#1e4a2c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(s.wx, s.wy, 30 * (ok ? 1 : pulse), 0, 7); ctx.fill(); ctx.stroke();
    if (!ok) { ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.wx, s.wy, 40 + (tt * 30 % 18), 0, 7); ctx.stroke(); }
    ctx.font = '30px serif'; ctx.fillStyle = '#000'; ctx.fillText(ok ? '✅' : s.ic, s.wx, s.wy + 2);
    label(s.n, s.wx, s.wy - 56);
  });
  if (SECRET.on) { ctx.font = '40px serif'; ctx.fillText('✨', SECRET.x, SECRET.y + Math.sin(tt * 5) * 4); }
  gameSpots().forEach(gs => { const gg = st().l1.games || {}, done = gs.id === 'tower' ? !!(gg.bridge && gg.bridge.done && gg.signal && gg.signal.done) : Games.found(gs.id) && gg[gs.id] && gg[gs.id].done; ctx.fillStyle = done ? '#ffd84d' : '#b28dff'; ctx.strokeStyle = '#1e4a2c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(gs.x - 26, gs.y - 26, 52, 52, 12); ctx.fill(); ctx.stroke(); ctx.font = '30px serif'; ctx.fillStyle = '#000'; ctx.fillText(done ? '🏅' : '🎮', gs.x, gs.y + 2 + Math.sin(tt * 4) * 2); label(gs.id === 'tower' ? '평화 전망대 미니게임' : GAME_INFO[gs.id].n, gs.x, gs.y - 44); });
  PIECES.forEach(([x, y], i) => { if (!st().l1.pieces.includes(i)) { const b = Math.sin(tt * 4 + i) * 4; ctx.fillStyle = '#fff6'; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); ctx.font = '32px serif'; ctx.fillStyle = '#000'; ctx.fillText('📜', x, y + b); } });
  ITEMS.forEach(o => { if (!has(o.id)) { const d = find('dex', o.id), b = Math.sin(tt * 2 + o.x) * 3; ctx.fillStyle = '#0002'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 4, 22, 7, 0, 0, 7); ctx.fill(); if (!drawAni(ctx, d.a, o.x, o.y + 6 + b, 62)) { ctx.font = '34px serif'; ctx.fillStyle = '#000'; ctx.fillText(d.ic || '❔', o.x, o.y - 14 + b); } } });
  const t = st().l1.acts.forestTrail;
  if (t != null) {
    TRAIL.forEach(([x, y], i) => { const d = Math.hypot(x - P.x, y - P.y); if (i >= t && d < 200) { ctx.globalAlpha = i === t ? .65 + Math.sin(tt * 6) * .3 : .35; ctx.font = '28px serif'; ctx.fillStyle = '#000'; ctx.fillText('🐾', x, y); ctx.globalAlpha = 1; } });
    if (t >= TRAIL.length) { if (!drawAni(ctx, 1, GORAL.x, GORAL.y, 110)) { ctx.font = '52px serif'; ctx.fillText('🐐', GORAL.x, GORAL.y - 40); } if (!has('goral')) label('쉿! 조용히', GORAL.x, GORAL.y - 124); }
  }
  if (guide.length > 1) { ctx.save(); ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 7; ctx.setLineDash([4, 14]); ctx.lineCap = 'round'; ctx.lineDashOffset = -tt * 30; ctx.beginPath(); guide.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore(); }
  if (ev && ev.draw) ev.draw(tt);
  const r = st().robot.move ? st().robot : { body: 0, move: 'wheel', sensors: ['camera'], funcs: [] };
  ctx.drawImage(robotImage(r), bot.x - 30, bot.y - 62, 58, 60);
  dust.forEach(d => { ctx.globalAlpha = d.t * 1.6; ctx.fillStyle = '#e6d3a3'; const r = 4 + (0.45 - d.t) * 18; ctx.fillRect(Math.round(d.x - r / 2), Math.round(d.y - r / 2 - (0.45 - d.t) * 14), r, r); }); ctx.globalAlpha = 1;
  const fr = P.moving ? 1 + Math.floor(P.walk) % 6 : 0;
  if (!drawHero(ctx, P.x, P.y + 8, P.dir || 0, fr, 84)) drawHeroFallback(P.x, P.y, P.face, P.walk);
  ctx.restore();
  // 안개
  ctx.save(); ctx.translate(-cam.x, -cam.y); ctx.fillStyle = 'rgba(240,248,255,.9)';
  const c0 = Math.floor(cam.x / CELL), c1 = Math.min(COLS - 1, Math.floor((cam.x + vw) / CELL)), r0 = Math.floor(cam.y / CELL), r1 = Math.min(ROWS - 1, Math.floor((cam.y + vh) / CELL));
  ctx.beginPath();
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) if (!fog[cy * COLS + cx]) { const x = cx * CELL + 40, y = cy * CELL + 40; ctx.moveTo(x + 60, y); ctx.arc(x, y, 60, 0, 7); }
  ctx.fill(); ctx.restore();
  const tgt = nextTarget();
  if (tgt) { const dx = tgt.x - P.x, dy = tgt.y - P.y, d = Math.hypot(dx, dy); if (d > 240) { const a = Math.atan2(dy, dx), sx = clamp(P.x - cam.x + Math.cos(a) * 110, 30, vw - 30), sy = clamp(P.y - cam.y - 30 + Math.sin(a) * 110, 30, vh - 30);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a); ctx.fillStyle = '#ffd84d'; ctx.strokeStyle = '#1e4a2c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); } }
}
function label(t, x, y) { ctx.font = '21px Jua, sans-serif'; const w = ctx.measureText(t).width + 24; ctx.fillStyle = '#1e4a2c'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 16, w, 32, 12); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y + 1); }
function drawHeroFallback(x, y, f, wk) {
  const b = Math.abs(Math.sin(wk)) * 4; ctx.save(); ctx.translate(x, y - b); ctx.scale(f || 1, 1);
  ctx.fillStyle = '#ffd84d'; ctx.strokeStyle = '#1e4a2c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-12, -6, 24, 26, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe0bd'; ctx.beginPath(); ctx.arc(0, -16, 13, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9b77a'; ctx.beginPath(); ctx.ellipse(0, -25, 19, 6, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
}
function nextTarget() {
  const s = D.spots.find(x => needSpots().includes(x.id) && !done(x.id)) || D.spots.find(x => !done(x.id) && !needSpots().includes(x.id) && false);
  if (s) { const ft = st().l1.acts.forestTrail; if (s.id === 'forest' && ft != null) { if (ft < TRAIL.length) { const [x, y] = TRAIL[ft]; return { x, y }; } return { x: GORAL.ix, y: GORAL.iy }; }
    if (s.id === 'tower') { const i = needPieces().find(k => !st().l1.pieces.includes(k)); if (i != null) return { x: PIECES[i][0], y: PIECES[i][1], piece: true }; }
    return { x: s.wx, y: s.wy }; }
  const i = PIECES.findIndex((_, k) => !st().l1.pieces.includes(k)); return i >= 0 ? { x: PIECES[i][0], y: PIECES[i][1] } : null;
}
/* 실제로 걸을 수 있는 길을 따라 가는 안내선 (격자 너비 우선 탐색) */
const GW = G.walk[0].length, GH = G.walk.length;
function findPath(t) {
  if (!t) return [];
  const sx = Math.floor(P.x / CW), sy = Math.floor(P.y / CW), tx = Math.floor(t.x / CW), ty = Math.floor(t.y / CW);
  if (Math.hypot(t.x - P.x, t.y - P.y) < 90) return [];
  const prev = new Int32Array(GW * GH).fill(-1), q = [sy * GW + sx]; prev[sy * GW + sx] = sy * GW + sx; let found = -1;
  for (let h = 0; h < q.length && h < 7000; h++) { const c = q[h], x = c % GW, y = (c / GW) | 0; if (Math.abs(x - tx) <= 1 && Math.abs(y - ty) <= 1) { found = c; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const n = ny * GW + nx; if (prev[n] >= 0 || G.walk[ny][nx] !== '1') continue; prev[n] = c; q.push(n); } }
  if (found < 0) return [];
  const pts = []; for (let c = found; ; c = prev[c]) { pts.push([(c % GW) * CW + CW / 2, ((c / GW) | 0) * CW + CW / 2]); if (prev[c] === c) break; }
  pts.reverse(); return pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1).slice(0, 60);
}
/* ---------- 미니맵 ---------- */
let miniBG = null;
function drawMini() {
  if (!mm) return; const w = mm.width, h = mm.height, kx = w / W, ky = h / H;
  if (!miniBG && WORLD && WORLD.complete && WORLD.naturalWidth) { miniBG = document.createElement('canvas'); miniBG.width = w; miniBG.height = h; miniBG.getContext('2d').drawImage(WORLD, 0, 0, w, h); }
  mctx.clearRect(0, 0, w, h); if (miniBG) mctx.drawImage(miniBG, 0, 0); else { mctx.fillStyle = '#8fd67a'; mctx.fillRect(0, 0, w, h); }
  mctx.fillStyle = 'rgba(240,248,255,.85)'; for (let i = 0; i < fog.length; i++) if (!fog[i]) mctx.fillRect((i % COLS) * CELL * kx, ((i / COLS) | 0) * CELL * ky, CELL * kx + .5, CELL * ky + .5);
  const t = nextTarget();
  D.spots.forEach(s => { const need = needSpots().includes(s.id), ok = done(s.id), vis = st().l1.visited.includes(s.id);
    mctx.fillStyle = ok ? '#3f9b4c' : vis ? '#ffd84d' : need ? '#fff' : '#ccc'; mctx.strokeStyle = '#1e4a2c'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(s.wx * kx, s.wy * ky, 6, 0, 7); mctx.fill(); mctx.stroke(); });
  if (t) { mctx.strokeStyle = '#ff5a5a'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(t.x * kx, t.y * ky, 9 + Math.sin(performance.now() / 200) * 2, 0, 7); mctx.stroke(); }
  mctx.fillStyle = '#ff5a5a'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(P.x * kx, P.y * ky, 5, 0, 7); mctx.fill(); mctx.stroke();
}
function progress() {
  const need = [...needSpots().map(s => done(s)), ...needPieces().map(i => st().l1.pieces.includes(i)), ...V.l1Need(LV()).map(id => has(id)), st().l1.introSeen];
  return Math.round(need.filter(Boolean).length / need.length * 100);
}
/* ---------- 이동 중 돌발 이벤트 (짧게 지나가요) ---------- */
const EVENTS = [
  { id: 'cranes', near: 'wetland', r: 650, run() { const t0 = performance.now(); SFX.play('find'); toast('🕊️ 두루미 떼가 하늘로 날아올라요! 사람이 가까이 가면 놀라서 날아가니 조용히 지켜봐요.', 3500);
      return { dur: 4, draw: tt => { const k = (performance.now() - t0) / 4000; for (let i = 0; i < 6; i++) drawAni(ctx, 0, P.x - 500 + k * 1100 + i * 50, P.y - 250 - i % 3 * 40 - k * 120, 46); } }; } },
  { id: 'cry', near: 'forest', r: 700, run() { toast('🎵 숲 쪽에서 “매애—” 하는 울음소리가 들려요. 동반 로봇: “산양일지도 몰라요. 소리를 따라 숲으로 가 볼까요?”', 4000); return { dur: 3 }; } },
  { id: 'cat', near: 'habitat', r: 700, run() { const t0 = performance.now(), dx = P.x - 260, dy = P.y - 60; toast('🐈 덤불 사이로 무언가 휙 지나갔어요! 점무늬… 삵인가 봐요. 서식지에서 조용히 관찰해 봐요.', 3500);
      return { dur: 2.5, draw: () => { const k = (performance.now() - t0) / 2500; drawAni(ctx, 4, dx + k * 520, dy, 58); } }; } },
  { id: 'prints', time: 30, run() { toast('🐾 처음 보는 발자국이 있어요! 동반 로봇: “노루 발자국 같아요. 발자국은 동물이 이곳을 지나간 증거예요.”', 4000); const x = P.x + 60, y = P.y + 40;
      return { dur: 8, draw: () => { ctx.globalAlpha = .7; ctx.font = '24px serif'; for (let i = 0; i < 5; i++) ctx.fillText('🐾', x + i * 34, y + (i % 2) * 18); ctx.globalAlpha = 1; } }; } },
  { id: 'secret', time: 55, run() { const [x, y] = [P.x + 120, P.y]; SECRET.x = x; SECRET.y = y; SECRET.on = !blocked(x, y); toast('✨ 반짝이는 곳이 보여요! 숨겨진 생태 관찰 지점이에요. 가까이 가서 활동 버튼을 눌러 봐요.', 3500); return { dur: 1 }; } },
  { id: 'tip1', time: 18, run() { toast('🤖 동반 로봇: “DMZ에는 사람이 들어가지 못하는 곳이 많아서, 그곳이 동물들의 안전한 집이 되었어요.”', 4200); return { dur: 1 }; } },
  { id: 'tip2', time: 80, run() { toast('🤖 동반 로봇: “하지만 DMZ 모든 곳이 안전한 건 아니에요. 그래서 우리는 정해진 길로만 다녀요.”', 4200); return { dur: 1 }; } },
  { id: 'piece', time: 42, run() { const i = needPieces().find(k => !st().l1.pieces.includes(k)); if (i == null) return { dur: 0 }; toast('📜 동반 로봇: “어딘가에서 평화 이야기 조각이 반짝여요! 노란 안내선을 따라가 봐요.”', 3500); return { dur: 1 }; } }
];
const SECRET = { x: 0, y: 0, on: false };
function events(dt) {
  if (ev) { ev.left -= dt; if (ev.left <= 0) ev = null; return; }
  evT -= dt; if (evT > 0) return;
  const seen = st().l1.events;
  const e = EVENTS.find(x => !seen.includes(x.id) && (x.near ? Math.hypot(D.spots.find(s => s.id === x.near).wx - P.x, D.spots.find(s => s.id === x.near).wy - P.y) < x.r : moveT > x.time));
  if (!e) return;
  seen.push(e.id); Store.save(true); const r = e.run(); ev = Object.assign({ left: r.dur }, r); evT = 6;
}
function loop(now) { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!$('#modal').innerHTML) step(dt); draw(now); drawMini(); Life.raf(loop); }
function resize() { if (!cv) return; dpr = Math.min(2, devicePixelRatio || 1); if (mm) { const b = mm.getBoundingClientRect(); mm.width = b.width; mm.height = b.height; miniBG = null; } const r = cv.parentElement.getBoundingClientRect(); cv.width = r.width * dpr; cv.height = r.height * dpr; }

/* HUD */
function hud() {
  const el = $('#hud'); if (!el) return;
  const s = st(), pr = progress(), np = needPieces(), gotP = np.filter(i => s.l1.pieces.includes(i)).length;
  el.innerHTML = `<div class="hud-l">${D.spots.filter(x => needSpots().includes(x.id)).map(x => `<span class="hchip ${done(x.id) ? 'on' : ''}">${done(x.id) ? '✅' : s.l1.visited.includes(x.id) ? '👣' : x.ic} ${x.n}</span>`).join('')}
  <span class="hchip">📜 이야기 ${gotP}/${np.length}</span></div>
  <div class="hud-r"><div class="prog-pill" aria-label="탐험 진행률 ${pr}%"><b style="width:${pr}%"></b><span>탐험 ${pr}%</span></div>
  <button class="hbtn" data-act="notebook">📖 수첩 ${s.l1.found.length}/${D.dex.length}</button><button class="hbtn" data-act="lost">❓ 어떻게 해요?</button>${window.Games && Games.on() && Object.keys(GAME_INFO).some(id => Games.found(id)) ? '<button class="hbtn" data-act="gamesMenu">🎮 미니게임</button>' : ''}
  ${V.l1Ready(s, LV()) ? `<button class="hbtn go" data-act="l1wrap">${V.l1(s, LV()) ? '탐험 완료 ✓' : '탐험 정리하기 ▶'}</button>` : ''}</div>`;
}
A.lost = () => {
  const vis = D.spots.filter(x => st().l1.visited.includes(x.id));
  modal(`<h2>❓ 길을 잃었나요?</h2><ul class="list"><li>바닥의 <b>노란 점선</b>이 다음 목표까지 걸을 수 있는 길을 알려 줘요.</li><li>오른쪽 위 <b>미니맵</b>의 빨간 동그라미가 다음 목표, 빨간 점이 나예요.</li><li>하얀 안개는 아직 가 보지 않은 곳이에요.</li></ul>
  <p class="q">빠른 이동 <small>(한 번 가 본 곳만)</small></p><div class="chips"><button class="chip" data-act="warp" data-v="camp">⛺ 탐험대 캠프</button>${vis.map(x => `<button class="chip ${done(x.id) ? 'on' : ''}" data-act="warp" data-v="${x.id}">${x.ic} ${x.n}${done(x.id) ? ' ✓' : ''}</button>`).join('')}</div>
  <div class="row end"><button class="btn white" data-act="story">📜 DMZ 이야기 다시 보기</button><button class="btn green" data-act="close">닫기</button></div>`);
};
A.warp = v => { const t = v === 'camp' ? CAMP : (s => ({ x: s.wx, y: s.wy + 40 }))(D.spots.find(x => x.id === v)); P.x = t.x; P.y = blocked(t.x, t.y) ? t.y - 40 : t.y; if (blocked(P.x, P.y)) { P.x = CAMP.x; P.y = CAMP.y; } bot.x = P.x - 40; bot.y = P.y; reveal(P.x, P.y); guideT = 0; closeModal(); SFX.play('pick'); };

/* 시작 이야기 */
let storyI = 0;
const STORY_IMG = ['war', 'paper', 'map', 'life', 'fence', 'kids'];
const STORY_SRC = ['assets/story/story-1.webp', 'assets/story/story-2.webp', 'assets/story/story-3.webp', 'assets/story/story-4.webp', 'assets/story/story-5.webp', 'assets/story/story-6.webp'];
function storyPic(k) {
  const n = STORY_IMG.indexOf(k) + 1; if (n > 0 && !storyPic.bad) return `<img class="spic" src="${STORY_SRC[n - 1]}" alt="" onerror="this.outerHTML=window.__storyFallback('${k}')">`;
  return storyFallback(k);
}
window.__storyFallback = k => storyFallback(k);
function storyFallback(k) {
  if (k === 'map') return `<img class="spic" src="assets/world.webp" alt="DMZ 생태 지도" onerror="this.remove()">`;
  if (k === 'life') return `<div class="row center">${['crane', 'goral', 'otter', 'cat'].map(id => aniHTML(find('dex', id), 84)).join('')}</div>`;
  if (k === 'kids') return `<img class="spic" src="assets/kids.jpg" alt="탐험대원과 로봇" onerror="this.remove()">`;
  if (k === 'fence') return `<div class="spic fencepic" aria-hidden="true"><span>⚠️ 출입 금지</span></div>`;
  if (k === 'paper') return `<div class="spic paperpic" aria-hidden="true"><b>정전 협정</b><small>1953년 7월 27일</small><i>싸움을 멈춰요</i></div>`;
  return `<div class="spic warpic" aria-hidden="true"><span>1950</span></div>`;
}
function story() {
  const sl = D.intro[storyI], last = storyI === D.intro.length - 1;
  modal(`<div class="storyc"><span class="lesson">DMZ 이야기 ${storyI + 1}/${D.intro.length}</span>${storyPic(sl.pic)}<h2>${sl.t}</h2><p class="big">${sl.b}</p>
  <div class="dots center">${D.intro.map((_, i) => `<span class="dot ${i === storyI ? 'on' : i < storyI ? 'ok' : ''}">${i + 1}</span>`).join('')}</div>
  <div class="row end">${storyI ? '<button class="btn white" data-act="storyMove" data-v="-1">◀ 이전</button>' : ''}<button class="btn green" data-act="storyMove" data-v="1">${last ? (st().l1.introSeen ? '닫기' : '조작 방법 보기 ▶') : '다음 ▶'}</button></div></div>`, 'wide');
}
A.story = () => { storyI = 0; story(); };
A.storyMove = v => { storyI += +v; if (storyI < D.intro.length) return story();
  if (!st().l1.introSeen) { st().l1.introSeen = true; Store.save(); hud(); return controlsHelp(); } closeModal(); };
function controlsHelp() {
  modal(`<h2>🎮 탐험 방법</h2><div class="two"><div class="ok">🕹️ 왼쪽 아래 <b>조이스틱</b>을 밀면 걸어요.<br>⌨️ 키보드: 방향키·WASD</div><div class="ok">🟢 장소 가까이 가면 오른쪽 아래 <b>활동 버튼</b>이 켜져요.<br>⌨️ 스페이스·E</div></div>
  <ul class="list"><li>이번 시간에 꼭 갈 곳: ${needSpots().map(id => find('spots', id)).map(x => x.ic + ' ' + x.n).join(', ')}</li><li>📜 평화 이야기 조각 ${needPieces().length}개를 모아 평화 전망대에서 이야기를 완성해요.</li><li>노란 점선과 미니맵이 다음 목표를 알려 줘요.</li></ul>
  <p class="note">🧭 <b>가상 탐험</b>이에요. 실제 DMZ는 허가 없이 들어갈 수 없어요.</p><div class="row end"><button class="btn green" data-act="close">출발! ▶</button></div>`);
}

/* ---------- 장소별 활동 ---------- */
function interact() {
  if (!near) return; SFX.play('click');
  if (near.kind === 'secret') { SECRET.on = false; ['kingfisher', 'dragonfly'].forEach(id => addFound(id, true)); SFX.play('ok'); modal(`<div class="center"><div class="row center">${aniHTML(find('dex', 'kingfisher'), 90)}${aniHTML(find('dex', 'dragonfly'), 90)}</div><h2>숨은 관찰 지점 발견!</h2><p>물총새와 잠자리를 관찰해 탐험 수첩에 적었어요. 잠자리가 많다는 건 물가가 건강하다는 신호예요.</p><button class="btn green" data-act="close">계속 탐험하기</button></div>`); hud(); return; }
  if (near.kind === 'game') { if (near.g.id === 'tower') { A.towerGames(); return; } Games.markFound(near.g.id); go(near.g.id); return; }
  if (near.kind === 'goral') { addFound('goral', true); st().l1.acts.forest = true; Store.save(); hud(); modal(`<div class="center">${aniHTML(find('dex', 'goral'), 120)}<h2>산양을 만났어요!</h2><p class="ok">조용히 다가간 덕분에 산양이 놀라지 않았어요. ${find('dex', 'goral').f}</p><button class="btn green" data-act="close">탐험 계속하기</button></div>`); return; }
  const s = near.s; ({ wetland: telescope, forest: forestAct, habitat: observe, fence: route, tower: message })[s.id](s);
}
function spotHead(s) { return `<div class="act-head"><span class="lesson">${s.ic} ${s.n}</span><h2>${s.act}</h2><p>${s.intro}</p></div>`; }

/* 습지: 망원경 */
const SCOPE = [
  { id: 'crane', x: 30, y: 58, s: 82, path: [[22, 58], [40, 60]], sp: .05, hide: [6, 2] },
  { id: 'stork', x: 63, y: 46, s: 64, path: [[58, 46], [70, 50]], sp: .045, hide: [5, 2.5] },
  { id: 'egret', x: 52, y: 34, s: 44, path: [[46, 34], [56, 36]], sp: .04, hide: [7, 2] },
  { id: 'mandarin', x: 45, y: 70, s: 52, path: [[38, 72], [55, 68]], sp: .06, hide: [6, 3] },
  { id: 'mallard', x: 20, y: 62, s: 52, path: [[12, 64], [28, 60]], sp: .05, hide: [8, 2] }];
let scope = null;
function telescope(s) {
  modal(`${spotHead(s)}<div class="scope" id="scope"><img src="assets/telescope.webp" alt="" onerror="this.style.display='none'">
  ${SCOPE.map((t, i) => `<div class="tgt" id="tg${i}" style="left:${t.x}%;top:${t.y}%">${aniHTML(find('dex', t.id), t.s)}</div>`).join('')}
  <div class="reeds" aria-hidden="true"></div><div class="lens" id="lens"></div><div class="focus" id="focus"><i></i></div><div class="flash" id="flash"></div><div class="shut" id="shut"></div><div class="chal" id="chal" hidden></div><div class="streak" id="streak"></div></div>
  <div class="row"><button class="btn green big" id="shoot" data-act="shoot" disabled>📸 찰칵!</button><p class="tip" style="flex:1">👆 손가락으로 망원경을 움직여 동물에 렌즈를 맞추고 잠시 기다려요. 초점 게이지가 차면 촬영해요. 동물이 수풀 뒤로 숨으면 기다려 줘요. (두루미 + 다른 생물 2종)</p></div>
  <p class="need-shot">🎯 꼭 찍을 것: <b>두루미</b> + 다른 새 2종 · ⌨️ 방향키/WASD 조준 · Space/F 촬영 · 👆 손가락으로 조준 + 📸 버튼</p>
  <div id="scopeInfo"></div><div id="scopeList" class="chips">${scopeList()}</div><div class="row end">${done('wetland') ? `<button class="btn blue" data-act="photoChal">⏱️ 30초 사진 도전 (선택)${(st().l1.games && st().l1.games.photo && st().l1.games.photo.best) ? ` · 최고 ${st().l1.games.photo.best.score}점` : ''}</button>` : ''}<button class="btn white" data-act="close">닫기</button></div>`, 'wide');
  const sc = $('#scope'); scope = { lx: 50, ly: 50, focus: 0, target: -1, t0: performance.now(), lastShot: performance.now(), wasReady: false, streak: 0, bd: 99, prevX: {}, chal: null };
  // 키보드: 방향키·WASD로 조준, Space·F로 촬영 / 촬영 버튼은 손가락을 대는 순간 찍혀서 조준과 동시에 누를 수 있어요
  Life.on(window, 'keydown', e => { if (!$('#scope')) return; const k = e.key.toLowerCase(); if (k === ' ' || k === 'f') { e.preventDefault(); e.stopPropagation(); A.shoot(); } }, true);
  Life.on($('#shoot'), 'pointerdown', e => { e.preventDefault(); A.shoot(); });
  const setP = e => { const r = sc.getBoundingClientRect(); scope.lx = clamp((e.clientX - r.left) / r.width * 100, 0, 100); scope.ly = clamp((e.clientY - r.top) / r.height * 100, 0, 100); };
  Life.on(sc, 'pointermove', setP); Life.on(sc, 'pointerdown', setP);
  let last = performance.now();
  const tick = now => { if (!$('#scope')) { scope = null; return; } const dt = Math.min(.05, (now - last) / 1000); last = now; const tt = (now - scope.t0) / 1000;
    const kv = Input.vec(); if (kv.x || kv.y) { scope.lx = clamp(scope.lx + kv.x * dt * 45, 0, 100); scope.ly = clamp(scope.ly + kv.y * dt * 45, 0, 100); }
    const assist = (now - scope.lastShot) / 1000 > 25;   // 25초 넘게 못 찍으면 조준 보조
    const slow = Math.min(1, .45 + tt / 60);               // 처음에는 새가 천천히 움직여요
    sc.style.setProperty('--lx', scope.lx + '%'); sc.style.setProperty('--ly', scope.ly + '%'); sc.classList.toggle('assist', assist);
    let best = -1, bd = 1e9; const r = sc.getBoundingClientRect();
    const cm = scope.chal ? 1.35 : 1;   // 도전 모드에서만 조금 더 빨라요
    SCOPE.forEach((t, i) => { const [a, b] = t.path, ph = tt * t.sp * 6 * slow * cm + i + Math.sin(tt * .7 + i) * .6, k = (Math.sin(ph) + 1) / 2, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k + Math.sin(tt * 2.1 + i) * .8;   // 속도와 방향이 조금씩 바뀌어요
      const hid = (tt + i * 1.7) % (t.hide[0] + t.hide[1]) > t.hide[0]; const el = $('#tg' + i); el.style.left = x + '%'; el.style.top = y + '%'; el.classList.toggle('hid', hid); el.classList.toggle('got', has(t.id));
      const px = scope.prevX[i]; if (px != null && Math.abs(x - px) > .002) el.classList.toggle('flip', x - px < 0); scope.prevX[i] = x;   // 움직이는 방향을 바라봐요
      const d = Math.hypot((x - scope.lx) / 100 * r.width, (y - 4 - scope.ly) / 100 * r.height); if (!hid && d < (assist ? 120 : 75) && d < bd) { bd = d; best = i; } 
      if (assist && !hid && t.id === 'crane' && !has('crane') && d < 160) { scope.lx += (x - scope.lx) * dt * 1.5; scope.ly += (y - 4 - scope.ly) * dt * 1.5; } });
    scope.bd = bd;
    if (scope.chal) { const left = Math.min(30, Math.max(0, 30 - (now - scope.chal.t0) / 1000)), ch = $('#chal'); if (ch) ch.textContent = `⏱️ ${Math.ceil(left)}초 · 📸 ${scope.chal.score}점`; if (left <= 0) photoChalEnd(); }
    if (best >= 0 && best === scope.target) scope.focus = Math.min(100, scope.focus + dt * (assist ? 110 : 80)); else { scope.target = best; scope.focus = Math.max(0, scope.focus - dt * 120); }
    const ready = scope.focus >= 100; if (ready && !scope.wasReady) SFX.play('pick'); scope.wasReady = ready;   // 촬영 가능: 조준점이 초록색 + 효과음
    $('#focus i').style.width = scope.focus + '%'; $('#focus').classList.toggle('ready', ready); sc.classList.toggle('ready', ready); $('#shoot').disabled = !ready;
    Life.raf(tick); };
  Life.raf(tick);
}
function scopeList() { return SCOPE.map(t => { const d = find('dex', t.id); return `<span class="chip ${has(t.id) ? 'on' : ''}">${has(t.id) ? aniHTML(d, 26) + ' ' + d.n : '❔ ' + (d.req ? d.n + ' (필수)' : '???')}</span>`; }).join(''); }
A.shoot = () => {
  if (!scope || scope.focus < 100 || scope.target < 0) return;
  const t = SCOPE[scope.target], d = find('dex', t.id), first = !has(t.id);
  SFX.play('shutter'); const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); const sh = $('#shut'); sh.classList.remove('on'); void sh.offsetWidth; sh.classList.add('on'); setTimeout(() => SFX.play('coin'), 160);
  const q = scope.bd < 28 ? 3 : scope.bd < 52 ? 2 : 1, qt = ['', '⭐ 조금 흐려요', '⭐⭐ 선명해요', '⭐⭐⭐ 아주 선명해요!'][q];   // 사진 품질: 렌즈 가운데에 가까울수록 선명
  const since = (performance.now() - scope.lastShot) / 1000; scope.streak = since < 8 ? scope.streak + 1 : 1; scope.focus = 0; scope.lastShot = performance.now();
  const sk = $('#streak'); if (sk) { sk.textContent = scope.streak >= 2 ? `연속 촬영 ×${scope.streak}` : ''; sk.classList.remove('pop'); void sk.offsetWidth; sk.classList.add('pop'); }
  if (scope.chal && performance.now() >= scope.chal.t0) { scope.chal.score += q + (scope.streak >= 2 ? 1 : 0); scope.chal.shots++; }
  if (first) addFound(t.id, true);
  $('#scopeInfo').innerHTML = `<div class="photo pcard ${first ? 'new' : ''}">${aniHTML(d, 90)}<div><b class="jua">${first ? '📖 도감에 새로 등록!' : '📷 다시 찍었어요'} ${d.n}</b><p class="qual q${q}">${qt}</p><p>${d.f}</p></div></div>`;
  $('#scopeList').innerHTML = scopeList();
  if (has('crane') && SCOPE.filter(x => has(x.id)).length >= 3 && !done('wetland')) { st().l1.acts.wetland = true; Store.save(); hud(); SFX.play('ok'); toast('💧 습지 관찰 완료! 더 찍어 봐도 좋아요.'); }
};

/* 선택: 30초 사진 도전 (필수 촬영을 마친 뒤에만 · 개인 최고 기록만 남겨요 · 실패 없음) */
A.photoChal = () => { if (!scope || !done('wetland')) return; scope.chal = { t0: performance.now(), score: 0, shots: 0 }; scope.streak = 0; const ch = $('#chal'); ch.hidden = false; const sc = $('#scope'); countdownLite(sc); };
function countdownLite(sc) { scope.chal.t0 = performance.now() + 2000; const c = document.createElement('div'); c.className = 'cdown'; sc.appendChild(c); let n = 2; const tick = () => { if (!c.isConnected) return; c.textContent = n > 0 ? n : 'GO!'; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); SFX.play(n > 0 ? 'tick' : 'go'); if (n-- > 0) setTimeout(tick, 1000); else setTimeout(() => c.remove(), 500); }; tick(); }
function photoChalEnd() {
  const c = scope.chal; scope.chal = null; const ch = $('#chal'); if (ch) ch.hidden = true;
  const s = st(); s.l1.games = s.l1.games || {}; const g = s.l1.games.photo = s.l1.games.photo || { tries: 0 }; g.tries++; const prev = g.best, better = c.score > 0 && (!prev || c.score > prev.score);
  if (better) g.best = { score: c.score, shots: c.shots, at: Date.now() }; Store.save(true);
  GameResult.show({ type: 'clear', title: 'TIME UP!', sub: '30초 사진 도전', stars: c.score >= 14 ? 3 : c.score >= 8 ? 2 : 1, rows: [['찍은 사진', `${c.shots}장`], ['점수', `${c.score}점`]], best: better ? '개인 최고 기록 갱신!' : prev ? `개인 최고: ${prev.score}점` : '사진을 찍으면 기록이 남아요',
    meaning: '새를 놀라게 하지 않고 멀리서 관찰하면 새들의 자연스러운 모습을 담을 수 있어요.', buttons: [{ t: '↺ 다시 도전', fn: () => A.photoChal() }, { t: '닫기', fn: () => {} }] });
}

/* 숲: 발자국 추적 */
function forestAct(s) {
  if (st().l1.acts.forestTrail == null) { st().l1.acts.forestTrail = 0; Store.save(); }
  const t = st().l1.acts.forestTrail;
  modal(`${spotHead(s)}<p class="ok">🐾 ${has('goral') ? '산양을 만났어요! 숲 탐험 완료.' : t >= TRAIL.length ? '발자국을 모두 따라왔어요. 바위 위를 살펴봐요!' : `발자국 ${t}/${TRAIL.length}개를 따라왔어요. 반짝이는 발자국을 차례로 밟아 가요. 산양이 놀라지 않게 천천히!`}</p><div class="row end"><button class="btn green" data-act="close">따라가기 ▶</button></div>`);
}

/* 동물 서식지: 조용히 관찰 */
const HIDE = [{ a: 'otter', at: '물가 굴', x: 18, y: 62 }, { a: 'cat', at: '덤불', x: 50, y: 40 }, { a: 'raccoon', at: '바위 틈', x: 82, y: 58 }, { a: 'weasel', at: '풀숲', x: 40, y: 78 }];
let obsTimer = 0, noise = 0, showing = -1, hushUntil = 0;
function observe(s) {
  modal(`${spotHead(s)}<div class="obs" id="obs">${HIDE.map((h, i) => `<button class="hide" style="left:${h.x}%;top:${h.y}%" data-act="obsTap" data-v="${i}" aria-label="${h.at}"><span class="ani">${aniHTML(find('dex', h.a), 86)}</span><span class="cover">${['🕳️', '🌿', '🌾', '🌊'][i]}</span><small>${h.at}</small></button>`).join('')}</div>
  <p class="tip">동물이 고개를 내밀었을 때만 살짝 눌러 기록해요. 아무 때나 누르면 소리가 나서 동물이 숨어요. (수달·삵 기록하기)</p>
  <div class="row"><span class="chip" id="noise">🤫 조용함</span><span id="obsList" class="chips">${obsList()}</span></div><div class="row end"><button class="btn white" data-act="close">닫기</button></div>`, 'wide');
  noise = 0; clearInterval(obsTimer);
  obsTimer = Life.interval(() => {
    if (!$('#obs')) { clearInterval(obsTimer); return; }
    $$('.hide').forEach(b => b.classList.remove('up')); showing = -1;
    if (Date.now() < hushUntil) return;
    if (Math.random() < .75) { showing = Math.floor(Math.random() * HIDE.length); $$('.hide')[showing].classList.add('up'); }
  }, 1500);
}
function obsList() { return HIDE.map(h => { const d = find('dex', h.a); return `<span class="chip ${has(h.a) ? 'on' : ''}">${has(h.a) ? aniHTML(d, 26) + ' ' + d.n : '❔' + (d.req ? ' ' + d.n : '')}</span>`; }).join(''); }
A.obsTap = v => {
  v = +v;
  if (v === showing && Date.now() >= hushUntil) { addFound(HIDE[v].a); $('#obsList').innerHTML = obsList(); if (has('otter') && has('cat') && !done('habitat')) { st().l1.acts.habitat = true; Store.save(); hud(); SFX.play('ok'); toast('🪨 동물 서식지 관찰 완료!'); } }
  else { noise++; $('#noise').textContent = noise >= 3 ? '📢 너무 시끄러워요!' : '🤏 쉿… ' + noise; if (noise >= 3) { hushUntil = Date.now() + 3500; noise = 0; SFX.play('warn'); toast('동물들이 놀라서 숨었어요. 잠시 조용히 기다려요.'); Life.timeout(() => { const n = $('#noise'); if (n) n.textContent = '🤫 조용함'; }, 3500); } }
};

/* 철책 주변: 안전한 길 찾기 */
const GRID = ['....PR.G', '.RR.PR..', '.RR....P', '...PRR..', 'S..P....'];
let path = [];
function route(s) { path = [[0, 4]]; drawRoute(s); }
function drawRoute(s) {
  const last = path[path.length - 1], ok = GRID[last[1]][last[0]] === 'G';
  modal(`${spotHead(s || find('spots', 'fence'))}<div class="grid8">${GRID.map((row, y) => [...row].map((c, x) => { const i = path.findIndex(p => p[0] === x && p[1] === y);
    return `<button class="gc g-${c}${i >= 0 ? ' on' : ''}" data-act="routeTap" data-v="${x},${y}" aria-label="${{ '.': '빈 땅', R: '출입 제한', P: '보호 식물', S: '출발', G: '관찰 지점' }[c]}">${c === 'R' ? '🚧' : c === 'P' ? '🌸' : c === 'S' ? '🧒' : c === 'G' ? '🔭' : i >= 0 ? '👣' : ''}</button>`; }).join('')).join('')}</div>
  <p class="tip">🧒에서 🔭까지 이웃한 칸을 눌러 길을 이어요. 🚧 출입 제한 구역과 🌸 보호 식물은 피해요. 마지막 칸을 다시 누르면 지워져요.</p>
  ${ok ? `<p class="ok">🎉 약속을 지키고 자연도 지킨 안전한 길을 찾았어요!</p>` : ''}
  <div class="row end"><button class="btn white" data-act="routeReset">처음부터</button><button class="btn white" data-act="close">닫기</button></div>`, 'wide');
}
A.routeTap = v => {
  const [x, y] = v.split(',').map(Number), last = path[path.length - 1], c = GRID[y][x];
  if (path.length > 1 && last[0] === x && last[1] === y) { path.pop(); drawRoute(); return; }
  if (GRID[last[1]][last[0]] === 'G') return;
  if (Math.abs(last[0] - x) + Math.abs(last[1] - y) !== 1) { toast('바로 옆 칸만 이을 수 있어요'); return; }
  if (path.some(p => p[0] === x && p[1] === y)) return;
  if (c === 'R') { SFX.play('warn'); toast('🚧 출입 제한 구역이에요. 들어가지 않기로 한 약속을 지켜요.'); return; }
  if (c === 'P') { SFX.play('warn'); toast('🌸 보호 식물이 자라는 곳이에요. 밟지 않게 돌아가요.'); return; }
  path.push([x, y]); SFX.play('click');
  if (c === 'G') { st().l1.acts.fence = true; addFound('route', true); Store.save(); hud(); SFX.play('ok'); }
  drawRoute();
};
A.routeReset = () => { path = [[0, 4]]; drawRoute(); };

/* 평화 전망대: 평화 이야기 완성 (모은 조각을 이야기 순서대로) */
let order = [], pool = [];
function message(s) {
  const need = needPieces(), have = need.filter(i => st().l1.pieces.includes(i));
  if (have.length < need.length && !done('tower')) { modal(`${spotHead(s)}<p class="warnbox">📜 꼭 필요한 이야기 조각을 ${have.length}/${need.length}개 모았어요. 노란 점선을 따라가면 다음 조각이 있어요.</p>
    <div class="chips">${need.map(i => `<span class="chip ${st().l1.pieces.includes(i) ? 'on' : ''}">${st().l1.pieces.includes(i) ? '📜 ' + D.story[i].t : '❔ ???'}</span>`).join('')}</div><div class="row end"><button class="btn green" data-act="close">찾으러 가기</button></div>`); return; }
  order = []; pool = st().l1.pieces.filter(i => need.includes(i) || true).sort(() => Math.random() - .5); drawMsg(s);
}
function storyText() { return D.story.filter((_, i) => st().l1.pieces.includes(i)).map(x => `<p><b class="jua">${x.t}</b> — ${x.b}</p>`).join(''); }
function drawMsg(s) {
  const fin = done('tower'), n = pool.length;
  modal(`${spotHead(s || find('spots', 'tower'))}
  ${fin ? `<div class="storybook">${storyText()}</div><p class="ok">🕊️ 평화 이야기를 완성했어요! 아래에 나의 평화 다짐도 남겨 봐요.</p>
    <input id="mymsg" maxlength="40" placeholder="예: 서로 다른 생각도 끝까지 들어 줄게요" value="${esc(st().l1.myMsg)}"><div class="row end"><button class="btn green" data-act="saveMsg">저장하고 닫기</button></div>`
  : `<p class="tip">조각을 이야기 순서대로 눌러 이어 붙여요. (과거 → 지금 → 미래) 칸을 누르면 빼낼 수 있어요.</p>
    <div class="timeline">${Array.from({ length: n }, (_, i) => `<button class="slot ${order[i] != null ? 'on' : ''}" data-act="msgOut" data-v="${i}">${order[i] != null ? `<b>${i + 1}</b> ${D.story[order[i]].t}` : `<b>${i + 1}</b>`}</button>`).join('<span class="arrow">→</span>')}</div>
    <div class="chips">${pool.map(i => order.includes(i) ? '' : `<button class="chip big" data-act="msgIn" data-v="${i}">📜 ${D.story[i].t}</button>`).join('')}</div>
    <div class="row end"><button class="btn white" data-act="close">닫기</button></div>`}`, 'wide');
}
A.msgIn = v => {
  order.push(+v); SFX.play('click');
  if (order.length === pool.length) {
    const sorted = pool.slice().sort((a, b) => a - b);
    if (order.every((x, i) => x === sorted[i])) { st().l1.acts.tower = true; addFound('msg', true); Store.save(); hud(); SFX.play('ok'); }
    else { SFX.play('fail'); toast(`순서를 다시 생각해 봐요. 이야기는 「${D.story[sorted[0]].t}」에서 시작해요.`, 3200); order = []; }
  }
  drawMsg();
};
A.msgOut = v => { order.splice(+v, 1); drawMsg(); };
A.saveMsg = () => { st().l1.myMsg = ($('#mymsg').value || '').slice(0, 40); Store.save(); closeModal(); };

/* 탐험 수첩 */
A.notebook = () => {
  const s = st();
  modal(`<h2>📖 탐험 수첩 · 생태 도감</h2><p class="sub">필수 ${D.dex.filter(x => x.req && has(x.id)).length}/${D.dex.filter(x => x.req).length} · 선택 ${D.dex.filter(x => !x.req && has(x.id)).length}/${D.dex.filter(x => !x.req).length}</p>
  ${(g => Object.keys(g).some(k => g[k].badge) ? `<div class="chips">${g.crane && g.crane.badge ? '<span class="chip on">🏅🦢 두루미 여행 배지</span>' : ''}${g.bridge && g.bridge.badge ? '<span class="chip on">🏅🌉 마음의 다리 배지</span>' : ''}${g.signal && g.signal.badge ? '<span class="chip on">🏅🚦 평화 지킴이 배지</span>' : ''}</div>` : '')(s.l1.games || {})}
  <div class="dex">${D.dex.map(x => { const ok = has(x.id), sp = find('spots', x.spot);
    return `<div class="dexc ${ok ? 'on' : ''}"><div class="dic">${ok ? aniHTML(x, 52) : '❔'}</div><div><b>${ok || x.req ? x.n : '???'}</b> <span class="tag ${x.req ? 'req' : ''}">${x.req ? '필수' : '선택'}</span> <span class="tag">${x.kind === 'peace' ? '🕊️ 평화' : '🌱 생명'}</span>
    <small>📍 ${sp.n}</small><p>${ok ? x.f : x.req ? '아직 발견하지 못했어요.' : '어딘가에 숨어 있어요.'}</p></div></div>`; }).join('')}</div>
  ${s.l1.myMsg ? `<p class="ok">🕊️ 나의 평화 메시지: ${esc(s.l1.myMsg)}</p>` : ''}<div class="row end"><button class="btn green" data-act="close">닫기</button></div>`, 'wide');
};

/* 탐험 정리 + 가치 토의 */
const TALK_OPTS = window.TALK_OPTS = ['싸움을 멈추기로 한 약속(정전) 덕분에 생명이 살 곳이 생겼어요. 하지만 아직 전쟁이 끝난 것은 아니에요.', '사람의 발길이 적은 곳에서 자연이 살아났지만, 위험이 남은 곳도 있어요.', '헤어진 사람들이 다시 만나기를 바라는 마음이 담긴 곳이에요.', '남과 북의 생물이 하나로 이어져 있어서 함께 지켜야 해요.'];
A.l1wrap = () => {
  const s = st(); if (!V.l1Ready(s, LV())) return;
  const t = s.l1.talk || {};
  modal(`<h2>🗺️ 탐험 정리 · 가치 토의</h2>
  <div class="two"><div class="ok"><b>🌱 생명을 만났어요</b><br>${D.dex.filter(x => x.kind !== 'peace' && has(x.id)).map(x => x.n).join(', ')}</div>
  <div class="ok"><b>🕊️ 평화를 배웠어요</b><br>${has('route') ? '약속을 지킨 안전한 관찰 길 · ' : ''}평화 이야기 ${s.l1.pieces.length}조각</div></div>
  <p class="q">DMZ가 ‘평화와 생명의 땅’인 까닭을 친구와 이야기해 보고, 내 생각에 가장 가까운 것을 골라요.</p>
  <div class="opts">${TALK_OPTS.map((o, i) => `<button class="opt ${t.a === i ? 'sel' : ''}" data-act="talk" data-v="${i}"><b>${i + 1}</b>${o}</button>`).join('')}</div>
  <label class="l" for="talkt">한 줄 생각 (선택)</label><input id="talkt" maxlength="60" value="${esc(t.text || '')}" placeholder="DMZ는 …한 곳이라고 생각해요.">
  <div class="row end"><button class="btn white" data-act="close">더 탐험하기</button><button class="btn green" data-act="l1finish" ${t.a == null ? 'disabled' : ''}>탐험 완료 ✓</button></div>`, 'wide');
};
A.talk = v => { const s = st(); s.l1.talk = { a: +v, text: ($('#talkt') || {}).value || '' }; Store.save(); A.l1wrap(); };
A.l1finish = () => { const s = st(); s.l1.talk.text = ($('#talkt').value || '').slice(0, 60); s.l1.done = true; Store.save(); SFX.play('ok'); hud();
  modal(`<div class="center"><div class="bigemoji">🏅</div><h2>탐험 완료!</h2><p>DMZ는 6·25 전쟁 이후 정전협정에 따라 만들어진 곳이에요. 분단의 아픔을 간직하고 있지만, 다양한 생물이 살아가는 생태적으로 소중한 공간이기도 해요.<br>다음 시간에는 이 땅을 지킬 AI 로봇을 만들어요.</p><div class="row center"><button class="btn white" data-act="close">계속 둘러보기</button><button class="btn green" data-act="go" data-v="done">내 탐험 기록 ▶</button></div></div>`); };

/* 화면 */
let me = null;   // 이 지도를 연 탐험대원 (교사 시연과 학생 기록이 섞이지 않게)
Screens.explore = {
  render(root) {
    if (!WORLD) drawBG();
    const s = me = st();
    fog = new Array(COLS * ROWS).fill(s.demo ? 1 : 0); if (!s.demo && s.l1.fog && s.l1.fog.length === fog.length) for (let i = 0; i < fog.length; i++) fog[i] = s.l1.fog[i] === '1' ? 1 : 0;   // 교사 시연: 안개 없이 전체 지도
    P = Object.assign({ x: CAMP.x, y: CAMP.y, face: 1, walk: 0, dir: 0 }, s.l1.pos || {}); if (blocked(P.x, P.y)) { P.x = CAMP.x; P.y = CAMP.y; }
    bot = { x: P.x - 40, y: P.y }; reveal(P.x, P.y); ev = null; evT = 8; guide = []; SECRET.on = false;
    document.body.classList.add('play');
    root.className = 'playwrap';
    root.innerHTML = `<canvas id="world" aria-label="DMZ 탐험 지도. 조이스틱이나 방향키로 움직여요."></canvas><div id="hud" class="hud"></div>
    <canvas id="mini" class="mini" width="230" height="130" aria-label="미니맵. 누르면 빠른 이동과 도움말" data-act="lost"></canvas>
    <div class="joy" id="joy" aria-label="이동 조이스틱"><div class="knob"></div></div>
    <button id="actbtn" class="actbtn" disabled>가까이 가면 활동할 수 있어요</button><button id="runbtn" class="runbtn" aria-label="달리기 (누르고 있기)">🏃<small>달리기</small></button>
    <div class="keyhint">⌨️ 방향키·WASD 이동 · Shift 달리기 · 스페이스/E 활동</div>`;
    cv = $('#world'); ctx = cv.getContext('2d'); mm = $('#mini'); mctx = mm.getContext('2d'); miniBG = null; resize(); Life.on(window, 'resize', resize);
    joystick($('#joy')); cam.init = false; dust = []; P.vx = P.vy = 0;
    const rb = $('#runbtn'); Life.on(rb, 'pointerdown', e => { e.preventDefault(); rb.setPointerCapture(e.pointerId); Input.run = true; rb.classList.add('on'); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => Life.on(rb, ev, () => { Input.run = false; rb.classList.remove('on'); }));
    const ab = $('#actbtn'); Life.on(ab, 'pointerdown', e => { e.preventDefault(); if (!ab.disabled) interact(); }); // 조이스틱과 동시에 누를 수 있게
    Life.on(ab, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); interact(); } });
    Input.onAction = interact; hud();
    last = performance.now(); Life.raf(loop);
    if (!s.l1.introSeen) A.story();
  },
  leave() { clearInterval(obsTimer); scope = null; if (fog && me && me === st() && !me.demo) { me.l1.fog = fog.join(''); me.l1.pos = { x: Math.round(P.x), y: Math.round(P.y) }; Store.save(true); } me = null; }   // 시연 지도(안개 없음)는 학생 기록에 저장하지 않아요
};
window.EXPLORE_REF = { SCOPE, HIDE, GRID, TRAIL, TALK_OPTS };   // 교사용 모범 답안이 실제 활동 내용을 그대로 읽어요
window.__explore = { blocked, PIECES, TRAIL, GORAL, ITEMS, CAMP, setPos: (x, y) => { P.x = x; P.y = y; reveal(x, y); }, pos: () => [Math.round(P.x), Math.round(P.y)], raw: () => [P.x, P.y] };
})();
