/* 화면 전환·시작 화면 (탐험편) */
(function () {
const C = window.DMZ_CONFIG;
const NAV = [['explore', '탐험', '', 1]];   // 탐험편: 탐험 하나만 있어요
const TEACHER_SCREENS = ['teacher'];
let cur = null, curName = '';

function go(name) { if (location.hash.slice(1) === name) render(); else location.hash = name; }
window.go = go;

function header() {
  const st = Store.st, s0 = location.hash.slice(1), teacherView = TEACHER_SCREENS.includes(s0);
  $('#tabs').innerHTML = '';
  $('#who').innerHTML = teacherView ? '📘 교사용 자료 및 시연' : st ? (st.demo ? '🎬 교사 시연' : `${st.cls}반 ${st.no}번 ${esc(st.nick || '')}`) : '';
  $('#mute').textContent = SFX.on ? '🔊' : '🔇';
  $('#demob').hidden = !(st && st.demo) || teacherView;
  $('#todob').hidden = !st || !!st.demo || teacherView || s0 === 'start';
  document.body.classList.toggle('demo', !!(st && st.demo));
}
window.header = header;
/* 지금 해야 할 필수 활동 / 선택 활동 / 다음 추천 활동 */
function todoInfo(st) {
  const lv = Klass.level(st.cls), sp = id => find('spots', id), req = [], opt = []; let next = 'explore';
  if (!V.l1(st, lv)) {
    lv.spots.filter(id => !st.l1.acts[id]).forEach(id => req.push(`${sp(id).ic} ${sp(id).n} 탐험`));
    const left = V.l1Need(lv).filter(id => !st.l1.found.includes(id)); if (left.length) req.push(`꼭 찾을 생물 ${left.length}종 더`);
    const pc = lv.pieces.filter(i => !st.l1.pieces.includes(i)).length; if (pc) req.push(`평화 이야기 조각 ${pc}개 더`);
    if (V.l1Ready(st, lv) && !st.l1.done) req.push('평화 전망대에서 탐험 마무리');
  } else next = 'done';
  opt.push('도감의 다른 생물 더 찾기'); if (Klass.settings(st.cls).games !== false) opt.push('선택 미니게임: 두루미의 긴 여행 · 두 마음을 잇는 다리 · 평화 신호등');
  return { req, opt, next };
}
window.todoInfo = todoInfo;
A.todo = () => { const st = Store.st; if (!st) return; const t = todoInfo(st);
  modal(`<h2>🧭 지금 할 일</h2><div class="${t.req.length ? 'infobox' : 'ok'}"><b>⭐ 꼭 해야 할 활동</b>${t.req.length ? `<ul class="list">${t.req.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p>필수 활동을 모두 마쳤어요! 🎉</p>'}</div>
  ${t.opt.length ? `<div class="panel" style="margin-top:8px"><b>➕ 시간이 남으면 (선택 활동)</b><ul class="list">${t.opt.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  <p class="tip">수업이 끝나도 기록은 남아요. 다음 시간에 같은 반·번호로 들어오면 이어서 해요.</p>
  <div class="row end"><button class="btn white" data-act="close">닫기</button>${t.next ? `<button class="btn green" data-act="todoGo" data-v="${t.next}">다음 추천 활동으로 ▶</button>` : ''}</div>`); };
A.todoGo = v => { closeModal(); go(v); };

function render() {
  const prev = curName;
  let name = location.hash.slice(1) || 'start';
  if (!Screens[name]) name = 'start';
  if (!['start', ...TEACHER_SCREENS].includes(name) && !Store.st) name = 'start';
  const endo = $('.ending'); if (endo) endo.remove();
  if (cur && cur.leave) cur.leave();
  Life.clear(); Input.onAction = null; Input.reset(); GameResult.hide();
  const root = $('#app'); root.innerHTML = ''; root.className = '';
  document.body.classList.remove('play', 'mission', 'boardv');
  cur = Screens[name]; curName = name;
  cur.render(root);
  header();
  if (name !== prev) scrollTo(0, 0);
}
window.render = render;
window.rerender = () => { if (cur && cur.refresh) cur.refresh(); else render(); };

/* ---------- 번호 고르기: 위아래로 스크롤하는 휠 ---------- */
let pickNo = 1, selCls = null, heroPick = 'boy';
function classMax() { return 40; }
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
    if (selCls == null) selCls = last && last.cls ? last.cls : null;
    root.innerHTML = `<section class="start">
    <div class="start-l">
      <span class="lesson">${C.GRADE}학년 도덕 · 비무장 지대, 평화와 생명의 땅을 지켜요</span>
      <h1 class="title big"><span data-act="tTap" class="ttap">DMZ 탐험대</span>:<br><em>DMZ의 비밀을 발견하라</em></h1>
      <p class="sub">직접 걸으며 DMZ에 사는 생명을 만나고, 평화 이야기 조각을 모아요.</p>
      <div class="steps4"><div><b>🗺️ 탐험</b>지도를 걸으며 발견</div><div><b>📖 생태 도감</b>생물 기록하기</div><div><b>🕊️ 평화 이야기</b>조각 모으기</div><div><b>🗼 평화 전망대</b>탐험 마무리</div></div>
      ${st && !st.demo ? `<div class="panel resume"><p>지금 탐험대원: <b>${st.cls}반 ${st.no}번 ${esc(st.nick || '')}</b></p>
        <div class="row"><button class="btn green" data-act="resume">이어서 하기 ▶</button><button class="btn white" data-act="switch">다른 번호로 바꾸기</button></div></div>`
      : `<div class="panel login">
        <div class="login-g"><div><label class="l" for="clsIn">우리 반</label><div class="numin"><button class="btn white" data-act="numStep" data-v="clsIn:-1" aria-label="반 하나 빼기">−</button><input id="clsIn" type="number" inputmode="numeric" min="1" max="${CLS_MAX}" placeholder="반" value="${selCls || ''}" autocomplete="off"><span class="jua">반</span><button class="btn white" data-act="numStep" data-v="clsIn:1" aria-label="반 하나 더하기">+</button></div><label class="l" for="noIn">내 번호</label><div class="numin"><button class="btn white" data-act="numStep" data-v="noIn:-1" aria-label="번호 하나 빼기">−</button><input id="noIn" type="number" inputmode="numeric" min="1" max="40" placeholder="번호" value="" autocomplete="off"><span class="jua">번</span><button class="btn white" data-act="numStep" data-v="noIn:1" aria-label="번호 하나 더하기">+</button></div><p class="tip">숫자를 직접 적거나 − + 를 눌러요</p>
        <label class="l" for="nick">별명 <small>(실제 이름은 적지 않아요)</small></label><input id="nick" maxlength="8" placeholder="예: 두루미대원" autocomplete="off">
</div>
        <div><label class="l">내 탐험가</label><div class="chips">${['boy', 'girl'].map(h => `<button class="chip hero-pick ${heroPick === h ? 'on' : ''}" data-act="pickHero" data-v="${h}"><span class="heroface ${h}"></span>${h === 'boy' ? '남자' : '여자'}</button>`).join('')}</div>
        </div></div>
        <button class="btn green wide" data-act="login">탐험 시작! ▶</button></div>`}
    </div>
    <div class="start-r"><img src="assets/kids.jpg" alt="쌍안경과 지도를 든 탐험대원 두 명과 친구 로봇" onerror="this.remove()">
      <div class="dmzinfo"><b>🧭 DMZ 탐험 안내</b><p>비무장 지대(DMZ)는 분단의 역사와 아픔을 간직한 곳이자 다양한 생물이 살아가는 소중한 자연환경입니다.</p><p>이 게임은 평화와 생명 존중의 가치를 배우기 위해 만든 가상 체험 활동입니다.</p><p>실제 DMZ는 출입이 제한되어 있으며 위험한 지역이 있으므로 허가 없이 들어가서는 안 됩니다.</p></div>
      <div class="row end"><button class="btn white sm" data-act="go" data-v="teacher">📘 교사용 자료 및 시연</button></div></div></section>`;
  }
};

/* ---------- 공통 버튼 동작 ---------- */
let taps = [];
Object.assign(A, {
  tTap: () => { const t = Date.now(); taps = taps.filter(x => t - x < 3000).concat(t); if (taps.length >= 5) { taps = []; go('teacher'); } },   // 제목 5번 → 선생님 모드(PIN)
  go: v => { SFX.play('click'); go(v); },
  reload: () => render(),
  ovclose: (v, el, e) => { if (e.target === el && !el.querySelector('[data-lock]')) closeModal(); },
  close: () => closeModal(),
  mute: () => { SFX.toggle(); header(); },
  numStep: v => { const [id, d] = v.split(':'), el = $('#' + id); if (!el) return; const max = id === 'clsIn' ? CLS_MAX : 40; el.value = clamp((+el.value || 0) + +d, 1, max); SFX.play('click'); },
  pickHero: (v, el) => { heroPick = v; $$('.hero-pick').forEach(b => b.classList.toggle('on', b === el)); SFX.play('click'); },
  login: () => {
    const ci = $('#clsIn'), ni = $('#noIn'), cv = ci ? +ci.value : selCls, nv = ni ? +ni.value : pickNo;
    if (!Number.isInteger(cv) || cv < 1 || cv > CLS_MAX) { toast(`우리 반을 숫자로 적어요 (1~${CLS_MAX})`); ci && ci.focus(); return; }
    selCls = cv;
    if (!Number.isInteger(nv) || nv < 1) { toast('내 번호를 숫자로 적어요'); ni && ni.focus(); return; }
    pickNo = nv;
    if (pickNo > classMax()) { toast(`번호는 ${classMax()}번까지 고를 수 있어요`); return; }
    const cls = selCls, no = pickNo, nick = ($('#nick').value || '').trim().replace(/[<>]/g, '').slice(0, 8) || `${no}번 대원`;
    const local = Store.local(cls, no);
    if (local) { Store.use(local); local.nick = nick; local.hero = heroPick; Store.save(true); return enter(); }
    const fresh = newStudent(cls, no, nick); fresh.hero = heroPick;
    Store.use(fresh); enter();
  },
  resume: () => enter(),
  switch: () => { Store.logout(); render(); },
  exitDemo: () => { Life.clear(); GameResult.hide(); closeModal(); Store.resume(); go('teacher'); }   // 시연 화면을 먼저 멈춘 뒤 학생 기록으로 돌아가요
});
function enter() { SFX.play('ok'); go('explore'); }
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (!a || a.disabled) return; const f = A[a.dataset.act]; if (f) f(a.dataset.v, a, e); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal [data-lock]')) closeModal(); });
addEventListener('hashchange', () => { closeModal(); render(); });
document.addEventListener('sprites', () => { if (!document.body.classList.contains('play') && !$('.ending') && !$('#modal').innerHTML && !TEACHER_SCREENS.includes(curName) && curName !== 'start') rerender(); });
(function boot() {
  if (!storageOk()) setTimeout(() => toast('⚠️ 이 브라우저는 기록을 저장하지 못해요. 게임은 할 수 있지만, 새로 고치거나 창을 닫으면 기록이 사라질 수 있어요.', 9000), 600);
  Store.resume();
  render();
})();
})();

/* v6: 한동안 아무것도 누르지 않으면 다음에 할 버튼을 반짝여 알려 줘요 */
(function () {
  let idle = 0; const reset = () => { idle = 0; document.querySelectorAll('.nudge').forEach(e => e.classList.remove('nudge')); };
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, reset, true));
  setInterval(() => { idle++; if (idle !== 25 || $('#modal').innerHTML || document.body.classList.contains('play')) return;
    const app = $('#app'); if (!app) return; const c = [...app.querySelectorAll('[data-next], .btn.green:not([disabled])')].find(e => e.offsetParent && e.getBoundingClientRect().bottom > 0); if (c) c.classList.add('nudge'); }, 1000);
})();
