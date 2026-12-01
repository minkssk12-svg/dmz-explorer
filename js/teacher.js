/* 교사용 대시보드 (주소 끝 #teacher) — 만든 이: 민석쌤 */
(function () {
const C = window.DMZ_CONFIG;
let cls = C.CLASSES[0], rows = [], watching = false;
const unlocked = () => { try { return sessionStorage.getItem('dmz2:t') === '1'; } catch (e) { return false; } };
const setUnlocked = v => { try { v ? sessionStorage.setItem('dmz2:t', '1') : sessionStorage.removeItem('dmz2:t'); } catch (e) {} };

/* 교사 확인: 서버 모드는 Supabase 교사 계정, 기기 저장 모드는 config.js의 PIN (앱 안에서 설정·변경 불가) */
async function gate(root) {
  if (Sync.mode === 'server') {
    if (await Sync.teacherSession()) return true;
    root.innerHTML = `<div class="center-box panel"><h2>🔐 교사 로그인</h2><p>Supabase에 등록한 교사 계정으로 로그인해요.</p><input id="tem" type="email" placeholder="이메일" autocomplete="username"><input id="tpw" type="password" placeholder="비밀번호" autocomplete="current-password" style="margin-top:8px"><button class="btn green wide" data-act="tLogin">로그인</button><p class="tip" id="terr"></p><p class="tip"><a href="#start">학생 화면으로</a></p></div>`;
    return false;
  }
  if (unlocked()) return true;
  root.innerHTML = `<div class="center-box panel"><h2>🔐 교사 화면</h2><p>교사 PIN을 입력해요.</p><input id="tpin" type="password" inputmode="numeric" maxlength="8" placeholder="PIN" autocomplete="off"><button class="btn green wide" data-act="tPin">열기</button>
  <p class="tip">PIN은 <b>js/config.js</b>의 TEACHER_PIN에서만 바꿀 수 있어요. (기기 저장 모드의 PIN은 화면을 가리는 편의 기능이에요. 서버 인증만큼 안전하지 않아요.)</p><p class="tip"><a href="#start">학생 화면으로</a></p></div>`;
  return false;
}
window.teacherGate = gate;
window.teacherCls = () => cls; window.setTeacherCls = v => { cls = v; };
async function list(c) {
  if (Sync.mode === 'server') {
    const cs = await Sync.sb.from('dmz_classes').select('settings').eq('cls', c).maybeSingle(); if (cs.data) Klass.cache[c] = Object.assign({}, Klass.settings(c), cs.data.settings || {});
    const data = await Sync.listStudents(c);
    const r = data.map(x => Object.assign({}, x.summary || {}, { cls: x.cls, no: x.no, nick: x.nick, resume: x.resume, submitted: x.submitted, online: Date.now() - new Date(x.updated_at).getTime() < 150000, updatedAt: x.updated_at }));
    ClassData.server[c] = Object.fromEntries(r.map(x => [x.no, x])); return ClassData.server[c];
  }
  return ClassData.cached(c);
}
window.teacherList = list;
async function loadRows() { const m = await list(cls); rows = Object.values(m).filter(r => !r.demo).sort((a, b) => a.no - b.no); }
const yes = b => b ? '✅' : '·';
const roleN = r => D.roles[r] ? D.roles[r].ic + ' ' + D.roles[r].n.replace('팀', '') : '—';
function helpFlags(r) { const f = []; if (r.online && r.updated && Date.now() - r.updated > 600000 && !(r.stage && r.stage.l3)) f.push('⏸️ 10분 넘게 진행 없음'); if (r.revokedAt && !r.submitted) f.push('🔄 제출이 풀림'); if (r.stuck) f.push('🆘 미션 3번 넘게 실패'); if (Object.values(r.missions || {}).some(m => m.stale)) f.push('🔄 로봇이 바뀌어 미션 재확인'); if (r.stage && r.stage.l3 && !r.submitted) f.push('📮 완료했지만 미제출'); if (r.stage && !r.stage.l1 && r.l1 && r.l1.spots >= 3) f.push('🗺️ 탐험 정리 필요'); return f; }

/* 사용자 지정 수업: 핵심 활동(🔒)은 끌 수 없어요 */
function customHTML(set) {
  const c = Object.assign({}, set.custom), L = Klass.level(cls), lock = '🔒';
  const box = (k, v, label, on, locked) => `<button class="chip sm ${on ? 'on' : ''}" ${locked ? 'disabled title="평화·생명 핵심 활동이라 꼭 해요"' : `data-act="tCust" data-v="${k}:${v}"`}>${locked ? lock : on ? '✅' : '⬜'} ${label}</button>`;
  return `<div class="infobox"><b>⚙️ 사용자 지정 수업</b> <small>(🔒 = 평화와 생명의 핵심 활동이라 빠지지 않아요)</small>
    <label class="l">필수 탐험 장소</label><div class="chips">${D.spots.map(sp => box('spots', sp.id, sp.ic + ' ' + sp.n, L.spots.includes(sp.id), ['wetland', 'fence', 'tower'].includes(sp.id))).join('')}</div>
    <label class="l">필수 평화 이야기 조각</label><div class="chips">${[0, 1, 2, 3, 4, 5].map(i => box('pieces', i, `조각 ${i + 1}`, L.pieces.includes(i), [1, 2, 5].includes(i))).join('')}</div>
    <label class="l">필수 자동 시험</label><div class="chips">${[['flat', '평지'], ['rock', '바위'], ['mud', '진흙'], ['sensor', '센서 탐지'], ['rule', '동물 보호 규칙']].map(([k, n]) => box('tests', k, n, L.tests.includes(k), k === 'rule')).join('')}</div>
    <label class="l">행동 규칙 · 필수 미션 · 종합 시험장</label><div class="chips">${[2, 3, 4, 5].map(n => `<button class="chip sm ${L.rules === n ? 'on' : ''}" data-act="tCust" data-v="rules:${n}">규칙 ${n}개</button>`).join('')} ${[1, 2, 3].map(n => `<button class="chip sm ${L.req === n ? 'on' : ''}" data-act="tCust" data-v="req:${n}">미션 ${n}개</button>`).join('')} <button class="chip sm ${L.course ? 'on' : ''}" data-act="tCust" data-v="course:1">${L.course ? '✅' : '⬜'} 종합 시험장 필수</button></div>
    <label class="l">종합 시험장 통과 기준</label><div class="chips">${[['easy', '간편'], ['basic', '기본'], ['deep', '심화']].map(([k, n]) => `<button class="chip sm ${L.strict === k ? 'on' : ''}" data-act="tCust" data-v="strict:${k}">${n}</button>`).join('')}</div></div>`;
}
function dash() {
  const set = Klass.settings(cls), pr = classProgress(cls, Object.fromEntries(rows.map(r => [r.no, r]))), absent = set.absent || [];
  const online = rows.filter(r => r.online).length, need = rows.filter(r => helpFlags(r).length);
  return `<div class="tdash">
  <div class="head"><div><span class="lesson">교사용 · 만든 이: ${esc(C.CREDIT)}</span><h1 class="title">DMZ 탐험대 교사 대시보드</h1>
  <p class="sub">${Sync.mode === 'server' ? (Sync.online ? '🟢 실시간 연동 모드' : '🟠 서버 연결이 끊겨 다시 연결 중') : '💾 기기 저장 모드: 실시간 연동이 아니에요. 학생 결과 코드를 붙여 넣어 모아요.'}</p></div>
  <div class="row"><button class="btn green sm" data-act="go" data-v="board">🖥️ 공동 프로젝트 전자칠판</button><button class="btn white sm" data-act="tDemo">🎬 시연 모드</button><button class="btn white sm" data-act="tFull">⛶ 전체 화면</button><button class="btn white sm" data-act="tLogout">🔒 잠그기</button></div></div>
  ${String(C.TEACHER_PIN) === '0000' && Sync.mode !== 'server' ? '<p class="warnbox">⚠️ 교사 PIN이 기본값(0000)이에요. js/config.js에서 꼭 바꿔 주세요.</p>' : ''}
  <div class="chips">${C.CLASSES.map(n => `<button class="chip ${n === cls ? 'on' : ''}" data-act="tCls" data-v="${n}">${n}반</button>`).join('')}</div>
  <div class="kpis"><div class="kpi"><small>${Sync.mode === 'server' ? '지금 접속 중' : '기록이 있는 학생'}</small><b>${Sync.mode === 'server' ? online : rows.length}명</b><small>${Sync.mode === 'server' ? `기록 시작 ${rows.length}명` : '이 기기·결과 코드 기준'}</small></div>
  <div class="kpi"><small>필수 활동 완료</small><b>${pr.done.length}/${pr.needed}</b><small>참여 대상 ${pr.eff}명 (결석 ${absent.length})</small></div>
  <div class="kpi"><small>🕊️ 평화 · 🌱 생명</small><b>${pr.peace}/${pr.goalP} · ${pr.life}/${pr.goalL}</b></div>
  <div class="kpi"><small>공동 프로젝트</small><b>${pr.complete ? '🎉 완성' : '진행 중'}</b><small>${Klass.level(cls).n} 모드</small></div>
  <div class="kpi ${need.length ? 'alert' : ''}"><small>도움이 필요한 학생</small><b>${need.length}명</b><small>${need.slice(0, 4).map(r => r.no + '번').join(', ')}</small></div></div>
  ${pr.empty.length && rows.length >= 4 ? `<p class="warnbox">⚠️ 아직 아무도 맡지 않은 임무: ${pr.empty.map(k => D.roles[k].n).join(', ')} — 임무 배정 방식을 “정원 제한”이나 “교사 배정”으로 바꾸면 고르게 나눌 수 있어요.</p>` : ''}
  <div class="tgrid"><div class="panel"><h2>임무별 진행률</h2>${rolesHTML(pr)}
    <h2 style="margin-top:14px">학생별 진행</h2><div class="scroll"><table class="tt"><thead><tr><th>번호</th><th>별명</th><th>결석</th><th>1차</th><th>2차</th><th>3차</th><th>제출</th><th>임무</th><th>로봇</th><th>성공 미션</th><th>도움</th>${Sync.mode === 'server' ? '<th>접속·이어하기</th>' : ''}<th></th></tr></thead>
    <tbody>${rows.map(r => { const rb = r.robot || {}, ok = Object.entries(r.missions || {}).filter(([, m]) => m.ok), fl = helpFlags(r); return `<tr class="${absent.includes(r.no) ? 'absent' : ''}"><td class="n">${r.no}</td><td>${esc(r.nick)}</td>
      <td><input type="checkbox" data-act="tAbsent" data-v="${r.no}" ${absent.includes(r.no) ? 'checked' : ''} aria-label="${r.no}번 결석" style="width:24px;height:24px"></td>
      <td>${yes(r.stage && r.stage.l1)}</td><td>${yes(r.stage && r.stage.l2)}</td><td>${yes(r.stage && r.stage.l3)}</td><td>${r.submitted ? '📮' : '·'}</td>
      <td>${set.roleMode === 'teacher' ? `<select data-in="tAssign" data-no="${r.no}" aria-label="${r.no}번 임무"><option value="">—</option>${Object.entries(D.roles).map(([k, x]) => `<option value="${k}" ${(set.assign || {})[r.no] === k ? 'selected' : ''}>${x.n}</option>`).join('')}</select>` : roleN(r.role)}</td>
      <td>${esc(rb.name || '')}<br><small>${[(find('moves', rb.move) || {}).n, ...(rb.sensors || []).map(x => find('sensors', x).n), ...(rb.funcs || []).map(x => find('funcs', x).n)].filter(Boolean).join('·')}</small></td>
      <td><small>${ok.map(([id, m]) => find('missions', id).ic + (m.safe ? '🛡️' : '')).join(' ') || '·'}</small></td><td><small>${fl.join('<br>')}</small></td>
      ${Sync.mode === 'server' ? `<td><small>${r.online ? '🟢' : '⚪'} <span class="mono">${esc(r.resume || '')}</span></small></td>` : ''}<td><button class="btn white sm" data-act="tDel" data-v="${r.no}" aria-label="${r.no}번 기록 지우기">🗑️</button></td></tr>`; }).join('') || '<tr><td colspan="13">아직 기록이 없어요.</td></tr>'}</tbody></table></div>
    <label class="l" for="tabs2">기록이 없는 결석 번호 <small>(쉼표로)</small></label><input id="tabs2" data-in="tAbsentList" value="${absent.join(', ')}" placeholder="예: 3, 17" style="max-width:260px">
    <div class="row" style="margin-top:10px"><button class="btn blue sm" data-act="tCsv">⬇️ CSV 내려받기</button><button class="btn white sm" data-act="tCsvCopy">📋 CSV 복사</button></div></div>
  <div class="panel"><h2>${cls}반 수업 설정</h2>
    <label class="l">수업 분량</label><div class="chips">${Object.entries(D.levels).map(([k, l]) => `<button class="chip ${set.level === k ? 'on' : ''}" data-act="tLevel" data-v="${k}">${l.n}</button>`).join('')}<button class="chip ${set.level === 'custom' ? 'on' : ''}" data-act="tLevel" data-v="custom">⚙️ 사용자 지정</button></div>
    <p class="tip">${(l => `탐험 ${l.spots.length}곳 · 이야기 조각 ${l.pieces.length}개 · 규칙 ${l.rules}개 · 자동 시험 ${l.tests.length}종 · 종합 시험 ${l.course ? '필수' : '선택'} · 필수 미션 ${l.req}개`)(Klass.level(cls))}</p>
    ${set.level === 'custom' ? customHTML(set) : ''}
    <label class="l">차시 열기·잠그기 <small>${Sync.mode === 'server' ? '(학생 태블릿에 바로 적용)' : '(이 기기에만 적용)'}</small></label>
    <div class="chips">${[1, 2, 3].map(n => `<button class="chip ${set.locks[n] ? '' : 'on'}" data-act="tLock" data-v="${n}">${set.locks[n] ? '🔒' : '🔓'} ${n}차시</button>`).join('')}</div>
    <label class="l" for="tsize">학급 인원</label><input id="tsize" type="number" min="1" max="40" inputmode="numeric" data-in="tSize" value="${set.size}" style="max-width:140px">
    <label class="l" for="tpart">참여율 목표 (%)</label><input id="tpart" type="number" min="10" max="100" step="5" inputmode="numeric" data-in="tPart" value="${set.part}" style="max-width:140px">
    <p class="tip">공동 목표: 필수 완료 ${pr.needed}명 · 평화·생명 각 ${pr.goalP} (학생 1명 필수 점수 ${pr.coreEach} × ${pr.needed}명). 추가 활동은 학생당 2점까지만 더해져요.</p>
    <label class="l">임무(역할) 배정 방식</label><div class="chips">${[['free', '학생 자유 선택'], ['quota', '임무별 정원 제한'], ['teacher', '교사 직접 배정']].map(([k, n]) => `<button class="chip ${set.roleMode === k ? 'on' : ''}" data-act="tRoleMode" data-v="${k}">${n}</button>`).join('')}</div>
    ${set.roleMode === 'quota' ? `<div class="g4">${Object.entries(D.roles).map(([k, r]) => `<label>${r.ic} <input type="number" min="1" max="40" data-in="tQuota" data-k="${k}" value="${(set.quota || {})[k] || Roles.quota(cls, k)}" aria-label="${r.n} 정원"></label>`).join('')}</div>` : ''}
    <label class="l">빈 역할 대체 확인 <small>(결석·기기 문제로 아무도 맡지 않은 역할만)</small></label>
    <div class="chips">${Object.entries(D.roles).map(([k, r]) => { const x = pr.roles[k]; return x.assigned ? `<span class="chip on">${r.ic} ${r.n} · ${x.assigned}명</span>` : `<button class="chip ${x.cover ? 'on' : ''}" data-act="tCover" data-v="${k}">${x.cover ? '✅' : '⬜'} ${r.ic} ${r.n} 공동 활동 확인</button>`; }).join('')}</div>
    <p class="tip">공동 목표는 네 역할 모두 최소한의 기여가 있어야 완성돼요. 빈 역할은 ① 학생 진행 표에서 다른 학생에게 대체 역할을 배정하거나 ② 반 전체가 그 역할의 활동을 함께 한 뒤 여기서 확인해요.</p>
    <label class="l">1차시 선택 미니게임 <small>(두루미의 긴 여행 · 두 마음을 잇는 다리)</small></label><div class="chips"><button class="chip ${set.games !== false ? 'on' : ''}" data-act="tGames">${set.games !== false ? '✅ 보이기' : '⬜ 숨기기 (시간이 부족할 때)'}</button></div>
    <label class="l">🎮 게임 조작 난이도 <small>(학습 분량과 별개 · 학급 점수·배지에 영향 없음 · 학생이 게임에서 바꿀 수도 있어요)</small></label><div class="chips">${Object.entries(PLAY_LV).map(([k, x]) => `<button class="chip ${(set.play || 'normal') === k ? 'on' : ''}" data-act="tPlay" data-v="${k}">${x.n}</button>`).join('')}</div>
    <label class="l">🔊 효과음 · ✨ 화면 효과</label><div class="chips"><button class="chip ${set.sound !== false ? 'on' : ''}" data-act="tSound">${set.sound !== false ? '🔊 효과음 켜짐' : '🔇 효과음 꺼짐 (학급 전체)'}</button><button class="chip ${set.fx === 'less' ? 'on' : ''}" data-act="tFx">${set.fx === 'less' ? '✨ 화면 효과 줄임 (흔들림·입자 최소)' : '✨ 화면 효과 보통'}</button></div>
    <label class="l">평화 공동 조사 대체 활동 승인 <small>(짝이 없거나 기기 문제가 있는 학생)</small></label>
    <div class="chips">${Array.from({ length: +set.size || 0 }, (_, i) => i + 1).map(n => `<button class="chip sm ${(set.alt || {})[n] ? 'on' : ''}" data-act="tAlt" data-v="${n}">${(set.alt || {})[n] ? '✅' : ''}${n}</button>`).join('')}</div>
    <p class="tip">승인한 학생은 가상 조사팀 정보로 지도를 완성하고 「선생님 승인 대체 활동」으로 기록돼요. 실제 친구 협력(온라인·직접 대화)과 따로 표시돼요.</p>
    ${set.roleMode === 'teacher' ? `<p class="tip">학생별 진행 표의 “임무” 칸에서 정해요.${Sync.mode !== 'server' ? ' 기기 저장 모드에서는 학생 태블릿의 “선생님 확인” 버튼에 PIN을 넣어 정해 줘요.' : ''}</p>` : ''}
    <label class="l" for="tjoin">학급 입장 코드 <small>(숫자 4~8자리, 비우면 없음)</small></label><input id="tjoin" maxlength="8" inputmode="numeric" data-in="tJoin" value="${esc(set.join || '')}" style="max-width:160px">
    ${Sync.mode !== 'server' ? `<label class="l" for="codes">학생 결과 코드 붙여 넣기</label><textarea id="codes" rows="3" placeholder="DMZ-6-3-…"></textarea><button class="btn green sm" data-act="tImport" style="margin-top:6px">결과 모으기</button>` : ''}
    <label class="l">기록 정리</label><button class="btn pink sm" data-act="tClear">${cls}반 기록 초기화…</button>
    <p class="tip">🔐 ${Sync.mode === 'server' ? '교사 계정으로 로그인되어 있어요. 학생 기록은 교사 계정만 볼 수 있어요.' : '기기 저장 모드의 PIN은 화면을 가리는 편의 기능이에요.'}</p></div></div></div>`;
}

Screens.teacher = {
  async render(root) {
    root.innerHTML = '<p>불러오는 중…</p>';
    if (!(await gate(root))) return;
    await loadRows(); if (location.hash.slice(1) !== 'teacher') return;
    root.innerHTML = dash();
    const busy = () => /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') || $('#modal').innerHTML;
    Life.interval(async () => { if (!busy()) { await loadRows(); if (location.hash.slice(1) === 'teacher') $('#app').innerHTML = dash(); } }, Sync.mode === 'server' ? 10000 : 30000);
    if (Sync.mode === 'server' && !watching) { watching = true; Sync.watchStudents(async () => { if (location.hash.slice(1) === 'teacher' && !busy()) { await loadRows(); $('#app').innerHTML = dash(); } }); }
  }
};

function csv() {
  const head = ['반', '번호', '별명', '결석', '임무', '1차시', '2차시', '3차시', '제출', '평화(개인)', '생명(개인)', '학급 기여 평화', '학급 기여 생명', '로봇 이름', '이동', '센서', '기능', '행동 규칙', '성공 미션', '안전하게 성공', '협력', '공동 조사 협력 방식', '평화', '생명', '배려', '책임', '협력 가치', '성찰1', '성찰2', '소감', '도운 생명·사람', '정한 규칙', '받은 도움', '평화 실천 약속', '갱신'];
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', ab = Klass.settings(cls).absent || [];
  const lines = rows.map(r => { const rb = r.robot || {}, ok = Object.entries(r.missions || {}).filter(([, m]) => m.ok), v = r.vals || {};
    return [r.cls, r.no, r.nick, ab.includes(r.no) ? 'O' : '', D.roles[r.role] ? D.roles[r.role].n : '', r.stage && r.stage.l1 ? 'O' : '', r.stage && r.stage.l2 ? 'O' : '', r.stage && r.stage.l3 ? 'O' : '', r.submitted ? 'O' : '', r.peace || 0, r.life || 0, r.classP || 0, r.classL || 0,
      rb.name, (find('moves', rb.move) || {}).n, (rb.sensors || []).map(x => find('sensors', x).n).join('/'), (rb.funcs || []).map(x => find('funcs', x).n).join('/'),
      (r.rules || []).map(x => find('conds', x.c).n + '→' + x.a.map(a => find('acts', a).n).join('→')).join(' | '), ok.map(([id]) => find('missions', id).n).join('/'), ok.filter(([, m]) => m.safe).length, r.helps || 0, ({ online: '태블릿 연결', offline: '짝과 직접 대화', alt: '교사 승인 대체 활동', virtual: '가상 로봇 도움만' })[((r.missions || {}).survey || {}).coop] || '',
      v.peace || 0, v.life || 0, v.care || 0, v.resp || 0, v.coop || 0, r.reflect && r.reflect.a != null ? D.reflect[0].o[r.reflect.a] : '', r.reflect && r.reflect.b != null ? D.reflect[1].o[r.reflect.b] : '', r.reflect ? r.reflect.text : '', r.reflect ? r.reflect.q1 || '' : '', r.reflect ? r.reflect.q2 || '' : '', r.reflect ? r.reflect.q3 || '' : '', r.promise || '', r.updated ? new Date(r.updated).toLocaleString('ko-KR') : ''].map(q).join(','); });
  return '﻿' + [head.map(q).join(','), ...lines, q('DMZ 탐험대 결과 · 만든 이: ' + C.CREDIT)].join('\r\n');
}
function download() { try { const b = new Blob([csv()], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `DMZ탐험대_${cls}반_결과_${new Date().toISOString().slice(0, 10)}.csv`; document.body.appendChild(a); a.click(); a.remove(); toast('CSV를 내려받았어요'); return true; } catch (e) { A.tCsvCopy(); return false; } }
const save = s => { Klass.saveSettings(cls, s); };
const redraw = () => { $('#app').innerHTML = dash(); };

Object.assign(A, {
  tPin: () => { const v = ($('#tpin').value || '').trim(); if (v && v === String(C.TEACHER_PIN)) { setUnlocked(true); render(); } else { SFX.play('fail'); toast('PIN이 달라요'); } },
  tLogin: async () => { const e = await Sync.signIn($('#tem').value.trim(), $('#tpw').value); if (e) $('#terr').textContent = '로그인 실패: ' + e; else render(); },
  tLogout: async () => { setUnlocked(false); if (Sync.mode === 'server') await Sync.signOut(); go('start'); },
  tCls: v => { cls = +v; render(); },
  tFull: () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('이 화면에서는 전체 화면을 쓸 수 없어요'); } },
  tLock: v => { const s = Klass.settings(cls); s.locks[v] = !s.locks[v]; save(s); redraw(); },
  tLevel: v => { const s = Klass.settings(cls); if (v === 'custom' && !s.custom) { const b = D.levels[s.level] || D.levels.basic; s.custom = { spots: b.spots.slice(), pieces: b.pieces.slice(), rules: b.rules, tests: b.tests.slice(), course: b.course, req: b.req, strict: b.strict }; } s.level = v; save(s); toast(`${v === 'custom' ? '사용자 지정' : D.levels[v].n} 모드로 바꿨어요. 학생 완료 조건과 공동 목표가 함께 바뀌어요.`, 3000); redraw(); },
  tCust: v => { const [k, x] = v.split(':'), s = Klass.settings(cls), c = s.custom = Object.assign({}, s.custom), val = k === 'pieces' ? +x : x;
    if (['spots', 'pieces', 'tests'].includes(k)) { const arr = c[k] = (c[k] || []).slice(), i = arr.indexOf(val); if (i >= 0) arr.splice(i, 1); else arr.push(val); }
    else if (k === 'course') c.course = !c.course; else if (k === 'strict') c.strict = x; else c[k] = +x;
    save(s); redraw(); },
  tAlt: v => { const s = Klass.settings(cls); s.alt = Object.assign({}, s.alt, { [v]: !(s.alt || {})[v] }); if (!s.alt[v]) delete s.alt[v]; save(s); redraw(); },
  tPlay: v => { const s = Klass.settings(cls); s.play = v; save(s); redraw(); },
  tSound: () => { const s = Klass.settings(cls); s.sound = s.sound === false; save(s); redraw(); },
  tFx: () => { const s = Klass.settings(cls); s.fx = s.fx === 'less' ? 'full' : 'less'; save(s); redraw(); },
  tGames: () => { const s = Klass.settings(cls); s.games = s.games === false; save(s); redraw(); },
  tCover: v => { const s = Klass.settings(cls); s.cover = Object.assign({}, s.cover, { [v]: !(s.cover || {})[v] }); save(s); redraw(); },
  tRoleMode: v => { const s = Klass.settings(cls); s.roleMode = v; save(s); redraw(); },
  tAbsent: (v, el) => { const s = Klass.settings(cls), n = +v; s.absent = (s.absent || []).filter(x => x !== n); if (el.checked) s.absent.push(n); save(s); redraw(); },
  tDemo: () => {
    const s = newStudent(DEMO_CLS, 1, '시연', true); Store.use(s);
    modal(`<h2>🎬 시연 모드</h2><p>교사가 학생 화면을 미리 해 보는 모드예요. 이 기록은 학생 기록·학급 점수·서버에 더해지지 않아요.</p><div class="row end"><button class="btn white" data-act="demoFill">완성된 예시로 보기</button><button class="btn green" data-act="demoStart">처음부터 해 보기</button></div>`);
  },
  demoStart: () => { closeModal(); go('explore'); },
  demoFill: () => { const s = Store.st; if (!s || !s.demo) return; const lv = Klass.level(DEMO_CLS);
    s.l1 = Object.assign(s.l1, { introSeen: true, done: true, found: ['crane', 'goral', 'otter', 'cat', 'route', 'msg', 'stork', 'egret'], pieces: [0, 1, 2, 3, 4, 5], acts: { wetland: true, forest: true, habitat: true, fence: true, tower: true }, talk: { a: 0, text: '' } });
    s.role = 'life'; s.robot = { name: '두루미 지킴이', color: '#9bc53d', body: 1, move: 'legs', sensors: ['heat', 'camera'], funcs: ['animal', 'record'] };
    s.rules = [{ cond: 'injured', acts: ['distance', 'observe', 'expert'] }, { cond: 'unsure', acts: ['stop', 'ask'] }, { cond: 'person', acts: ['guide'] }, { cond: 'trash', acts: ['collect', 'detour'] }];
    ['flat', 'rock', 'mud', 'sensor', 'rule', 'course'].forEach(id => s.tests[id] = Object.assign({ star: 3, ok: true, notes: ['시연용'], sig: V.testSig(s, id), hist: [3] }, id === 'course' ? { found: 2, can: 3, total: 5, rec: true, helped: true, hits: 0, zones: true } : {}));
    s.l2 = { reg: true, step: 6 }; V.reqMissions(s, lv).forEach(id => s.missions[id] = { ok: true, safe: true, tries: 1, sig: V.misSig(s, id), at: Date.now(), vals: ['life'] });
    s.promise = '친구 말을 끝까지 들을게요'; Store.save(); closeModal(); go('control'); },
  tImport: () => { const lines = ($('#codes').value || '').split(/\s+/).filter(Boolean); let ok = 0, bad = 0, other = 0, old = 0, out = 0;
    lines.forEach(l => { const s = decodeCode(l); if (!s) { bad++; return; } if (s.no > (+Klass.settings(s.cls).size || 40)) { out++; return; }
      const r = Klass.putSub(s, true); if (r === 'old') old++; else if (s.cls !== cls) other++; else ok++; });
    toast(`${ok}명 결과를 모았어요${other ? ` (다른 반 ${other}명은 그 반에 넣었어요)` : ''}${old ? ` · 이미 더 새 기록이 있어 건너뛴 코드 ${old}개` : ''}${out ? ` · 학급 인원보다 큰 번호 ${out}개 제외` : ''}${bad ? ` · 읽지 못하거나 형식이 맞지 않는 코드 ${bad}개` : ''}`, 4500); render(); },
  tDel: v => modal(`<h2>${cls}반 ${v}번 기록을 지울까요?</h2><p>${Sync.mode === 'server' ? '서버에서 이 학생 기록이 지워지고, 학생은 다시 등록할 수 있어요.' : '이 기기에 모인 결과와 이 기기에 저장된 학생 기록이 지워져요.'} 되돌릴 수 없어요.</p><div class="row end"><button class="btn white" data-act="close">취소</button><button class="btn pink" data-act="tDelOk" data-v="${v}">지우기</button></div>`),
  tDelOk: async v => { closeModal(); if (Sync.mode === 'server') await Sync.deleteStudent(cls, +v); else { Klass.delSub(cls, +v); Store.removeStudent(cls, +v); } render(); },
  tClear: () => modal(`<h2>${cls}반 기록을 초기화할까요?</h2><p class="warnbox">${Sync.mode === 'server' ? '서버의 모든 학생 기록' : '이 기기에 모인 결과와 이 기기의 학생 기록'}이 지워지고 되돌릴 수 없어요.</p>
    <p>① 먼저 백업을 내려받아요. ② 확인을 위해 <b>${cls}</b>를 입력해요.</p><div class="row"><button class="btn blue sm" data-act="tBackup">⬇️ CSV 백업 내려받기</button><input id="clsconf" inputmode="numeric" maxlength="2" placeholder="${cls}" style="max-width:90px"></div>
    <div class="row end"><button class="btn white" data-act="close">취소</button><button class="btn pink" data-act="tClearOk">초기화</button></div>`),
  tBackup: () => { download(); Screens.teacher._backup = cls; },
  tClearOk: async () => { if (($('#clsconf').value || '').trim() !== String(cls)) { toast('반 번호를 정확히 입력해요'); return; } if (Screens.teacher._backup !== cls) { toast('먼저 CSV 백업을 내려받아요'); return; }
    closeModal(); if (Sync.mode === 'server') { for (const r of rows) await Sync.deleteStudent(cls, r.no); } else { Klass.clear(cls); Store.listLocalStudents(cls).forEach(s => Store.removeStudent(cls, s.no)); } toast(`${cls}반 기록을 초기화했어요`); render(); },
  tCsv: () => download(),
  tCsvCopy: () => { try { navigator.clipboard.writeText(csv()).then(() => toast('📋 CSV를 복사했어요. 스프레드시트에 붙여 넣어요.'), () => toast('복사가 막혀 있어요')); } catch (e) { toast('복사가 막혀 있어요'); } }
});
IN.tSize = v => { const n = parseInt(v); if (!(n >= 1 && n <= 40)) return; const s = Klass.settings(cls); s.size = n; save(s); };
IN.tPart = v => { const n = parseInt(v); if (!(n >= 10 && n <= 100)) return; const s = Klass.settings(cls); s.part = n; save(s); };
IN.tJoin = v => { const s = Klass.settings(cls), j = v.replace(/\D/g, '').slice(0, 8); if (j && j.length < 4) return; s.join = j; save(s); };
IN.tAbsentList = v => { const s = Klass.settings(cls), extra = v.split(/[^0-9]+/).map(Number).filter(n => n >= 1 && n <= 40); s.absent = [...new Set(extra)]; save(s); };
IN.tQuota = (v, el) => { const n = parseInt(v); if (!(n >= 1 && n <= 40)) return; const s = Klass.settings(cls); s.quota = Object.assign({}, s.quota, { [el.dataset.k]: n }); save(s); };
IN.tAssign = (v, el) => { const s = Klass.settings(cls); s.assign = Object.assign({}, s.assign, { [el.dataset.no]: v }); if (!v) delete s.assign[el.dataset.no]; save(s); };
})();
