/* 2차시: DMZ AI 로봇 연구소 — 임무 → 설계 → 규칙 → 시험 → 개선 → 등록 · 만든 이: 민석쌤 */
(function () {
const st = () => Store.st, R = () => st().robot, LV = () => Klass.level(st().cls);
const STEPS = ['임무', '외형·이동', '센서·기능', '행동 규칙', '성능 시험', '분석·재설계', '등록'];
const BODIES = ['둥근 머리형', '납작 탐사형', '튼튼 상자형', '유리 돔형'];
const TESTS = [
  { id: 'flat', ic: '🛣️', n: '매끄러운 길 달리기', terr: 'flat', w: '평지 시험' }, { id: 'rock', ic: '🪨', n: '울퉁불퉁한 길 지나가기', terr: 'rock', w: '바위 시험' },
  { id: 'mud', ic: '🟫', n: '진흙길 지나가기', terr: 'mud', w: '진흙 시험' }, { id: 'sensor', ic: '📡', n: '숨어 있는 대상 찾기', w: '센서 탐지 시험' }, { id: 'rule', ic: '🛡️', n: '배운 대로 행동하는지 확인하기', w: '행동 규칙 시험' }];
/* 학생에게는 5단계로 보여 줘요 (안쪽 7단계 구조는 그대로) */
const STEP5 = [{ n: '어떤 일을 할까?', ic: '🎯', at: [0] }, { n: '나만의 로봇 만들기', ic: '🛠️', at: [1] }, { n: '눈과 도구 달아 주기', ic: '👀', at: [2] }, { n: '행동 방법 가르치기', ic: '🧠', at: [3] }, { n: '시험하고 출동 준비', ic: '🚀', at: [4, 5, 6] }];
const stepOf = s => STEP5.findIndex(x => x.at.includes(s));
const TNAME = { flat: '매끄러운 길', rock: '울퉁불퉁한 길', mud: '진흙길', sensor: '숨은 대상 찾기', rule: '배운 대로 행동하기', course: '로봇 최종 도전(종합 시험장)' };
let selRule = 0, testSel = null, running = false, snapPart = '', G = null, senseTry = '', showRange = false;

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
      <span class="ic">${r.ic}</span><b>${r.n} ${s.role === x.k ? '✓' : x.n === min && mode !== 'teacher' ? '⭐' : ''}</b><small class="easy">${D.easy.roles[x.k]}</small>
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
A.rolePick = async v => { const ok = await Roles.pick(v); Screens.lab.refresh(); if (ok) roleDemo(v); };
/* 역할을 고르면 그 역할이 하는 일을 짧게 보여 줘요 (약 4초) */
function roleDemo(k) { const r = D.roles[k], ic = D.easy.roleDemo[k];
  modal(`<div class="center demo"><span class="lesson">${r.ic} ${r.n}</span><h2>로봇이 이런 일을 해요</h2><div class="demo-row">${ic.map((x, i) => `<span class="demo-ic" style="animation-delay:${i * .8}s">${x}</span>${i < ic.length - 1 ? `<span class="demo-ar" style="animation-delay:${i * .8 + .4}s">→</span>` : ''}`).join('')}</div><p class="big">${D.easy.roles[k]}</p><div class="row center"><button class="btn green" data-act="close">좋아요 ▶</button></div></div>`);
  Life.timeout(() => { if ($('.demo')) closeModal(); }, 5200); }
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
    const ez = key === 'sensors' ? D.easy.sensors[x.id] : [D.easy.funcs[x.id]];
    return `<button class="card ${on ? 'on' : ''}" data-act="labPick" data-v="${key}:${x.id}:${max}" aria-pressed="${on}">${on ? '<span class="tick">✔</span>' : ''}${rec.includes(x.id) ? '<span class="rec">임무 추천</span>' : ''}${partHTML(x.id, 56)}<b>${x.n}</b><small class="easy">${ez[0]}</small>${ez[1] ? `<small class="ex">예) ${ez[1]}</small>` : ''}${key === 'sensors' && showRange ? `<small class="pro">감지 범위 ${x.range}</small>` : ''}</button>`; }).join('')}</div>`;
}

/* ---------- 단계별 화면 ---------- */
function body() {
  const r = R(), s = st().l2.step, lv = LV();
  if (s === 0) return `<h2>로봇이 맡을 일을 골라요 <small class="term">(임무)</small></h2><p class="sub">고른 일은 3차시 우리 반 역할이 돼요.</p>${Roles.html(st())}`;
  if (s === 1) return `<h2>나만의 로봇 만들기</h2><div class="two"><div><label class="l" for="rn">로봇 이름</label><input id="rn" data-in="rname" maxlength="10" placeholder="예: 두루미 지킴이" value="${esc(r.name)}" autocomplete="off"></div>
    <div><label class="l">몸 색깔</label><div class="chips"><button class="sw ${!r.color ? 'on' : ''}" style="background:#fff" data-act="labColor" data-v="" aria-label="기본색"></button>${D.colors.map(c => `<button class="sw ${r.color === c ? 'on' : ''}" style="background:${c}" data-act="labColor" data-v="${c}" aria-label="색 ${c}"></button>`).join('')}</div></div></div>
    <label class="l">몸체 모양</label><div class="cards">${BODIES.map((n, i) => `<button class="card ${r.body === i ? 'on' : ''}" data-act="labBody" data-v="${i}">${partHTML([0, 3, 1, 2][i], 56)}<b>${n}</b></button>`).join('')}</div>
    <label class="l">어떻게 움직일까요? <small class="term">(이동 장치)</small> <small>· 모든 길에서 좋은 장치는 없어요</small></label>
    <div class="cards">${D.moves.map(x => `<button class="card ${r.move === x.id ? 'on' : ''}" data-act="labMove" data-v="${x.id}" aria-pressed="${r.move === x.id}">${r.move === x.id ? '<span class="tick">✔</span>' : ''}${partHTML(x.id, 60)}<b>${x.n === '궤도' ? '무한궤도' : x.n}</b><small class="easy">${D.easy.moves[x.id]}</small><span class="terr3"><span title="평지">🛣️${'●'.repeat(x.star.flat)}${'○'.repeat(3 - x.star.flat)}</span><span title="바위">🪨${'●'.repeat(x.star.rock)}${'○'.repeat(3 - x.star.rock)}</span><span title="진흙">🟫${'●'.repeat(x.star.mud)}${'○'.repeat(3 - x.star.mud)}</span></span></button>`).join('')}</div>
    ${r.move ? movePreview(r.move) : ''}
    <p class="tip">💡 이름·색·몸체만 바꾸면 시험 기록은 그대로예요. 이동 장치를 바꾸면 이동 시험을 다시 해요.</p>`;
  if (s === 2) { const sub = st().l2.sub === 'func' ? 'func' : 'sensor';
    return `<div class="subtabs"><button class="chip ${sub === 'sensor' ? 'on' : ''}" data-act="labSub" data-v="sensor">${R().sensors.length ? '✔' : '①'} 로봇의 눈과 귀</button><button class="chip ${sub === 'func' ? 'on' : ''}" data-act="labSub" data-v="func">${R().funcs.length ? '✔' : '②'} 로봇이 할 수 있는 일</button><button class="btn white sm" data-act="labRec">⭐ 내 임무에 맞는 부품 추천받기</button></div>
    ${sub === 'sensor' ? `<h2>로봇의 눈과 귀 <small class="term">(센서)</small></h2><p class="sub">우리에게 눈과 귀가 있는 것처럼 로봇에게도 주변을 알아보는 장치가 필요해요. 이것을 <b>센서</b>라고 해요.</p>
      ${senseLab()}<label class="l">센서 고르기 <small>(${D.maxSensors}개까지)</small> <button class="chip sm" data-act="labRange">${showRange ? '간단히 보기' : '🔎 자세히 보기'}</button></label>${cardList('sensors', 'sensors', D.maxSensors)}
      <div class="row end"><button class="btn green" data-act="labSub" data-v="func" ${R().sensors.length ? '' : 'disabled'}>다음: 로봇이 할 수 있는 일 ▶</button></div>`
    : `<h2>로봇이 할 수 있는 일 <small class="term">(기능)</small></h2><p class="sub">센서가 주변을 알아보는 눈과 귀라면, <b>기능</b>은 로봇이 실제로 할 수 있는 일이에요. 없는 기능은 3차시에 친구 로봇이나 전문가에게 도움을 요청할 수 있어요.</p>
      <label class="l">기능 고르기 <small>(${D.maxFuncs}개까지)</small></label>${cardList('funcs', 'funcs', D.maxFuncs)}`}`; }
  if (s === 3) return st().l2.free ? rulesEditor(lv) : guideView(lv);
  if (s === 4) return testsView(lv);
  if (s === 5) return analysis(lv);
  const miss = V.l2Missing(st(), lv);
  return `<h2>🚀 로봇 출동 준비 <small class="term">(등록)</small></h2>${robotCardHTML(st())}<p class="ok">로봇은 스스로 옳고 그름을 판단하지 못해요. <b>사람이 정한 목적과 규칙</b>대로 움직이고, 그 결과에 대한 책임도 로봇을 만든 사람에게 있어요.</p>
    ${miss.length ? `<p class="warnbox">아직 남은 것: ${miss.join(', ')}</p>` : ''}
    <div class="row end"><button class="btn white" data-act="labStep" data-v="1">설계 고치기</button><button class="btn green" data-act="labDone" ${miss.length ? 'disabled' : ''}>${V.l2(st(), lv) ? '관제센터로 ▶' : '출동 준비 완료 ✓'}</button></div>`;
}

/* ---------- v6: 이동 미리보기 · 센서 체험 · 추천 · 안내형 규칙 ---------- */
function movePreview(id) { const m = find('moves', id), lane = (k, ic, n) => { const v = m.speed[k], stuck = v < .35; return `<div class="lane ${k}"><span class="ln">${ic} ${n}</span><span class="lr ${stuck ? 'stuck' : ''}" style="animation-duration:${(2.2 / Math.max(.2, v)).toFixed(1)}s">${robotHTML(R())}</span>${stuck ? '<span class="ls">끙끙…</span>' : ''}</div>`; };
  return `<div class="mprev"><b>🔬 작은 시험 공간: ${m.n === '궤도' ? '무한궤도' : m.n}는 이렇게 움직여요</b>${lane('flat', '🛣️', '매끄러운 길')}${lane('rock', '🪨', '바위 길')}${lane('mud', '🟫', '진흙길')}${m.bird ? '<p class="tip">🪽 날개는 힘(배터리)을 많이 써요.</p>' : ''}</div>`; }

/* 센서 체험: 덤불 뒤에 숨은 산양을 센서마다 다르게 알아봐요 */
/* v7 센서 체험 미니 게임 (20~40초): 덤불 뒤에 숨은 동물 3마리를 센서로 찾아요. 센서마다 못 찾는 경우(한계)도 직접 겪어요. */
const SG_HIDE = [{ id: 'goral', bush: 1, warm: true, cam: false, call: 4.2, say: '메에~' }, { id: 'frog', bush: 4, warm: false, cam: true, call: 2.6, say: '개굴!' }, { id: 'owl', bush: 5, warm: true, cam: false, call: 5.1, say: '부엉~' }];
let SG = null;
function senseLab() {
  if (!SG) SG = { sensor: null, found: {}, t0: 0, msg: '센서를 하나 고르고, 동물이 숨어 있을 것 같은 덤불을 눌러요. (3마리)', tries: 0 };
  const t = SG.sensor, nf = Object.keys(SG.found).length, done = nf >= 3;
  const calling = id => { const h = SG_HIDE.find(x => x.id === id), tt = (performance.now() - (SG.t0 || performance.now())) / 1000; return (tt % h.call) < 1.2; };
  return `<div class="sensebox sg"><div class="sg-field ${t || ''}" id="sgf">${[0, 1, 2, 3, 4, 5].map(b => { const h = SG_HIDE.find(x => x.bush === b), got = h && SG.found[h.id];
      return `<button class="sg-bush ${got ? 'got' : ''} ${t === 'heat' && h && h.warm ? 'warm' : ''} ${b === 4 ? 'pond' : ''}" data-act="sgTap" data-v="${b}" aria-label="덤불 ${b + 1}">${got ? aniHTML(find('dex', h.id), 58) : t === 'camera' && h && h.cam ? `<span class="peek">${aniHTML(find('dex', h.id), 40)}</span>` : ''}<span class="leaf">${b === 4 ? '🌾' : '🌳'}</span>${t === 'sound' && h && !got ? `<span class="sg-call" data-id="${h.id}">🔊 ${h.say}</span>` : ''}</button>`; }).join('')}
      <span class="sbot">${robotHTML(R())}</span>${done ? '<div class="sg-done">🎉 3마리 모두 찾았어요!</div>' : ''}</div>
    <div class="chips">${[['camera', '📷 카메라'], ['heat', '🌡️ 열 감지'], ['sound', '👂 소리 감지']].map(([k, n]) => `<button class="chip ${t === k ? 'on' : ''}" data-act="senseTry" data-v="${k}">${n}</button>`).join('')}<span class="chip">🔎 ${nf}/3${SG.t0 && done ? ` · ${SG.time}초` : ''}</span></div>
    <p class="tip" id="sgmsg">${SG.msg}</p>${done ? `<div class="ok"><b>센서마다 한계가 있어요</b><ul class="list"><li>📷 카메라: 덤불에 가려지면 못 봐요</li><li>🌡️ 열 감지: 몸이 차가운 개구리는 잘 안 보여요</li><li>👂 소리 감지: 동물이 조용하면 몰라요</li></ul>그래서 임무에 맞게 센서를 고르고, 여러 센서를 함께 쓰면 좋아요. <button class="btn white sm" data-act="sgReset">다시 하기</button></div>` : ''}</div>`;
}
A.senseTry = v => { if (!SG) senseLab(); SG.sensor = v; if (!SG.t0) SG.t0 = performance.now(); SFX.play('pick');
  SG.msg = { camera: '📷 카메라: 눈에 보이는 것만 찾아요. 살짝 보이는 동물이 있나요?', heat: '🌡️ 열 감지: 따뜻한 몸이 숨어 있는 덤불이 주황색으로 빛나요!', sound: '👂 소리 감지: 울음소리가 나는 덤불을 잘 들어 봐요. (조용할 때는 기다려요)' }[v];
  senseTry = v; Screens.lab.refresh(); sgTick(); };
A.sgReset = () => { SG = null; Screens.lab.refresh(); };
A.sgTap = v => { if (!SG) return; const b = +v, h = SG_HIDE.find(x => x.bush === b), t = SG.sensor; SG.tries++;
  if (!t) { SG.msg = '먼저 아래에서 센서를 하나 골라요.'; return Screens.lab.refresh(); }
  if (!h) { SG.msg = '이 덤불에는 아무도 없어요.'; SFX.play('click'); return Screens.lab.refresh(); }
  if (SG.found[h.id]) return;
  const can = t === 'camera' ? h.cam : t === 'heat' ? h.warm : true, name = find('dex', h.id).n;
  if (!can) { SG.msg = t === 'camera' ? `📷 덤불에 가려서 카메라로는 보이지 않아요. 다른 센서를 써 봐요.` : `🌡️ ${name}은(는) 몸이 차가워서 열 감지로는 잘 안 보여요! 다른 센서를 써 봐요.`; SFX.play('warn'); return Screens.lab.refresh(); }
  SG.found[h.id] = t; SFX.play('find'); SG.msg = `✅ ${{ camera: '📷 카메라', heat: '🌡️ 열 감지', sound: '👂 소리 감지' }[t]}로 ${name}을(를) 찾았어요!`;
  if (Object.keys(SG.found).length >= 3) { SG.time = Math.round((performance.now() - SG.t0) / 1000); SFX.play('ok'); }
  Screens.lab.refresh(); };
/* 소리 감지: 울음소리는 동물마다 주기가 달라요 (조용할 때는 안 보여요) */
function sgTick() { if (!SG || SG.sensor !== 'sound' || !$('#sgf')) return; const tt = (performance.now() - SG.t0) / 1000;
  $$q('.sg-call').forEach(el => { const h = SG_HIDE.find(x => x.id === el.dataset.id); el.classList.toggle('on', (tt % h.call) < 1.3); }); Life.timeout(sgTick, 150); }
const $$q = q => [...document.querySelectorAll(q)];

/* 추천 부품: 이유를 보여 주고, 확인을 눌러야 장착돼요 */
A.labRec = () => { const role = D.roles[st().role]; if (!role) { toast('먼저 로봇이 맡을 일을 골라요'); return; }
  const row = (list, id) => { const x = find(list, id); return `<li>${partHTML(id, 34)} <b>${x.n}</b> — ${D.easy.recWhy[id] || ''}</li>`; };
  modal(`<h2>⭐ ${role.ic} ${role.n}에게 추천하는 부품</h2><p class="sub">추천은 정답이 아니에요. 다른 부품을 골라도 괜찮아요.</p>
    <b>👀 로봇의 눈과 귀</b><ul class="list">${role.rec.sensors.map(id => row('sensors', id)).join('')}</ul><b>🛠️ 로봇이 할 수 있는 일</b><ul class="list">${role.rec.funcs.map(id => row('funcs', id)).join('')}</ul>
    <div class="row end"><button class="btn white" data-act="close">내가 고를게요</button><button class="btn green" data-act="labRecOk">이대로 장착하기 ✔</button></div>`); };
A.labRecOk = () => { const role = D.roles[st().role]; if (!role) return; R().sensors = role.rec.sensors.slice(0, D.maxSensors); R().funcs = role.rec.funcs.slice(0, D.maxFuncs); pickAnim(R().sensors[0]); closeModal(); Store.save(); SFX.play('snap'); toast('⭐ 추천 부품을 달았어요. 언제든 바꿀 수 있어요.'); Screens.lab.refresh(); };
A.labSub = v => { st().l2.sub = v; Store.save(true); SFX.play('click'); Screens.lab.refresh(true); };
A.labRange = () => { showRange = !showRange; Screens.lab.refresh(); };

/* 규칙을 쉬운 문장으로 */
function ruleSentence(r) { const c = find('conds', r.cond); return `${c.ic} <b>${c.n}</b> → ${r.acts.map(a => { const b = find('acts', a); return `<span class="${b.unsafe ? 'badtxt' : ''}">${b.ic} ${b.n}</span>`; }).join(' → ') || '<i>(행동을 아직 안 정했어요)</i>'}`; }
window.ruleSentence = ruleSentence;
const ruleOk = c => st().rules.some(r => r.cond === c && r.acts.length && !r.acts.some(a => find('acts', a).unsafe));
/* 이 학생이 배울 상황 순서: 공통 2개(다친 동물·판단이 어려울 때) → 내 임무 상황 → 수업 분량에 맞춰 추천 상황 */
function guidePlan(lv) {
  const role = st().role, base = ['injured', 'unsure'], mine = D.roleScene[role], plan = [...base];
  if (mine && !plan.includes(mine)) plan.push(mine);
  const need = { rescue: 'injured', river: 'trash', fire: 'fire', birds: 'bird', coexist: 'person', survey: 'unsure' };
  const extra = (D.roles[role] ? D.roles[role].missions.map(m => need[m]) : []).concat(['bird', 'flora', 'trash', 'fire', 'person']).filter((c, i, a) => a.indexOf(c) === i && !plan.includes(c));
  return { plan, extra };
}
function guideView(lv) {
  const { plan, extra } = guidePlan(lv), n = st().rules.filter(r => r.acts.length).length;
  if (G) return sceneView();
  const card = (c, tag) => { const sc = D.scenes[c], ok = ruleOk(c); return `<button class="scard ${ok ? 'done' : ''}" data-act="gStart" data-v="${c}">${ok ? '<span class="tick">✔</span>' : ''}<span class="pic">${sc.pic}</span><b>${sc.t}</b><small>${tag}</small><small>${ok ? '다시 배우기' : '배우기 ▶'}</small></button>`; };
  return `<h2>로봇에게 행동 방법 가르치기 <small class="term">(행동 규칙)</small></h2>
  <div class="aiflow"><div><span>👀</span><b>살펴봐요</b><small>센서로 알아보기</small></div><i>→</i><div><span>🧠</span><b>알아봐요</b><small>규칙에 따라 판단하기</small></div><i>→</i><div><span>🤖</span><b>행동해요</b><small>가르쳐 준 대로</small></div></div>
  <p class="tip">ℹ️ 이 로봇은 <b>우리가 정한 규칙</b>대로 움직이는 시뮬레이션이에요. (실제 인공지능 중에는 많은 자료로 스스로 배우는 것도 있어요.)</p>
  <p class="q">꼭 배울 상황 <small>(규칙 ${n}/${lv.rules}개)</small></p><div class="scards">${plan.map((c, i) => card(c, i < 2 ? '⭐ 모두 꼭 배워요' : '🎯 내 임무 상황')).join('')}</div>
  ${n < lv.rules || extra.length ? `<p class="q">${n < lv.rules ? `규칙이 ${lv.rules - n}개 더 필요해요. 하나 골라 배워요` : '더 배워 보고 싶다면'}</p><div class="scards">${extra.slice(0, 4).map(c => card(c, '➕ 더 배우기')).join('')}</div>` : ''}
  ${st().rules.length ? `<div class="infobox"><b>🧠 내가 가르친 행동</b>${st().rules.map(r => `<div class="rsent">${ruleSentence(r)}</div>`).join('')}</div>` : ''}
  <div class="row"><button class="btn white" data-act="labFree" data-v="1">✏️ 내가 직접 규칙 만들기 (자유 설계)</button></div>`;
}
/* ---------- v7 안내형 규칙: 고르면 로봇이 바로 행동해요 (상황 보기 → 행동 고르기 → 로봇이 실제로 행동 → 결과 확인 → 저장·수정) ---------- */
const ACTFX = {
  distance: ['near', '↔️ 안전한 거리(빨간 원) 앞에서 멈췄어요'], observe: ['scan', '🔍 센서로 살펴봤어요'], record: ['pin', '📍 위치를 기록했어요'],
  expert: ['call', '📨 관제센터와 전문가에게 정보를 보냈어요'], human: ['call', '📢 사람에게 알렸어요'], ask: ['ask', '🙋 “확인해 주세요!” 사람에게 물어봤어요'],
  stop: ['halt', '⏸️ 그 자리에서 작동을 멈췄어요'], quiet: ['quiet', '🤫 소리를 줄이고 조용히 기다려요'], collect: ['grab', '🗑️ 쓰레기를 집게로 수거했어요'],
  detour: ['detour', '↪️ 식물을 피해 빙 돌아갔어요'], guide: ['talk', '🗣️ “이쪽 길로 가세요” 부드럽게 안내했어요'], light: ['dim', '💡 불빛을 줄이자고 제안했어요']
};
function stageHTML(sc) {
  return `<div class="gstage ${G.pos || ''}" id="gstage" data-fx=""><div class="gst-ctl" title="관제센터">🏢<small>관제센터</small></div><div class="gst-person">🧑‍🔬</div>
    <div class="gst-tgt">${sc.pic}</div><div class="gst-ring"></div><div class="gst-bot">${robotHTML(R())}</div><div class="gst-fxl"></div><div class="gst-cap" id="gcap">${G.cap || '로봇이 무엇을 할지 골라 주세요'}</div></div>`;
}
/* 행동 하나를 무대에서 실행 (위험 행동은 여기까지 오지 않아요: 실행 전에 공통 안전 규칙이 막아요) */
function playActs(acts, done) {
  const st0 = $('#gstage'); if (!st0 || !acts.length) { done && done(); return; }
  G.playing = true; document.querySelectorAll('.gopt,[data-act=gReplay]').forEach(b => b.disabled = true);
  const one = k => { if (k >= acts.length) { G.playing = false; done && done(); return; }
    const a = acts[k], fx = ACTFX[a] || ['go', find('acts', a).ic + ' ' + find('acts', a).n], el = $('#gstage'); if (!el) { G.playing = false; return; }
    el.dataset.fx = ''; void el.offsetWidth; el.dataset.fx = fx[0]; if (fx[0] === 'near') { G.pos = 'near'; el.classList.add('near'); }
    const cap = $('#gcap'); if (cap) cap.textContent = `${k + 1}. ${fx[1]}`; G.cap = fx[1]; SFX.play(fx[0] === 'call' || fx[0] === 'ask' ? 'boost' : 'pick');
    Life.timeout(() => one(k + 1), 1500); };
  one(0);
}
function sceneView() {
  const sc = D.scenes[G.cond];
  if (G.doneRule) { const r = G.doneRule;
    return `<div class="scene-guide"><div class="row" style="justify-content:space-between"><span class="lesson">${sc.ic} ${sc.t}</span><button class="btn white sm" data-act="gQuit">목록으로</button></div>${stageHTML(sc)}
    <div class="rulecard"><div class="rc-when">${sc.ic} ${D.conds.find(c => c.id === r.cond) ? D.conds.find(c => c.id === r.cond).n : sc.t}</div>${r.acts.map(a => `<i>→</i><div class="rc-act"><span>${find('acts', a).ic}</span>${find('acts', a).n}</div>`).join('')}</div>
    <p class="tip">✅ 저장했어요. 이 규칙은 3차시 실전 미션의 🤖 AI 자동 모드에서 그대로 쓰여요.</p>
    <div class="row center"><button class="btn green big" data-act="gReplay" ${G.playing ? 'disabled' : ''}>▶ 규칙대로 시험해 보기</button><button class="btn white" data-act="gStart" data-v="${r.cond}">✏️ 다시 만들기</button><button class="btn white" data-act="gQuit">다른 상황 ▶</button></div></div>`; }
  const q = sc.qs[G.qi];
  return `<div class="scene-guide"><div class="row" style="justify-content:space-between"><span class="lesson">${sc.ic} ${sc.t}</span><button class="btn white sm" data-act="gQuit">목록으로</button></div>
  ${stageHTML(sc)}
  ${G.msg ? `<div class="${G.msgBad ? 'warnbox' : 'ok'} gmsg">${G.msg}</div>` : ''}
  <p class="q big">${G.qi + 1}/${sc.qs.length}. ${q.q}</p>
  <div class="gopts">${q.o.map((o, i) => `<button class="gopt" data-act="gPick" data-v="${i}" ${G.playing ? 'disabled' : ''}>${o.t}</button>`).join('')}</div>
  ${G.acts.length ? `<p class="tip">지금까지: ${ruleSentence({ cond: G.cond, acts: G.acts })}</p>` : ''}</div>`;
}
A.gStart = c => { G = { cond: c, qi: 0, acts: [], msg: '', pos: '', cap: '' }; SFX.play('click'); Screens.lab.refresh(true); };
A.gQuit = () => { G = null; Screens.lab.refresh(true); };
A.gPick = v => {
  if (!G || G.playing || G.doneRule) return; const sc = D.scenes[G.cond], o = sc.qs[G.qi].o[+v], b = o.act ? find('acts', o.act) : null;
  if (b && b.unsafe) { const core = D.core.find(x => x.id === b.unsafe); G.msg = `🛡️ <b>공통 안전 규칙 “${core.n}”</b>이 실행 전에 막았어요. ${b.why} 다른 방법을 골라 봐요.`; G.msgBad = 1; G.cap = '🛡️ 위험한 행동은 실행하지 않아요'; SFX.play('warn'); Screens.lab.refresh(); const el = $('#gstage'); if (el) el.dataset.fx = 'shield'; return; }
  if (o.bad) { G.msg = `🤔 그렇게 하면… ${o.bad} 다시 생각해 봐요.`; G.msgBad = 1; G.cap = '🤔 결과가 좋지 않아요'; SFX.play('warn'); Screens.lab.refresh(); const el = $('#gstage'); if (el) el.dataset.fx = 'oops'; return; }
  const add = [o.act]; if (o.then && !G.acts.includes(o.then)) add.push(o.then);
  G.acts.push(...add); G.msg = '✅ ' + (o.show || '좋은 선택이에요!'); G.msgBad = 0;
  Screens.lab.refresh();
  playActs(add, () => {
    if (!G) return;
    if (G.qi + 1 < sc.qs.length) { G.qi++; G.msg = ''; return Screens.lab.refresh(); }
    // 모든 질문 끝 → 기존 규칙 데이터(cond → acts)로 저장 (같은 상황 규칙은 바꿔 써요)
    const rules = st().rules, i = rules.findIndex(r => r.cond === G.cond), rule = { cond: G.cond, acts: G.acts.slice(0, D.maxActs) };
    if (i >= 0) rules[i] = rule; else if (rules.length < D.maxRules) rules.push(rule); else { toast(`규칙은 ${D.maxRules}개까지예요. 자유 설계에서 하나를 지우고 다시 해요.`); G = null; return Screens.lab.refresh(); }
    Store.save(); SFX.play('ok'); G.doneRule = rule; G.msg = ''; G.cap = '🧠 새 행동 규칙 완성!'; G.pos = ''; Screens.lab.refresh();
  });
};
/* 저장된 규칙(st().rules)을 그대로 읽어 다시 실행해요 → 화면 연출이 실제 규칙과 연결돼요 */
A.gReplay = () => { if (!G || !G.doneRule || G.playing) return; const r = st().rules.find(x => x.cond === G.doneRule.cond); if (!r) return; G.pos = ''; G.cap = ''; Screens.lab.refresh(); const el = $('#gstage'); if (el) el.classList.remove('near');
  playActs(r.acts.filter(a => !find('acts', a).unsafe), () => { if (G) { G.cap = '✅ 규칙대로 끝까지 움직였어요!'; const c = $('#gcap'); if (c) c.textContent = G.cap; const b = $('[data-act=gReplay]'); if (b) b.disabled = false; SFX.play('ok'); } }); };
A.backTest = v => { closeModal(); testSel = v; A.labStep(4); };
A.labFree = v => { st().l2.free = v === '1'; Store.save(true); G = null; Screens.lab.refresh(true); };
A.actMove = v => { const [i, k, d] = v.split(':').map(Number), a = st().rules[i].acts, j = k + d; if (j < 0 || j >= a.length) return; [a[k], a[j]] = [a[j], a[k]]; selRule = i; Store.save(); SFX.play('click'); Screens.lab.refresh(); };

/* 어떻게 해요? — 단계별 그림 도움말 */
const HELP = [
  [['👆', '카드를 눌러 로봇이 맡을 일을 골라요'], ['🎬', '짧은 장면으로 하는 일을 확인해요'], ['▶', '다음을 눌러요']],
  [['✏️', '이름을 지어요'], ['🎨', '몸체 모양과 색을 골라요'], ['🛞', '이동 장치를 고르면 작은 시험 공간에서 움직여요']],
  [['📷', '센서 버튼을 눌러 덤불 뒤 산양을 찾아봐요'], ['✔', '센서를 2개까지 골라요'], ['⭐', '모르겠으면 추천받기를 눌러요']],
  [['🎬', '상황 카드를 눌러요'], ['👆', '로봇이 할 행동을 하나씩 골라요'], ['🛡️', '위험한 행동은 공통 안전 규칙이 막아요']],
  [['▶', '시험 시작을 눌러요'], ['🛠️', '실패하면 “고치기” 버튼을 눌러요'], ['🚀', '모두 통과하면 출동 준비 완료!']]];
A.labHelp = () => { const k = stepOf(st().l2.step), h = HELP[k];
  modal(`<h2>❓ 어떻게 해요? <small>STEP ${k + 1}. ${STEP5[k].n}</small></h2><div class="helpflow">${h.map(([ic, t], i) => `<div class="hstep" style="animation-delay:${i * .5}s"><span>${ic}</span><p>${t}</p></div>`).join('<i>→</i>')}</div><div class="row end"><button class="btn green" data-act="close">알겠어요</button></div>`); };

/* ---------- 행동 규칙 블록 ---------- */
function rulesEditor(lv) {
  const rules = st().rules; if (selRule >= rules.length) selRule = Math.max(0, rules.length - 1);
  const used = rules.map(r => r.cond);
  const selCond = rules[selRule] ? rules[selRule].cond : null, sc = selCond && D.scenes[selCond];
  const recActs = sc ? [...new Set(sc.qs.flatMap(q => q.o.filter(o => o.ok).map(o => o.act)))] : [];
  const acts = D.acts.slice().sort((a, b) => (recActs.includes(b.id) ? 1 : 0) - (recActs.includes(a.id) ? 1 : 0));
  return `<div class="row" style="justify-content:space-between"><h2>✏️ 내가 직접 규칙 만들기 <small>(${lv.rules}개 이상)</small></h2><button class="btn white sm" data-act="labFree" data-v="0">🧭 안내형으로 돌아가기</button></div>
  <div class="core"><b>🔒 모든 로봇 공통 안전 규칙</b> ${D.core.map(c => `<span class="badge">${c.ic} ${c.n}</span>`).join('')}<small>끌 수 없어요. 내 규칙이 이것과 부딪히면 로봇이 그 행동을 멈춰요.</small></div>
  <p class="tip">ℹ️ 진짜 인공지능이 아니라, 우리가 정한 <b>“만약 ~하면 → ~하기”</b> 규칙대로 움직이는 교육용 시뮬레이션이에요. 예) 만약 다친 동물을 발견하면 → 안전한 거리에서 멈추기 → 센서로 관찰하기 → 전문가에게 알리기</p>
  <div id="rules">${rules.map((r, i) => { const c = find('conds', r.cond);
    return `<div class="rule ${i === selRule ? 'sel' : ''}"><button class="blk if" data-act="ruleSel" data-v="${i}">만약 ${c.ic} ${c.n}</button><span class="arrow">→</span>
    ${r.acts.map((a, k) => { const b = find('acts', a); return `<span class="actw">${k ? `<button class="mv" data-act="actMove" data-v="${i}:${k}:-1" aria-label="앞으로">◀</button>` : ''}<button class="blk do ${b.unsafe ? 'bad' : ''}" data-act="actDel" data-v="${i}:${k}" aria-label="${b.n} 빼기">${k + 1}. ${b.ic} ${b.n} ✕</button>${k < r.acts.length - 1 ? `<button class="mv" data-act="actMove" data-v="${i}:${k}:1" aria-label="뒤로">▶</button>` : ''}</span>${k < r.acts.length - 1 ? '<span class="arrow">→</span>' : ''}`; }).join('')}
    ${r.acts.length < D.maxActs ? `<button class="blk addhere ${i === selRule ? 'on' : ''}" data-act="ruleSel" data-v="${i}">＋ ${i === selRule ? '여기에 행동 붙이기' : '행동'}</button>` : ''}<button class="blk" data-act="ruleDel" data-v="${i}" aria-label="규칙 지우기">🗑️</button>
    <div class="rsent">📖 ${ruleSentence(r)}</div></div>`; }).join('') || '<p class="tip">아래에서 조건 블록을 눌러 첫 규칙을 만들어요.</p>'}</div>
  <p class="q">조건 블록 <small>(눌러서 새 규칙 · 최대 ${D.maxRules}개)</small></p>
  <div class="palette">${D.conds.map(c => `<button class="blk if" data-act="ruleAdd" data-v="${c.id}" ${used.includes(c.id) || rules.length >= D.maxRules ? 'disabled' : ''}>${c.ic} ${c.n}</button>`).join('')}</div>
  <p class="q">행동 블록 <small>${rules.length ? `(선택한 규칙 ${selRule + 1}번에 붙어요 · 최대 ${D.maxActs}개)` : ''}</small></p>
  <div class="palette">${acts.map(a => `<button class="blk do ${recActs.includes(a.id) ? 'recb' : ''} ${a.unsafe ? 'warnb' : ''}" data-act="actAdd" data-v="${a.id}" ${!rules.length ? 'disabled' : ''}>${recActs.includes(a.id) ? '⭐ ' : ''}${a.ic} ${a.n}</button>`).join('')}</div>
  <p class="tip">💡 “다친 동물”과 “판단하기 어려우면” 규칙은 성능 시험에서 꼭 확인해요.</p>`;
}

/* ---------- 성능 시험장 ---------- */
function testsView(lv) {
  if (!testSel || !TESTS.some(t => t.id === testSel)) testSel = lv.tests[0];
  const t = TESTS.find(x => x.id === testSel), res = st().tests[testSel];
  const tag = id => V.testPass(st(), id) ? '✅' : st().tests[id] && !V.testValid(st(), id) ? '🔄' : '⬜';
  return `<h2>로봇이 잘 움직이는지 확인하기 <small class="term">(성능 시험)</small></h2><p class="sub">⭐ 표시는 이번 수업의 필수 시험이에요. 고친 부분과 관련된 시험만 다시 하면 돼요.</p>
  <div class="tlist">${TESTS.map(x => { const r = st().tests[x.id], need = lv.tests.includes(x.id); return `<button class="tbtn ${x.id === testSel ? 'on' : ''}" data-act="testSel" data-v="${x.id}">${need ? '⭐' : ''}${x.ic} ${x.n} <small class="term">(${x.w})</small><small>${tag(x.id)} ${!r ? '아직 안 함' : !V.testValid(st(), x.id) ? '부품·규칙이 바뀜 · 다시 시험' : x.id === 'rule' ? (r.ok ? '통과 ' + stars(r.star) : '다시 설계') : stars(r.star)}</small></button>`; }).join('')}
  <button class="tbtn course ${V.testPass(st(), 'course') ? 'ok' : ''}" data-act="go" data-v="course">${lv.course ? '⭐' : ''}🕹️ 로봇 최종 도전 <small class="term">(종합 시험장)</small><small>${tag('course')} ${st().tests.course ? (V.testValid(st(), 'course') ? (st().tests.course.ok ? '통과' : '다시 도전') : '다시 시험') : lv.course ? '필수 · 2~3분' : '선택'}</small></button></div>
  <div class="arena"><canvas id="arena" width="900" height="300"></canvas></div>
  <div class="row"><button class="btn green" data-act="testRun" ${running ? 'disabled' : ''}>▶ ${t.n} 시험 시작</button>
  ${res && !res.ok && testSel === 'rule' ? `<button class="btn pink" data-act="fixRule">🛠️ 해당 규칙 고치기</button>` : ''}
  ${res && testSel === 'sensor' && res.star < 3 ? `<button class="btn pink" data-act="fixGo" data-v="sensor">🛠️ 센서 다시 고르기</button>` : ''}
  ${res && t.terr && res.star < 3 ? `<button class="btn pink" data-act="fixGo" data-v="move">🛠️ 이동 방법 다시 고르기</button>` : ''}</div>
  ${res ? `<div class="sum3">${sum3(testSel, res)}</div>` : ''}
  <div class="log" id="tlog" aria-live="polite">${res ? `<details><summary>🔎 자세히 보기 (실행 기록)</summary>${(res.trace ? traceHTML(res.trace) : '') + res.notes.map(n => `<p>${n}</p>`).join('')}</details>` : '<p>시험 시작을 누르면 로봇이 움직여요.</p>'}${res && res.hist && res.hist.length > 1 ? `<p>📈 시험 기록: ${res.hist.map(h => '★' + h).join(' → ')}</p>` : ''}</div>`;
}
/* 감지 정보 · 판단 규칙 · 실제 행동을 나눠 보여 주기 */
/* 시험 결과를 잘한 점 · 어려웠던 점 · 이렇게 고쳐요 세 줄로 */
function sum3(id, res) {
  const m = find('moves', R().move) || { n: '이동 장치', star: {} }, good = [], hard = [], fix = [];
  if (['flat', 'rock', 'mud'].includes(id)) { const nm = { flat: '매끄러운 길', rock: '바위 길', mud: '진흙길' }[id], best = D.moves.filter(x => x.star[id] === 3).map(x => x.n === '궤도' ? '무한궤도' : x.n);
    if (res.star >= 3) good.push(`${m.n === '궤도' ? '무한궤도' : m.n}가 ${nm}을 잘 지나갔어요.`); else { hard.push(`${m.n === '궤도' ? '무한궤도' : m.n}는 ${nm}에서 느렸어요.`); fix.push(`${best.join('·')} 로봇으로 바꾸면 ${nm}을 더 잘 지나갈 수 있어요.`); } }
  if (id === 'sensor') { if (res.star >= 2) good.push('센서로 숨은 대상을 찾았어요.'); if (res.star < 3) { hard.push('찾지 못한 대상이 있어요.'); fix.push('찾고 싶은 것에 맞는 센서를 골라 봐요. 모든 것을 찾는 로봇은 없어요.'); } }
  if (id === 'rule') { if (res.ok) good.push('로봇이 배운 대로 안전하게 행동했어요.');
    else { const r = st().rules; if (!r.some(x => x.cond === 'injured' && (x.acts.includes('expert') || x.acts.includes('human')))) { hard.push('다친 동물을 발견했지만 누구에게 알려야 하는지 배우지 않았어요.'); fix.push('“다친 산양” 상황을 다시 배워요.'); }
      if (!r.some(x => x.cond === 'unsure' && (x.acts.includes('stop') || x.acts.includes('ask')))) { hard.push('모르는 것을 만났을 때 어떻게 할지 배우지 않았어요.'); fix.push('“처음 보는 물체” 상황을 배워요.'); }
      if (V.unsafeRules(st()).length) { hard.push('위험한 행동이 들어 있어요.'); fix.push('위험한 행동을 빼거나 안전한 행동으로 바꿔요.'); } } }
  const box = (c, t, a) => a.length ? `<div class="${c}"><b>${t}</b>${a.map(x => `<p>${x}</p>`).join('')}</div>` : '';
  return box('ok', '👍 잘한 점', good) + box('warnbox', '😓 어려웠던 점', hard) + box('infobox', '🛠️ 이렇게 고쳐요', fix);
}
A.fixGo = v => { if (v === 'sensor') { st().l2.sub = 'sensor'; A.labStep(2); } else A.labStep(1); };
A.fixRule = () => { const r = st().rules, need = !r.some(x => x.cond === 'injured' && (x.acts.includes('expert') || x.acts.includes('human'))) ? 'injured' : !r.some(x => x.cond === 'unsure' && (x.acts.includes('stop') || x.acts.includes('ask'))) ? 'unsure' : null;
  st().l2.free = false; A.labStep(3); if (need) A.gStart(need); };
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
  return `<h2>로봇 고치기 <small class="term">(분석·재설계)</small></h2><p class="sub">빠르기보다 <b>임무에 맞는지, 안전한지, 생명을 지키는지</b>를 봐요.</p>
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
const TOOLFX = { trash: '🗑️ 집게 작동!', record: '📍 기록 장치 켜짐!', alarm: '🚨 경보 준비!', light: '💡 불빛 조절!', speaker: '🔊 안내 방송!', aid: '🩹 구급 상자 준비!', sample: '🧪 시료 채집!', drone: '🛸 드론 출발!' };
function pickAnim(part) { snapPart = part; SFX.play('snap');
  Life.timeout(() => { const rb = $('.rb'), w = rb && rb.closest('.labbg'); if (!w) return; const r = rb.getBoundingClientRect(), wr = w.getBoundingClientRect(), x = r.left - wr.left + r.width / 2, y = r.top - wr.top + r.height * .45;
    Fx.burst(w, x, y, 'spark', 12); const nm = (D.funcs.find(f => f.id === part) && (TOOLFX[part] || '🛠️ ' + D.funcs.find(f => f.id === part).n + ' 장착!')) || (D.sensors.find(f => f.id === part) && '👀 ' + D.sensors.find(f => f.id === part).n + ' 장착!') || (D.moves.find(f => f.id === part) && '🛞 ' + D.moves.find(f => f.id === part).n + '(으)로 바꿨어요!') || '✨ 몸체 변경!'; Fx.float(w, x, y - 40, nm, 'good'); }, 30);
  Life.timeout(() => { snapPart = ''; }, 700); }
Object.assign(A, {
  labStep: v => { G = null; const s = st().l2, n = clamp(+v, 0, 6); if (n > s.step + 1 && !valid.slice(0, n).every(f => f())) { toast('앞 단계를 먼저 마쳐요'); return; } s.step = n; Store.save(true); running = false; Life.clear(); Screens.lab.refresh(true); },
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
  actAdd: v => { const r = st().rules[selRule]; if (!r) return; const ab = find('acts', v); if (ab.unsafe) { const core = D.core.find(x => x.id === ab.unsafe); modal(`<h2>🛡️ 위험한 행동이에요</h2><p class="warnbox">“${ab.n}” — ${ab.why}</p><p>공통 안전 규칙 “${core.n}” 때문에 로봇은 이 행동을 하지 않아요. 이 행동이 들어 있으면 로봇을 출동시킬 수 없어요.</p><div class="row end"><button class="btn green" data-act="close">다른 행동 고르기</button></div>`); SFX.play('warn'); return; } if (r.acts.length >= D.maxActs) { toast(`행동은 ${D.maxActs}개까지 이어 붙일 수 있어요`); return; } if (r.acts.includes(v)) return; r.acts.push(v); SFX.play('snap'); Store.save(); Screens.lab.refresh(); },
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
    root.innerHTML = `<div class="head"><div><span class="lesson">2차시 · DMZ AI 로봇 연구소</span><h1 class="title">AI 로봇 연구소</h1><p class="sub">STEP ${stepOf(s) + 1}/5 · ${STEP5[stepOf(s)].n}</p></div></div>
    <div class="step5">${STEP5.map((x, k) => { const cur = stepOf(s) === k, ok = x.at.every(i => valid[i]()) && stepOf(s) > k; return `<button class="s5 ${cur ? 'on' : ''} ${ok ? 'ok' : ''}" data-act="labStep" data-v="${x.at[0]}"><b>${ok ? '✔' : 'STEP ' + (k + 1)}</b><span>${x.ic} ${x.n}</span></button>`; }).join('')}<button class="btn white sm helpb" data-act="labHelp">❓ 어떻게 해요?</button></div>
    ${stepOf(s) === 4 ? `<div class="subtabs">${[[4, '🧪 시험하기'], [5, '🛠️ 로봇 고치기'], [6, '🚀 출동 준비 완료']].map(([i, n]) => `<button class="chip ${s === i ? 'on' : ''}" data-act="labStep" data-v="${i}">${n}</button>`).join('')}</div>` : ''}
    <div class="labg">${stage()}<div class="panel">${body()}
    ${s >= 1 && s <= 3 && Object.keys(st().tests).length ? `<div class="row end"><button class="btn white sm" data-act="backTest" data-v="${s === 1 ? 'flat' : s === 2 ? 'sensor' : 'rule'}">🧪 고친 뒤 관련 시험으로 돌아가기</button></div>` : ''}
    ${s < 6 ? `<div class="nav"><button class="btn white" data-act="labPrev" ${s === 0 ? 'disabled' : ''}>◀ 이전</button><button class="btn green" id="lnext" data-act="labNext" ${valid[s]() ? '' : 'disabled'}>${s === 5 ? '등록하러 가기 ▶' : '다음 ▶'}</button></div>` : ''}</div></div>`;
    if (s === 4) arenaDraw(null);
    if (top) scrollTo(0, 0);
  },
  leave() { running = false; }
};
})();
