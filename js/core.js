/* 공통 기능: 저장·검증·점수·제출·동기화·효과음·조작·로봇 그림 — 만든 이: 민석쌤 */
(function () {
const C = window.DMZ_CONFIG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const resumeCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
const find = (list, id) => D[list].find(x => x.id === id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- 실행 중인 타이머·반복·이벤트를 한곳에서 정리 (화면 이동·미션 종료 시 모두 해제) ---------- */
const Life = {
  t: new Set(), i: new Set(), r: new Set(), l: [], gen: 0,
  timeout(f, ms) { const g = this.gen, id = setTimeout(() => { this.t.delete(id); if (g === this.gen) f(); }, ms); this.t.add(id); return id; },
  interval(f, ms) { const id = setInterval(f, ms); this.i.add(id); return id; },
  raf(f) { const g = this.gen, id = requestAnimationFrame(t => { this.r.delete(id); if (g === this.gen) f(t); }); this.r.add(id); return id; },
  on(el, ev, fn, o) { el.addEventListener(ev, fn, o); this.l.push([el, ev, fn, o]); },
  clear() { this.gen++; this.t.forEach(clearTimeout); this.i.forEach(clearInterval); this.r.forEach(cancelAnimationFrame); this.l.forEach(([e, v, f, o]) => e.removeEventListener(v, f, o)); this.t.clear(); this.i.clear(); this.r.clear(); this.l = []; }
};

/* ---------- 저장 (localStorage: 학급·번호별로 분리) ---------- */
const NS = 'dmz2';
const LS = {
  get(k, d) { try { const v = localStorage.getItem(NS + ':' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(NS + ':' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(NS + ':' + k); } catch (e) {} }
};
function newStudent(cls, no, nick, demo) {
  return { v: 3, cls, no, nick, demo: !!demo, token: rid(), resume: resumeCode(), created: Date.now(), updated: Date.now(), ver: 1, submittedVer: 0,
    l1: { found: [], acts: {}, pieces: [], fog: '', pos: null, done: false, talk: null, myMsg: '', introSeen: false, visited: [], events: [] },
    hero: 'boy', robot: { name: '', color: '', body: 0, move: '', sensors: [], funcs: [] },
    rules: [], tests: {}, l2: { reg: false, step: 0 },
    role: '', missions: {}, helps: 0, reflect: { a: null, b: null, text: '' }, promise: '' };
}
function migrate(st) {
  if (!st) return st;
  st.l1.visited = st.l1.visited || []; st.l1.events = st.l1.events || [];
  if (st.l1.introSeen == null) st.l1.introSeen = !!st.l1.seenIntro;
  if (st.l2.reg == null) st.l2.reg = !!st.l2.done;
  if (!st.resume) st.resume = resumeCode();
  if (st.promise == null) st.promise = '';
  const fm = st.missions && st.missions.fire; if (fm && fm.sig && fm.sig.split('|').length === 4) fm.sig = (st.robot.move || '') + '|' + fm.sig;   // v4 → v5: 산불 기록에 이동 장치 조건 추가
  return st;
}
const skey = (cls, no) => `s:${cls}:${no}`;
const DEMO_CLS = 0;

/* ---------- 학급 설정 ---------- */
/* 사용자 지정 수업: 평화와 생명의 핵심 활동은 빠지지 않게 최소 조건을 지켜요 */
const CORE_SPOTS = ['wetland', 'fence', 'tower'], CORE_PIECES = [1, 2, 5];
function customLevel(c) {
  c = c || {}; const b = D.levels.basic;
  const spots = D.spots.map(s => s.id).filter(id => CORE_SPOTS.includes(id) || (c.spots || b.spots).includes(id));
  const pieces = [0, 1, 2, 3, 4, 5].filter(i => CORE_PIECES.includes(i) || (c.pieces || b.pieces).includes(i));
  const tests = ['flat', 'rock', 'mud', 'sensor', 'rule'].filter(id => id === 'rule' || (c.tests || b.tests).includes(id));
  return { id: 'custom', strict: ['easy', 'basic', 'deep'].includes(c.strict) ? c.strict : 'basic', n: '사용자 지정', spots, pieces, rules: clamp(+c.rules || b.rules, 2, 6), tests, course: c.course == null ? b.course : !!c.course, req: clamp(+c.req || b.req, 1, 3) };
}
const defSettings = () => ({ size: C.DEFAULT_CLASS_SIZE, absent: [], level: 'basic', locks: { 1: false, 2: false, 3: false }, part: 80, roleMode: 'free', quota: {}, assign: {}, cover: {}, join: '' });
const Klass = {
  cache: {},
  settings(cls) { const s = Object.assign(defSettings(), LS.get('cset:' + cls, {}), this.cache[cls] || {}); s.locks = Object.assign({ 1: false, 2: false, 3: false }, s.locks); return s; },
  saveSettings(cls, s) { if (s.level === 'custom') s.lkey = 'custom:' + hash(JSON.stringify(customLevel(s.custom))); else delete s.lkey; this.cache[cls] = s; LS.set('cset:' + cls, s); return Sync.saveSettings(cls, s); },
  level(cls) { const s = this.settings(cls); return s.level === 'custom' ? customLevel(s.custom) : (D.levels[s.level] || D.levels.basic); },
  /* 수업 분량을 구분하는 열쇠: 사용자 지정은 내용까지 포함해요 (서버도 같은 값으로 제출을 확인해요) */
  lkey(cls) { const s = this.settings(cls); return s.level === 'custom' ? 'custom:' + hash(JSON.stringify(customLevel(s.custom))) : (D.levels[s.level] ? s.level : 'basic'); },
  subs(cls) { return LS.get('subs:' + cls, {}); },
  putSub(sum, imported) { if (sum.demo) return false; const all = this.subs(sum.cls), prev = all[sum.no];
    // 결과 코드: 같은 학생의 더 새 기록이 이미 있으면 덮어쓰지 않아요
    if (imported && prev && ((prev.ver || 0) > (sum.ver || 0) || ((prev.ver || 0) === (sum.ver || 0) && (prev.updated || 0) > (sum.updated || 0)))) return 'old';
    all[sum.no] = sum; LS.set('subs:' + sum.cls, all); return true; },
  delSub(cls, no) { const all = this.subs(cls); delete all[no]; LS.set('subs:' + cls, all); },
  clear(cls) { LS.set('subs:' + cls, {}); }
};

/* ---------- 재검증: 무엇이 바뀌면 어떤 기록을 다시 확인할지 ---------- */
const PART_SIG = {
  move: st => st.robot.move || '', sensors: st => st.robot.sensors.slice().sort().join(','), funcs: st => st.robot.funcs.slice().sort().join(','),
  rules: st => JSON.stringify(st.rules.map(r => [r.cond, r.acts]))
};
const TEST_DEPS = { flat: ['move'], rock: ['move'], mud: ['move'], sensor: ['sensors', 'move'], rule: ['rules'], course: ['move', 'sensors', 'funcs', 'rules'] };
/* 미션 기록을 다시 확인하는 조건: 실제 게임 판정에 쓰이는 부품·규칙만 (외형·색·이름은 기록 유지)
   산불은 이동 장치 속도·배터리를 쓰므로 move 포함 */
const MIS_DEPS = { rescue: ['move', 'sensors', 'funcs', 'rule:injured'], river: ['move', 'funcs', 'rule:trash'], fire: ['move', 'sensors', 'funcs', 'rule:fire', 'rule:unsure'],
  birds: ['move', 'rule:bird'], coexist: ['rule:person'], survey: ['funcs', 'rule:unsure'] };
function sig(st, deps) { return deps.map(d => d.startsWith('rule:') ? JSON.stringify((st.rules.find(r => r.cond === d.slice(5)) || {}).acts || null) : PART_SIG[d](st)).join('|'); }
const V = {
  testSig: (st, id) => sig(st, TEST_DEPS[id]),
  testValid: (st, id) => { const t = st.tests[id]; return !!t && t.sig === V.testSig(st, id); },
  testPass: (st, id) => V.testValid(st, id) && (id === 'rule' ? !!st.tests[id].ok : id === 'course' ? V.courseOk(st.tests.course, Klass.level(st.cls)).ok : true),
  /* 종합 시험: 시험 당시 기록을 지금 수업 분량의 조건과 다시 비교해요 (조건을 넘으면 다시 시험하지 않아도 돼요) */
  courseNeed(lv, can, total) { const k = lv.strict || 'basic'; return { find: Math.min(k === 'deep' ? 2 : 1, can), record: k !== 'easy' && can > 0, help: k === 'deep' && can < total, hits: k === 'deep' ? 2 : 3 }; },
  courseOk(t, lv) {
    if (!t || t.found == null) return { ok: !!(t && t.ok) && false, miss: ['종합 시험을 새 기준으로 다시 해요'] };
    const n = V.courseNeed(lv, t.can, t.total || 5), m = [];
    if (!t.zones) m.push('모든 지형 지나가기'); if (t.found < n.find) m.push(`내 센서로 대상 ${n.find}개 찾기`); if (n.record && !t.rec) m.push('기록·보고하기');
    if (n.help && !t.helped) m.push('도움 요청하기'); if (t.hits > n.hits) m.push(`보호 구역 부딪힘 ${n.hits}번 이하`);
    return { ok: !m.length, miss: m };
  },
  misSig: (st, id) => sig(st, MIS_DEPS[id]),
  misValid: (st, id) => { const m = st.missions[id]; return !!m && !!m.ok && m.sig === V.misSig(st, id); },
  misStale: (st, id) => { const m = st.missions[id]; return !!m && !!m.ok && m.sig !== V.misSig(st, id); },
  l1Need(lv) { return D.dex.filter(x => x.req && lv.spots.includes(x.spot)).map(x => x.id); },
  l1Ready(st, lv) {
    return st.l1.introSeen && lv.spots.every(s => st.l1.acts[s]) && V.l1Need(lv).every(id => st.l1.found.includes(id)) && lv.pieces.every(i => st.l1.pieces.includes(i));
  },
  l1(st, lv) { return !!st.l1.done && V.l1Ready(st, lv); },
  l2Missing(st, lv) {
    const m = [];
    if (!st.role) m.push('임무 고르기'); if (!st.robot.name.trim()) m.push('로봇 이름'); if (!st.robot.move) m.push('이동 장치');
    if (!st.robot.sensors.length) m.push('센서'); if (!st.robot.funcs.length) m.push('기능');
    if (st.rules.length < lv.rules || st.rules.some(r => !r.acts.length)) m.push(`행동 규칙 ${lv.rules}개`);
    const bad = V.unsafeRules(st); if (bad.length) m.push(`위험한 행동 빼기 (${bad.map(x => x.cond).join(', ')})`);
    lv.tests.forEach(id => { if (!V.testPass(st, id)) m.push(`${({ flat: '평지', rock: '바위', mud: '진흙', sensor: '센서 탐지', rule: '동물 보호 규칙' })[id]} 시험`); });
    if (lv.course && !V.testPass(st, 'course')) m.push('종합 시험장' + (V.testValid(st, 'course') ? ` (지금 수업 기준: ${V.courseOk(st.tests.course, lv).miss.join(', ')})` : ''));
    return m;
  },
  unsafeRules(st) { return st.rules.filter(r => r.acts.some(a => (D.acts.find(x => x.id === a) || {}).unsafe)).map(r => ({ cond: (D.conds.find(c => c.id === r.cond) || {}).n || r.cond, acts: r.acts.filter(a => (D.acts.find(x => x.id === a) || {}).unsafe) })); },
  l2(st, lv) { return !!st.l2.reg && !V.l2Missing(st, lv).length; },
  reqMissions(st, lv) { const r = D.roles[st.role]; return r ? r.missions.slice(0, lv.req) : []; },
  l3(st, lv) { const req = V.reqMissions(st, lv); return V.l2(st, lv) && req.length > 0 && req.every(id => V.misValid(st, id)); }
};

/* ---------- 점수: 필수(핵심) 점수와 추가 점수를 나눠요. 학급 게이지에는 추가 점수를 학생당 2점까지만 넣어요 ---------- */
const Score = {
  calc(st) {
    const lv = Klass.level(st.cls), req = V.reqMissions(st, lv);
    const core = { p: 0, l: 0 }, extra = { p: 0, l: 0 };
    if (V.l1(st, lv)) { core.p += 2; core.l += 2; }
    if (V.l2(st, lv)) { core.p += 1; core.l += 1; }
    D.missions.forEach(m => { if (!V.misValid(st, m.id)) return; const r = st.missions[m.id];
      if (req.includes(m.id)) { core.p += 1; core.l += 1; } else { extra.p += 1; extra.l += 1; }
      if (r.safe) extra[r.bonus === 'p' ? 'p' : 'l'] += 1; });
    extra.l += Math.floor(st.l1.found.filter(id => !(find('dex', id) || {}).req).length / 5);
    const coreMax = 3 + lv.req;
    return { p: core.p + extra.p, l: core.l + extra.l, core, extra, classP: Math.min(core.p, coreMax) + Math.min(extra.p, 2), classL: Math.min(core.l, coreMax) + Math.min(extra.l, 2), coreMax };
  },
  values(st) {
    const v = { peace: 0, life: 0, care: 0, resp: 0, coop: 0 };
    D.dex.forEach(x => { if (st.l1.found.includes(x.id)) v[x.kind === 'peace' ? 'peace' : 'life']++; });
    st.rules.forEach(r => r.acts.forEach(a => { const b = find('acts', a); if (b && b.v) v[b.v]++; }));
    Object.entries(st.missions).forEach(([id, m]) => { if (V.misValid(st, id)) (m.vals || []).forEach(k => v[k] = (v[k] || 0) + 1); });
    v.coop += st.helps || 0;
    return v;
  },
  stage(st) { const lv = Klass.level(st.cls); return { l1: V.l1(st, lv), l2: V.l2(st, lv), l3: V.l3(st, lv) }; }
};

/* ---------- 제출 ---------- */
function summary(st) {
  const lv = Klass.level(st.cls), sc = Score.calc(st), stg = Score.stage(st);
  const ms = {}; Object.entries(st.missions).forEach(([k, m]) => ms[k] = { ok: V.misValid(st, k), stale: V.misStale(st, k), safe: !!m.safe, tries: m.tries || 0, at: m.at || 0, coop: m.coopKind || '' });
  return { cls: st.cls, no: st.no, nick: st.nick, demo: !!st.demo, role: st.role, stage: stg, level: Klass.lkey(st.cls),
    l1: { found: st.l1.found.length, pieces: st.l1.pieces.length, spots: Object.keys(st.l1.acts).filter(k => D.spots.some(s => s.id === k) && st.l1.acts[k]).length },
    robot: { name: st.robot.name, color: st.robot.color, body: st.robot.body, move: st.robot.move, sensors: st.robot.sensors, funcs: st.robot.funcs },
    rules: st.rules.map(r => ({ c: r.cond, a: r.acts })), tests: Object.fromEntries(Object.keys(st.tests).map(k => [k, { star: st.tests[k].star || 0, ok: V.testPass(st, k) }])),
    missions: ms, req: V.reqMissions(st, lv), peace: sc.p, life: sc.l, classP: sc.classP, classL: sc.classL, vals: Score.values(st), helps: st.helps || 0,
    stuck: Object.values(st.missions).filter(m => !m.ok && m.tries >= 3).length, revokedAt: st.revokedAt || 0, reflect: st.reflect, promise: st.promise,
    submitted: !!st.submittedVer, ver: st.ver, updated: st.updated };
}
const Submit = {
  canSubmit(st) {
    const lv = Klass.level(st.cls), miss = [];
    if (!V.l1(st, lv)) miss.push('1차시 탐험 완료');
    const l2m = V.l2Missing(st, lv); if (l2m.length || !st.l2.reg) miss.push('2차시 로봇 등록' + (l2m.length ? ` (${l2m.slice(0, 2).join(', ')}${l2m.length > 2 ? ' …' : ''})` : ''));
    const req = V.reqMissions(st, lv);
    if (!st.role) miss.push('임무(역할) 정하기');
    else { const left = req.filter(id => !V.misValid(st, id)); if (left.length) miss.push('필수 미션: ' + left.map(id => find('missions', id).n + (V.misStale(st, id) ? '(로봇이 바뀌어 다시 확인)' : '')).join(', ')); }
    return miss;
  },
  submit(st) { if (this.canSubmit(st).length) return false; st.submittedVer = st.ver; Store.save(true); this.refresh(st); return true; },
  refresh(st) { Klass.putSub(summary(st)); },
  code(st) { return encodeCode(summary(st)); }
};

const Store = {
  st: null,
  key: () => skey(Store.st.cls, Store.st.no),
  local(cls, no) { return migrate(LS.get(skey(cls, no), null)); },
  use(st) { this.st = migrate(st); LS.set('cur', { cls: st.cls, no: st.no }); this.save(true); return this.st; },
  login(cls, no, nick, demo) {
    cls = +cls; no = +no;
    let st = this.local(cls, no) || newStudent(cls, no, nick, demo);
    if (nick) st.nick = nick;
    return this.use(st);
  },
  resume() { const c = LS.get('cur', null); if (c) { const st = this.local(c.cls, c.no); if (st) this.st = st; } return this.st; },
  logout() { this.st = null; LS.del('cur'); },
  save(silent) {
    const st = this.st; if (!st) return;
    if (!silent) st.ver++;
    st.updated = Date.now();
    if (st.submittedVer && Submit.canSubmit(st).length) {   // 조건이 깨지면 제출 자동 해제
      st.submittedVer = 0; st.revokedAt = Date.now();
      setTimeout(() => toast('🔄 로봇이나 역할이 바뀌어 제출이 잠시 풀렸어요. 바뀐 부분을 다시 확인하고 제출해요.', 4500), 50);
    }
    LS.set(skey(st.cls, st.no), st);
    if (!st.demo) { Submit.refresh(st); Sync.pushSoon(st); }
  },
  listLocalStudents(cls) {
    const out = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(`${NS}:s:${cls}:`)) out.push(migrate(JSON.parse(localStorage.getItem(k)))); } } catch (e) {}
    return out.sort((a, b) => a.no - b.no);
  },
  removeStudent(cls, no) { LS.del(skey(cls, no)); }
};

function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return (h % 65536).toString(16).padStart(4, '0'); }
function encodeCode(sum) {
  const json = JSON.stringify(sum), b = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `DMZ-${sum.cls}-${sum.no}-${b}-${hash(b)}`;
}
/* 결과 코드 내용 검사: 반·번호·역할·데이터 모양 */
function validSummary(o) {
  if (!o || typeof o !== 'object') return false;
  if (!C.CLASSES.includes(+o.cls) || !(+o.no >= 1 && +o.no <= 40)) return false;
  if (o.role && !D.roles[o.role]) return false;
  if (o.stage && typeof o.stage !== 'object') return false; if (o.missions && typeof o.missions !== 'object') return false;
  if (['classP', 'classL', 'ver'].some(k => o[k] != null && !Number.isFinite(+o[k]))) return false;
  return true;
}
function decodeCode(code) {
  const m = String(code).trim().match(/^DMZ-(\d+)-(\d+)-([A-Za-z0-9_-]+)-([0-9a-f]{4})$/);
  if (!m || hash(m[3]) !== m[4]) return null;
  try { const s = m[3].replace(/-/g, '+').replace(/_/g, '/'); const o = JSON.parse(decodeURIComponent(escape(atob(s + '==='.slice((s.length + 3) % 4))))); return (o.cls == m[1] && o.no == m[2] && validSummary(o)) ? o : null; } catch (e) { return null; }
}

/* ---------- 동기화 (Supabase가 설정된 경우에만, 끊기면 다시 연결) ---------- */
const Sync = {
  mode: 'local', sb: null, online: false, status: '기기 저장 모드', timer: null, retry: 0, listeners: [], err: '', pending: null,
  join(cls) { return LS.get('join:' + cls, ''); }, setJoin(cls, v) { LS.set('join:' + cls, v); },
  async init() {
    if (!C.SUPABASE_URL || !C.SUPABASE_ANON_KEY) return;
    try {
      await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js');
      this.sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
      this.mode = 'server'; this.online = true; this.status = '실시간 연동';
      for (const cls of C.CLASSES) await this.pullSettings(cls);
      this.sb.channel('dmz-classes').on('postgres_changes', { event: '*', schema: 'public', table: 'dmz_classes' }, p => {   // 교사 계정일 때만 실시간으로 받아요
        if (p.new && p.new.cls) { Klass.cache[p.new.cls] = Object.assign(defSettings(), p.new.settings || {}); this.emit('settings'); }
      }).subscribe();
      setInterval(async () => { const c = Store.st ? Store.st.cls : null; if (!c || Store.st.demo) return; const before = JSON.stringify(Klass.cache[c] || {}); await this.pullSettings(c); if (JSON.stringify(Klass.cache[c] || {}) !== before) this.emit('settings'); }, 20000);
      setInterval(() => { if (Store.st && !Store.st.demo) this.mark(Store.st, true); this.flush(); }, 60000);
      addEventListener('online', () => this.flush());
      addEventListener('offline', () => this.fail('인터넷 연결이 끊겼어요'));
    } catch (e) { this.mode = 'local'; this.status = '연결 실패 · 기기 저장 모드'; this.err = String(e.message || e); }
  },
  on(fn) { this.listeners.push(fn); }, emit(t) { this.listeners.forEach(f => f(t)); },
  fail(msg) { this.online = false; this.err = msg; this.status = '다시 연결 중'; this.emit('status');
    const wait = Math.min(30000, 2000 * 2 ** this.retry++); clearTimeout(this.rt); this.rt = setTimeout(() => { if (Object.keys(this.unsent()).length) this.flush(); else this.pullSettings(C.CLASSES[0]); }, wait); },
  ok() { if (!this.online) { this.online = true; this.status = '실시간 연동'; this.err = ''; this.emit('status'); } this.retry = 0; },
  async pullSettings(cls) {
    if (this.mode !== 'server') return;
    const { data, error } = await this.sb.rpc('dmz_class_settings', { p_cls: cls });
    if (error) return this.fail(error.message); this.ok();
    const keepJoin = (Klass.cache[cls] || {}).join; Klass.cache[cls] = Object.assign(defSettings(), data || {}); if (keepJoin) Klass.cache[cls].join = keepJoin;
  },
  async checkJoin(cls, code) { if (this.mode !== 'server') { const j = Klass.settings(cls).join; return !j || j === code; } const { data, error } = await this.sb.rpc('dmz_check_join', { p_cls: cls, p_join: code }); if (error) { this.fail(error.message); return null; } return !!data; },
  /* ---- 저장 대기열: 학생마다 따로 관리해요 (학생을 바꿔도 앞 학생의 미전송 기록이 남아요) ---- */
  unsent() { return LS.get('unsent', {}); },
  mark(st, on) { const u = this.unsent(), k = st.cls + ':' + st.no; if (on) u[k] = st.ver || 0; else delete u[k]; LS.set('unsent', u); },
  saveState() { if (this.mode !== 'server') return 'local'; const n = Object.keys(this.unsent()).length; return this.failing && n ? 'failed' : n ? 'pending' : 'saved'; },
  pushSoon(st) { if (this.mode !== 'server' || st.demo) return; this.mark(st, true); this.emit('status'); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 1200); },
  async flush() {   // 미전송 기록을 학생별로 차례대로 보내요
    if (this.mode !== 'server') return;
    for (const k of Object.keys(this.unsent())) { const [c, n] = k.split(':').map(Number); const st = (Store.st && Store.st.cls === c && Store.st.no === n) ? Store.st : migrate(LS.get(skey(c, n), null)); if (!st) { this.mark({ cls: c, no: n }, false); continue; } await this.push(st); if (this.failing) break; }
    this.emit('status');
  },
  async push(st) {
    if (this.mode !== 'server' || st.demo) return;
    this.inflight = this.inflight || {}; const k = st.cls + ':' + st.no;
    if (this.inflight[k]) { this.again = true; return; }   // 같은 학생의 저장 요청은 한 번에 하나씩, 순서대로
    this.inflight[k] = true;
    const state = Object.assign({}, st, { l1: Object.assign({}, st.l1, { fog: '' }) }), sentVer = st.ver || 0;
    const { data, error } = await this.sb.rpc('dmz_save', { p_cls: st.cls, p_no: st.no, p_join: this.join(st.cls), p_token: st.token, p_resume: st.resume, p_nick: st.nick, p_state: state, p_summary: summary(st), p_submitted: !!st.submittedVer, p_ver: sentVer });
    this.inflight[k] = false;
    if (error) {
      this.failing = true; this.emit('status');
      if (/token/.test(error.message)) { this.err = error.message; this.mark(st, false); this.emit('token'); }
      else if (/join/.test(error.message)) { this.err = error.message; this.emit('join'); }
      else if (/bad student/.test(error.message)) { this.err = '학급 인원보다 큰 번호예요'; this.mark(st, false); this.emit('badno'); }
      else this.fail(error.message);
      return;
    }
    this.failing = false; this.ok();
    const r = typeof data === 'string' ? { status: data } : (data || {});
    if (r.status === 'stale') { this.mark(st, false); this.stale = { cls: st.cls, no: st.no }; this.emit('stale'); return; }   // 서버에 더 새 기록이 있어요
    if ((this.unsent()[k] || 0) <= sentVer) this.mark(st, false);
    // 서버가 바꾼 역할은 이 기기에도 반영해요 (정원 초과·교사 배정)
    if (r.role !== undefined && (r.role || '') !== (st.role || '') && Store.st === st) { st.role = r.role || ''; toast(r.role ? `서버 확인: 임무가 ${D.roles[r.role].n}(으)로 정해졌어요.` : '서버 확인: 임무 정원이 차서 임무를 다시 골라야 해요.', 4500); Store.save(); this.emit('settings'); }
    this.emit('pushed'); this.emit('status');
    if (this.again) { this.again = false; if (Store.st) this.pushSoon(Store.st); }
  },
  async restore(cls, no, resume, token) { const { data, error } = await this.sb.rpc('dmz_restore', { p_cls: cls, p_no: no, p_join: this.join(cls), p_resume: resume || '', p_token: token }); if (error) return { error: error.message }; return { state: data }; },
  async pickRole(st, role) { const { data, error } = await this.sb.rpc('dmz_pick_role', { p_cls: st.cls, p_no: st.no, p_token: st.token, p_role: role }); if (error) return 'error'; return data; },
  async overview(cls) { const { data, error } = await this.sb.rpc('dmz_class_overview', { p_cls: cls, p_join: this.join(cls) }); if (error) { this.fail(error.message); return null; } this.ok(); return data; },
  async saveSettings(cls, s) { if (this.mode !== 'server') return true; const { error } = await this.sb.from('dmz_classes').upsert({ cls, settings: s }); if (error) { toast('설정 저장 실패: 교사 로그인이 필요해요'); return false; } return true; },
  /* 교사용 */
  async teacherSession() { if (this.mode !== 'server') return null; const { data } = await this.sb.auth.getSession(); return data.session; },
  async signIn(email, pw) { const { error } = await this.sb.auth.signInWithPassword({ email, password: pw }); return error ? error.message : ''; },
  async signOut() { if (this.sb) await this.sb.auth.signOut(); },
  async listStudents(cls) { const { data, error } = await this.sb.from('dmz_students').select('cls,no,nick,resume,summary,submitted,updated_at').eq('cls', cls).order('no'); if (error) { this.fail(error.message); return []; } this.ok(); return data; },
  async deleteStudent(cls, no) { const { error } = await this.sb.from('dmz_students').delete().eq('cls', cls).eq('no', no); return !error; },
  watchStudents(fn) { if (this.mode !== 'server') return; this.sb.channel('dmz-students').on('postgres_changes', { event: '*', schema: 'public', table: 'dmz_students' }, fn).subscribe(); },
  /* 협력 조사 방 */
  async coop(fn, args) { const st = Store.st; const { data, error } = await this.sb.rpc('dmz_coop_' + fn, Object.assign({ p_cls: st.cls, p_no: st.no, p_token: st.token }, args)); if (error) return { error: error.message }; return { data }; }
};
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('라이브러리를 불러오지 못했어요')); document.head.appendChild(s); }); }

/* ---------- 선택 이미지 에셋 (없으면 기본 그림으로 그려요) ---------- */
const Assets = { img: {}, ok: {},
  // 필요할 때 불러와요: 처음 쓰는 화면에서 get()을 부르면 그때 내려받아요 (초기 로딩 부담 줄이기)
  start(k) { const src = (C.ASSETS || {})[k]; if (!src || this.img[k]) return; const im = new Image(); im.decoding = 'async';
    im.onload = () => { this.ok[k] = true; document.dispatchEvent(new CustomEvent('sprites', { detail: k })); }; im.onerror = () => { this.ok[k] = false; }; im.src = src; this.img[k] = im; },
  get(k) { this.start(k); return this.ok[k] ? this.img[k] : null; },
  loading(k) { return !!this.img[k] && this.ok[k] === undefined; },
  prefetch(keys) { keys.forEach(k => this.start(k)); }
};

/* ---------- 효과음 ---------- */
const SFX = {
  ctx: null, on: !LS.get('mute', false),
  toggle() { this.on = !this.on; LS.set('mute', !this.on); return this.on; },
  play(name) {
    if (!this.on || (window.Store && Store.st && window.Klass && Klass.settings(Store.st.cls).sound === false)) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const seq = { click: [[660, .05]], find: [[784, .08], [988, .08], [1319, .16]], ok: [[523, .1], [659, .1], [784, .1], [1047, .24]],
        fail: [[330, .12], [262, .22]], shutter: [[1800, .03], [900, .05]], snap: [[180, .04], [520, .07]], warn: [[440, .1], [349, .16]], pick: [[880, .06], [1175, .08]],
        over: [[392, .16], [330, .16], [262, .18], [196, .4]], clear: [[523, .09], [659, .09], [784, .09], [1047, .12], [1319, .3]], coin: [[988, .05], [1568, .12]],
        hit: [[150, .08], [110, .12]], tick: [[1200, .03]], go: [[523, .08], [1047, .22]], boost: [[440, .06], [660, .06], [880, .14]], danger: [[880, .08], [660, .08]] }[name] || [[440, .05]];
      let t = this.ctx.currentTime;
      seq.forEach(([f, d]) => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d + .02); t += d * .9; });
    } catch (e) {}
  }
};

/* ---------- 조작: 키보드 + 가상 조이스틱 ---------- */
const Input = {
  keys: {}, joy: { x: 0, y: 0 }, onAction: null, run: false,
  running() { return !!(this.keys.shift || this.run); },
  vec() {
    let x = this.joy.x, y = this.joy.y; const k = this.keys;
    if (k.arrowleft || k.a) x -= 1; if (k.arrowright || k.d) x += 1; if (k.arrowup || k.w) y -= 1; if (k.arrowdown || k.s) y += 1;
    const m = Math.hypot(x, y); return m > 1 ? { x: x / m, y: y / m } : { x, y };
  },
  reset() { this.keys = {}; this.joy = { x: 0, y: 0 }; this.run = false; }
};
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) { Input.keys[k] = true; if (k.startsWith('arrow')) e.preventDefault(); }
  if (k === 'shift') Input.keys.shift = true;
  if ((k === ' ' || k === 'e' || k === 'enter') && Input.onAction && !uiBlocked()) { e.preventDefault(); Input.onAction(); }
});
addEventListener('keyup', e => { Input.keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => Input.reset());
document.addEventListener('visibilitychange', () => { if (document.hidden) Input.reset(); });
function joystick(base) {
  const knob = base.querySelector('.knob'); let id = null;
  const set = (x, y) => { Input.joy = { x, y }; knob.style.transform = `translate(${x * 42}px,${y * 42}px)`; };
  const move = e => { const r = base.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (m < .12) { x = 0; y = 0; } set(x, y); };
  base.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; base.setPointerCapture(id); move(e); });
  base.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const end = e => { if (e.pointerId === id) { id = null; set(0, 0); } };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
}

/* ---------- 로봇 그림 (부품마다 독립 레이어) ---------- */
function robotSVG(r, opt = {}) {
  r = r || {}; const c = r.color || '#5bc0eb', s = r.sensors || [], f = r.funcs || [], m = r.move, st = 'stroke="#1e4a2c" stroke-width="4"';
  const L = (id, body) => `<g class="part p-${id}">${body}</g>`;
  let back = '', legs = '', ex = '';
  if (m === 'wings') back = L('wings', `<path d="M58 92 L6 64 L16 100 L2 118 L58 122Z" fill="#dff4fc" ${st}/><path d="M142 92 L194 64 L184 100 L198 118 L142 122Z" fill="#dff4fc" ${st}/>`);
  if (f.includes('trash')) back += L('trash', `<rect x="130" y="96" width="34" height="36" rx="6" fill="#7ccf6a" ${st}/><path d="M136 104h22" stroke="#1e4a2c" stroke-width="3"/>`);
  if (m === 'wheel') legs = L('move', `<circle cx="74" cy="164" r="17" fill="#3a3a3a" ${st}/><circle cx="74" cy="164" r="6" fill="#ffd84d"/><circle cx="126" cy="164" r="17" fill="#3a3a3a" ${st}/><circle cx="126" cy="164" r="6" fill="#ffd84d"/>`);
  if (m === 'legs') legs = L('move', `<rect x="70" y="146" width="16" height="32" rx="6" fill="#9aa" ${st}/><rect x="114" y="146" width="16" height="32" rx="6" fill="#9aa" ${st}/><rect x="60" y="176" width="32" height="12" rx="6" fill="#555" ${st}/><rect x="108" y="176" width="32" height="12" rx="6" fill="#555" ${st}/>`);
  if (m === 'track') legs = L('move', `<rect x="44" y="146" width="112" height="34" rx="17" fill="#444" ${st}/>${[62, 84, 106, 128, 142].map(x => `<circle cx="${x}" cy="163" r="6" fill="#ffd84d"/>`).join('')}`);
  if (m === 'wings' || !m) legs += `<rect x="80" y="148" width="40" height="12" rx="6" fill="#9aa" ${st}/>`;
  if (s.includes('camera')) ex += L('camera', `<rect x="34" y="44" width="30" height="22" rx="6" fill="#555" ${st}/><circle cx="43" cy="55" r="6" fill="#8fd0fa"/>`);
  if (s.includes('sound')) ex += L('sound', `<path d="M136 42 q18 13 0 26" fill="#ffd84d" ${st}/><path d="M146 36 q26 19 0 38" fill="none" ${st}/>`);
  if (s.includes('air')) ex += L('air', `<rect x="108" y="88" width="26" height="22" rx="5" fill="#fff" ${st}/><path d="M113 95h16M113 103h16" stroke="#1e4a2c" stroke-width="3"/>`);
  if (s.includes('water')) ex += L('water', `<path d="M74 88 q-10 14 0 20 q10 -6 0 -20z" fill="#5cc3ef" ${st}/>`);
  if (f.includes('peace')) ex += L('peace', `<line x1="40" y1="150" x2="40" y2="92" ${st}/><path d="M40 92 l24 8 l-24 8z" fill="#fff" ${st}/>`);
  if (f.includes('record')) ex += L('record', `<rect x="66" y="128" width="20" height="16" rx="3" fill="#ffd84d" ${st}/>`);
  if (f.includes('fire') || f.includes('danger')) ex += L('alarm', `<rect x="92" y="2" width="16" height="6" rx="3" fill="#ff5a5a"/>`);
  if (f.includes('animal')) ex += L('animal', `<path d="M112 132 h14 v-6 h6 v6 h6 v6 h-6 v6 h-6 v-6 h-14z" fill="#fff" stroke="#e33" stroke-width="2"/>`);
  const bulb = s.includes('heat') ? '#ff5a5a' : '#ffd84d';
  return `<svg viewBox="0 0 200 200" ${opt.cls ? `class="${opt.cls}"` : ''} role="img" aria-label="${esc(r.name || '로봇')} 그림">
  <ellipse cx="100" cy="190" rx="66" ry="7" fill="#0002"/>${back}${legs}
  <rect x="55" y="80" width="90" height="70" rx="18" fill="${c}" ${st}/>
  <circle cx="100" cy="118" r="13" fill="#fff" ${st}/><path d="M94 120 q6 -14 12 -6 q-4 10 -12 6z" fill="#3f9b4c"/>
  <line x1="100" y1="30" x2="100" y2="14" ${st}/>${L('heat', `<circle cx="100" cy="12" r="7" fill="${bulb}" ${st}/>`)}
  <rect x="62" y="28" width="76" height="54" rx="16" fill="#fff" ${st}/>
  <circle cx="86" cy="54" r="8" fill="#1e4a2c"/><circle cx="114" cy="54" r="8" fill="#1e4a2c"/><circle cx="89" cy="51" r="2.5" fill="#fff"/><circle cx="117" cy="51" r="2.5" fill="#fff"/>
  <path d="M90 68 q10 8 20 0" fill="none" stroke="#1e4a2c" stroke-width="3" stroke-linecap="round"/>
  <circle cx="76" cy="66" r="4" fill="#ff8fa8"/><circle cx="124" cy="66" r="4" fill="#ff8fa8"/>${ex}</svg>`;
}
/* ---------- 그림 에셋 (스프라이트) — 없으면 기본 SVG로 그려요 ---------- */
const Sprites = { ok: {} };
const imgCache = {};
function loadImg(k, src) { const im = new Image(); im.onload = () => { Sprites.ok[k] = true; for (const x in imgCache) delete imgCache[x]; document.dispatchEvent(new Event('sprites')); }; im.src = src; Sprites[k] = im; }
loadImg('ani', 'assets/ani.webp'); loadImg('parts', 'assets/parts.webp'); loadImg('hero', 'assets/hero.webp'); loadImg('hero2', 'assets/hero2.webp'); loadImg('props', 'assets/props.webp');
/* 미션 소품 (assets/props.webp, 128칸) */
const PROP = { bottle: 0, can: 1, glass: 2, vinyl: 3, binBlue: 4, binGreen: 5, binYellow: 6, binRed: 7, deck: 8, sign: 9, lampOff: 10, lampOn: 11, lampShade: 12, rescue: 13, smoke: 14, fog: 15, fog2: 16, tent: 17 };
function drawProp(g, k, x, y, s) { const i = PROP[k]; if (!Sprites.ok.props || i == null) return false; g.drawImage(Sprites.props, (i % 6) * 128, Math.floor(i / 6) * 128, 128, 128, x - s / 2, y - s, s, s); return true; }
const propCache = {};
function propURL(k) { const i = PROP[k]; if (!Sprites.ok.props || i == null) return ''; if (propCache[k]) return propCache[k]; try { const c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(Sprites.props, (i % 6) * 128, Math.floor(i / 6) * 128, 128, 128, 0, 0, 128, 128); return (propCache[k] = c.toDataURL()); } catch (e) { return ''; } }
function propSVG(k, x, y, s) { const u = propURL(k); return u ? `<image href="${u}" x="${x}" y="${y}" width="${s}" height="${s}" style="image-rendering:pixelated;pointer-events:none"/>` : ''; }
function propHTML(k, size = 48, fb = '') { const i = PROP[k]; if (!Sprites.ok.props || i == null) return fb; return `<span class="spr" style="width:${size}px;height:${size}px;background-image:url(assets/props.webp);background-size:${size * 6}px ${size * 3}px;background-position:-${(i % 6) * size}px -${Math.floor(i / 6) * size}px"></span>`; }
const PART = { body: [0, 3, 1, 2], wheel: 4, legs: 5, track: 6, wings: 7, air: 8, camera: 9, heat: 10, sound: 11, water: 12, animal: 13, trash: 14, danger: 15, fire: 15, record: 16 };
function drawAni(g, a, x, y, s) { if (!Sprites.ok.ani || a == null) return false; g.drawImage(Sprites.ani, (a % 6) * 128, Math.floor(a / 6) * 128, 128, 128, x - s / 2, y - s, s, s); return true; }
function aniHTML(d, size = 48) {
  if (!d) return '';
  if (d.a == null) return `<span class="emo" style="font-size:${Math.round(size * .78)}px;width:${size}px;height:${size}px">${d.ic}</span>`;
  return `<span class="spr" role="img" aria-label="${esc(d.n)}" style="width:${size}px;height:${size}px;background-image:url(assets/ani.webp);background-size:${size * 6}px ${size * 4}px;background-position:-${(d.a % 6) * size}px -${Math.floor(d.a / 6) * size}px"></span>`;
}
function partHTML(id, size = 56) {
  const i = typeof id === 'number' ? id : PART[id];
  if (i == null) return `<span class="emo" style="font-size:${Math.round(size * .7)}px;width:${size}px;height:${size}px">🕊️</span>`;
  return `<span class="spr" style="width:${size}px;height:${size}px;background-image:url(assets/parts.webp);background-size:${size * 6}px ${size * 3}px;background-position:-${(i % 6) * size}px -${Math.floor(i / 6) * size}px"></span>`;
}
function drawHero(g, x, y, dir, frame, h = 80, kind) { kind = kind || (Store.st && Store.st.hero === 'girl' ? 'hero2' : 'hero'); if (!Sprites.ok[kind]) kind = 'hero'; if (!Sprites.ok[kind]) return false; const w = h * 64 / 104; g.drawImage(Sprites[kind], frame * 64, dir * 104, 64, 104, x - w / 2, y - h, w, h); return true; }
function robotCanvas(r) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 250; const g = c.getContext('2d');
  const P = (i, x, y, w, h, flip) => { g.save(); if (flip) { g.translate(240, 0); g.scale(-1, 1); } g.drawImage(Sprites.parts, (i % 6) * 160, Math.floor(i / 6) * 160, 160, 160, x, y, w, h); g.restore(); };
  const s = r.sensors || [], f = r.funcs || [];
  g.fillStyle = '#0002'; g.beginPath(); g.ellipse(120, 240, 80, 9, 0, 0, 7); g.fill();
  if (r.move === 'wings') P(PART.wings, 0, -72, 240, 240);
  f.forEach((id, k) => { if (PART[id] != null) P(PART[id], -14, 92, 104, 104, k === 1); });
  if (r.move && r.move !== 'wings') P(PART[r.move], 40, 85, 160, 160);
  if (!r.move || r.move === 'wings') { g.fillStyle = '#9aa7b4'; g.fillRect(100, 150, 40, 18); }
  const body = document.createElement('canvas'); body.width = body.height = 160; const bg = body.getContext('2d');
  const bi = PART.body[r.body || 0]; bg.drawImage(Sprites.parts, (bi % 6) * 160, Math.floor(bi / 6) * 160, 160, 160, 0, 0, 160, 160);
  if (r.color) { bg.globalCompositeOperation = 'source-atop'; bg.globalAlpha = .38; bg.fillStyle = r.color; bg.fillRect(0, 0, 160, 160); }
  g.drawImage(body, 50, 14, 140, 140);
  s.forEach((id, k) => P(PART[id], 4, 0, 80, 80, k === 1));
  if (f.includes('peace')) { g.font = '44px serif'; g.textAlign = 'center'; g.fillText('🕊️', f.indexOf('peace') ? 200 : 40, 160); }
  return c;
}
function robotImage(r) {
  r = r || {}; const key = JSON.stringify([r.color, r.body, r.move, r.sensors, r.funcs, !!Sprites.ok.parts]);
  if (!imgCache[key]) {
    if (Sprites.ok.parts) imgCache[key] = robotCanvas(r);
    else { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(robotSVG(r).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ')); imgCache[key] = im; }
  }
  return imgCache[key];
}
function robotHTML(r, cls = '') {
  if (!Sprites.ok.parts) return robotSVG(r, { cls });
  let u; try { u = robotImage(r).toDataURL(); } catch (e) { return robotSVG(r, { cls }); } return `<img class="rimg ${cls}" src="${u}" alt="${esc((r && r.name) || '로봇')} 그림">`;
}

/* ---------- 화면 도우미 ---------- */
/* ---------- 화면 도우미 ---------- */
function toast(t, ms = 2300) { const el = $('#toast'); if (!el) return; el.innerHTML = `<div class="toast" role="status">${t}</div>`; clearTimeout(toast.t); toast.t = setTimeout(() => el.innerHTML = '', ms); }
function modal(html, cls = '') { $('#modal').innerHTML = `<div class="ov" data-act="ovclose"><div class="dlg panel ${cls}" role="dialog" aria-modal="true">${html}</div></div>`; const b = $('#modal .dlg button, #modal .dlg input'); if (b) b.focus({ preventScroll: true }); }
function closeModal() { $('#modal').innerHTML = ''; }
function stars(n, max = 3) { return '<span class="stars" aria-label="별 ' + n + '개">' + '★'.repeat(n) + '<i>' + '★'.repeat(Math.max(0, max - n)) + '</i></span>'; }
async function sha(s) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dmz:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return 'h' + hash(s) + s.length; } }

if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
window.Screens = window.Screens || {}; window.A = window.A || {}; window.IN = window.IN || {};
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.in; if (k && IN[k]) IN[k](e.target.value, e.target); });
Object.assign(window, { $, $$, esc, rid, find, clamp, LS, Life, Store, Klass, Score, Submit, Sync, SFX, Input, joystick, robotSVG, robotImage, robotHTML, drawAni, aniHTML, partHTML, drawHero, drawProp, propHTML, propSVG, Sprites, Assets, V, toast, modal, closeModal, stars, summary, decodeCode, sha, newStudent, migrate, DEMO_CLS, TEST_DEPS, MIS_DEPS });
})();


/* ======================================================================
   v7 공통 게임 시스템 — 상태 · 카운트다운 · 일시 정지 · 효과 · 결과 화면
   ====================================================================== */
/* 일반 팝업(#modal)이나 결과 화면(#result)이 떠 있으면 게임 입력을 막아요 */
function uiBlocked() { return !!($('#modal') && $('#modal').innerHTML) || !!($('#result') && $('#result').innerHTML); }
/* 교사 설정: 효과음(sound) · 화면 효과(fx: full/less) · 조작 난이도(play: help/normal/challenge) */
const GameCfg = {
  set() { return Store.st ? Klass.settings(Store.st.cls) : {}; },
  fxLess() { return this.set().fx === 'less' || matchMedia('(prefers-reduced-motion: reduce)').matches; },
  level(game) { const own = Store.st && Store.st.play && Store.st.play[game]; return own || this.set().play || 'normal'; },
  setOwn(game, lv) { const s = Store.st; s.play = s.play || {}; s.play[game] = lv; Store.save(true); }
};
const PLAY_LV = { help: { n: '🤝 도움 모드', d: '느린 속도 · 넓은 통로 · 넉넉한 체력' }, normal: { n: '🙂 기본 모드', d: '표준 속도 · 알맞은 장애물' }, challenge: { n: '🔥 도전 모드', d: '빠른 속도 · 좁은 통로 · 최고 기록 도전' } };
/* 게임 상태: READY → COUNTDOWN → PLAYING ⇄ PAUSED → CLEAR / GAME_OVER (끝난 뒤에는 다시 시작할 때만 바뀌어요) */
function GameSM(onChange) {
  return { s: 'READY',
    set(n) { if (this.s === n) return false; if ((this.s === 'CLEAR' || this.s === 'GAME_OVER') && !['READY', 'COUNTDOWN'].includes(n)) return false; const o = this.s; this.s = n; onChange && onChange(n, o); return true; },
    is(...a) { return a.includes(this.s); }, get live() { return this.s === 'PLAYING'; }, get over() { return this.s === 'CLEAR' || this.s === 'GAME_OVER'; } };
}
/* 3·2·1·GO! (wrap 안에 겹쳐 그려요) */
function countdown(wrap, done) {
  const el = document.createElement('div'); el.className = 'cdown'; wrap.appendChild(el); let n = 3;
  const tick = () => { if (!el.isConnected) return; if (n > 0) { el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); SFX.play('tick'); n--; Life.timeout(tick, 650); }
    else { el.textContent = 'GO!'; el.classList.add('go'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); SFX.play('go'); Life.timeout(() => el.remove(), 550); done(); } };
  tick();
}
/* 일시 정지 버튼·P/Esc 키·다른 탭으로 가면 자동 정지 */
function pauseCtl(sm, wrap, opt = {}) {
  const show = () => { if (!sm.set('PAUSED')) return; Input.reset(); const d = document.createElement('div'); d.className = 'pausebox'; d.innerHTML = `<div class="panel center"><h2>⏸ 일시 정지</h2><p>${opt.note || '준비되면 계속해요.'}</p><div class="row center"><button class="btn green big" data-pz="go">▶ 계속하기</button>${opt.retry ? '<button class="btn white" data-pz="retry">↺ 처음부터</button>' : ''}<button class="btn white" data-pz="exit">${opt.exitLabel || '◀ 나가기'}</button></div></div>`; wrap.appendChild(d);
    d.addEventListener('click', e => { const b = e.target.closest('[data-pz]'); if (!b) return; d.remove(); if (b.dataset.pz === 'go') { sm.set('PLAYING'); opt.resume && opt.resume(); } else if (b.dataset.pz === 'retry') opt.retry(); else opt.exit(); }); };
  Life.on(document, 'visibilitychange', () => { if (document.hidden && sm.live) show(); });
  Life.on(window, 'keydown', e => { const k = e.key.toLowerCase(); if ((k === 'p' || k === 'escape') && sm.live && !uiBlocked()) { e.preventDefault(); show(); } });
  return show;
}
/* 화면 효과: 흔들림(짧게·약하게), 가장자리 경고, 파티클 (효과 줄이기 설정 반영) */
const Fx = {
  shake(el, amp = 6, ms = 220) { if (!el || GameCfg.fxLess()) return; el.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${amp}px,${-amp / 2}px)` }, { transform: `translate(${-amp}px,${amp / 2}px)` }, { transform: 'translate(0,0)' }], { duration: ms }); },
  edge(wrap, on, color = 'red') { let v = wrap.querySelector('.edgewarn'); if (!v) { v = document.createElement('div'); v.className = 'edgewarn'; wrap.appendChild(v); } v.dataset.c = color; v.classList.toggle('on', !!on); },
  burst(wrap, x, y, kind = 'spark', n = 10) { if (GameCfg.fxLess()) n = Math.min(n, 4); for (let i = 0; i < n; i++) { const p = document.createElement('i'); p.className = 'fxp ' + kind; const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 60; p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px'); wrap.appendChild(p); setTimeout(() => p.remove(), 800); } },
  float(wrap, x, y, text, cls = '') { const f = document.createElement('b'); f.className = 'fxf ' + cls; f.textContent = text; f.style.left = x + 'px'; f.style.top = y + 'px'; wrap.appendChild(f); setTimeout(() => f.remove(), 1000); },
  title(wrap, big, small = '') { wrap.querySelectorAll('.stitle').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'stitle'; t.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ''}`; wrap.appendChild(t); setTimeout(() => t.remove(), 2200); }
};
/* ---------- 결과 화면: 일반 팝업과 분리된 #result (바깥 클릭·Esc로 닫히지 않아요, 버튼으로만 진행) ---------- */
const GameResult = {
  el() { let r = $('#result'); if (!r) { r = document.createElement('div'); r.id = 'result'; document.body.appendChild(r); } return r; },
  open() { return !!($('#result') && $('#result').innerHTML); },
  hide() { const r = $('#result'); if (r) r.innerHTML = ''; },
  /* o: { type: 'over'|'clear'|'stage', title, sub, reason, rows:[[이름, 값]], tip, badge, best, meaning, stars, grade, buttons:[{t, act, v, cls}] , delay } */
  show(o) {
    const r = this.el(), over = o.type === 'over', d = o.delay != null ? o.delay : over ? 600 : 350, less = GameCfg.fxLess();
    r.innerHTML = `<div class="rs-dim ${over ? 'over' : 'clear'}"></div>`; SFX.play(over ? 'fail' : 'ok');
    setTimeout(() => { if (!r.innerHTML) return; SFX.play(over ? 'over' : 'clear');
      const stars = o.stars != null ? `<div class="rs-stars">${[1, 2, 3].map(i => `<span class="${i <= o.stars ? 'on' : ''}" style="animation-delay:${.15 * i}s">★</span>`).join('')}</div>` : '';
      r.innerHTML = `<div class="rs-dim ${over ? 'over' : 'clear'} on"></div>${!over && !less ? '<div class="rs-conf">' + Array.from({ length: 36 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .8}s;background:${['#ffd84d', '#7ccf6a', '#5bc0eb', '#ff8fa3', '#b28dff'][i % 5]}"></i>`).join('') + '</div>' : ''}
      <div class="rs-box ${over ? 'over' : 'clear'}" role="alertdialog" aria-modal="true" aria-label="${o.title}">
        <div class="rs-title">${o.title}</div>${o.sub ? `<div class="rs-sub">${o.sub}</div>` : ''}${stars}${o.grade ? `<div class="rs-grade">개인 등급 <b>${o.grade}</b></div>` : ''}
        ${o.reason ? `<p class="rs-reason">${over ? '❗ ' : ''}${o.reason}</p>` : ''}
        ${o.rows && o.rows.length ? `<table class="rs-rows">${o.rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>` : ''}
        ${o.best ? `<p class="rs-best">🏆 ${o.best}</p>` : ''}${o.badge ? `<p class="rs-badge">🏅 ${o.badge}</p>` : ''}
        ${o.meaning ? `<p class="rs-meaning">“${o.meaning}”</p>` : ''}${o.tip ? `<p class="rs-tip">💡 다음 도전 도움말: ${o.tip}</p>` : ''}${o.extra || ''}
        <div class="row center rs-btns">${(o.buttons || []).map((b, i) => `<button class="btn ${b.cls || (i === 0 ? (over ? 'orange' : 'green') : 'white')} ${i === 0 ? 'big' : ''}" data-rs="${i}">${b.t}</button>`).join('')}</div></div>`;
      r.querySelectorAll('[data-rs]').forEach(btn => btn.addEventListener('click', () => { const b = o.buttons[+btn.dataset.rs]; SFX.play('click'); GameResult.hide(); if (b.fn) b.fn(); else if (b.act) A[b.act](b.v); }));
      const f = r.querySelector('[data-rs="0"]'); if (f) f.focus();
    }, d);
  }
};
/* 개인 기록(학급 점수와 무관): 이전 성공 기록은 실패로 덮어쓰지 않아요 */
function gameRec(id) { const s = Store.st; s.l1.games = s.l1.games || {}; const g = s.l1.games[id] = Object.assign({ found: true, done: false, tries: 0, fails: 0 }, s.l1.games[id]); g.best = g.best || {}; return g; }
