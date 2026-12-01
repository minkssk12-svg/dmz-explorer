#!/bin/sh
# V7 테스트 모음: 저장소 폴더에서  sh tests/v7/run_all.sh
# 1) 한 파일 버전을 새로 만들고 검증  2) 배포용 index.html 비교를 위해 8765 포트 서버  3) 각 테스트 실행
cd "$(dirname "$0")/../.." && python3 tools/build_single.py || exit 1
python3 -m http.server 8765 >/dev/null 2>&1 & SRV=$!
for t in tests/v7/*.py; do echo "== $t"; python3 "$t" 2>&1 | tail -15; done
kill $SRV
