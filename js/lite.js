/* 탐험편: 나의 탐험 기록 (이 기기에만 저장돼요) */
(function () {
const st = () => Store.st;
const BADGE = { crane: '🦢 두루미 여행', bridge: '🌉 마음의 다리', signal: '🚦 평화 지킴이' };
window.L1_BADGE = BADGE;
/* 나의 탐험 기록 */
Screens.done = {
  render(root) {
    const s = st(), lv = Klass.level(s.cls), ok = V.l1(s, lv), has = id => s.l1.found.includes(id);
    const life = D.dex.filter(x => x.kind !== 'peace' && has(x.id)), peace = D.dex.filter(x => x.kind === 'peace' && has(x.id));
    const t = s.l1.talk || {}, badges = Object.keys(s.l1.games || {}).filter(k => (s.l1.games[k] || {}).badge);
    root.innerHTML = `<section class="panel" style="max-width:880px;margin:16px auto">
      <span class="lesson">나의 탐험 기록</span><h1 class="title">${ok ? '🏅 탐험 완료!' : '🗺️ 탐험 중이에요'}</h1>
      <p class="sub">${esc(s.cls + '반 ' + s.no + '번 ' + (s.nick || ''))} · 탐험 장소 ${Object.keys(s.l1.acts).filter(k => s.l1.acts[k]).length}곳 · 평화 이야기 조각 ${s.l1.pieces.length}/6</p>
      <div class="two"><div class="ok"><b>🌱 만난 생명 (${life.length})</b><br>${life.map(x => esc(x.n)).join(', ') || '아직 없어요'}</div>
        <div class="ok"><b>🕊️ 평화를 배웠어요 (${peace.length})</b><br>${peace.map(x => esc(x.n)).join(', ') || '아직 없어요'}</div></div>
      ${t.a != null ? `<p class="infobox"><b>💬 DMZ가 ‘평화와 생명의 땅’인 까닭</b><br>${esc(TALK_OPTS[t.a] || '')}${t.text ? `<br>✏️ ${esc(t.text)}` : ''}</p>` : ''}
      ${s.l1.myMsg ? `<p class="ok">🕊️ 나의 평화 메시지: ${esc(s.l1.myMsg)}</p>` : ''}
      ${badges.length ? `<div class="chips">${badges.map(k => `<span class="chip on">🏅 ${BADGE[k] || k} 배지</span>`).join('')}</div>` : ''}
      <div class="row end"><button class="btn white" data-act="go" data-v="start">처음 화면</button><button class="btn green" data-act="go" data-v="explore">${ok ? '더 둘러보기' : '탐험 이어 하기'} ▶</button></div></section>`;
  }
};
})();
