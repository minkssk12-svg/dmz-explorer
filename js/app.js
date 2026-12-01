/* 화면 전환·시작 화면 — 만든 이: 민석쌤 */
(function () {
const C = window.DMZ_CONFIG;
const NAV = [['explore', '탐험', '1차시', 1], ['lab', '로봇 연구소', '2차시', 2], ['control', '관제센터', '3차시', 3], ['project', '우리 반 DMZ', '3차시', 3], ['end', '마무리', '', 0]];
const TEACHER_SCREENS = ['teacher', 'board'];
let cur = null, curName = '';

function go(name) { if (location.hash.slice(1) === name) render(); else location.hash = name; }
window.go = go;

function header() {
  const st = Store.st, s0 = location.hash.slice(1), s = s0.startsWith('m-') ? 'control' : s0 === 'course' ? 'lab' : s0;
  const teacherView = TEACHER_SCREENS.includes(s0);
  $('#tabs').innerHTML = st && !teacherView ? NAV.map(([k, n, l]) => `<button class="tab ${k === s ? 'on' : ''}" data-act="go" data-v="${k}">${l ? `<small>${l}</small>` : ''}${n}</button>`).join('') : '';
  $('#who').innerHTML = teacherView ? '🧑‍🏫 교사 화면' : st ? (st.demo ? '🎬 시연 모드' : `${st.cls}반 ${st.no}번 ${esc(st.nick || '')}`) : '';
  const sb = $('#syncb');
  const ss = Sync.saveState(); sb.textContent = Sync.mode === 'server' ? (!Sync.online ? '🟠 다시 연결 중' : ss === 'failed' ? '🔴 저장 실패 · 다시 보내는 중' : ss === 'pending' ? '🟡 저장 대기' : '🟢 저장 완료') : '💾 기기 저장';
  sb.title = Sync.mode === 'server' ? (Sync.online ? '여러 기기와 실시간으로 연결되어 있어요' : '연결이 끊겼어요. 기록은 이 기기에 저장되고, 연결되면 자동으로 보내요.') : '이 기기에만 저장돼요. 결과 코드로 선생님께 보내요.';
  $('#mute').textContent = SFX.on ? '🔊' : '🔇';
  $('#demob').hidden = !(st && st.demo);
  $('#todob').hidden = !st || teacherView || s0 === 'start';
  document.body.classList.toggle('demo', !!(st && st.demo));
}
window.header = header;
/* 지금 해야 할 필수 활동 / 선택 활동 / 다음 추천 활동 */
function todoInfo(st) {
  const lv = Klass.level(st.cls), sp = id => find('spots', id), req = [], opt = []; let next = null;
  if (!V.l1(st, lv)) {
    lv.spots.filter(id => !st.l1.acts[id]).forEach(id => req.push(`1차시 · ${sp(id).ic} ${sp(id).n} 탐험`));
    const left = V.l1Need(lv).filter(id => !st.l1.found.includes(id)); if (left.length) req.push(`1차시 · 꼭 찾을 생물 ${left.length}종 더`);
    const pc = lv.pieces.filter(i => !st.l1.pieces.includes(i)).length; if (pc) req.push(`1차시 · 평화 이야기 조각 ${pc}개 더`);
    if (V.l1Ready(st, lv) && !st.l1.done) req.push('1차시 · 평화 전망대에서 탐험 마무리'); next = 'explore';
    opt.push('도감의 다른 생물 더 찾기');
  } else if (!V.l2(st, lv)) { V.l2Missing(st, lv).forEach(x => req.push('2차시 · ' + x)); if (!V.l2Missing(st, lv).length && !st.l2.reg) req.push('2차시 · 로봇 등록하기'); next = 'lab'; if (!lv.course) opt.push('종합 시험장 (이번 수업에서는 선택)'); }
  else { Submit.canSubmit(st).forEach(x => req.push('3차시 · ' + x)); next = req.length ? 'control' : st.submittedVer ? 'end' : 'control';
    if (!req.length && !st.submittedVer) req.push('3차시 · 관제센터에서 제출하기');
    const rq = V.reqMissions(st, lv); D.missions.filter(m => !rq.includes(m.id) && !V.misValid(st, m.id)).forEach(m => opt.push(`${m.ic} ${m.n} (선택 미션)`));
    if (st.submittedVer && !(st.reflect.q1 && st.promise)) req.push('마무리 · 성찰과 평화 실천 약속 쓰기'); }
  return { req, opt, next };
}
window.todoInfo = todoInfo;
A.todo = () => { const st = Store.st; if (!st) return; const t = todoInfo(st);
  modal(`<h2>🧭 지금 할 일</h2><div class="${t.req.length ? 'infobox' : 'ok'}"><b>⭐ 꼭 해야 할 활동</b>${t.req.length ? `<ul class="list">${t.req.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p>필수 활동을 모두 마쳤어요! 🎉</p>'}</div>
  ${t.opt.length ? `<div class="panel" style="margin-top:8px"><b>➕ 시간이 남으면 (선택 활동)</b><ul class="list">${t.opt.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  <p class="tip">수업이 끝나도 기록은 남아요. 다음 시간에 같은 반·번호로 들어오면 이어서 해요.</p>
  <div class="row end"><button class="btn white" data-act="close">닫기</button>${t.next ? `<button class="btn green" data-act="todoGo" data-v="${t.next}">다음 추천 활동으로 ▶</button>` : ''}</div>`); };
A.todoGo = v => { closeModal(); go(v); };
function lessonOf(name) { if (name.startsWith('m-')) return 3; if (name === 'course') return 2; if (name === 'crane' || name === 'bridge') return 1; const n = NAV.find(x => x[0] === name); return n ? n[3] : 0; }

function render() {
  const prev = curName;
  let name = location.hash.slice(1) || 'start';
  if (!Screens[name]) name = 'start';
  if (!['start', 'cert', ...TEACHER_SCREENS].includes(name) && !Store.st) name = 'start';
  const endo = $('.ending'); if (endo) endo.remove();
  if (cur && cur.leave) cur.leave();
  Life.clear(); Input.onAction = null; Input.reset(); GameResult.hide();
  const root = $('#app'); root.innerHTML = ''; root.className = '';
  document.body.classList.remove('play', 'mission', 'boardv');
  const lesson = lessonOf(name);
  if (lesson && Store.st && !Store.st.demo && Klass.settings(Store.st.cls).locks[lesson]) {
    root.innerHTML = `<div class="center-box panel"><div class="bigemoji">🔒</div><h2>${lesson}차시는 아직 열리지 않았어요</h2><p>선생님이 열어 주시면 시작할 수 있어요.</p><button class="btn" data-act="reload">다시 확인하기</button></div>`;
    cur = null; curName = name; header(); return;
  }
  cur = Screens[name]; curName = name;
  cur.render(root);
  header();
  if (name !== prev) scrollTo(0, 0);
}
window.render = render;
window.rerender = () => { if (cur && cur.refresh) cur.refresh(); else render(); };

/* ---------- 번호 고르기: 위아래로 스크롤하는 휠 ---------- */
let pickNo = 1, selCls = null, heroPick = 'boy';
function classMax() { return clamp(+(selCls ? Klass.settings(selCls).size : 40) || 40, 1, 40); }   // 선생님이 정한 학급 인원까지만 고를 수 있어요
function wheelHTML() { if (pickNo > classMax()) pickNo = classMax();
  return `<div class="wheelbox"><button class="wbtn" data-act="wheelStep" data-v="-1" aria-label="번호 하나 위로">▲</button>
  <div class="wheel" id="wheel" tabindex="0" role="listbox" aria-label="내 번호 고르기">${Array.from({ length: classMax() }, (_, i) => `<div class="wi ${pickNo === i + 1 ? 'on' : ''}" role="option" data-no="${i + 1}" aria-selected="${pickNo === i + 1}">${i + 1}번</div>`).join('')}</div>
  <button class="wbtn" data-act="wheelStep" data-v="1" aria-label="번호 하나 아래로">▼</button></div>`;
}
function wheelInit() {
  const w = $('#wheel'); if (!w) return;
  const items = $$('.wi', w), h = items[0].offsetHeight;
  const toNo = (n, smooth) => { w.scrollTo({ top: (n - 1) * h, behavior: smooth ? 'smooth' : 'auto' }); };
  const mark = () => { const n = clamp(Math.round(w.scrollTop / h) + 1, 1, items.length); if (n !== pickNo) { pickNo = n; SFX.play('click'); } items.forEach((el, i) => { el.classList.toggle('on', i + 1 === pickNo); el.setAttribute('aria-selected', i + 1 === pickNo); }); $('#noLabel').textContent = pickNo + '번'; };
  toNo(pickNo, false); mark();
  let t = 0; Life.on(w, 'scroll', () => { clearTimeout(t); t = setTimeout(mark, 60); });
  Life.on(w, 'click', e => { const it = e.target.closest('.wi'); if (it) toNo(+it.dataset.no, true); });
  Life.on(w, 'keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); toNo(clamp(pickNo + (e.key === 'ArrowDown' ? 1 : -1), 1, items.length), true); } });
  A.wheelStep = v => toNo(clamp(pickNo + +v, 1, items.length), true);
}

/* ---------- 시작 화면 ---------- */
Screens.start = {
  render(root) {
    const st = Store.st, last = LS.get('cur', null);
    if (selCls == null) selCls = last && C.CLASSES.includes(last.cls) ? last.cls : C.CLASSES[0];
    const needJoin = Sync.mode === 'server' || !!Klass.settings(selCls).join;
    root.innerHTML = `<section class="start">
    <div class="start-l">
      <span class="lesson">${C.GRADE}학년 도덕 · 비무장 지대, 평화와 생명의 땅을 지켜요</span>
      <h1 class="title big">DMZ 탐험대:<br><em>평화와 생명의 땅을 지켜라</em></h1>
      <p class="sub">탐험하고, 로봇을 설계하고, 친구들의 로봇과 힘을 모아 DMZ를 지켜요.</p>
      <div class="steps4"><div><b>🗺️ 1차시</b>직접 걸으며 탐험</div><div><b>🤖 2차시</b>로봇 설계·시험</div><div><b>📡 3차시</b>로봇 출동 미션</div><div><b>🌳 우리 반</b>함께 DMZ 지키기</div></div>
      ${st && !st.demo ? `<div class="panel resume"><p>지금 탐험대원: <b>${st.cls}반 ${st.no}번 ${esc(st.nick || '')}</b></p>
        <div class="row"><button class="btn green" data-act="resume">이어서 하기 ▶</button><button class="btn white" data-act="switch">다른 번호로 바꾸기</button></div></div>`
      : `<div class="panel login">
        <div class="login-g"><div><label class="l">우리 반</label><div class="chips">${C.CLASSES.map(n => `<button class="chip ${selCls === n ? 'on' : ''}" data-act="pickCls" data-v="${n}">${n}반</button>`).join('')}</div>
        <label class="l" for="nick">별명 <small>(실제 이름은 적지 않아요)</small></label><input id="nick" maxlength="8" placeholder="예: 두루미대원" autocomplete="off">
        ${needJoin ? `<label class="l" for="joinc">학급 입장 코드 <small>(선생님이 알려 줘요)</small></label><input id="joinc" maxlength="8" inputmode="numeric" autocomplete="off" value="${esc(Sync.join(selCls))}">` : ''}</div>
        <div><label class="l">내 탐험가</label><div class="chips">${['boy', 'girl'].map(h => `<button class="chip hero-pick ${heroPick === h ? 'on' : ''}" data-act="pickHero" data-v="${h}"><span class="heroface ${h}"></span>${h === 'boy' ? '남자' : '여자'}</button>`).join('')}</div>
        <label class="l">내 번호 <b class="jua" id="noLabel">${pickNo}번</b></label>${wheelHTML()}<p class="tip">위아래로 밀어서 골라요</p></div></div>
        <button class="btn green wide" data-act="login">탐험 시작! ▶</button></div>`}
      <p class="note">🧭 이 앱은 <b>가상 탐험</b>이에요. 실제 DMZ는 허가 없이 들어갈 수 없는 곳이니 꼭 안전한 길로만 다녀요.</p>
    </div>
    <div class="start-r"><img src="assets/kids.jpg" alt="쌍안경과 지도를 든 탐험대원 두 명과 친구 로봇" onerror="this.remove()">
      <p class="credit">만든 이: ${esc(C.CREDIT)}</p></div></section>`;
    wheelInit();
  }
};

/* ---------- 공통 버튼 동작 ---------- */
Object.assign(A, {
  doSwitchStale: () => { closeModal(); Store.logout(); go('start'); },
  go: v => { SFX.play('click'); go(v); },
  reload: () => render(),
  ovclose: (v, el, e) => { if (e.target === el && !el.querySelector('[data-lock]')) closeModal(); },
  close: () => closeModal(),
  mute: () => { SFX.toggle(); header(); },
  pickCls: v => { selCls = +v; render(); },
  pickHero: (v, el) => { heroPick = v; $$('.hero-pick').forEach(b => b.classList.toggle('on', b === el)); SFX.play('click'); },
  login: async () => {
    if (!selCls) { toast('먼저 우리 반을 골라요'); return; }
    if (pickNo > classMax()) { toast(`${selCls}반은 ${classMax()}번까지 있어요`); return; }
    const cls = selCls, no = pickNo, nick = ($('#nick').value || '').trim().replace(/[<>]/g, '').slice(0, 8) || `${no}번 대원`;
    const jc = $('#joinc') ? $('#joinc').value.trim() : '';
    if ($('#joinc')) { const ok = await Sync.checkJoin(cls, jc); if (ok === false) { SFX.play('fail'); toast('학급 입장 코드가 달라요. 선생님께 다시 물어봐요.'); return; } Sync.setJoin(cls, jc); }
    const local = Store.local(cls, no);
    if (local) {
      if (Sync.mode === 'server') {   // 서버에 더 최근 기록이 있는지 먼저 확인해요
        const r = await Sync.restore(cls, no, '', local.token);
        if (r.error && /resume/.test(r.error)) return askResume(cls, no, local, true);
        if (r.state && ((r.state.ver || 0) > (local.ver || 0) || ((r.state.ver || 0) === (local.ver || 0) && (r.state.updated || 0) !== (local.updated || 0) && JSON.stringify(r.state.missions) !== JSON.stringify(local.missions)))) return askNewer(local, migrate(r.state), nick);
      }
      Store.use(local); local.nick = nick; local.hero = heroPick; Store.save(true); return enter(); }
    const fresh = newStudent(cls, no, nick); fresh.hero = heroPick;
    if (Sync.mode === 'server') {
      const r = await Sync.restore(cls, no, '', fresh.token);
      if (r.error && /resume/.test(r.error)) return askResume(cls, no, fresh);
      if (r.error) toast('서버에 연결하지 못했어요. 이 기기에 먼저 저장하고, 연결되면 보낼게요.', 3500);
      if (r.state) { const s = migrate(r.state); s.token = fresh.token; Store.use(s); toast('☁️ 이전 기록을 불러왔어요!'); return enter(); }
    }
    Store.use(fresh); enter();
  },
  resume: () => enter(),
  switch: () => { Store.logout(); render(); },
  syncInfo: () => modal(`<h2>${Sync.mode === 'server' ? (Sync.online ? '🟢 실시간 연동 모드' : '🟠 다시 연결 중') : '💾 기기 저장 모드'}</h2><p>${Sync.mode === 'server' ? '기록이 학급 서버에 저장되고, 선생님 화면과 우리 반 DMZ에 모여요. 연결이 끊겨도 이 기기에 먼저 저장되고, 다시 연결되면 자동으로 보내요.' : '기록은 이 기기에만 저장돼요. 실시간으로 모이지 않아요. 3차시에 제출하면 나오는 <b>결과 코드</b>를 선생님께 보내 주세요.'}</p>${Sync.err ? `<p class="warnbox">${esc(Sync.err)}</p>` : ''}${Store.st && Sync.mode === 'server' ? `<p class="tip">다른 기기에서 이어 할 때 쓰는 <b>이어하기 코드</b>: <span class="mono">${esc(Store.st.resume)}</span></p>` : ''}<div class="row end"><button class="btn green" data-act="close">확인</button></div>`),
  exitDemo: () => { Store.logout(); go('teacher'); }
});
function enter() { Roles.recheck(Store.st); const st = Store.st, lv = Klass.level(st.cls); SFX.play('ok'); go(V.l1(st, lv) ? (st.l2.reg ? 'control' : 'lab') : 'explore'); }
function askNewer(local, server, nick) {
  const same = (server.ver || 0) === (local.ver || 0);
  modal(`<h2>☁️ ${same ? '서버 기록과 이 기기 기록이 달라요' : '서버에 더 최근 기록이 있어요'}</h2><p>서버 기록: ${new Date(server.updated || 0).toLocaleString('ko-KR')} · 이 기기 기록: ${new Date(local.updated || 0).toLocaleString('ko-KR')}</p>
  <p class="tip">다른 기기에서 이어 했다면 <b>서버 기록</b>을 불러와요. 잘 모르겠으면 선생님께 여쭤봐요.</p>
  <div class="row end"><button class="btn white" data-act="useLocal">이 기기 기록으로 계속</button><button class="btn green" data-act="useServer">서버 기록 불러오기 (추천)</button></div>`, '', true);
  A.useServer = () => { closeModal(); server.token = local.token; Store.use(server); Store.st.nick = nick || server.nick; Store.st.hero = heroPick; Store.save(true); toast('☁️ 최신 기록을 불러왔어요!'); enter(); };
  A.useLocal = () => { closeModal(); local.ver = Math.max(local.ver || 0, server.ver || 0) + 1; Store.use(local); Store.st.hero = heroPick; Store.save(true); toast('이 기기 기록으로 계속해요. 서버 기록을 이 기록으로 바꿔요.', 3500); enter(); };
}
function askResume(cls, no, fresh, hasLocal) {
  modal(`<h2>${cls}반 ${no}번 기록이 이미 있어요</h2><p>다른 기기에서 하던 기록이에요. <b>이어하기 코드</b>(5글자)를 넣으면 이어서 할 수 있어요. 코드를 모르면 선생님께 말씀드려요.</p>
  <input id="rescode" maxlength="5" autocomplete="off" style="text-transform:uppercase" placeholder="예: K7P2M"><p class="tip" id="reserr"></p>
  <div class="row end"><button class="btn white" data-act="close">취소</button><button class="btn green" data-act="doResume">이어 하기</button></div>`);
  A.doResume = async () => { const code = ($('#rescode').value || '').trim().toUpperCase(); const r = await Sync.restore(cls, no, code, fresh.token);
    if (r.state) { const s = migrate(r.state); s.token = fresh.token; closeModal(); Store.use(s); toast('☁️ 이전 기록을 불러왔어요!'); enter(); } else $('#reserr').textContent = '코드가 맞지 않아요. 다시 확인해요.'; };
}

document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (!a || a.disabled) return; const f = A[a.dataset.act]; if (f) f(a.dataset.v, a, e); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal [data-lock]')) closeModal(); });
addEventListener('hashchange', () => { closeModal(); render(); });
document.addEventListener('sprites', () => { if (!document.body.classList.contains('play') && !$('.ending') && !$('#modal').innerHTML && !TEACHER_SCREENS.includes(curName) && curName !== 'start') rerender(); });
Sync.on(t => {
  if (t === 'stale') modal(`<h2>☁️ 다른 기기에 더 최근 기록이 있어요</h2><p>이 기기의 오래된 기록이 최신 기록을 덮어쓰지 않도록 저장을 멈췄어요. 처음 화면으로 가서 같은 번호로 다시 들어오면 최신 기록을 불러올 수 있어요.</p><div class="row end"><button class="btn green" data-act="doSwitchStale">처음 화면으로</button></div>`);
  if (t === 'badno') toast('⚠️ 선생님이 정한 학급 인원보다 큰 번호라 저장되지 않아요. 번호를 확인해요.', 5000);
  if (t === 'token') toast('⚠️ 이 번호는 다른 기기에서 쓰고 있어요. 이어하기 코드로 들어오거나 선생님께 말씀드려요.', 5000);
  if (t === 'join') toast('⚠️ 학급 입장 코드가 바뀌었어요. 처음 화면에서 다시 들어와요.', 5000);
  if (t === 'status') header();
  if (t === 'settings' && Store.st && !Store.st.demo) {   // 선생님이 설정을 바꾸면 인원·역할·난이도·잠금을 다시 확인해요
    Roles.recheck(Store.st); Store.save(true);
    if (Store.st.no > (+Klass.settings(Store.st.cls).size || 40)) toast('⚠️ 선생님이 정한 학급 인원보다 큰 번호예요. 번호를 확인해요.', 5000); }
  if (t === 'settings' && !TEACHER_SCREENS.includes(curName) && !document.body.classList.contains('play')) render();
});

(async function boot() {
  Store.resume();
  render();
  await Sync.init();
  header();
  if (Store.st && !Store.st.demo) Sync.push(Store.st);
  if (Sync.mode === 'server' && !document.body.classList.contains('play')) render();
})();
})();

/* v6: 한동안 아무것도 누르지 않으면 다음에 할 버튼을 반짝여 알려 줘요 */
(function () {
  let idle = 0; const reset = () => { idle = 0; document.querySelectorAll('.nudge').forEach(e => e.classList.remove('nudge')); };
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, reset, true));
  setInterval(() => { idle++; if (idle !== 25 || $('#modal').innerHTML || document.body.classList.contains('play')) return;
    const app = $('#app'); if (!app) return; const c = [...app.querySelectorAll('[data-next], .btn.green:not([disabled])')].find(e => e.offsetParent && e.getBoundingClientRect().bottom > 0); if (c) c.classList.add('nudge'); }, 1000);
})();
