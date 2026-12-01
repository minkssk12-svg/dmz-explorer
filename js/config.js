/* =============================================================
   DMZ 탐험대: 평화와 생명의 땅을 지켜라
   만든 이: 민석쌤 (초등 4학년 도덕 수업용)
   -------------------------------------------------------------
   선생님이 고칠 곳은 이 파일 하나입니다.
   ============================================================= */
window.DMZ_CONFIG = {
  CREDIT: '민석쌤',
  GRADE: 4,
  CLASSES: [6, 7, 8, 9],            // 수업하는 반. 예: [1, 2, 3, 4]
  DEFAULT_CLASS_SIZE: 24,           // 반 인원 기본값 (교사 대시보드에서 반마다 바꿀 수 있어요)

  // ── 교사 화면 (주소 끝에 #teacher 를 붙여 열어요) ─────────────
  // 기기 저장 모드에서 쓰는 PIN입니다. 앱 안에서는 바꿀 수 없어요. 꼭 바꿔 주세요.
  // ※ 화면 접근을 막는 편의 기능이며, 서버 인증만큼 안전하지는 않아요.
  TEACHER_PIN: '0000',

  // ── 여러 태블릿 실시간 연동 (선택) ──────────────────────────
  // 비워 두면 "기기 저장 모드"로 동작합니다. (결과 코드로 취합)
  // Supabase 프로젝트의 URL과 anon public 키만 넣어요. service_role(비밀) 키는 절대 넣지 마세요.
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // ── 추가 이미지 (파일이 없으면 기본 그림으로 그려요) ──────────
  // assets/missions/ 폴더에 같은 이름으로 넣으면 자동으로 바뀌어요.
  ASSETS: {
    rescue: 'assets/missions/rescue-forest.webp',
    river: 'assets/missions/river-cleanup.webp',
    fire: 'assets/missions/wildfire-forest.webp',
    night: 'assets/missions/migration-night.webp',
    course: 'assets/missions/robot-test-course.webp',
    restoreBefore: 'assets/missions/dmz-restoration-before.webp',
    restoreAfter: 'assets/missions/dmz-restoration-after.webp',
    ending: 'assets/missions/dmz-ending.webp'
  }
};
