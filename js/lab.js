/* 2차시: DMZ AI 로봇 연구소 — 임무 → 설계 → 규칙 → 시험 → 개선 → 등록 · 만든 이: 민석쌤 */
(function () {
const st = () => Store.st, R = () => st().robot, LV = () => Klass.level(st().cls);
const STEPS = ['임무', '외형·이동', '센서·기능', '행동 규칙', '성능 시험', '분석·재설계', '등록'];
const BODIES = ['둥근 머리형', '납작 탐사형', '튼튼 상자형', '유리 돔형'];
const TESTS = [
  { id: 'flat', ic: '🛣️', n: '평지 주행', terr: 'flat' }, { id: 'rock', ic: '🪨', n: '바위 지형', terr: 'rock' },
  { id: 'mud', ic: '🟫', n: '진흙·습지', terr: 'mud' }, { id: 'sensor', ic: '📡', n: '센서 탐지' }, { id: 'rule', ic: '🛡️', n: '동물 보호 규칙' }];
const TNAME = { flat: '평지', rock: '바위', mud: '진흙', sensor: '센서 탐지', rule: '동물 보호 규칙', course: '종합 시험장' };
let selRule = 0, testSel = null, running = false, snapPart = '';

/* ---------- 역할(임무) 배정: 자유 선택 / 정원 제한 / 교사 배정 ---------- */
const Roles = window.Roles = {
  effective(cls) { const s = Klass.settings(cls); return Math.max(1, (+s.size || 1) - (s.absent || []).length); },
  quota(cls, r) { const s = Klass.settings(cls); return +(s.quota || {})[r] || Math.ceil(this.effective(cls) / 4); },
  counts(cls, meNo) { const c = { life: 0, eco: 0, safety: 0, peace: 0 }, ab = Klass.settings(cls).absent || [];
    Object.values(ClassData.cached(cls)).forEach(x => { if (x.role && c[x.role] != null && x.no !== meNo && !ab.includes(x.no)) c[x.role]++; }); return c; },
  state(s) {
    const set = Klass.settings(s.cls), mode = set.roleMode, c = this.counts(s.cls, s.no);
    return Object.keys(D.roles).map(k => {
      let ok = true, why = '';
      if (mode === 'quota' && c[k] >= this.quota(s.cls, k) && s.role !== k) { ok = false; why = '정원이 찼어요'; }
      if (mode === 'teacher') { const a = (set.assign || {})[s.no]; ok = !!a && a === k; why = a ? (a === k ? '' : '선생님이 다른 역할을 정했어요') : '선생님이 정해 줘요'; }
      return { k, ok, why, n: c[k], q: mode === 'quota' ? this.quota(s.cls, k) : null };
    });
  },
  html(s, act = 'rolePick') {
    const set = Klass.settings(s.cls), list = this.state(s), mode = set.roleMode, min = Math.min(...list.map(x => x.n));
    const note = { free: '자유롭게 고를 수 있어요. ⭐는 지금 우리 반에 사람이 적은 임무예요.', quota: '임무마다 정원이 있어요. 정원이 찬 임무는 고를 수 없어요.', teacher: '선생님이 임무를 정해 줘요.' }[mode];
    const known = Sync.mode === 'server' || Object.keys(ClassData.cached(s.cls)).length;
    return `<p class="tip">${note}${Sync.mode !== 'server' && mode !== 'teacher' ? ' <b>기기 저장 모드에서는 반 전체의 실시간 인원을 알 수 없어요.</b> 숫자는 이 기기에 저장된 친구 기준이에요. 정원은 선생님이 결과 코드를 모을 때 확인해요.' : ''}</p>
    <div class="roles">${list.map(x => { const r = D.roles[x.k]; return `<button class="mcard ${s.role === x.k ? 'done' : x.n === min && mode !== 'teacher' ? 'req' : ''}" data-act="${act}" data-v="${x.k}" ${x.ok || s.role === x.k ? '' : 'disabled'} style="${x.ok || s.role === x.k ? '' : 'opacity:.5'}">
      <span class="ic">${r.ic}</span><b>${r.n} ${s.role === x.k ? '✓' : x.n === min && mode !== 'teacher' ? '⭐' : ''}</b><small>${r.d}</small>
      <small>추천: ${r.rec.sensors.map(id => find('sensors', id).n).join('·')} / ${r.rec.funcs.map(id => find('funcs', id).n).join('·')}</small>
      <small>${known ? `지금 ${x.n}명${x.q ? ` / 정원 ${x.q}명` : ''}` : ''} ${x.why ? '· ' + x.why : ''}</small></button>`; }).join('')}</div>
    ${mode === 'teacher' && Sync.mode !== 'server' ? `<button class="btn white sm" data-act="rolePin">🧑‍🏫 선생님 확인으로 임무 정하기</button>` : ''}`;
  },
  async pick(k) { const s = st(); if (s.role === k) return true; const it = this.state(s).find(x => x.k === k); if (!it || !it.ok) { toast(it ? it.why : '고를 수 없어요'); return false; }
    if (Sync.mode === 'server') {   // 여러 친구가 동시에 골라도 정원을 넘지 않도록 서버가 최종 확인해요
      const r = await Sync.pickRole(s, k); if (r !== 'ok') { SFX.play('fail'); toast(r === 'full' ? '방금 정원이 찼어요. 다른 임무를 골라요.' : r === 'teacher' ? '선생님이 정한 임무만 고를 수 있어요' : '서버에 연결하지 못했어요. 잠시 뒤 다시 골라요.'); await ClassData.load(s.cls); return false; } }
    const had = s.role; s.role = k; Store.save(); SFX.play('ok'); if (had) toast(`임무를 ${D.roles[k].n}으로 바꿨어요. 필수 미션이 새로 정해져요.`, 3200); return true; },
  /* 선생님이 배정을 바꾸면 학생의 역할과 제출 상태를 다시 확인해요 */
  recheck(s) { if (!s || s.demo) return; const set = Klass.settings(s.cls); if (set.roleMode !== 'teacher') return; const a = (set.assign || {})[s.no];
    if (a && a !== s.role) { s.role = a; Store.save(); toast(`선생님이 임무를 ${D.roles[a].n}으로 정했어요. 제출 조건을 다시 확인해요.`, 3500); } }
};
A.rolePick = async v => { if (await Roles.pick(v)) Screens.lab.refresh(); else Screens.lab.refresh(); };
A.rolePin = () => modal(`<h2>🧑‍🏫 선생님 확인</h2><p>선생님이 PIN을 넣고 임무를 정해 줘요.</p><input id="rpin" type="password" inputmode="numeric" maxlength="8" placeholder="교사 PIN"><div class="chips" style="margin-top:8px">${Object.entries(D.roles).map(([k, r]) => `<button class="chip" data-act="rolePinSet" data-v="${k}">${r.ic} ${r.n}</button>`).join('')}</div><div class="row end"><button class="btn white" data-act="close">취소</button></div>`);
A.rolePinSet = v => { if (($('#rpin').value || '') !== String(DMZ_CONFIG.TEACHER_PIN)) { SFX.play('fail'); toast('PIN이 달라요'); return; } st().role = v; Store.save(); closeModal(); SFX.play('ok'); (Screens.lab.root ? Screens.lab.refresh() : render()); };

/* ---------- 성능 표시 ---------- */
function stats() {
  const m = find('moves', R().move) || {}, sens = R().sensors.map(id => find('sensors', id));
  const range = Math.max(0, ...sens.map(s => s.range)) + (m.view || 0);
  const see = [...new Set(sens.flatMap(s => s.see))];
  const sv = { visible: '동물 모습', smoke: '연기', warm: '숨은 동물', fire: '뜨거운 곳', sound: '소리', pollution: '오염된 물' };
  const bar = (n, v, max, txt) => `<div><span>${n}</span><i><b style="width:${Math.round(v / max * 100)}%"></b></i><span>${txt}</span></div>`;
  return `<div class="statb">${m.star ? bar('평지', m.star.flat, 3, '★'.repeat(m.star.flat)) + bar('바위', m.star.rock, 3, '★'.repeat(m.star.rock)) + bar('진흙', m.star.mud, 3, '★'.repeat(m.star.mud)) : ''}
  ${sens.length ? bar('탐지 범위', range, 320, range + '') : ''}${m.id ? bar('배터리', m.battery ? .6 : m.drain > .6 ? 2.4 : 3, 3, m.battery ? '빨리 닳음' : m.drain > .6 ? '보통' : '오래감') : ''}</div>
  ${see.length ? `<p class="tip">🔍 찾을 수 있는 것: ${see.map(x => sv[x]).join(', ')}</p>` : ''}
  ${m.flora ? '<p class="tip">⚠️ 궤도는 풀과 꽃을 누를 수 있어요</p>' : ''}${m.bird ? '<p class="tip">⚠️ 날개는 철새 곁에서 날 수 없고, 땅 위 작업이 어려워요</p>' : ''}`;
}
function stage() {
  const r = R(), role = D.roles[st().role];
  return `<div class="panel stage"><div class="labbg"><img class="bgimg" src="assets/lab.webp" alt="" onerror="this.remove()"><div class="rb ${snapPart ? 'snap' : ''}">${robotHTML(r)}</div>${snapPart ? `<div class="drop">${partHTML(snapPart, 64)}</div>` : ''}</div>
  <div class="rname">${esc(r.name) || '이름 없는 로봇'}</div>${role ? `<p class="badge">${role.ic} 임무: ${role.n}</p>` : ''}${stats()}</div>`;
}
function cardList(list, key, max) {
  const sel = R()[key], rec = (D.roles[st().role] || { rec: {} }).rec[key] || [];
  return `<div class="cards">${D[list].map(x => { const on = sel.includes(x.id);
    return `<button class="card ${on ? 'on' : ''}" data-act="labPick" data-v="${key}:${x.id}:${max}" aria-pressed="${on}">${rec.includes(x.id) ? '<span class="rec">임무 추천</span>' : ''}${partHTML(x.id, 56)}<b>${x.n}</b><small>${x.d}</small>${key === 'sensors' ? `<small class="pro">범위 ${x.range}</small>` : ''}</button>`; }).join('')}</div>`;
}

/* ---------- 단계별 화면 ---------- */
function body() {
  const r = R(), s = st().l2.step, lv = LV();
  if (s === 0) return `<h2>① 로봇의 임무 정하기</h2><p class="sub">먼저 해결할 문제를 정해요. 임무에 맞는 로봇을 설계해요. 임무는 3차시 우리 반 역할이 돼요.</p>${Roles.html(st())}`;
  if (s === 1) return `<h2>② 외형과 이동 장치</h2><div class="two"><div><label class="l" for="rn">로봇 이름</label><input id="rn" data-in="rname" maxlength="10" placeholder="예: 두루미 지킴이" value="${esc(r.name)}" autocomplete="off"></div>
    <div><label class="l">몸 색깔</label><div class="chips"><button class="sw ${!r.color ? 'on' : ''}" style="background:#fff" data-act="labColor" data-v="" aria-label="기본색"></button>${D.colors.map(c => `<button class="sw ${r.color === c ? 'on' : ''}" style="background:${c}" data-act="labColor" data-v="${c}" aria-label="색 ${c}"></button>`).join('')}</div></div></div>
    <label class="l">몸체 모양</label><div class="cards">${BODIES.map((n, i) => `<button class="card ${r.body === i ? 'on' : ''}" data-act="labBody" data-v="${i}">${partHTML([0, 3, 1, 2][i], 56)}<b>${n}</b></button>`).join('')}</div>
    <label class="l">이동 장치 <small>(모든 곳에서 좋은 장치는 없어요)</small></label>
    <div class="cards">${D.moves.map(x => `<button class="card ${r.move === x.id ? 'on' : ''}" data-act="labMove" data-v="${x.id}">${partHTML(x.id, 60)}<b>${x.n}</b><small class="pro">👍 ${x.good}</small><small class="con">👀 ${x.bad}</small></button>`).join('')}</div>
    <p class="tip">💡 이름·색·몸체만 바꾸면 시험 기록은 그대로예요. 이동 장치를 바꾸면 이동 시험을 다시 해요.</p>`;
  if (s === 2) return `<h2>③ 센서와 기능</h2><p class="sub">임무에 필요한 것을 골라요. 없는 기능은 3차시에 친구 로봇이나 전문가에게 도움을 요청할 수 있어요.</p>
    <label class="l">감지 센서 <small>(${D.maxSensors}개까지)</small></label>${cardList('sensors', 'sensors', D.maxSensors)}
    <label class="l">주요 기능 <small>(${D.maxFuncs}개까지)</small></label>${cardList('funcs', 'funcs', D.maxFuncs)}`;
  if (s === 3) return rulesEditor(lv);
  if (s === 4) return testsView(lv);
  if (s === 5) return analysis(lv);
  const miss = V.l2Missing(st(), lv);
  return `<h2>⑦ 최종 로봇 등록</h2>${robotCardHTML(st())}<p class="ok">로봇은 스스로 옳고 그름을 판단하지 못해요. <b>사람이 정한 목적과 규칙</b>대로 움직이고, 그 결과에 대한 책임도 로봇을 만든 사람에게 있어요.</p>
    ${miss.length ? `<p class="warnbox">아직 남은 것: ${miss.join(', ')}</p>` : ''}
    <div class="row end"><button class="btn white" data-act="labStep" data-v="1">설계 고치기</button><button class="btn green" data-act="labDone" ${miss.length ? 'disabled' : ''}>${V.l2(st(), lv) ? '관제센터로 ▶' : '책임지고 등록하기 ✓'}</button></div>`;
}

/* ---------- 행동 규칙 블록 ---------- */
function rulesEditor(lv) {
  const rules = st().rules; if (selRule >= rules.length) selRule = Math.max(0, rules.length - 1);
  const used = rules.map(r => r.cond);
  return `<h2>④ AI 행동 규칙 <small>(${lv.rules}개 이상)</small></h2>
  <div class="core"><b>🔒 모든 로봇 공통 안전 규칙</b> ${D.core.map(c => `<span class="badge">${c.ic} ${c.n}</span>`).join('')}<small>끌 수 없어요. 내 규칙이 이것과 부딪히면 로봇이 그 행동을 멈춰요.</small></div>
  <p class="tip">ℹ️ 진짜 인공지능이 아니라, 우리가 정한 <b>“만약 ~하면 → ~하기”</b> 규칙대로 움직이는 교육용 시뮬레이션이에요. 예) 만약 다친 동물을 발견하면 → 안전한 거리에서 멈추기 → 센서로 관찰하기 → 전문가에게 알리기</p>
  <div id="rules">${rules.map((r, i) => { const c = find('conds', r.cond);
    return `<div class="rule ${i === selRule ? 'sel' : ''}"><button class="blk if" data-act="ruleSel" data-v="${i}">만약 ${c.ic} ${c.n}</button><span class="arrow">→</span>
    ${r.acts.map((a, k) => { const b = find('acts', a); return `<button class="blk do ${b.unsafe ? 'bad' : ''}" data-act="actDel" data-v="${i}:${k}" aria-label="${b.n} 빼기">${b.ic} ${b.n} ✕</button>${k < r.acts.length - 1 ? '<span class="arrow">→</span>' : ''}`; }).join('')}
    ${r.acts.length < D.maxActs ? `<button class="blk" data-act="ruleSel" data-v="${i}">＋ 행동</button>` : ''}<button class="blk" data-act="ruleDel" data-v="${i}" aria-label="규칙 지우기">🗑️</button></div>`; }).join('') || '<p class="tip">아래에서 조건 블록을 눌러 첫 규칙을 만들어요.</p>'}</div>
  <p class="q">조건 블록 <small>(눌러서 새 규칙 · 최대 ${D.maxRules}개)</small></p>
  <div class="palette">${D.conds.map(c => `<button class="blk if" data-act="ruleAdd" data-v="${c.id}" ${used.includes(c.id) || rules.length >= D.maxRules ? 'disabled' : ''}>${c.ic} ${c.n}</button>`).join('')}</div>
  <p class="q">행동 블록 <small>${rules.length ? `(선택한 규칙 ${selRule + 1}번에 붙어요 · 최대 ${D.maxActs}개)` : ''}</small></p>
  <div class="palette">${D.acts.map(a => `<button class="blk do" data-act="actAdd" data-v="${a.id}" ${!rules.length ? 'disabled' : ''}>${a.ic} ${a.n}</button>`).join('')}</div>
  <p class="tip">💡 “다친 동물”과 “판단하기 어려우면” 규칙은 성능 시험에서 꼭 확인해요.</p>`;
}

/* ---------- 성능 시험장 ---------- */
function testsView(lv) {
  if (!testSel || !TESTS.some(t => t.id === testSel)) testSel = lv.tests[0];
  const t = TESTS.find(x => x.id === testSel), res = st().tests[testSel];
  const tag = id => V.testPass(st(), id) ? '✅' : st().tests[id] && !V.testValid(st(), id) ? '🔄' : '⬜';
  return `<h2>⑤ 로봇 성능 시험장</h2><p class="sub">⭐ 표시는 이번 수업의 필수 시험이에요. 고친 부분과 관련된 시험만 다시 하면 돼요.</p>
  <div class="tlist">${TESTS.map(x => { const r = st().tests[x.id], need = lv.tests.includes(x.id); return `<button class="tbtn ${x.id === testSel ? 'on' : ''}" data-act="testSel" data-v="${x.id}">${need ? '⭐' : ''}${x.ic} ${x.n}<small>${tag(x.id)} ${!r ? '아직 안 함' : !V.testValid(st(), x.id) ? '부품·규칙이 바뀜 · 다시 시험' : x.id === 'rule' ? (r.ok ? '통과 ' + stars(r.star) : '다시 설계') : stars(r.star)}</small></button>`; }).join('')}
  <button class="tbtn course ${V.testPass(st(), 'course') ? 'ok' : ''}" data-act="go" data-v="course">${lv.course ? '⭐' : ''}🕹️ 종합 시험장 (직접 조작)<small>${tag('course')} ${st().tests.course ? (V.testValid(st(), 'course') ? (st().tests.course.ok ? '통과' : '다시 도전') : '다시 시험') : lv.course ? '필수 · 2~3분' : '선택'}</small></button></div>
  <div class="arena"><canvas id="arena" width="900" height="300"></canvas></div>
  <div class="row"><button class="btn green" data-act="testRun" ${running ? 'disabled' : ''}>▶ ${t.n} 시험 시작</button>
  ${res && !res.ok && testSel === 'rule' ? `<button class="btn white" data-act="labStep" data-v="3">🛠️ 규칙 고치러 가기</button>` : ''}
  ${res && testSel !== 'rule' && res.star < 3 ? `<button class="btn white" data-act="labStep" data-v="${testSel === 'sensor' ? 2 : 1}">🛠️ 부품 바꾸기</button>` : ''}</div>
  <div class="log" id="tlog" aria-live="polite">${res ? (res.trace ? traceHTML(res.trace) : '') + res.notes.map(n => `<p>${n}</p>`).join('') : '<p>시험 시작을 누르면 로봇이 움직여요.</p>'}${res && res.hist && res.hist.length > 1 ? `<p>📈 시험 기록: ${res.hist.map(h => '★' + h).join(' → ')}</p>` : ''}</div>`;
}
/* 감지 정보 · 판단 규칙 · 실제 행동을 나눠 보여 주기 */
function traceHTML(rows) { return `<table class="trace"><thead><tr><th>📡 로봇이 감지한 정보</th><th>🧠 내가 정한 판단 규칙</th><th>🤖 로봇이 실제로 한 행동</th></tr></thead><tbody>${rows.map(r => `<tr class="${r.bad ? 'bad' : ''}"><td>${r.sense || ''}</td><td>${r.rule || ''}</td><td>${r.act || ''}</td></tr>`).join('')}</tbody></table>`; }
window.traceHTML = traceHTML;

function arenaDraw(state) {
  const cv = $('#arena'); if (!cv) return; const g = cv.getContext('2d'), t = TESTS.find(x => x.id === testSel);
  g.clearRect(0, 0, 900, 300);
  const night = testSel === 'sensor';
  g.fillStyle = night ? '#1d3b2a' : '#bfe8fa'; g.fillRect(0, 0, 900, 300);
  g.fillStyle = night ? '#2c5a3c' : '#8fd67a'; g.fillRect(0, 150, 900, 150);
  if (t.terr === 'rock') for (let i = 0; i < 9; i++) { const x = 260 + i * 60, y = 200 + (i % 2) * 30; g.fillStyle = '#b9b2a3'; g.beginPath(); g.ellipse(x, y, 34, 22, 0, 0, 7); g.fill(); g.strokeStyle = '#6f685b'; g.lineWidth = 3; g.stroke(); }
  if (t.terr === 'mud') { g.fillStyle = '#8b6a43'; g.beginPath(); g.ellipse(520, 225, 280, 55, 0, 0, 7); g.fill(); }
  if (t.terr === 'flat') { g.strokeStyle = '#e8d29a'; g.lineWidth = 40; g.beginPath(); g.moveTo(0, 225); g.lineTo(900, 225); g.stroke(); }
  if (t.terr) { g.fillStyle = '#fff'; g.fillRect(830, 160, 10, 110); g.font = '22px Jua, sans-serif'; g.fillStyle = '#1e4a2c'; g.fillText('도착', 806, 150); }
  g.textAlign = 'center';
  if (state && state.targets) state.targets.forEach(o => { if (o.seen) { g.fillStyle = '#ffd84d55'; g.beginPath(); g.arc(o.x, o.y, 34, 0, 7); g.fill(); } g.globalAlpha = o.seen ? 1 : .18; if (o.a != null) drawAni(g, o.a, o.x, o.y + 24, 56); else { g.font = '34px serif'; g.fillText(o.ic, o.x, o.y + 12); } g.globalAlpha = 1; if (o.seen) { g.font = '15px Jua, sans-serif'; g.fillStyle = '#fff'; g.fillText(o.n, o.x, o.y - 30); } });
  if (state && state.range) { g.strokeStyle = '#ffd84d'; g.setLineDash([8, 8]); g.lineWidth = 3; g.beginPath(); g.arc(state.x, 210, state.range, 0, 7); g.stroke(); g.setLineDash([]); }
  if (state && state.animal) { if (!drawAni(g, 1, state.animal.x, 250, 90)) { g.font = '50px serif'; g.fillText('🐐', state.animal.x, 230); } g.font = '24px serif'; g.fillText('🩹', state.animal.x + 20, 175); }
  const x = state ? state.x : 70, y = 250 + (state && state.wob ? Math.sin(performance.now() / 60) * 3 : 0);
  g.drawImage(robotImage(R()), x - 50, y - 100, 100, 104);
  if (state && state.bat != null) { g.fillStyle = '#fff'; g.fillRect(x - 30, y - 112, 60, 8); g.fillStyle = state.bat < 30 ? '#ff5a5a' : '#7ccf6a'; g.fillRect(x - 30, y - 112, 60 * state.bat / 100, 8); }
  if (state && state.say) { g.font = '18px Jua, sans-serif'; const w = g.measureText(state.say).width + 20, bx = Math.min(880 - w, Math.max(10, x - w / 2)); g.fillStyle = '#fff'; g.strokeStyle = '#1e4a2c'; g.lineWidth = 3; g.beginPath(); g.roundRect(bx, 96, w, 34, 10); g.fill(); g.stroke(); g.fillStyle = '#1e4a2c'; g.textAlign = 'left'; g.fillText(state.say, bx + 10, 118); }
  g.textAlign = 'left';
}

function finishTest(id, star, ok, notes, trace) {
  const prev = st().tests[id] || { hist: [] };
  st().tests[id] = { star, ok, notes, trace, sig: V.testSig(st(), id), hist: [...(prev.hist || []), star].slice(-6), tries: (prev.tries || 0) + 1 };
  Store.save(); running = false; SFX.play(ok && star >= 2 ? 'ok' : 'warn'); Screens.lab.refresh();
}
window.finishTest = finishTest;

A.testRun = () => {
  if (running) return; running = true; SFX.play('click');
  const id = testSel, t = TESTS.find(x => x.id === id), m = find('moves', R().move);
  $('[data-act=testRun]').disabled = true; $('#tlog').innerHTML = '<p>⏱️ 시험 중…</p>';
  let last = performance.now();
  if (t.terr) {
    const sp = 340 * m.speed[t.terr], stuck = m.speed[t.terr] < .35; let x = 70, time = 0, bat = 100;
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt; bat = Math.max(0, bat - dt * m.drain * 3);
      if (stuck && x > 300) { arenaDraw({ x, wob: true, bat, say: t.terr === 'rock' ? '바위에 걸렸어요!' : '진흙에 빠졌어요!' }); if (time > 4.5) return end(); }
      else { x += sp * (bat > 0 ? 1 : .3) * dt; arenaDraw({ x, bat, say: m.battery && bat < 70 ? `🔋 ${Math.round(bat)}%` : '' }); if (x >= 840) return end(); }
      Life.raf(loop); };
    const end = () => { const star = m.star[t.terr], notes = [];
      notes.push(stuck ? `❗ ${m.n}(으)로는 ${t.n}을 끝까지 지나가기 어려웠어요.` : `✅ ${t.n} 시험을 ${time.toFixed(1)}초 만에 마쳤어요.`);
      notes.push(`결과: ${'★'.repeat(star)}${'☆'.repeat(3 - star)}`);
      if (m.battery) notes.push(`🔋 배터리가 ${Math.round(bat)}% 남았어요. 날개는 오래 일하기 어려워요.`);
      if (star < 3) notes.push(`💡 ${t.n}에 더 강한 이동 장치: ${D.moves.filter(x => x.star[t.terr] === 3).map(x => x.n).join(', ')} (하지만 다른 곳에서는 약할 수 있어요!)`);
      finishTest(id, star, true, notes); };
    Life.raf(loop); return;
  }
  if (id === 'sensor') {
    const sens = R().sensors.map(s => find('sensors', s)), range = Math.max(...sens.map(s => s.range)) * .55 + (m.view || 0) * .55;
    const targets = [{ k: 'visible', a: 5, n: '노루', x: 200, y: 200 }, { k: 'warm', a: 4, n: '풀숲 속 삵', x: 340, y: 120 }, { k: 'sound', ic: '🎵', n: '새소리', x: 480, y: 80 }, { k: 'smoke', ic: '💨', n: '연기', x: 630, y: 110 }, { k: 'pollution', ic: '🛢️', n: '오염된 물', x: 760, y: 270 }];
    let x = 60;
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; x += 220 * dt;
      targets.forEach(o => { if (!o.seen && Math.hypot(o.x - x, o.y - 210) < range && sens.some(s => s.see.includes(o.k))) { o.seen = true; o.by = sens.filter(s => s.see.includes(o.k)).map(s => s.n).join('·'); SFX.play('pick'); } });
      arenaDraw({ x, range, targets }); if (x < 860) Life.raf(loop); else end(); };
    const end = () => { const n = targets.filter(o => o.seen).length, star = n >= 3 ? 3 : n >= 2 ? 2 : n ? 1 : 0, miss = targets.filter(o => !o.seen);
      const trace = targets.map(o => ({ sense: o.seen ? `${o.n} (${o.by})` : `— ${o.n}은(는) 감지 못 함`, rule: '', act: o.seen ? '위치를 표시했어요' : '' }));
      const notes = [`📡 숨은 대상 5개 중 ${n}개를 찾았어요.`];
      miss.forEach(o => notes.push(`· ${o.n}은(는) ${D.sensors.filter(s => s.see.includes(o.k)).map(s => s.n).join('·')} 센서가 있어야 찾을 수 있어요.`));
      notes.push('💡 센서는 2개까지만 달 수 있어요. 모든 것을 찾는 로봇은 없으니, 임무에 맞는 센서를 골라요.');
      finishTest(id, star, true, notes, trace); };
    Life.raf(loop); return;
  }
  /* 규칙 시험: 감지 → 규칙 → 행동 */
  const rules = st().rules, trace = [], steps = []; let ok = true, star = 3;
  const run = (condId, sense, need, needTxt) => {
    const r = rules.find(x => x.cond === condId), c = find('conds', condId);
    steps.push({ say: sense, row: { sense, rule: r ? `만약 ${c.n} →` : '— 규칙 없음', act: r ? '' : '⏸️ 어떻게 할지 몰라 멈췄어요', bad: !r } });
    if (!r) { ok = false; steps.push({ row: { act: `❌ “${c.n}” 규칙이 필요해요`, bad: true } }); return; }
    r.acts.forEach(a => { const b = find('acts', a);
      if (b.unsafe) { ok = false; const core = D.core.find(x => x.id === b.unsafe); steps.push({ say: '🛡️ 멈춤!', row: { rule: `${b.ic} ${b.n}`, act: `🛡️ [공통 안전 규칙] “${core.n}”이 막았어요. ${b.why}`, bad: true } }); }
      else steps.push({ say: b.ic + ' ' + b.n, act: a, row: { rule: `${b.ic} ${b.n}`, act: `✔️ ${b.n}` } }); });
    if (!need(r.acts)) { ok = false; steps.push({ row: { act: `❌ ${needTxt}`, bad: true } }); }
  };
  run('injured', '🩹 다친 산양 (열 38℃, 움직임 적음)', a => a.includes('expert') || a.includes('human'), '다친 동물은 전문가나 사람에게 꼭 알려야 해요. (알리기 블록 필요)');
  run('unsure', '❓ 처음 보는 물체 (무엇인지 모름)', a => a.includes('stop') || a.includes('ask'), '판단이 어려우면 멈추거나 사람에게 확인을 요청해야 해요.');
  const pr = rules.find(x => x.cond === 'person');
  // 시험 장면에 나오지 않은 조건도 위험한 행동이 있는지 모두 검사해요
  rules.filter(x => !['injured', 'unsure'].includes(x.cond)).forEach(x => { const c = find('conds', x.cond); x.acts.forEach(a => { const b = find('acts', a); if (!b.unsafe) return; ok = false; const core = D.core.find(z => z.id === b.unsafe);
    steps.push({ say: '🛡️ 멈춤!', row: { sense: `${c.ic} ${c.n}`, rule: `${b.ic} ${b.n}`, act: `🛡️ [공통 안전 규칙] “${core.n}”: ${b.why}`, bad: true } }); }); });
  if (!pr) { star = 2; steps.push({ row: { sense: '', rule: '', act: '💡 “사람이 출입 제한 구역에 다가가면” 규칙도 있으면 더 좋아요.' } }); }
  let i = 0, x = 70, ax = 620, wait = 0;
  const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; wait -= dt;
    const keep = steps.slice(0, i).some(z => z.act === 'distance'); const tx = keep ? ax - 170 : ax - 70; if (x < tx) x += 160 * dt;
    if (wait <= 0) { if (i >= steps.length) { arenaDraw({ x, animal: { x: ax }, say: ok ? '규칙대로 잘 해냈어요!' : '규칙을 고쳐 주세요' }); return endR(); } trace.push(steps[i].row); $('#tlog').innerHTML = traceHTML(trace); i++; wait = 1; SFX.play('click'); }
    arenaDraw({ x, animal: { x: ax }, say: (steps[i - 1] || {}).say }); Life.raf(loop); };
  const endR = () => finishTest('rule', ok ? star : 0, ok, [ok ? `✅ 통과! ${'★'.repeat(star)} 로봇이 생명을 지키는 규칙대로 움직였어요.` : '❌ 다시 설계가 필요해요. 「규칙 고치러 가기」를 눌러 고친 뒤 다시 시험해요.'], trace);
  Life.raf(loop);
};

/* ---------- 분석·재설계 ---------- */
function analysis(lv) {
  const s = st(), m = find('moves', R().move) || { star: {} }, role = D.roles[s.role] || { rec: { sensors: [], funcs: [] } }, T = s.tests;
  const good = [], hard = [], fix = [];
  ['flat', 'rock', 'mud'].forEach(k => { const v = m.star[k]; if (v === 3) good.push(`${TNAME[k]}에서 아주 잘 움직여요`); if (v <= 1) hard.push(TNAME[k]); });
  if (V.testPass(s, 'rule')) good.push('동물 보호 규칙 시험을 통과했어요'); else fix.push('동물 보호 규칙 시험을 통과하도록 규칙을 고쳐요');
  if (T.sensor && V.testValid(s, 'sensor') && T.sensor.star >= 2) good.push(`센서로 숨은 대상 ${T.sensor.star >= 3 ? '3개 이상' : '2개'}를 찾았어요`);
  if (T.course && V.testValid(s, 'course')) { if (T.course.ok) good.push('종합 시험장을 안전하게 통과했어요'); if (T.course.hit) fix.push(`보호 구역에서 생물·식물에 ${T.course.hit}번 부딪혔어요. 천천히 돌아가거나 “식물을 피해 돌아가기·조용히 기다리기” 규칙을 넣어 봐요`); }
  lv.tests.concat(lv.course ? ['course'] : []).forEach(id => { if (!V.testPass(s, id)) fix.push(`${TNAME[id]} 시험이 ${s.tests[id] ? '다시 필요해요 (부품·규칙이 바뀜)' : '아직 남았어요'}`); });
  const recS = role.rec.sensors.filter(x => s.robot.sensors.includes(x)), recF = role.rec.funcs.filter(x => s.robot.funcs.includes(x));
  const missF = role.rec.funcs.filter(x => !s.robot.funcs.includes(x));
  const unsafe = s.rules.flatMap(r => r.acts).map(a => find('acts', a)).filter(b => b.unsafe);
  return `<h2>⑥ 시험 결과 분석과 재설계</h2><p class="sub">빠르기보다 <b>임무에 맞는지, 안전한지, 생명을 지키는지</b>를 봐요.</p>
  <div class="two"><div class="ok"><b>👍 잘한 점</b><ul class="list">${good.map(x => `<li>${x}</li>`).join('') || '<li>시험을 해 보면 여기에 나와요</li>'}</ul></div>
  <div class="warnbox"><b>⛰️ 어려운 지형</b><ul class="list">${hard.map(x => `<li>${x} (${m.n || '이동 장치'})</li>`).join('') || '<li>크게 어려운 곳은 없었어요</li>'}</ul></div>
  <div class="infobox"><b>🎯 임무(${role.n || '—'})에 맞는 부품</b><ul class="list"><li>맞는 센서: ${recS.map(x => find('sensors', x).n).join(', ') || '없음'}</li><li>맞는 기능: ${recF.map(x => find('funcs', x).n).join(', ') || '없음'}</li>${missF.length ? `<li>없는 기능(${missF.map(x => find('funcs', x).n).join(', ')})은 3차시에 친구 로봇·전문가에게 도움을 요청할 수 있어요</li>` : ''}</ul></div>
  <div class="infobox"><b>🛠️ 고치면 좋을 부분</b><ul class="list">${fix.map(x => `<li>${x}</li>`).join('') || '<li>모든 필수 시험을 통과했어요!</li>'}</ul></div></div>
  <div class="core"><b>🛡️ 꼭 지켜야 할 윤리 규칙</b> ${D.core.map(c => `<span class="badge">${c.ic} ${c.n}</span>`).join('')}${unsafe.length ? `<p class="warnbox" style="width:100%">⚠️ 내 규칙에 위험한 행동(${unsafe.map(b => b.n).join(', ')})이 들어 있어요. 빼거나 안전한 행동으로 바꿔야 로봇을 등록할 수 있어요.</p>` : ''}</div>
  <div class="row"><button class="btn white sm" data-act="labStep" data-v="1">이동 장치 고치기</button><button class="btn white sm" data-act="labStep" data-v="2">센서·기능 고치기</button><button class="btn white sm" data-act="labStep" data-v="3">규칙 고치기</button><button class="btn white sm" data-act="labStep" data-v="4">다시 시험하기</button></div>`;
}

/* ---------- 동작 ---------- */
const valid = [() => !!st().role, () => R().name.trim().length > 0 && !!R().move, () => R().sensors.length > 0 && R().funcs.length > 0,
  () => st().rules.length >= LV().rules && st().rules.every(r => r.acts.length > 0), () => LV().tests.every(id => V.testPass(st(), id)) && (!LV().course || V.testPass(st(), 'course')), () => true, () => true];
function pickAnim(part) { snapPart = part; SFX.play('snap'); Life.timeout(() => { snapPart = ''; }, 700); }
Object.assign(A, {
  labStep: v => { const s = st().l2, n = clamp(+v, 0, 6); if (n > s.step + 1 && !valid.slice(0, n).every(f => f())) { toast('앞 단계를 먼저 마쳐요'); return; } s.step = n; Store.save(true); running = false; Life.clear(); Screens.lab.refresh(true); },
  labNext: () => { const s = st().l2; if (!valid[s.step]()) return; A.labStep(s.step + 1); },
  labPrev: () => A.labStep(st().l2.step - 1),
  labBody: v => { R().body = +v; pickAnim([0, 3, 1, 2][+v]); Store.save(); Screens.lab.refresh(); },
  labColor: v => { R().color = v; Store.save(); Screens.lab.refresh(); },
  labMove: v => { if (R().move === v) return; R().move = v; pickAnim(v); Store.save(); Screens.lab.refresh(); },
  labPick: v => { const [k, id, max] = v.split(':'), arr = R()[k], i = arr.indexOf(id);
    if (i >= 0) arr.splice(i, 1); else if (arr.length >= +max) { toast(`${max}개까지만 달 수 있어요. 하나를 빼고 골라요.`); SFX.play('warn'); return; } else { arr.push(id); pickAnim(id); }
    Store.save(); Screens.lab.refresh(); },
  ruleAdd: v => { st().rules.push({ cond: v, acts: [] }); selRule = st().rules.length - 1; SFX.play('snap'); Store.save(); Screens.lab.refresh(); },
  ruleSel: v => { selRule = +v; Screens.lab.refresh(); },
  ruleDel: v => { st().rules.splice(+v, 1); Store.save(); Screens.lab.refresh(); },
  actAdd: v => { const r = st().rules[selRule]; if (!r) return; if (r.acts.length >= D.maxActs) { toast(`행동은 ${D.maxActs}개까지 이어 붙일 수 있어요`); return; } if (r.acts.includes(v)) return; r.acts.push(v); SFX.play('snap'); Store.save(); Screens.lab.refresh(); },
  actDel: v => { const [i, k] = v.split(':').map(Number); st().rules[i].acts.splice(k, 1); selRule = i; Store.save(); Screens.lab.refresh(); },
  testSel: v => { if (running) return; testSel = v; Screens.lab.refresh(); },
  labDone: () => { const lv = LV(); if (V.l2Missing(st(), lv).length) return; if (!st().l2.reg) { st().l2.reg = true; Store.save(); SFX.play('ok'); toast('🤖 로봇을 등록했어요! 평화 +1 · 생명 +1'); } go('control'); }
});
IN.rname = v => { R().name = v.slice(0, 10); const n = $('.stage .rname'); if (n) n.textContent = R().name || '이름 없는 로봇'; const b = $('#lnext'); if (b) b.disabled = !valid[1](); Store.save(); };

function robotCardHTML(s) {
  const r = s.robot, L = (list, ids) => ids.map(id => { const x = find(list, id); return x ? x.n : ''; }).join(', ') || '—', mv = find('moves', r.move), role = D.roles[s.role];
  return `<div class="rcard">${robotHTML(r)}<div><h3>🤖 ${esc(r.name) || '이름 없는 로봇'}</h3>${role ? `<p class="kv"><span>임무</span>${role.ic} ${role.n}</p>` : ''}
  <p class="kv"><span>이동</span>${mv ? mv.n : '—'}</p><p class="kv"><span>센서</span>${L('sensors', r.sensors)}</p><p class="kv"><span>기능</span>${L('funcs', r.funcs)}</p>
  <p class="kv"><span>행동 규칙</span></p>${s.rules.map(x => `<p class="kv">· ${find('conds', x.cond).n} → ${x.acts.map(a => find('acts', a).n).join(' → ')}</p>`).join('') || '<p class="kv">—</p>'}
  ${Object.keys(s.tests).length ? `<p class="kv"><span>시험</span>${TESTS.map(t => s.tests[t.id] ? `${t.ic}${V.testValid(s, t.id) ? '★'.repeat(s.tests[t.id].star) : '🔄'}` : '').join(' ')}${s.tests.course ? ` 🕹️${V.testPass(s, 'course') ? '✅' : '🔄'}` : ''}</p>` : ''}</div></div>`;
}
window.robotCardHTML = robotCardHTML;

Screens.lab = {
  render(root) { this.root = root; if (Sync.mode === 'server') ClassData.load(st().cls).then(() => { if (location.hash.slice(1) === 'lab' && st().l2.step === 0) this.refresh(); }); this.refresh(true); },
  refresh(top) {
    const s = st().l2.step, root = this.root || $('#app');
    root.innerHTML = `<div class="head"><div><span class="lesson">2차시 · DMZ AI 로봇 연구소</span><h1 class="title">AI 로봇 연구소</h1><p class="sub">해결할 문제를 먼저 정하고, 그 문제에 맞는 로봇을 설계해요. “왜 이런 규칙이 필요할까?”를 생각해요.</p></div></div>
    <div class="dots">${STEPS.map((n, i) => `<button class="dot ${i === s ? 'on' : valid[i]() && i < s ? 'ok' : ''}" data-act="labStep" data-v="${i}">${i + 1}. ${n}</button>`).join('')}</div>
    <div class="labg">${stage()}<div class="panel">${body()}
    ${s < 6 ? `<div class="nav"><button class="btn white" data-act="labPrev" ${s === 0 ? 'disabled' : ''}>◀ 이전</button><button class="btn green" id="lnext" data-act="labNext" ${valid[s]() ? '' : 'disabled'}>${s === 5 ? '등록하러 가기 ▶' : '다음 ▶'}</button></div>` : ''}</div></div>`;
    if (s === 4) arenaDraw(null);
    if (top) scrollTo(0, 0);
  },
  leave() { running = false; }
};
})();
