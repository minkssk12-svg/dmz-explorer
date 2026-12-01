/* 수업 데이터 — 만든 이: 민석쌤
   글귀·생물·미션 내용은 여기서 고치면 됩니다. */
window.D = {
  values: {
    peace: { n: '평화', ic: '🕊️' }, life: { n: '생명', ic: '🌱' }, care: { n: '배려', ic: '💛' },
    resp: { n: '책임', ic: '🛡️' }, coop: { n: '협력', ic: '🤝' }
  },

  /* ── 1차시: 탐험 지점 ── */
  spots: [ /* x, y: 탐험 지도 그림(1672×941) 위 좌표 */
    { id: 'wetland', n: '습지', ic: '💧', x: 345, y: 812, act: '망원경으로 살펴보기', val: 'life',
      intro: '겨울이면 두루미가 찾아오는 습지예요. 망원경으로 조용히 생물을 찾아봐요.' },
    { id: 'forest', n: '숲', ic: '🌲', x: 1130, y: 292, act: '생명의 흔적 따라가기', val: 'life',
      intro: '바위숲에 산양이 지나간 흔적이 있어요. 발자국을 차례로 따라가 봐요.' },
    { id: 'habitat', n: '동물 서식지', ic: '🪨', x: 1352, y: 738, act: '조용히 관찰하기', val: 'life',
      intro: '동굴과 계곡물 주변에 동물들이 살아요. 소리 내지 말고 나타날 때만 살짝 기록해요.' },
    { id: 'fence', n: '철책 주변', ic: '🚧', x: 1070, y: 405, act: '안전한 관찰 길 찾기', val: 'peace',
      intro: '함부로 들어갈 수 없는 출입 제한 구역이 있어요. 약속을 지키며 안전한 길을 찾아요.' },
    { id: 'tower', n: '평화 전망대', ic: '🔭', x: 1382, y: 268, act: '평화 이야기 완성하기', val: 'peace',
      intro: '탐험하며 모은 평화 이야기 조각을 차례대로 이어 하나의 이야기를 완성해요.' }
  ],

  /* 생태 도감 (req: 1차시 필수, a: 동물 그림 번호) */
  dex: [
    { id: 'crane', n: '두루미', a: 0, spot: 'wetland', req: true, f: '머리 꼭대기가 붉어요. 겨울에 DMZ 근처 습지와 논에서 지내는 멸종 위기 철새예요.' },
    { id: 'goral', n: '산양', a: 1, spot: 'forest', req: true, f: '험한 바위산에 사는 멸종 위기 동물이에요. 사람을 만나면 바위 뒤로 숨어요.' },
    { id: 'otter', n: '수달', a: 3, spot: 'habitat', req: true, f: '물가 굴에 살며 헤엄을 잘 쳐요. 깨끗한 물이 필요한 멸종 위기 동물이에요.' },
    { id: 'cat', n: '삵', a: 4, spot: 'habitat', req: true, f: '고양이를 닮았지만 야생 동물이에요. 몸에 점무늬가 있고 밤에 주로 움직여요.' },
    { id: 'route', n: '안전한 관찰 길', ic: '🧭', spot: 'fence', req: true, kind: 'peace', f: '출입 제한 구역과 보호 식물을 피해 찾은 길이에요. 약속을 지키는 것이 평화의 시작이에요.' },
    { id: 'msg', n: '평화 이야기', ic: '🕊️', spot: 'tower', req: true, kind: 'peace', f: '흩어진 조각을 차례대로 이어 완성한 DMZ 평화 이야기예요.' },
    { id: 'stork', n: '먹황새', a: 2, spot: 'wetland', f: '온몸이 검고 부리와 다리가 붉은 아주 귀한 새예요.' },
    { id: 'egret', n: '백로', a: 6, spot: 'wetland', f: '하얀 깃털의 새예요. 얕은 물에서 물고기를 잡아요.' },
    { id: 'mandarin', n: '원앙', a: 11, spot: 'wetland', f: '수컷의 깃털이 알록달록해요. 천연기념물이에요.' },
    { id: 'mallard', n: '청둥오리', a: 10, spot: 'wetland', f: '수컷은 머리가 초록빛이에요. 겨울에 무리 지어 와요.' },
    { id: 'raccoon', n: '너구리', a: 8, spot: 'habitat', f: '눈 주위가 검어요. 밤에 먹이를 찾아다녀요.' },
    { id: 'weasel', n: '족제비', a: 9, spot: 'habitat', f: '몸이 길고 날쌔요. 물가와 풀숲을 오가요.' },
    { id: 'deer', n: '노루', a: 5, spot: 'forest', f: '엉덩이에 흰 털이 있는 사슴 무리예요. 숲 가장자리에 살아요.' },
    { id: 'boar', n: '멧돼지', a: 7, spot: 'forest', f: '새끼 때는 몸에 줄무늬가 있어요. 땅을 파서 먹이를 찾아요.' },
    { id: 'woodpecker', n: '오색딱따구리', a: 18, spot: 'forest', f: '부리로 나무를 두드려 벌레를 찾아요.' },
    { id: 'owl', n: '수리부엉이', a: 19, spot: 'forest', f: '밤에 활동하는 큰 올빼미 무리예요. 천연기념물이에요.' },
    { id: 'squirrel', n: '청설모', a: 21, spot: 'forest', f: '귀 끝에 털이 있어요. 나무를 타며 열매를 모아요.' },
    { id: 'rabbit', n: '멧토끼', a: 20, spot: 'fence', f: '풀밭에서 풀을 뜯어요. 귀가 길어 소리를 잘 들어요.' },
    { id: 'hedgehog', n: '고슴도치', a: 22, spot: 'fence', f: '위험하면 몸을 동그랗게 말아 가시로 지켜요.' },
    { id: 'fish', n: '버들치', a: 12, spot: 'habitat', f: '맑고 차가운 계곡물에 사는 작은 물고기예요.' },
    { id: 'salamander', n: '도롱뇽', a: 14, spot: 'habitat', f: '깨끗한 계곡 근처에 살아요. 물이 깨끗한지 알려 주는 생물이에요.' },
    { id: 'frog', n: '참개구리', a: 13, spot: 'wetland', f: '논과 습지에 살며 해충을 잡아먹어요.' },
    { id: 'turtle', n: '남생이', a: 23, spot: 'wetland', f: '물가에 사는 우리나라 토종 거북이에요. 멸종 위기 동물이에요.' },
    { id: 'kingfisher', n: '물총새', a: 17, spot: 'habitat', f: '물속으로 쏜살같이 뛰어들어 물고기를 잡아요.' },
    { id: 'dragonfly', n: '잠자리', a: 15, spot: 'wetland', f: '물에서 애벌레 시기를 보내요. 습지가 건강하다는 신호예요.' },
    { id: 'butterfly', n: '호랑나비', a: 16, spot: 'fence', f: '꽃의 꿀을 먹으며 꽃가루를 옮겨 줘요.' },
    { id: 'flower', n: '금강초롱꽃', ic: '🪻', spot: 'forest', f: '우리나라에만 사는 보랏빛 꽃이에요. 높은 산 그늘에서 자라요.' },
    { id: 'ribbon', n: '평화 리본', ic: '🎗️', spot: 'tower', kind: 'peace', f: '헤어진 가족이 다시 만나기를 바라며 사람들이 묶어 둔 리본이에요.' }
  ],

  /* 1차시 시작 이야기 (초등 4학년 눈높이, 정전≠종전) */
  intro: [
    { t: '한반도에 전쟁이 일어났어요', b: '1950년, 한반도에서 전쟁이 일어났어요. 많은 사람이 다치고, 가족과 헤어진 사람도 많았어요.', pic: 'war' },
    { t: '1953년, 싸움을 멈추기로 약속했어요', b: '1953년에 ‘정전 협정’을 맺었어요. 정전은 싸움을 잠시 멈춘 것이에요. 전쟁이 완전히 끝난 ‘종전’은 아직 이루어지지 않았어요.', pic: 'paper' },
    { t: '비무장 지대가 생겼어요', b: '남과 북 사이에 무기를 두지 않기로 한 땅, 비무장 지대(DMZ)가 만들어졌어요. 길이는 약 248km예요.', pic: 'map' },
    { t: '생명이 깃든 곳이 생겼어요', b: '사람이 함부로 들어가지 못한 여러 곳에서 두루미, 산양, 수달 같은 생물이 살아가게 되었어요.', pic: 'life' },
    { t: '아직 위험도 남아 있어요', b: 'DMZ 모든 곳이 안전하거나 자연이 다 지켜진 것은 아니에요. 전쟁의 흔적과 위험한 물건이 남은 곳도 있어서 허락 없이 들어가면 안 돼요.', pic: 'fence' },
    { t: '우리가 평화의 땅으로 가꿔요', b: '앞으로 DMZ를 평화와 생명이 함께하는 곳으로 만들어 가는 일은 우리 모두의 몫이에요. 지금부터 가상 탐험을 떠나요!', pic: 'kids' }
  ],

  /* 평화 이야기 조각 (순서 = 이야기 순서) */
  story: [
    { t: '전쟁의 흔적', b: '전쟁으로 많은 사람이 다치고 가족과 헤어졌어요. DMZ에는 지금도 그 흔적이 남아 있어요.' },
    { t: '정전과 평화', b: '1953년 싸움을 멈추기로 약속했어요. 하지만 아직 전쟁이 완전히 끝난 것은 아니에요.' },
    { t: '생명의 회복', b: '사람의 발길이 적은 곳에서 두루미와 산양 같은 생명이 다시 살아가게 되었어요.' },
    { t: '하나로 이어진 생태계', b: '새와 동물은 남과 북을 가리지 않고 오가요. 자연은 하나로 이어져 있어요.' },
    { t: '서로 존중하는 마음', b: '생각이 달라도 서로의 이야기를 듣고 존중할 때 평화가 자라요.' },
    { t: '우리가 만들어 갈 미래', b: 'DMZ를 평화와 생명이 함께하는 땅으로 가꾸는 일은 우리 모두의 몫이에요.' }
  ],
  message: ['전쟁의 흔적', '정전과 평화', '생명의 회복', '하나로 이어진 생태계', '서로 존중하는 마음', '우리가 만들어 갈 미래'],

  /* 수업 분량 (교사가 반마다 선택) */
  levels: {
    easy: { id: 'easy', strict: 'easy', n: '간편', spots: ['wetland', 'fence', 'tower'], pieces: [1, 2, 5], rules: 2, tests: ['rule', 'sensor'], course: false, req: 1 },
    basic: { id: 'basic', strict: 'basic', n: '기본', spots: ['wetland', 'forest', 'habitat', 'fence', 'tower'], pieces: [0, 1, 2, 3, 4, 5], rules: 3, tests: ['rule', 'sensor', 'rock'], course: true, req: 2 },
    deep: { id: 'deep', strict: 'deep', n: '심화', spots: ['wetland', 'forest', 'habitat', 'fence', 'tower'], pieces: [0, 1, 2, 3, 4, 5], rules: 4, tests: ['flat', 'rock', 'mud', 'sensor', 'rule'], course: true, req: 3 }
  },

  /* ── 2차시: 로봇 부품 ── */
  colors: ['#5bc0eb', '#9bc53d', '#ffd84d', '#ff8fa8', '#b28dff', '#ff9f43'],
  moves: [
    { id: 'wheel', ic: '🛞', n: '바퀴', good: '평지에서 빠르고 효율적이에요', bad: '바위·진흙에서 불리해요',
      speed: { flat: 1.0, rock: 0.18, mud: 0.3 }, star: { flat: 3, rock: 1, mud: 1 }, drain: .5 },
    { id: 'legs', ic: '🦿', n: '다리', good: '바위 지형에서 안정적이에요', bad: '평지에서 느려요',
      speed: { flat: 0.5, rock: 0.65, mud: 0.5 }, star: { flat: 1, rock: 3, mud: 2 }, drain: .7 },
    { id: 'track', ic: '⛓️', n: '궤도', good: '진흙과 울퉁불퉁한 땅에서 안정적이에요', bad: '식물 보호 구역에서 풀을 누를 수 있어요',
      speed: { flat: 0.7, rock: 0.5, mud: 0.75 }, star: { flat: 2, rock: 2, mud: 3 }, flora: true, drain: .8 },
    { id: 'wings', ic: '🪽', n: '날개', good: '넓은 지역을 위에서 살펴요', bad: '배터리가 빨리 닳고, 땅 위 작업이 어렵고, 철새 곁에서는 날 수 없어요',
      speed: { flat: 0.75, rock: 0.7, mud: 0.7 }, star: { flat: 2, rock: 2, mud: 2 }, battery: true, bird: true, view: 60, drain: 3.2, ground: false }
  ],
  sensors: [
    { id: 'camera', ic: '📷', n: '카메라', see: ['visible', 'smoke'], range: 150, d: '눈에 보이는 동물·연기' },
    { id: 'heat', ic: '🌡️', n: '열 감지', see: ['warm', 'fire'], range: 230, d: '숨어 있는 동물·뜨거운 곳' },
    { id: 'sound', ic: '👂', n: '소리 감지', see: ['sound'], range: 200, d: '울음소리·이상한 소리' },
    { id: 'air', ic: '💨', n: '공기질 감지', see: ['smoke'], range: 260, d: '연기·나쁜 공기' },
    { id: 'water', ic: '💧', n: '물 감지', see: ['pollution'], range: 170, d: '더러워진 물' }
  ],
  funcs: [
    { id: 'animal', ic: '🦌', n: '동물 보호', d: '다친 동물 상태 확인', role: 'life' },
    { id: 'trash', ic: '🗑️', n: '쓰레기 수거', d: '쓰레기를 주워 담기', role: 'eco' },
    { id: 'danger', ic: '⚠️', n: '위험 탐지', d: '위험한 곳 표시', role: 'safety' },
    { id: 'fire', ic: '🔥', n: '산불 감시', d: '열·연기 정보 분석', role: 'safety' },
    { id: 'record', ic: '📒', n: '생태 기록', d: '생물 정보 기록·공유', role: 'eco' },
    { id: 'peace', ic: '🕊️', n: '평화 협력 지원', d: '서로 다른 팀 정보 잇기', role: 'peace' }
  ],
  maxSensors: 2, maxFuncs: 2,

  /* 모든 로봇에 공통 적용되는 기본 안전 규칙 (끌 수 없음) */
  core: [
    { id: 'life', ic: '🌱', n: '생명을 해치지 않기' }, { id: 'nonviolence', ic: '🤝', n: '사람을 위협하거나 공격하지 않기' },
    { id: 'nature', ic: '🌳', n: '자연을 훼손하지 않기' }, { id: 'report', ic: '📢', n: '위험한 상황은 사람에게 알리기' }
  ],

  /* 행동 규칙 블록 */
  conds: [
    { id: 'injured', ic: '🩹', n: '다친 동물을 발견하면' }, { id: 'fire', ic: '🔥', n: '산불 위험 신호를 감지하면' },
    { id: 'person', ic: '🚶', n: '사람이 출입 제한 구역에 다가가면' }, { id: 'trash', ic: '🥤', n: '쓰레기를 발견하면' },
    { id: 'bird', ic: '🐦', n: '철새 무리가 다가오면' }, { id: 'unsure', ic: '❓', n: '판단하기 어려우면' },
    { id: 'flora', ic: '🌸', n: '보호 식물·작은 생물에 가까워지면' }
  ],
  acts: [
    { id: 'observe', ic: '🔍', n: '센서로 관찰하기', v: 'care' }, { id: 'record', ic: '📍', n: '위치 기록하기', v: 'resp' }, { id: 'expert', ic: '🧑‍⚕️', n: '전문가에게 알리기', v: 'resp' },
    { id: 'human', ic: '📢', n: '사람에게 알리기', v: 'resp' }, { id: 'distance', ic: '↔️', n: '안전한 거리에서 멈추기', v: 'care' },
    { id: 'guide', ic: '🗣️', n: '위협하지 않고 안내하기', v: 'peace' }, { id: 'stop', ic: '⏸️', n: '작동 멈추기', v: 'resp' },
    { id: 'ask', ic: '🙋', n: '사람에게 확인 요청하기', v: 'resp' }, { id: 'collect', ic: '🗑️', n: '쓰레기 수거하기', v: 'life' },
    { id: 'detour', ic: '↪️', n: '식물을 피해 돌아가기', v: 'care' }, { id: 'quiet', ic: '🤫', n: '조용히 기다리기', v: 'care' },
    { id: 'light', ic: '💡', n: '조명 줄이기 제안하기', v: 'life' },
    /* 안전하지 않은 블록: 고를 수는 있지만 기본 안전 규칙이 막고, 재설계 피드백이 나옵니다 */
    { id: 'grab', ic: '✊', n: '동물을 붙잡아 옮기기', unsafe: 'life', why: '갑자기 붙잡으면 동물이 놀라 더 다칠 수 있어요. 치료는 전문가가 해야 해요.' },
    { id: 'chase', ic: '📣', n: '큰 소리로 쫓아내기', unsafe: 'nonviolence', why: '큰 소리는 사람과 동물 모두를 겁먹게 해요. 평화로운 방법이 아니에요.' },
    { id: 'alone', ic: '🦾', n: '혼자 끝까지 해결하기', unsafe: 'report', why: '위험한 상황을 알리지 않으면 더 큰 사고가 날 수 있어요.' },
    { id: 'block', ic: '🧱', n: '몸으로 막아서기', unsafe: 'nonviolence', why: '로봇이 사람을 몸으로 막으면 다칠 수 있어요. 말로 안내해요.' }
  ],
  maxRules: 6, maxActs: 3,

  /* ── 3차시 ── */
  roles: {
    life: { n: '생명 구조팀', ic: '🩹', d: '다친 동물을 찾고 전문가에게 알려 생명을 지켜요.', rec: { sensors: ['heat', 'sound'], funcs: ['animal'] }, missions: ['rescue', 'coexist', 'river'] },
    eco: { n: '생태 보호팀', ic: '🌿', d: '하천과 숲을 깨끗하게 하고 생물의 보금자리를 지켜요.', rec: { sensors: ['water', 'camera'], funcs: ['trash', 'record'] }, missions: ['river', 'birds', 'rescue'] },
    safety: { n: '안전 감시팀', ic: '🛡️', d: '산불 같은 위험을 미리 찾아 사람에게 알려요.', rec: { sensors: ['heat', 'air'], funcs: ['fire', 'danger'] }, missions: ['fire', 'coexist', 'birds'] },
    peace: { n: '평화 협력팀', ic: '🕊️', d: '서로 다른 팀의 정보를 이어 함께 지키는 방법을 찾아요.', rec: { sensors: ['camera', 'sound'], funcs: ['peace', 'record'] }, missions: ['survey', 'birds', 'fire'] }
  },
  missions: [
    { id: 'rescue', ic: '🩹', n: '긴급 생명 구조 작전', d: '다친 동물을 찾아 상태를 확인하고, 안전한 거리에서 구조 신호를 보내요.', cond: 'injured' },
    { id: 'river', ic: '🏞️', n: '하천 정화 작전', d: '물고기와 수초를 지키며 쓰레기를 모으고 종류별로 나눠요.', cond: 'trash' },
    { id: 'fire', ic: '🔥', n: '산불 조기 발견', d: '센서 정보를 비교해 위험한 곳을 찾고 사람에게 알려요.', cond: 'fire' },
    { id: 'birds', ic: '🌙', n: '철새의 하늘길', d: '불필요한 불빛을 줄여 철새가 안전하게 지나가게 해요.', cond: 'bird' },
    { id: 'coexist', ic: '🐐', n: '사람과 동물이 함께 사는 길', d: '탐방로·관찰 데크·안내판을 놓아 사람과 산양이 함께 지내게 해요.', cond: 'person' },
    { id: 'survey', ic: '🗺️', n: '평화 공동 조사 작전', d: '남과 북의 조사팀 정보를 이어 하나의 생태 지도를 완성해요.', cond: 'unsure' }
  ],

  reflect: [
    { q: 'DMZ를 지키기 위해 가장 중요하다고 생각한 것은?', o: ['자연과 동물을 아끼는 마음', '싸우지 않기로 한 약속', '위험을 알리는 책임감', '서로 다른 친구와 힘을 모으는 협력'] },
    { q: '로봇은 무엇을 돕고, 무엇을 조심해야 할까?', o: ['생명을 찾고 알리되, 함부로 붙잡지 않기', '쓰레기를 줍되, 식물과 물고기를 해치지 않기', '위험을 살피되, 혼자 결정하지 않기', '사람을 돕되, 위협하지 않기'] }
  ]
};
