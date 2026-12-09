/* 교사용 자료 및 시연 (시작 화면 버튼 또는 제목 5번 → PIN)
   메뉴 3가지: ① 자료 소개 및 활용 안내 ② 안개 없는 시연 모드 ③ 모범 답안 및 지도 참고
   학생 명단·점수 수집·CSV·서버 기능은 없어요. */
(function () {
let view = 'menu', open = false;
const C = window.DMZ_CONFIG;

function gate(root) {
  root.innerHTML = `<div class="center-box panel"><h2>📘 교사용 자료 및 시연</h2><p>PIN 번호를 입력해요.</p>
  <input id="tpin" type="password" inputmode="numeric" maxlength="8" placeholder="PIN" autocomplete="off"><button class="btn green wide" data-act="tPin">들어가기</button>
  <p class="tip"><a href="#start">학생 화면으로</a></p></div>`;
  setTimeout(() => { const i = $('#tpin'); if (i) { i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') A.tPin(); }); } }, 30);
}

function menu() {
  return `<div class="tmenu"><span class="lesson">교사용</span><h1 class="title">📘 교사용 자료 및 시연</h1>
  <p class="sub">수업 직전에 필요한 메뉴를 골라요. 학생 기록은 이 화면에서 모으거나 바꾸지 않아요.</p>
  <div class="tcards">
    <button class="tcard" data-act="tView" data-v="guide"><span class="ic">📖</span><b>자료 소개 및 활용 안내</b><small>교육 목적 · 권장 수업 운영 · 유의 사항</small></button>
    <div class="tcard demo"><span class="ic">🎬</span><b>안개 없는 시연 모드</b><small>전체 지도가 보이고 모든 장소·미니게임을 바로 열 수 있어요. 시연 기록은 학생 기록에 남지 않아요.</small>
      <div class="row center"><button class="btn green big" data-act="tDemo">▶ 시연 시작</button><button class="btn white sm" data-act="tDemo" data-v="story">📜 DMZ 이야기부터</button></div></div>
    <button class="tcard" data-act="tView" data-v="model"><span class="ic">✅</span><b>모범 답안 및 지도 참고</b><small>장소별 활동 · 정답과 해설 · 추가 발문 · 지도 유의점</small></button>
  </div>
  <div class="row center"><button class="btn white" data-act="tExit">🔒 닫고 학생 화면으로</button></div></div>`;
}

const back = `<div class="row"><button class="btn white sm" data-act="tView" data-v="menu">◀ 교사용 자료 메뉴</button></div>`;

function guide() {
  return `<div class="tdoc">${back}<h1 class="title">DMZ 탐험대 — 자료 소개 및 활용 안내</h1>
  <p>본 웹앱은 초등학교 4학년 도덕 ‘비무장 지대, 평화와 생명의 땅을 지켜요’ 단원과 연계하여 제작한 교사 자체 개발 보조 학습 자료입니다.</p>
  <p>DMZ의 역사적 의미와 생태적 가치를 이해하고, 평화와 생명 존중의 중요성을 경험하며 생활 속 실천 방법을 생각해 보는 것을 목적으로 합니다.</p>
  <p>게임 속 지도, 로봇, 생태 환경 및 미션은 학생의 이해를 돕기 위해 교육적으로 재구성한 가상의 설정으로 실제 DMZ의 지형이나 출입 환경과는 다릅니다.</p>
  <p>본 자료는 특정 국가의 정치 체제, 정당, 이념 또는 정책에 대한 지지나 반대를 유도하기 위한 자료가 아닙니다.</p>
  <p>교사는 학습 목표와 학생의 발달 수준을 고려하여 필요한 활동을 선택하고, 게임 활동 이후 평화와 생명 존중에 관한 생각 나누기 및 성찰 활동을 진행해 주시기 바랍니다.</p>
  <p>게임 점수 및 미션 달성 여부는 학생의 도덕적 성취도를 직접적으로 평가하는 기준이 아닙니다.</p>
  <p>본 자료는 AI 도구를 활용하여 제작한 교육용 콘텐츠이며 일부 이미지와 상황은 실제와 다를 수 있습니다.</p>
  <h2>권장 수업 운영 (1차시)</h2>
  <ul><li><b>도입</b>: DMZ의 역사적 의미와 자연환경 알아보기 (탐험을 시작하면 나오는 ‘DMZ 이야기’ 6장)</li>
  <li><b>전개</b>: 가상의 DMZ 탐험(습지 · 숲 · 동물 서식지 · 철책 주변 · 평화 전망대) 및 선택 미니게임</li>
  <li><b>정리</b>: 평화와 생명의 소중함에 관한 생각 나누기 (탐험 정리 · 가치 토의)</li></ul>
  <p>교사 시연이 필요하면 ‘안개 없는 시연 모드’로 전자칠판이나 TV에 전체 지도를 보여 줄 수 있어요. 모든 장소와 미니게임을 끝까지 하지 않아도 됩니다.</p>
  <h2>알아 두면 좋은 점</h2>
  <ul><li>탐험 지도, 생물의 위치, 두루미 비행 경로는 수업을 위해 단순하게 꾸민 가상 설정이에요. 실제 지형이나 철새 이동 경로와 다릅니다.</li>
  <li>학생은 반 · 번호 · 별명(실제 이름 아님)을 넣고 시작해요. 계정이나 학급 코드는 없어요.</li>
  <li>탐험 기록은 그 기기의 브라우저에만 저장되고, 이 웹앱이 서버로 보내는 학생 정보는 없어요. 같은 기기에서 같은 반 · 번호로 들어오면 이어서 할 수 있어요.</li>
  <li>사실 정보 참고: 국가기록원 6·25전쟁 기록, 통일부 DMZ 누리집(dmz.go.kr), 국립통일교육원 자료.</li></ul>${back}</div>`;
}

/* ---------- 모범 답안: 실제 게임 데이터(D, EXPLORE_REF, SIG_CARDS, GAME_MEANING)를 그대로 읽어 만들어요 ---------- */
const nm = id => (find('dex', id) || {}).n || id;
function routeAnswer(G) {   // 철책 주변: 출발(S) → 관찰 지점(G) 가장 짧은 안전한 길
  const H = G.length, W = G[0].length; let s; G.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'S') s = [x, y]; }));
  const prev = {}, q = [s], k = p => p.join(','); prev[k(s)] = null; let end = null;
  while (q.length) { const p = q.shift(); if (G[p[1]][p[0]] === 'G') { end = p; break; }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const n = [p[0] + dx, p[1] + dy]; if (n[0] < 0 || n[1] < 0 || n[0] >= W || n[1] >= H) return; const c = G[n[1]][n[0]]; if (c === 'R' || c === 'P' || k(n) in prev) return; prev[k(n)] = p; q.push(n); }); }
  const path = []; for (let p = end; p; p = prev[k(p)]) path.unshift(k(p));
  return `<div class="rgrid">${G.map((row, y) => [...row].map((c, x) => `<span class="rc g-${c}${path.includes(x + ',' + y) && c === '.' ? ' on' : ''}">${c === 'R' ? '🚧' : c === 'P' ? '🌸' : c === 'S' ? '🧒' : c === 'G' ? '🔭' : path.includes(x + ',' + y) ? '👣' : ''}</span>`).join('')).join('')}</div>`;
}
function card(o) {
  return `<div class="mqa"><h3>${o.title}</h3><table class="mt">
  ${o.place ? `<tr><th>탐험 장소</th><td>${o.place}</td></tr>` : ''}${o.npc ? `<tr><th>관련 안내</th><td>${o.npc}</td></tr>` : ''}
  <tr><th>활동</th><td>${o.task}</td></tr>${o.q ? `<tr><th>게임 속 질문·안내</th><td>${o.q}</td></tr>` : ''}
  <tr><th>${o.kind === 'value' ? '예시 답안' : '정답'}</th><td>${o.a}</td></tr>${o.why ? `<tr><th>해설</th><td>${o.why}</td></tr>` : ''}
  ${o.ask ? `<tr><th>추가 발문</th><td>${o.ask}</td></tr>` : ''}${o.note ? `<tr><th>지도 유의점</th><td>${o.note}</td></tr>` : ''}</table></div>`;
}
function model() {
  const R = window.EXPLORE_REF || {}, sp = id => { const s = find('spots', id); return `${s.ic} ${s.n}`; }, act = id => find('spots', id);
  const bird = (R.SCOPE || []).map(t => t.id), others = bird.filter(id => id !== 'crane');
  const dexBy = id => D.dex.filter(x => x.spot === id);
  const sig = (window.SIG_CARDS || []), area = { peace: '🕊️ 평화', life: '🌱 생명 존중', safe: '🛡️ 안전' };
  const M = window.GAME_MEANING || {}, BS = window.BRIDGE_STAGES || [];
  const out = [];
  out.push(`<h2>① DMZ의 역사적 의미 — 탐험 시작 이야기</h2>`);
  out.push(card({ title: 'DMZ 이야기 6장 (탐험을 처음 시작할 때)', place: '탐험 시작 지점', npc: '이야기 화면 (지도 위 ❓ 도움말 → 「DMZ 이야기 다시 보기」)', task: '이야기를 차례로 읽어요.',
    q: D.intro.map((x, i) => `${i + 1}. <b>${x.t}</b> — ${x.b}`).join('<br>'), kind: 'fact',
    a: '읽기 활동이라 따로 답하는 문제는 없어요. 핵심 사실: 1950년 6월 25일 6·25 전쟁 → 1953년 7월 27일 정전 협정 → 군사 분계선에서 남북으로 각각 2km씩, 군대와 무기를 두지 않기로 한 비무장 지대.',
    ask: 'DMZ는 왜 생겼을까요? / ‘정전’과 ‘종전’은 어떻게 다를까요? / DMZ가 생명의 땅이 된 까닭과 아직 남아 있는 아픔은 무엇일까요?',
    note: '역사적 사실(전쟁·정전·분단)과 가치 판단(평화의 소중함)을 구분해 이야기해요. 생태만 아름답게 그리지 말고 분단의 아픔과 위험도 함께 다뤄요.' }));
  out.push(`<h2>② DMZ의 자연환경 · 야생동물 관찰</h2>`);
  out.push(card({ title: `${sp('wetland')} — ${act('wetland').act}`, place: sp('wetland'), npc: '이동 중 안내 (“두루미 떼가 하늘로 날아올라요! 사람이 가까이 가면 놀라서 날아가니 조용히 지켜봐요.”)', task: act('wetland').intro,
    q: '🎯 꼭 찍을 것: 두루미 + 다른 새 2종', kind: 'fact',
    a: `<b>${nm('crane')}</b> + ${others.map(nm).join(' · ')} 가운데 2종`, why: '렌즈를 새에 맞추고 초점 게이지가 찰 때까지 기다렸다가 찍어요. 새가 수풀 뒤로 숨으면 기다려 줘요.',
    ask: '왜 가까이 가지 않고 망원경으로 볼까요? (사람이 가까이 가면 새가 놀라 날아가요)', note: '30초 사진 도전은 선택 활동이에요. 점수보다 “놀라게 하지 않고 관찰하기”를 강조해요.' }));
  out.push(card({ title: `${sp('forest')} — ${act('forest').act}`, place: sp('forest'), npc: '동반 로봇 (“산양일지도 몰라요. 소리를 따라 숲으로 가 볼까요?”)', task: act('forest').intro,
    q: `반짝이는 발자국 ${(R.TRAIL || []).length}개를 차례로 밟아 가요. 산양이 놀라지 않게 천천히!`, kind: 'fact',
    a: `발자국을 모두 따라간 뒤 바위 위에서 <b>${nm('goral')}</b>을 만나면 숲 탐험 완료`, why: find('dex', 'goral').f,
    ask: '동물의 흔적(발자국·울음소리)을 보면 무엇을 알 수 있을까요?', note: '실제 야생동물을 따라가거나 다가가면 안 된다는 점을 함께 짚어요.' }));
  out.push(card({ title: `${sp('habitat')} — ${act('habitat').act}`, place: sp('habitat'), npc: '이동 중 안내 (“점무늬… 삵인가 봐요. 서식지에서 조용히 관찰해 봐요.”)', task: act('habitat').intro,
    q: '동물이 고개를 내밀었을 때만 살짝 눌러 기록해요. 아무 때나 누르면 소리가 나서 동물이 숨어요. (수달·삵 기록하기)', kind: 'fact',
    a: `<b>${nm('otter')}</b>와 <b>${nm('cat')}</b>을 기록하면 완료 (${(R.HIDE || []).map(h => `${h.at}: ${nm(h.a)}`).join(' · ')})`,
    why: '아무 때나 3번 누르면 “너무 시끄러워요!” — 동물이 잠시 숨어요. 조용히 기다리는 것이 생명을 존중하는 관찰이에요.',
    ask: '야생동물을 만났을 때 지켜야 할 약속은 무엇일까요?', note: '정답 맞히기보다 기다림과 배려의 의미를 이야기해요.' }));
  out.push(card({ title: '숨은 관찰 지점 (탐험 중 반짝이는 곳)', place: '지도 곳곳(이동 중 나타남)', task: '반짝이는 곳에 가서 활동 버튼을 눌러요.', kind: 'fact',
    a: `${nm('kingfisher')} · ${nm('dragonfly')} 관찰`, why: '잠자리가 많다는 건 물가가 건강하다는 신호예요.', note: '선택 활동이에요.' }));
  out.push(`<h3 class="dexh">📖 생태 도감 (필수 생물 · 사실 정보)</h3><table class="mt dext"><tr><th>장소</th><th>생물</th><th>도감 설명(게임과 같음)</th></tr>${D.dex.filter(x => x.req).map(x => `<tr><td>${find('spots', x.spot).n}</td><td>${x.n}</td><td>${x.f}</td></tr>`).join('')}</table>`);
  out.push(`<h2>③ 평화 · 안전 — 철책 주변과 평화 전망대</h2>`);
  out.push(card({ title: `${sp('fence')} — ${act('fence').act}`, place: sp('fence'), npc: '동반 로봇 (“DMZ 모든 곳이 안전한 건 아니에요. 그래서 우리는 정해진 길로만 다녀요.”)', task: act('fence').intro,
    q: '🧒에서 🔭까지 이웃한 칸을 눌러 길을 이어요. 🚧 출입 제한 구역과 🌸 보호 식물은 피해요.', kind: 'fact',
    a: `가장 짧은 안전한 길 (👣):${routeAnswer(R.GRID || ['S.G'])}`, why: '출입 제한 구역에 들어가지 않기로 한 약속과 보호 식물을 지키면 사람도 자연도 안전해요.',
    ask: '실제 DMZ나 위험한 장소에서는 어떻게 해야 할까요? (허가 없이 들어가지 않기, 정체를 알 수 없는 물체 만지지 않기)', note: '게임 속 길은 가상이에요. 실제 DMZ는 허가 없이 들어갈 수 없다는 점을 꼭 덧붙여요.' }));
  out.push(card({ title: `${sp('tower')} — ${act('tower').act}`, place: sp('tower'), npc: '동반 로봇 (“어딘가에서 평화 이야기 조각이 반짝여요! 노란 안내선을 따라가 봐요.”)', task: act('tower').intro,
    q: '조각을 이야기 순서대로 눌러 이어 붙여요. (과거 → 지금 → 미래)', kind: 'fact',
    a: D.story.map((x, i) => `${i + 1}. <b>${x.t}</b> — ${x.b}`).join('<br>'), why: '과거(전쟁의 흔적·정전) → 지금(생명의 회복·이어진 생태계) → 미래(존중·우리가 만드는 평화) 순서예요. 모은 조각만 순서대로 이어요.',
    ask: '평화를 위해 지금 우리 교실에서 할 수 있는 일은 무엇일까요?', note: '‘정전’은 싸움을 멈춘 것이고 전쟁이 완전히 끝난(종전) 것은 아니라는 점을 구분해요.' }));
  out.push(card({ title: '나의 평화 다짐 (평화 이야기 완성 뒤, 선택)', place: sp('tower'), task: '평화 다짐을 한 줄로 남겨요.', kind: 'value',
    a: '예) 서로 다른 생각도 끝까지 들어 줄게요. / 친구와 다투면 먼저 이야기를 들어 볼게요. / 생명을 함부로 대하지 않을게요.',
    note: '예시와 달라도 학생이 까닭을 설명할 수 있으면 존중해요. 특정 정치적 주장 대신 생활 속 실천으로 이어지게 도와요.' }));
  out.push(`<h2>④ 마지막 성찰 — 탐험 정리 · 가치 토의</h2>`);
  out.push(card({ title: '탐험 정리 · 가치 토의 (평화 전망대에서 탐험 마무리)', place: sp('tower'), task: '필수 장소·생물·조각을 모두 모으면 「탐험 정리하기」가 열려요.',
    q: 'DMZ가 ‘평화와 생명의 땅’인 까닭을 친구와 이야기해 보고, 내 생각에 가장 가까운 것을 골라요.<br>' + (R.TALK_OPTS || []).map((o, i) => `${i + 1}) ${o}`).join('<br>'), kind: 'value',
    a: '정해진 정답은 없어요. 네 보기 모두 근거가 있는 생각이에요. 한 줄 생각 예) “DMZ는 아픈 역사가 있지만 생명이 다시 살아난 곳이라고 생각해요.” / “약속을 지키면 생명을 지킬 수 있는 곳이라고 생각해요.”',
    why: '탐험 완료 창: DMZ는 6·25 전쟁 이후 정전협정에 따라 만들어진 곳이에요. 분단의 아픔을 간직하고 있지만, 다양한 생물이 살아가는 생태적으로 소중한 공간이기도 해요.',
    ask: '왜 그 보기를 골랐나요? 친구가 고른 보기에서 새롭게 알게 된 점은 무엇인가요?', note: '예시 답안과 다르더라도 학생이 합리적인 이유를 설명한다면 존중해 주세요. 하나의 정치적 입장을 정답으로 이끌지 않아요.' }));
  out.push(`<h2>⑤ 선택 미니게임</h2>`);
  out.push(card({ title: '🦢 두루미의 긴 여행 (습지 관찰 뒤 열림)', place: sp('wetland'), task: '두루미의 높이를 조절해 노란 안전 통로로 지나가고, 먹구름·조명 기둥을 피해 목적지 습지에 내려앉아요.', kind: 'fact',
    a: '안전 통로로 날아 목적지 습지에 도착하면 성공', why: `결과 화면: “${M.crane || ''}”`, ask: '철새가 쉬어 갈 곳이 사라지면 어떤 일이 생길까요?',
    note: '특정 지역이나 방향으로 보내는 게임이 아니라 ‘철새가 안전하게 이동하도록 돕는’ 활동이에요. 경로는 가상이에요.' }));
  out.push(card({ title: '🌉 두 마음을 잇는 다리 (평화 이야기 완성 뒤 열림)', place: sp('tower'), task: '두 탐험가를 번갈아 움직여 서로 도와 다리를 이어요.', kind: 'fact',
    q: BS.map(x => `<b>${x.n}</b> — ${x.tip}`).join('<br>'), a: '두 사람 모두 깃발에 도착하면 성공',
    why: [...(M.bridge || []), M.bridgeEnd].filter(Boolean).map(x => `“${x}”`).join('<br>'), ask: '친구와 서로 다른 정보를 나누었을 때 무엇이 좋았나요?', note: '짝과 함께 하면 협력의 의미가 더 잘 드러나요.' }));
  out.push(`<div class="mqa"><h3>🚦 평화 신호등 (평화 전망대 활동 뒤 열림) — 카드 ${sig.length}장 정답과 해설</h3>
    <p>상황을 보고 좋은 행동이면 ✔ GO, 멈추고 생각해야 하면 ✖ STOP. 결과 화면: “${M.signal || ''}”</p>
    <table class="mt sigt"><tr><th>영역</th><th>카드 문장</th><th>정답</th><th>해설(게임과 같음)</th></tr>${sig.map(c => `<tr><td>${area[c.area] || c.area}</td><td>${c.t}</td><td class="${c.go ? 'go' : 'stop'}">${c.go ? '✔ GO' : '✖ STOP'}</td><td>${c.why}</td></tr>`).join('')}</table>
    <p class="tip">지도 유의점: 카드는 생명 존중 · 대화와 존중 · 안전 행동을 판단해요. 특정 정책이나 정치적 입장에 대한 찬반을 묻는 카드는 없어요. 추가 발문: “STOP 카드의 상황이라면 어떻게 바꾸면 GO가 될까요?”</p></div>`);
  return `<div class="tdoc model">${back}<h1 class="title">✅ 모범 답안 및 지도 참고</h1>
  <p class="sub">이 화면은 게임에 실제로 들어 있는 문장과 정답을 그대로 불러와 보여 줘요. 사실을 묻는 활동은 <b>정답</b>, 생각을 묻는 활동은 <b>예시 답안</b>으로 적었어요. 예시와 달라도 학생이 합리적인 까닭을 말하면 존중해 주세요.</p>
  ${out.join('')}${back}</div>`;
}

Screens.teacher = {
  render(root) {
    if (!open) { view = 'menu'; return gate(root); }
    root.innerHTML = `<section class="tpage">${view === 'guide' ? guide() : view === 'model' ? model() : menu()}</section>`;
  }
};
Object.assign(A, {
  tPin: () => { const v = ($('#tpin') || {}).value || ''; if (v === String(C.TEACHER_PIN)) { open = true; view = 'menu'; SFX.play('ok'); render(); } else { SFX.play('fail'); toast('PIN이 맞지 않아요'); } },
  tView: v => { view = v || 'menu'; SFX.play('click'); render(); scrollTo(0, 0); },
  tExit: () => { open = false; view = 'menu'; go('start'); },
  /* 안개 없는 시연: 학생 기록과 분리된 임시 탐험대원(저장하지 않음)으로 지도를 열어요 */
  tDemo: v => { const d = newStudent(0, 0, '교사 시연', true); d.l1.introSeen = v !== 'story'; Store.use(d); SFX.play('ok'); go('explore'); }
});
window.teacherOpen = () => open;
})();
