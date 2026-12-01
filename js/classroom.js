/* 학급 공동 수호 작전 · 전자칠판 보드 · 엔딩 · 인증서 · 마무리 — 만든 이: 민석쌤 */
(function () {
const C = window.DMZ_CONFIG;
const st = () => Store.st;

/* ---------- 학급 데이터 모으기 ---------- */
const ClassData = window.ClassData = {
  server: {},
  cached(cls) {
    if (Sync.mode === 'server') return this.server[cls] || {};
    const m = {}; Store.listLocalStudents(cls).forEach(s => { if (!s.demo) m[s.no] = summary(s); });
    Object.values(Klass.subs(cls)).forEach(s => { m[s.no] = s; });
    return m;
  },
  async load(cls) {
    if (Sync.mode !== 'server') return this.cached(cls);
    const data = await Sync.overview(cls);
    if (data) { const m = {}; data.forEach(r => m[r.no] = Object.assign({ cls }, r.summary || {}, { no: r.no, nick: r.nick, submitted: r.submitted, classP: r.classp, classL: r.classl, level: r.level })); this.server[cls] = m; }
    return this.server[cls] || {};
  }
};

/* ---------- 공동 목표 계산 ----------
   · 목표 = 필요한 참여 인원 × 학생 1명의 필수 점수(3 + 필수 미션 수)
   · 필요한 참여 인원 = (반 인원 − 결석) × 참여율 목표
   · 학생 1명이 학급 게이지에 더하는 추가 점수는 최대 2점 → 몇 명만으로는 목표에 못 닿아요
   · 모든 필요 인원이 필수 활동만 마쳐도 게이지가 정확히 100%가 돼요 */
function progress(cls, list) {
  const set = Klass.settings(cls), lv = Klass.level(cls), lkey = Klass.lkey(cls), absent = (set.absent || []).map(Number);
  const size = Math.max(1, +set.size || 1), eff = Math.max(1, size - absent.filter(n => n >= 1 && n <= size).length), needed = Math.max(1, Math.ceil(eff * set.part / 100));
  // 지금 학급의 1번~학급 인원 번호만, 결석·시연 제외, 같은 번호는 가장 최근 기록 하나만 집계해요
  const byNo = {};
  Object.values(list || {}).forEach(s => { const no = +s.no; if (!s || s.demo || (s.cls != null && +s.cls !== +cls) || !(no >= 1 && no <= size) || absent.includes(no)) return;
    const prev = byNo[no]; if (!prev || (s.ver || 0) > (prev.ver || 0) || ((s.ver || 0) === (prev.ver || 0) && (s.updated || 0) > (prev.updated || 0))) byNo[no] = s; });
  const members = Object.values(byNo);
  const reqOk = s => { const r = D.roles[s.role]; return !!r && r.missions.slice(0, lv.req).every(id => s.missions && s.missions[id] && s.missions[id].ok); };
  const full = s => s.submitted && s.stage && s.stage.l1 && s.stage.l2 && s.stage.l3 && s.level === lkey && reqOk(s);   // 이전 수업 설정으로 만든 기록은 새 기준으로 다시 저장될 때까지 기다려요
  const done = members.filter(full), coreEach = 3 + lv.req;
  const cap = v => clamp(+v || 0, 0, coreEach + 2), peace = done.reduce((a, s) => a + cap(s.classP), 0), life = done.reduce((a, s) => a + cap(s.classL), 0);
  const goalP = needed * coreEach, goalL = needed * coreEach;
  const roles = Object.fromEntries(Object.keys(D.roles).map(k => { const as = members.filter(s => s.role === k).length, need = as ? Math.max(1, Math.ceil(as * set.part / 100)) : 0, d = done.filter(s => s.role === k).length;
    const cover = !as && (set.cover || {})[k];   // 빈 역할: 교사가 대체 활동(공동 활동)을 확인하면 채워져요
    return [k, { assigned: as, need, done: d, cover: !!cover, ok: as ? d >= need : !!cover, ratio: as ? Math.min(1, d / need) : cover ? 1 : 0 }]; }));
  const empty = Object.keys(roles).filter(k => !roles[k].assigned && !roles[k].cover);
  const rolesOk = Object.values(roles).every(r => r.ok);   // 네 역할 모두 최소한의 기여가 있어야 해요
  const recent = members.flatMap(s => Object.entries(s.missions || {}).filter(([, m]) => m.ok && m.at).map(([id, m]) => ({ nick: s.nick, id, at: m.at }))).sort((a, b) => b.at - a.at).slice(0, 5);
  const complete = done.length >= needed && peace >= goalP && life >= goalL && rolesOk;
  return { set, lv, size, eff, needed, members, done, peace, life, goalP, goalL, roles, empty, rolesOk, recent, complete, coreEach };
}
window.classProgress = progress;

/* 학급 공동 지도: 역할마다 다른 곳이 되살아나요 */
function scene(pr) {
  const rp = Math.min(1, pr.peace / pr.goalP), rl = Math.min(1, pr.life / pr.goalL), R = k => pr.roles[k].ratio;
  const on = (r, t) => r >= t ? 'it on' : 'it';
  const spr = (a, x, y, s, show) => `<span class="it ${show ? 'on' : ''}" style="position:absolute;left:${x}%;top:${y}%;transform:translate(-50%,-100%)">${aniHTML(D.dex.find(d => d.a === a), s)}</span>`;
  const before = Assets.get('restoreBefore'), after = Assets.get('restoreAfter');
  const prop = (k, x, y, s, show) => `<span class="it ${show ? 'on' : ''}" style="position:absolute;left:${x}%;top:${y}%;transform:translate(-50%,-100%)">${propHTML(k, s)}</span>`;
  const emo = (t, x, y, sz, show) => `<span class="it ${show ? 'on' : ''}" style="position:absolute;left:${x}%;top:${y}%;font-size:${sz}px;transform:translate(-50%,-100%)">${t}</span>`;
  const avg = ['life', 'eco', 'safety', 'peace'].reduce((a, k) => a + R(k), 0) / 4;
  // 배경은 학급 전체 진행만큼 바뀌고, 역할마다 생물·시설이 따로 레이어로 나타나요
  if (before && after) return `<img src="${before.src}" alt="" class="sc-img"><img src="${after.src}" alt="회복된 DMZ" class="sc-img" style="opacity:${Math.min(1, (avg + (rp + rl) / 2) / 2)}">
    <div class="sc-river ${R('eco') >= .5 ? 'on' : ''}"></div>
    ${[[10, 66, .2], [28, 60, .4], [86, 64, .6], [64, 58, .8]].map(([x, y, t]) => emo('🌳', x, y, 40, R('eco') >= t)).join('')}${[[34, 92, .3], [52, 96, .6], [80, 94, .9]].map(([x, y, t]) => emo('🌼', x, y, 26, R('eco') >= t)).join('')}
    ${spr(0, 44, 90, 62, R('life') >= .34)}${spr(1, 84, 56, 56, R('life') >= .67)}${spr(3, 30, 97, 48, R('life') >= 1)}${spr(12, 60, 95, 38, R('eco') >= 1)}
    ${prop('deck', 70, 97, 76, R('safety') >= .5)}${prop('sign', 40, 82, 56, R('safety') >= 1)}
    ${prop('tent', 16, 74, 96, R('peace') >= .5)}${emo('🕊️', 40, 22, 34, R('peace') >= .7)}${emo('🕊️', 56, 16, 30, R('peace') >= 1)}${emo('🗺️ 공동 생태 지도 완성', 20, 40, 16, R('peace') >= 1).replace('class="it', 'class="it tagmap')}`;
  const trees = [[90, 300, .1], [170, 280, .25], [620, 290, .35], [700, 270, .5], [260, 300, .6], [540, 305, .7], [740, 300, .8], [40, 280, .9]];
  return `<svg viewBox="0 0 800 460" role="img" aria-label="우리 반 공동 지도. 역할마다 되살아나는 곳이 달라요">
  <defs><linearGradient id="ps" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3f4"/><stop offset="1" stop-color="#e5f7ff"/></linearGradient></defs>
  <rect width="800" height="460" fill="url(#ps)"/><circle cx="680" cy="70" r="${30 + 20 * rp}" fill="#ffd84d" opacity="${.5 + .5 * rp}"/>
  <g class="${on(R('peace'), 1)}">${['#ff8fa8', '#ffd84d', '#8fd67a', '#8fd0fa'].map((c, i) => `<path d="M${120 + i * 20} 300 A${280 - i * 20} ${230 - i * 20} 0 0 1 ${680 - i * 20} 300" fill="none" stroke="${c}" stroke-width="14"/>`).join('')}</g>
  <path d="M0 230 L120 150 L230 210 L340 140 L470 220 L600 150 L800 220 V460 H0Z" fill="#b9a982"/><path d="M0 230 L120 150 L230 210 L340 140 L470 220 L600 150 L800 220 V460 H0Z" fill="#5fa863" opacity="${Math.max(rl * .6, R('life'))}"/>
  <path d="M0 290 Q200 250 400 290 T800 280 V460 H0Z" fill="#d8c79c"/><path d="M0 290 Q200 250 400 290 T800 280 V460 H0Z" fill="#8fd67a" opacity="${Math.max(rl * .6, R('eco'))}"/>
  <path d="M-10 390 C150 360 260 430 420 400 S650 360 810 390" stroke="#9db9c0" stroke-width="30" fill="none"/><path d="M-10 390 C150 360 260 430 420 400 S650 360 810 390" stroke="#4fb6e3" stroke-width="30" fill="none" opacity="${R('eco')}"/>
  ${Array.from({ length: 6 }, (_, k) => `<g class="${on(R('eco'), (k + 1) / 6)}"><circle cx="${60 + k * 120}" cy="350" r="9" fill="${k % 2 ? '#ff8fa8' : '#fff27a'}" stroke="#1e4a2c" stroke-width="2"/></g>`).join('')}
  ${trees.map(([x, y, t]) => `<g class="${on(R('eco'), t)}"><rect x="${x - 5}" y="${y}" width="10" height="20" fill="#7a5230"/><path d="M${x - 26} ${y + 4} L${x} ${y - 44} L${x + 26} ${y + 4}Z" fill="#2f8a45" stroke="#1e4a2c" stroke-width="3"/></g>`).join('')}
  <g class="${on(R('safety'), .5)}"><rect x="455" y="300" width="70" height="14" fill="#b07a43" stroke="#1e4a2c" stroke-width="2"/><rect x="460" y="314" width="6" height="24" fill="#7a5230"/><rect x="514" y="314" width="6" height="24" fill="#7a5230"/><text x="490" y="296" text-anchor="middle" font-size="13" font-family="Jua" fill="#1e4a2c">관찰 데크</text></g>
  <g class="${on(R('safety'), 1)}"><rect x="330" y="290" width="6" height="40" fill="#7a5230"/><rect x="306" y="270" width="54" height="26" rx="4" fill="#fff" stroke="#1e4a2c" stroke-width="2"/><text x="333" y="288" text-anchor="middle" font-size="12" font-family="Jua" fill="#1e4a2c">조용히!</text></g>
  <g class="${on(R('peace'), .5)}"><path d="M600 260 l40 -40 l40 40z" fill="#fff" stroke="#1e4a2c" stroke-width="3"/><rect x="606" y="260" width="68" height="36" fill="#fffbe0" stroke="#1e4a2c" stroke-width="3"/><text x="640" y="284" text-anchor="middle" font-size="11" font-family="Jua" fill="#1e4a2c">공동 조사소</text></g>
  ${[[150, 90, .3], [380, 70, .6], [520, 120, .85]].map(([x, y, t]) => `<g class="${on(rp, t)}"><text x="${x}" y="${y}" font-size="38">🕊️</text></g>`).join('')}
  </svg>${spr(0, 40, 92, 64, R('life') >= .34 || rl >= .45)}${spr(0, 50, 94, 54, R('life') >= .67)}${spr(1, 76, 62, 60, R('life') >= 1)}${spr(3, 25, 96, 50, R('eco') >= .5)}${spr(12, 60, 92, 40, R('eco') >= 1)}${spr(5, 12, 72, 56, rl >= .6)}${spr(4, 88, 72, 50, rl >= .9)}`;
}
const gauge = (ic, n, v, max, col, txt) => `<div class="gauge"><div class="gl"><span>${ic} ${n}</span><span>${txt || v + ' / ' + max}</span></div><div class="bar"><div class="fill" style="width:${Math.min(100, v / max * 100)}%;background:${col}"></div></div></div>`;
function rolesHTML(pr) { return `<div class="roles">${Object.entries(D.roles).map(([k, r]) => { const x = pr.roles[k]; return `<div class="rolec ${x.ok ? 'done' : ''}">${r.ic} <b class="jua">${r.n}</b><div class="mini-bar"><b style="width:${x.ratio * 100}%"></b></div><small>${x.assigned ? `완료 ${x.done}/${x.need}명 (배정 ${x.assigned}명)` : x.cover ? '선생님이 공동 활동을 확인했어요' : '⚠️ 맡은 친구가 없어요 (선생님께 알려요)'} ${x.ok ? '✅' : ''}</small></div>`; }).join('')}</div>`; }
window.uiGauge = gauge; window.classScene = scene; window.rolesHTML = rolesHTML;

A.projHelp = () => modal(`<h2>❓ 우리 반 DMZ는 어떻게 봐요?</h2><div class="helpflow"><div class="hstep"><span>📮</span><p>친구들이 제출한 미션 결과가 모여요</p></div><i>→</i><div class="hstep"><span>🧩</span><p>4가지 역할(생명·생태·안전·평화)이 모두 채워져야 해요</p></div><i>→</i><div class="hstep"><span>🌄</span><p>목표를 이루면 DMZ 풍경이 바뀌어요</p></div></div><p class="tip">💡 점수 경쟁이 아니라 우리 반이 함께 이루는 목표예요.</p><div class="row end"><button class="btn green" data-act="close">알겠어요</button></div>`);
Screens.project = {
  async render(root) {
    Assets.prefetch(['restoreBefore', 'restoreAfter', 'ending']);
    const s = st(); root.innerHTML = '<p>우리 반 기록을 불러오는 중…</p>';
    const draw = async () => {
      const list = s.demo ? { [s.no]: summary(s) } : await ClassData.load(s.cls); if (location.hash.slice(1) !== 'project') return;
      const pr = progress(s.cls, list);
      root.innerHTML = `<div class="head"><div><span class="lesson"><button class="btn white sm" data-act="projHelp" style="float:right">❓ 어떻게 해요?</button>3차시 · 학급 공동 수호 작전</span><h1 class="title">${s.demo ? '시연' : s.cls + '반'}이 함께 지키는 DMZ</h1><p class="sub">순위는 없어요. 서로 다른 임무의 로봇이 모여야 DMZ가 다시 살아나요.</p></div>${Sync.mode === 'server' ? '<span class="badge">🟢 8초마다 새로 고침</span>' : ''}</div>
      ${pr.complete ? '<div class="done-banner">🎉 “우리 반이 지킨 DMZ” 완성! 네 임무가 모두 힘을 합쳤어요! <button class="btn white sm" data-act="ending">엔딩 보기</button></div>' : ''}
      ${Sync.mode !== 'server' ? `<div class="infobox">💾 <b>기기 저장 모드</b>: 이 기기에 모인 결과만 보여요. 실시간 연동이 아니에요. 제출한 뒤 <b>결과 코드</b>를 선생님께 보내면 전자칠판에서 우리 반 결과가 모여요.</div>` : ''}
      <div class="proj"><div class="scene">${scene(pr)}</div>
      <div class="panel">${gauge('🕊️', '평화 게이지', pr.peace, pr.goalP, '#8fd0fa')}${gauge('🌱', '생명 게이지', pr.life, pr.goalL, '#7ccf6a')}
      ${gauge('🙋', '필수 활동 완료', pr.done.length, pr.needed, '#ffd84d', `${pr.done.length}/${pr.needed}명 (참여 ${pr.members.length}명)`)}
      <h3 class="jua" style="margin:12px 0 6px">임무별 공동 미션</h3>${rolesHTML(pr)}
      <div style="margin-top:12px">${s.submittedVer ? `<p class="ok">📮 내 결과가 제출되었어요 (${D.roles[s.role] ? D.roles[s.role].n : ''}).</p>` : `<p class="infobox">아직 제출하지 않았어요. 관제센터에서 필수 활동을 마치고 제출해요.</p>`}
      ${Sync.mode !== 'server' && s.submittedVer ? `<label class="l">내 결과 코드</label><div class="code">${esc(Submit.code(s))}</div><button class="btn blue sm" data-act="copyCode">📋 결과 코드 복사</button>` : ''}
      <div class="row end"><button class="btn white" data-act="go" data-v="control">관제센터</button><button class="btn" data-act="go" data-v="end">마무리 ▶</button></div></div></div></div>`;
      Screens.project.pr = pr;
    };
    await draw();
    if (Sync.mode === 'server') Life.interval(() => { if (!$('#modal').innerHTML) draw(); }, 8000);
  }
};
A.copyCode = () => { const t = Submit.code(st()); try { navigator.clipboard.writeText(t).then(() => toast('📋 결과 코드를 복사했어요. 선생님께 보내요!'), () => toast('복사가 막혀 있어요. 코드를 길게 눌러 복사해요.')); } catch (e) { toast('복사가 막혀 있어요.'); } };

/* ---------- 전자칠판 보드 (교사) ---------- */
let boardCls = null;
Screens.board = {
  async render(root) {
    Assets.prefetch(['restoreBefore', 'restoreAfter', 'ending']);
    if (!(await window.teacherGate(root))) return;
    boardCls = (window.teacherCls && window.teacherCls()) || boardCls || C.CLASSES[0]; document.body.classList.add('boardv');
    const draw = async () => {
      const list = await window.teacherList(boardCls); if (location.hash.slice(1) !== 'board') return;
      const pr = progress(boardCls, list);
      root.innerHTML = `<div class="board"><div class="bhead"><h1 class="title">🕊️ ${boardCls}반 DMZ 공동 수호 작전</h1><div class="row">${C.CLASSES.map(n => `<button class="chip ${n === boardCls ? 'on' : ''}" data-act="boardCls" data-v="${n}">${n}반</button>`).join('')}<button class="btn white sm" data-act="tFull">⛶ 전체 화면</button><button class="btn white sm" data-act="go" data-v="teacher">◀ 대시보드</button></div></div>
      <div class="bgrid"><div class="scene">${scene(pr)}</div><div class="panel">
        <div class="kpis"><div class="kpi"><small>참여 인원</small><b>${pr.members.length}/${pr.eff}</b><small>결석 ${pr.size - pr.eff}명 제외</small></div><div class="kpi"><small>필수 활동 완료</small><b>${pr.done.length}/${pr.needed}</b></div></div>
        ${gauge('🕊️', '평화 게이지', pr.peace, pr.goalP, '#8fd0fa')}${gauge('🌱', '생명 게이지', pr.life, pr.goalL, '#7ccf6a')}${rolesHTML(pr)}
        <h3 class="jua">📣 최근 완료된 미션</h3><ul class="list">${pr.recent.map(r => `<li>${esc(r.nick)} · ${find('missions', r.id).ic} ${find('missions', r.id).n}</li>`).join('') || '<li>아직 없어요</li>'}</ul>
        <div class="${pr.complete ? 'done-banner' : 'infobox'}">${pr.complete ? '🎉 공동 목표 달성! <button class="btn white sm" data-act="ending">엔딩 보기</button> <button class="btn white sm" data-act="go" data-v="cert">인증서</button>' : `공동 목표까지: ${[pr.done.length < pr.needed && `필수 완료 ${pr.needed - pr.done.length}명`, pr.peace < pr.goalP && `평화 ${pr.goalP - pr.peace}`, pr.life < pr.goalL && `생명 ${pr.goalL - pr.life}`, !pr.rolesOk && '임무별 완료'].filter(Boolean).join(' · ')}`}</div></div></div></div>`;
      Screens.board.pr = pr; Screens.board.list = list;
    };
    await draw(); Life.interval(() => { if (!$('#modal').innerHTML && !$('.ending')) draw(); }, Sync.mode === 'server' ? 8000 : 20000);
  }
};
A.boardCls = v => { boardCls = +v; if (window.setTeacherCls) window.setTeacherCls(+v); render(); };

/* ---------- 엔딩 연출 ---------- */
A.ending = () => {
  A.endClose();
  const onBoard = location.hash.slice(1) === 'board', cls = onBoard ? boardCls : st().cls;
  const list = onBoard ? Screens.board.list : ClassData.cached(cls), pr = progress(cls, list || {});
  const robots = pr.done.filter(s => s.robot && s.robot.move), promises = pr.done.map(s => s.promise && `“${esc(s.promise)}” — ${esc(s.nick)}`).filter(Boolean).slice(0, 8);
  const R = r => Object.assign({}, pr, { peace: pr.goalP * r, life: pr.goalL * r, roles: Object.fromEntries(Object.keys(pr.roles).map(k => [k, Object.assign({}, pr.roles[k], { ratio: r })])) });
  const endImg = Assets.get('ending');
  const el = document.createElement('div'); el.className = 'ending'; el.innerHTML = `<div class="end-stage"><div class="end-vis"><div class="scene" id="endScene">${scene(R(0))}</div>
    ${endImg ? `<img class="end-final" id="endFinal" src="${endImg.src}" alt="">` : ''}</div>
    <div class="end-text" id="endText"><h2>메마른 DMZ…</h2><p class="note">우리가 꿈꾸는 미래의 <b>가상 DMZ</b>예요. 실제로 복원되었다는 뜻이 아니에요.</p></div><div class="end-robots" id="endRobots"></div>
    <div class="end-btns"><button class="btn white sm" data-act="endSkip" id="endSkipB">건너뛰기 ⏭</button><button class="btn white sm" data-act="endClose">닫기 ✕</button></div></div>`;
  document.body.appendChild(el); SFX.play('ok');
  const gen = (A.ending.gen = (A.ending.gen || 0) + 1), T = (f, ms) => Life.timeout(() => { if (A.ending.gen === gen && document.body.contains(el)) f(); }, ms);
  // 로봇은 완료한 모든 학생 것을 6대씩 차례로 보여 줘요
  const parade = (ms) => { const per = 6, pages = Math.max(1, Math.ceil(robots.length / per)), each = Math.max(700, Math.min(1600, ms / pages));
    for (let p = 0; p < pages; p++) T(() => { const e = $('#endRobots'); if (e) e.innerHTML = robots.slice(p * per, p * per + per).map(s => `<div class="er">${robotHTML(s.robot)}<small><b>${esc(s.robot.name || '이름 없는 로봇')}</b><br>${D.roles[s.role] ? D.roles[s.role].ic + ' ' + D.roles[s.role].n : ''}</small></div>`).join('') + (pages > 1 ? `<small class="erpage">${p + 1}/${pages}</small>` : ''); }, p * each);
    return pages * each; };
  const last = () => { if (!document.body.contains(el)) return; $('#endScene').innerHTML = scene(R(1)); const f = $('#endFinal'); if (f) f.classList.add('on'); $('#endRobots').innerHTML = '';
    $('#endText').innerHTML = `<h2>🎉 ${cls}반 DMZ 공동 수호 작전 성공!</h2><h3>🤝 우리들의 평화 실천 약속</h3>${promises.map(p => `<p>${p}</p>`).join('') || '<p>“서로 존중하고 생명을 아끼겠습니다.”</p>'}<p class="note">우리가 꿈꾸는 미래의 가상 DMZ예요.</p>
    <div class="row center"><button class="btn green" data-act="endCert">📜 우리 반 DMZ 수호 인증서</button>${onBoard || !Store.st ? '' : '<button class="btn blue" data-act="endReflect">🪞 성찰하러 가기</button>'}<button class="btn white" data-act="ending">🔁 다시 보기</button></div>`; const sk = $('#endSkipB'); if (sk) sk.remove(); };
  A.endSkip = () => { A.ending.gen++; last(); };
  let t = 2200;
  T(() => { $('#endScene').innerHTML = scene(R(.5)); $('#endText').innerHTML = '<h2>🌱 우리 반의 활동으로 자연이 살아나요</h2>'; }, t); t += 2600;
  T(() => { $('#endScene').innerHTML = scene(R(1)); $('#endText').innerHTML = '<h2>🦢 생명 구조팀 · 🌿 생태 보호팀 · 🛡️ 안전 감시팀 · 🕊️ 평화 협력팀의 힘이 모였어요</h2>'; SFX.play('find'); }, t); t += 3000;
  T(() => { $('#endText').innerHTML = `<h2>🤖 우리가 설계한 로봇 ${robots.length}대가 함께 지켰어요</h2>`; }, t); t += 300; t += parade(6000) + 200;
  T(() => { $('#endRobots').innerHTML = ''; const f = $('#endFinal'); if (f) f.classList.add('on'); $('#endText').innerHTML = `<h2>🎉 ${cls}반 DMZ 공동 수호 작전 성공!</h2><p>네 임무의 친구들이 서로 다른 로봇으로 힘을 모아 평화와 생명의 땅을 지켰어요.</p>`; SFX.play('ok'); }, t); t += 3200;
  T(last, t);
};
A.endClose = () => { A.ending.gen = (A.ending.gen || 0) + 1; const e = $('.ending'); if (e) e.remove(); };
A.endCert = () => { A.endClose(); go('cert'); };
A.endReflect = () => { A.endClose(); go('end'); };

/* ---------- 인증서 ---------- */
Screens.cert = {
  render(root) {
    const onT = !Store.st || location.hash.slice(1) === 'cert' && boardCls && !Store.st;
    const cls = Store.st && !Store.st.demo ? Store.st.cls : boardCls || C.CLASSES[0];
    const pr = progress(cls, Store.st && !Store.st.demo ? ClassData.cached(cls) : (Screens.board.list || ClassData.cached(cls)));
    const d = new Date();
    root.innerHTML = `<div class="cert"><div class="cert-in"><p class="lesson">DMZ 탐험대 · 평화와 생명의 땅을 지켜라</p><h1>우리 반 DMZ 수호 인증서</h1>
    <p class="cert-cls">${C.GRADE}학년 ${cls}반</p><div class="row center">${['crane', 'goral', 'otter', 'cat'].map(id => aniHTML(find('dex', id), 70)).join('')}</div>
    <p>위 학급은 DMZ 공동 수호 작전에서 서로 다른 임무를 맡은 친구들이 힘을 모아<br><b>평화</b>와 <b>생명</b>, <b>배려</b>, <b>책임</b>, <b>협력</b>을 실천하였기에 이 인증서를 드립니다.</p>
    <p>함께한 탐험대원 ${pr.done.length}명 · 평화 ${pr.peace} · 생명 ${pr.life}</p><p class="cert-date">${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일</p><p class="credit">만든 이: ${esc(C.CREDIT)}</p></div></div>
    <div class="row center noprint"><button class="btn green" data-act="printCert">🖨️ 인쇄하기</button><button class="btn white" onclick="history.back()">◀ 돌아가기</button></div>`;
  }
};
A.printCert = () => { try { window.print(); } catch (e) { toast('이 화면에서는 인쇄할 수 없어요. 화면을 캡처해 주세요.'); } };

/* ---------- 마무리 ---------- */
Screens.end = {
  render(root) {
    const s = st(), v = Score.values(s), sc = Score.calc(s), miss = Submit.canSubmit(s);
    const ms = D.missions.filter(m => s.missions[m.id]).map(m => { const r = s.missions[m.id], ok = V.misValid(s, m.id); return `<li><b class="jua">${m.ic} ${m.n}</b> — ${ok ? '성공' + (r.safe ? ' · 안전한 판단' : '') : V.misStale(s, m.id) ? '로봇이 바뀌어 다시 확인 필요' : '도전 중'} (도전 ${r.tries}번)</li>`; }).join('') || '<li>아직 출동하지 않았어요.</li>';
    const rq = (k, i) => `<p class="q">${D.reflect[i].q}</p><div class="opts">${D.reflect[i].o.map((t, j) => `<button class="opt ${s.reflect[k] === j ? 'sel' : ''}" data-act="refl" data-v="${k}:${j}"><b>${s.reflect[k] === j ? '✓' : j + 1}</b>${t}</button>`).join('')}</div>`;
    root.innerHTML = `<div class="head"><div><span class="lesson">마무리 · 성찰과 평화 실천 약속</span><h1 class="title">${esc(s.nick)}의 DMZ 탐험 일지</h1><p class="sub">내가 만든 로봇, 내가 한 선택, 내가 지킨 가치를 돌아봐요.</p></div><div class="count">🕊️ ${sc.p} · 🌱 ${sc.l}</div></div>
    <div class="endg"><div>${s.robot.move ? robotCardHTML(s) : '<div class="panel">아직 로봇을 만들지 않았어요.</div>'}
      <div class="panel" style="margin-top:14px"><h2>내가 지킨 가치</h2><div class="vals">${Object.entries(D.values).map(([k, x]) => `<div class="val ${v[k] ? 'on' : ''}"><div class="ic">${x.ic}</div><b>${x.n}</b><i>${v[k]}번</i></div>`).join('')}</div>
      <h2 style="margin-top:10px">내가 한 선택</h2><ul class="list">${ms}</ul>
      <p class="tip">📖 탐험 수첩: ${s.l1.found.length}/${D.dex.length} 발견${s.l1.myMsg ? ` · 🕊️ “${esc(s.l1.myMsg)}”` : ''}</p></div></div>
    <div class="panel"><h2>🪞 내 활동 돌아보기</h2>${REFQ.map((q, i) => `<label class="l" for="rq${i}">${i + 1}. ${q.q}</label><p class="tip">💡 ${q.hint(s)}</p><input id="rq${i}" data-in="rq" data-k="q${i + 1}" maxlength="80" placeholder="짧게 써요" value="${esc(s.reflect['q' + (i + 1)] || '')}">`).join('')}
      <label class="l" for="pm">4. 평화와 생명을 지키기 위해 내가 실천할 수 있는 일은 무엇인가요? <small>(나의 평화 실천 약속 · 우리 반 엔딩에 나와요)</small></label><input id="pm" data-in="promise" maxlength="40" placeholder="예: 친구와 생각이 달라도 끝까지 들을게요" value="${esc(s.promise)}">
      <details style="margin-top:10px"><summary class="jua">더 생각해 보기 (선택)</summary>${rq('a', 0)}${rq('b', 1)}<label class="l" for="rt">한 줄 소감</label><textarea id="rt" rows="2" data-in="rtext" maxlength="200" placeholder="DMZ를 지키는 로봇을 만들며 느낀 점">${esc(s.reflect.text)}</textarea>
</details>
      <div class="${miss.length ? 'infobox' : 'ok'}" style="margin-top:12px">${miss.length ? '📮 제출 전 남은 활동: ' + miss.join(' · ') : s.submittedVer ? '✅ 제출 완료. 성찰과 약속을 바꾸면 제출 결과도 함께 갱신돼요.' : '제출할 수 있어요!'}</div>
      <div class="row end">${!miss.length ? `<button class="btn green" data-act="submit">${s.submittedVer ? '제출 결과 다시 보내기' : '제출하기 📮'}</button>` : ''}
      ${Sync.mode !== 'server' && s.submittedVer ? '<button class="btn blue" data-act="copyCode">📋 결과 코드 복사</button>' : ''}${Sync.mode === 'server' ? `<span class="badge">이어하기 코드 ${esc(s.resume)}</span>` : ''}<button class="btn white" data-act="switch2">다음 친구 차례</button></div></div></div>`;
  }
};
/* 성찰 질문: 학생이 실제로 한 활동을 떠올릴 수 있게 힌트를 보여 줘요 */
const REFQ = [
  { q: '내가 만든 로봇은 어떤 생명과 사람을 도왔나요?', hint: s => { const ok = D.missions.filter(m => V.misValid(s, m.id)).map(m => m.n); return ok.length ? `내가 성공한 미션: ${ok.join(', ')}` : '내가 출동한 미션을 떠올려 봐요'; } },
  { q: '로봇이 잘못된 판단을 하지 않도록 어떤 규칙을 정했나요?', hint: s => s.rules.length ? '내 규칙: ' + s.rules.slice(0, 3).map(r => `${find('conds', r.cond).n} → ${r.acts.map(a => find('acts', a).n).join('·')}`).join(' / ') : '2차시에 만든 행동 규칙을 떠올려 봐요' },
  { q: '혼자 해결하기 어려웠을 때 어떻게 도움을 받았나요?', hint: s => s.helps ? `도움을 요청한 횟수: ${s.helps}번${s.missions.survey && s.missions.survey.coop ? ' · 친구와 공동 조사를 했어요' : ''}` : '친구 로봇·전문가·친구에게 도움을 받은 때를 떠올려 봐요' }
];
IN.rq = (v, el) => { st().reflect[el.dataset.k] = v.replace(/[<>]/g, '').slice(0, 80); Store.save(); };
A.refl = v => { const [k, j] = v.split(':'); st().reflect[k] = +j; Store.save(); render(); };
IN.rtext = v => { st().reflect.text = v.slice(0, 200); Store.save(); };
IN.promise = v => { st().promise = v.replace(/[<>]/g, '').slice(0, 40); Store.save(); };
A.switch2 = () => modal(`<h2>다음 친구 차례로 바꿀까요?</h2><p>지금 기록은 이 기기에 <b>${st().cls}반 ${st().no}번</b>으로 그대로 남아 있어요. 다시 그 번호로 들어오면 이어서 할 수 있어요.</p><div class="row end"><button class="btn white" data-act="close">취소</button><button class="btn pink" data-act="doSwitch">바꾸기</button></div>`);
A.doSwitch = () => { closeModal(); Store.logout(); go('start'); };
})();
